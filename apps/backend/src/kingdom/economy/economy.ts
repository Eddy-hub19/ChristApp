import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  BODY_PRICES,
  CAMPAIGN_RUBIES_TOTAL,
  CHAPTER_REWARDS,
  FUN_PRICES,
  KINGDOM_SKIN_PRICES,
  OCEAN_PRICES,
  PARROT_PRICE,
  SECRET_REWARD,
  SPEED_PRICES,
  WINGS_PRICE,
} from './economy.defaults';

export type EconomyGroup =
  | 'skin'
  | 'ocean'
  | 'upgrade'
  | 'item'
  | 'fun'
  | 'vip'
  | 'reward';

export interface EconomyItem {
  key: string;
  group: EconomyGroup;
  def: number;
  min: number;
  max: number;
}

/** Число подглав кампании (ключи наград `reward:1..N`); сверяется тестом с реестром кампании. */
export const REWARD_CHAPTERS = 190;

const item = (
  key: string,
  group: EconomyGroup,
  def: number,
  min = 1,
  max = 100_000,
): EconomyItem => ({ key, group, def, min, max });

export const ECONOMY_ITEMS: readonly EconomyItem[] = [
  ...Object.entries(KINGDOM_SKIN_PRICES).map(([id, v]) =>
    item(`skin:${id}`, 'skin', v),
  ),
  ...Object.entries(OCEAN_PRICES).map(([id, v]) =>
    item(`ocean:${id}`, 'ocean', v),
  ),
  ...Object.entries(SPEED_PRICES).map(([id, v]) =>
    item(`speed:${id}`, 'upgrade', v),
  ),
  ...Object.entries(BODY_PRICES).map(([id, v]) =>
    item(`body:${id}`, 'upgrade', v),
  ),
  item('parrot', 'item', PARROT_PRICE),
  ...Object.entries(FUN_PRICES).map(([id, v]) => item(`fun:${id}`, 'fun', v)),
  item('wings', 'vip', WINGS_PRICE, 1, 200),
  ...Array.from({ length: REWARD_CHAPTERS }, (_, i) =>
    item(
      `reward:${i + 1}`,
      'reward',
      CHAPTER_REWARDS[i + 1] ?? 0,
      0,
      CAMPAIGN_RUBIES_TOTAL,
    ),
  ),
  // не ноль: запись о награде заодно подтверждает право на Алмазную овечку
  item('reward:secret', 'reward', SECRET_REWARD, 1, CAMPAIGN_RUBIES_TOTAL),
];
const BY_KEY = new Map(ECONOMY_ITEMS.map((i) => [i.key, i]));

/** Действующие значения: значения по умолчанию плюс правки администратора. */
export class Prices {
  constructor(
    private readonly overrides: ReadonlyMap<string, number> = new Map(),
  ) {}
  get(key: string): number {
    return this.overrides.get(key) ?? BY_KEY.get(key)?.def ?? 0;
  }
  has(key: string): boolean {
    return BY_KEY.has(key);
  }
  rewards(): Record<number, number> {
    const out: Record<number, number> = {};
    for (let i = 1; i <= REWARD_CHAPTERS; i++) {
      const v = this.get(`reward:${i}`);
      if (v > 0) out[i] = v;
    }
    return out;
  }
  rewardTotal(): number {
    return Object.values(this.rewards()).reduce(
      (a, b) => a + b,
      this.get('reward:secret'),
    );
  }
}

export const DEFAULT_PRICES = new Prices();

@Injectable()
export class KingdomEconomyService implements OnModuleInit {
  /** Последнее прочитанное из БД: для синхронных мест (панель тестировщика). */
  current: Prices = DEFAULT_PRICES;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.load().catch(() => undefined);
  }

  /** Всегда из БД: покупки и награды редки, устаревшая цена дороже лишнего запроса. */
  async load(): Promise<Prices> {
    const rows = await this.prisma.kingdomPrice.findMany();
    this.current = new Prices(
      new Map(
        rows.filter((r) => BY_KEY.has(r.key)).map((r) => [r.key, r.value]),
      ),
    );
    return this.current;
  }

  /** Правки администратора: всё или ничего, каждая пишется в историю. Сумма наград кампании остаётся ровно 3000. */
  async update(changes: Record<string, unknown>, actorId: string) {
    const list = Object.entries(changes);
    if (!list.length) throw new BadRequestException({ code: 'empty' });
    for (const [key, value] of list) {
      const def = BY_KEY.get(key);
      if (!def) throw new BadRequestException({ code: 'unknown_key', key });
      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < def.min ||
        value > def.max
      ) {
        throw new BadRequestException({ code: 'bad_value', key });
      }
    }
    await this.prisma.$transaction(async (tx) => {
      // правки по очереди: иначе две одновременные могли бы вместе нарушить сумму наград
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('kingdom-economy'))`;
      const rows = await tx.kingdomPrice.findMany();
      const now = new Map(rows.map((r) => [r.key, r.value]));
      const before = new Prices(now);
      const next = new Prices(
        new Map([...now, ...(list as [string, number][])]),
      );
      if (
        list.some(([k]) => k.startsWith('reward:')) &&
        next.rewardTotal() !== CAMPAIGN_RUBIES_TOTAL
      ) {
        throw new BadRequestException({
          code: 'reward_total',
          total: next.rewardTotal(),
          need: CAMPAIGN_RUBIES_TOTAL,
        });
      }
      for (const [key, value] of list as [string, number][]) {
        const oldValue = before.get(key);
        if (oldValue === value) continue;
        await tx.kingdomPrice.upsert({
          where: { key },
          create: { key, value },
          update: { value },
        });
        await tx.kingdomPriceHistory.create({
          data: { key, oldValue, newValue: value, actorId },
        });
      }
    });
    return this.overview();
  }

  async overview() {
    const [prices, history] = await Promise.all([
      this.load(),
      this.prisma.kingdomPriceHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    const actors = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(history.map((h) => h.actorId))] } },
      select: { id: true, username: true },
    });
    return {
      items: ECONOMY_ITEMS.map((i) => ({ ...i, value: prices.get(i.key) })),
      rewardTotal: prices.rewardTotal(),
      rewardTarget: CAMPAIGN_RUBIES_TOTAL,
      history: history.map((h) => ({
        id: h.id,
        key: h.key,
        oldValue: h.oldValue,
        newValue: h.newValue,
        actor: actors.find((a) => a.id === h.actorId)?.username ?? '?',
        createdAt: h.createdAt,
      })),
    };
  }
}
