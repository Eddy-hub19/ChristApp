import { DOODLE_SKIN_PRICE, isDoodleSkinKey } from './doodle-skins';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EmeraldReason, Prisma, RubyReason } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  FLOCK_CONFIG,
  clientGameConfig,
  FESTIVE_SKIN_IDS,
  FREE_SKIN_IDS,
  isFestiveSkin,
  NUM_SKINS,
  NUM_ARTIFACTS,
  artifactPriceOf,
  ARTIFACT,
  hiddenSkinIds,
  isArtifactId,
  PREMIUM_SKIN_IDS,
  SPECIAL_FROM,
  premiumCollectionIds,
  isHiddenSkin,
  isLegendarySkin,
  isLobbyHiddenSkin,
  isPaidSkin,
  isPremiumSkin,
  isSelectableSkin,
  isSpecialSkin,
  skinPriceOf,
} from './flock.config';
import { parseWinterShop, setWinterShop, winterShop } from './flock.winter-skins';
import { dayStartInZone } from './flock.time';
import { latchSpecialsInTx } from './flock.achievements.logic';

const R = FLOCK_CONFIG.rubies;
const EM = FLOCK_CONFIG.emeralds;

export type FlockErrorCode =
  | 'invalid_version'
  | 'skin_hidden'
  | 'skin_not_for_sale'
  | 'currency_not_supported'
  | 'invalid_skin'
  | 'invalid_artifact'
  | 'skin_free'
  | 'already_owned'
  | 'owned'
  | 'price_changed'
  | 'invalid_doodle_skin'
  | 'not_enough'
  | 'reason_required'
  | 'invalid_amount'
  | 'insufficient_balance'
  | 'emerald_cap'
  | 'emerald_daily_cap'
  | 'invalid_achievement'
  | 'achievement_not_done'
  | 'achievement_claimed'
  | 'invalid_quest'
  | 'quest_not_done'
  | 'quest_claimed'
  | 'user_not_found'
  | 'gift_limit'
  | 'gift_self'
  | 'not_friends';

const fail = (
  Ex: typeof BadRequestException,
  code: FlockErrorCode,
  extra = {},
) => new Ex({ code, ...extra });

export interface FlockStatsDto {
  bestMass: number;
  eaten: number;
  topMs: number;
  games: number;
}

export interface AwardResult {
  amount: number;
  balance: number;
}

type Tx = Prisma.TransactionClient;

/** Повторювані джерела смарагдів, що рахуються в добовий потолок EM.emeraldDailyCap (разові досягнення й ADMIN_ADJUST - ні). */
const EMERALD_CAPPED_REASONS: readonly EmeraldReason[] = [
  EmeraldReason.ACHIEVEMENT_STREAK_EMERALD,
  EmeraldReason.DAILY_QUEST_EMERALD,
  EmeraldReason.ARENA_TIGER_DROP,
  EmeraldReason.ARENA_COLISEUM_SKIN_FALLBACK,
];

/** Префикс примечания записи журнала подарка: после него - id получателя. */
const GIFT_TO_PREFIX = 'gift-to:';

/** Усі зміни рубінів: баланс + рядок журналу в одній транзакції, під блокуванням профілю. */
/** Сколько рубинов стоит открыть общий скин в королевстве при такой покупке в «Отаре» (null - не куплен). */
const WINTER_SHOP_KEY = 'flockWinterSkins';

export function kingdomDue(skinId: number, price: number, bought: { price: number; byEmeralds: boolean } | null): number {
  if (!bought) return price;
  return Math.max(0, price - (bought.byEmeralds ? skinPriceOf(skinId) : bought.price));
}

@Injectable()
export class FlockRubiesService {
  private readonly log = new Logger(FlockRubiesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const row = await this.prisma.appSetting.findUnique({ where: { key: WINTER_SHOP_KEY } });
      if (row) setWinterShop(parseWinterShop(JSON.parse(row.value)));
    } catch (e) {
      // без настроек коллекция продаётся по ценам по умолчанию
      new Logger(FlockRubiesService.name).warn(`winter skins settings: ${String(e)}`);
    }
  }

  async saveWinterShop(raw: unknown) {
    const next = parseWinterShop(raw);
    const value = JSON.stringify(next);
    await this.prisma.appSetting.upsert({ where: { key: WINTER_SHOP_KEY }, create: { key: WINTER_SHOP_KEY, value }, update: { value } });
    setWinterShop(next);
    return next;
  }

  /**
   * Скільки ще можна отримати за добу (за Києвом) з ігрових джерел разом (ARENA_TOP1, ARENA_BOSS, TEAM_WIN, RACE_WIN, ARENA_COLISEUM, ARENA_COLISEUM_SKIN; щоденні завдання сюди НЕ входять): rubies.dailyEarnCap
   * мінус уже зароблене сьогодні. Разові (вхід, колекція), серія й адмінські правки сюди не входять.
   */
  private async earnCapLeft(
    tx: Tx | PrismaService,
    userId: string,
    now: Date,
  ): Promise<number> {
    const agg = await tx.rubyTransaction.aggregate({
      _sum: { delta: true },
      where: {
        userId,
        reason: {
          in: [
            RubyReason.ARENA_TOP1,
            RubyReason.ARENA_BOSS,
            RubyReason.TEAM_WIN,
            RubyReason.RACE_WIN,
            RubyReason.ARENA_COLISEUM,
            RubyReason.ARENA_COLISEUM_SKIN,
          ],
        },
        delta: { gt: 0 },
        createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
      },
    });
    return Math.max(0, R.dailyEarnCap - (agg._sum.delta ?? 0));
  }

  /** Створює профіль, якщо його ще нема, і блокує рядок до кінця транзакції. */
  private async lockProfile(tx: Tx, userId: string): Promise<number> {
    await tx.$executeRaw`INSERT INTO "FlockProfile" ("userId") VALUES (${userId}) ON CONFLICT ("userId") DO NOTHING`;
    const rows = await tx.$queryRaw<{ rubies: number }[]>`
      SELECT "rubies" FROM "FlockProfile" WHERE "userId" = ${userId} FOR UPDATE`;
    return rows[0].rubies;
  }

  private async apply(
    tx: Tx,
    userId: string,
    balance: number,
    entry: {
      delta: number;
      reason: RubyReason;
      note?: string;
      skinId?: number;
      artifactId?: number;
      actorId?: string;
    },
  ): Promise<number> {
    const next = balance + entry.delta;
    await tx.flockProfile.update({
      where: { userId },
      data: { rubies: next },
    });
    await tx.rubyTransaction.create({
      data: { userId, balanceAfter: next, ...entry },
    });
    return next;
  }

  /** Списання рубінов за покупку вне «Отары» (магазин королевства): блокировка профиля, проверка баланса, журнал и колбэк `grant` - в одной транзакции. */
  async spend<T>(userId: string, price: number, note: string, grant: (tx: Tx) => Promise<T>): Promise<{ rubies: number; result: T }> {
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      if (balance < price) throw fail(BadRequestException, 'not_enough', { missing: price - balance });
      const result = await grant(tx);
      const next = await this.apply(tx, userId, balance, { delta: -price, reason: RubyReason.KINGDOM_SHOP, note });
      return { rubies: next, result };
    });
  }

  /**
   * Покупка общего с «Отарой» скина в королевстве по цене королевства. Купленный раньше в «Отаре» (после смены цен) -
   * только доплата: из полной цены вычитается уплаченное, за изумрудную покупку - обычная рубиновая цена «Отары».
   * Всё под блокировкой профиля: вторая одновременная покупка (здесь или в «Отаре») ничего не спишет повторно.
   */
  async buyForKingdom(userId: string, skinId: number, price: number, expected?: number) {
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const perk = await tx.kingdomPerk.findUnique({ where: { userId }, select: { unlockedSkins: true } });
      const unlocked = perk?.unlockedSkins ?? [];
      if (unlocked.includes(skinId)) throw fail(ConflictException, 'owned');
      const bought = await tx.flockSkinPurchase.findUnique({ where: { userId_skinId: { userId, skinId } } });
      const byEmeralds = bought ? (await tx.emeraldTransaction.count({ where: { userId, skinId, reason: EmeraldReason.SKIN_PURCHASE_EMERALD } })) > 0 : false;
      const due = kingdomDue(skinId, price, bought ? { price: bought.price, byEmeralds } : null);
      if (expected !== undefined && expected !== due) throw fail(ConflictException, 'price_changed');
      if (balance < due) throw fail(BadRequestException, 'not_enough', { missing: due - balance });
      let next = balance;
      if (!bought) {
        await tx.flockSkinPurchase.create({ data: { userId, skinId, price: due } });
        next = await this.apply(tx, userId, balance, { delta: -due, reason: RubyReason.SKIN_PURCHASE, skinId });
        if (isSpecialSkin(skinId)) await latchSpecialsInTx(tx, userId);
      } else if (due > 0) {
        next = await this.apply(tx, userId, balance, { delta: -due, reason: RubyReason.KINGDOM_SHOP, note: `unlock:${skinId}`, skinId });
      }
      const unlockedSkins = [...unlocked, skinId];
      await tx.kingdomPerk.upsert({ where: { userId }, create: { userId, unlockedSkins }, update: { unlockedSkins } });
      return { rubies: next, skinId, paid: due };
    });
  }

  /** Купленные скины с уплаченной ценой (для расчёта доплаты в королевстве). */
  async purchases(userId: string): Promise<{ skinId: number; price: number; byEmeralds: boolean }[]> {
    const [rows, emerald] = await Promise.all([
      this.prisma.flockSkinPurchase.findMany({ where: { userId }, select: { skinId: true, price: true } }),
      this.prisma.emeraldTransaction.findMany({ where: { userId, reason: EmeraldReason.SKIN_PURCHASE_EMERALD }, select: { skinId: true } }),
    ]);
    const paidByEmeralds = new Set(emerald.map((e) => e.skinId));
    return rows.map((p) => ({ ...p, byEmeralds: paidByEmeralds.has(p.skinId) }));
  }

  /** Для сервісу досягнень: блокування профілю першим (єдиний порядок з покупкою скіна: профіль, потім стан досягнень - без взаємного блокування). */
  async lockProfileInTx(tx: Tx, userId: string): Promise<void> {
    await this.lockProfile(tx, userId);
  }

  /** Баланс смарагдів (рядок профілю вже заблоковано lockProfile). */
  private async emeraldBalance(tx: Tx, userId: string): Promise<number> {
    const p = await tx.flockProfile.findUniqueOrThrow({
      where: { userId },
      select: { emeralds: true },
    });
    return p.emeralds;
  }

  /** Зміна смарагдів: баланс + рядок журналу EmeraldTransaction в одній транзакції (профіль заблоковано). */
  private async applyEmerald(
    tx: Tx,
    userId: string,
    balance: number,
    entry: {
      delta: number;
      reason: EmeraldReason;
      note?: string;
      skinId?: number;
      artifactId?: number;
      actorId?: string;
    },
  ): Promise<number> {
    const next = balance + entry.delta;
    await tx.flockProfile.update({
      where: { userId },
      data: { emeralds: next },
    });
    await tx.emeraldTransaction.create({
      data: { userId, balanceAfter: next, ...entry },
    });
    return next;
  }

  /**
   * Нарахування смарагдів у зовнішній транзакції (досягнення, нагороди арени): під стелею накопичення EM.cap і, для повторюваних джерел
   * (EMERALD_CAPPED_REASONS), під добовим потолком EM.emeraldDailyCap (доба за Києвом, разом з усіх таких джерел). Разові досягнення й адмінські
   * правки в добовий потолок не входять. Те, що не влізло, не копичиться. Повертає нараховану суму (0 - нічого не видано) і причину обмеження.
   */
  async grantEmeraldsInTx(
    tx: Tx,
    userId: string,
    amount: number,
    reason: EmeraldReason,
    note?: string,
    now: Date = new Date(),
  ): Promise<{
    amount: number;
    balance: number;
    limited?: 'daily' | 'balance';
  }> {
    await this.lockProfile(tx, userId);
    const balance = await this.emeraldBalance(tx, userId);
    let room = amount;
    let limited: 'daily' | 'balance' | undefined;
    if (EMERALD_CAPPED_REASONS.includes(reason)) {
      const agg = await tx.emeraldTransaction.aggregate({
        _sum: { delta: true },
        where: {
          userId,
          delta: { gt: 0 },
          reason: { in: [...EMERALD_CAPPED_REASONS] },
          createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
        },
      });
      const left = Math.max(0, EM.emeraldDailyCap - (agg._sum.delta ?? 0));
      if (left < room) {
        room = left;
        limited = 'daily';
      }
    }
    const space = Math.max(0, EM.cap - balance);
    if (space < room) {
      room = space;
      limited = 'balance';
    }
    const give = Math.max(0, room);
    if (give <= 0) return { amount: 0, balance, limited };
    const next = await this.applyEmerald(tx, userId, balance, {
      delta: give,
      reason,
      ...(note ? { note } : {}),
    });
    return { amount: give, balance: next, ...(limited ? { limited } : {}) };
  }

  /** Рубіни за завдання в зовнішній транзакції: поза добовим потолком ігрових джерел (dailyEarnCap), своя фіксована сума. */
  async grantQuestRubiesInTx(
    tx: Tx,
    userId: string,
    amount: number,
    note: string,
  ): Promise<{ amount: number; balance: number }> {
    const balance = await this.lockProfile(tx, userId);
    const next = await this.apply(tx, userId, balance, {
      delta: amount,
      reason: RubyReason.DAILY_QUEST,
      note,
    });
    return { amount, balance: next };
  }

  /** Doodle: рубины за собранные в игре кристаллы; не больше DOODLE_RUBY_DAILY_CAP за сутки (за Киевом), поверх ничего не нарахуем. */
  async awardDoodleRubies(
    userId: string,
    amount: number,
    dailyCap: number,
    now: Date = new Date(),
  ): Promise<{ rubies: number; balance: number }> {
    if (amount <= 0) return { rubies: 0, balance: 0 };
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const agg = await tx.rubyTransaction.aggregate({
        _sum: { delta: true },
        where: {
          userId,
          reason: RubyReason.DOODLE,
          delta: { gt: 0 },
          createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
        },
      });
      const give = Math.min(
        amount,
        Math.max(0, dailyCap - (agg._sum.delta ?? 0)),
      );
      if (give <= 0) return { rubies: 0, balance };
      const next = await this.apply(tx, userId, balance, {
        delta: give,
        reason: RubyReason.DOODLE,
        note: 'doodle',
      });
      return { rubies: give, balance: next };
    });
  }

  /** Doodle: изумруды за достижение выигрышного счёта; не больше одного раза за сутки (note = дата за Киевом). */
  async awardDoodleWin(
    userId: string,
    emeralds: number,
    now: Date = new Date(),
  ): Promise<{ emeralds: number }> {
    const dayKey = `doodle-win:${dayStartInZone(now, R.dailyTimeZone).toISOString().slice(0, 10)}`;
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const done = await tx.emeraldTransaction.findFirst({
        where: { userId, reason: EmeraldReason.DOODLE_WIN, note: dayKey },
      });
      if (done) return { emeralds: 0 };
      const r = await this.grantEmeraldsInTx(
        tx,
        userId,
        emeralds,
        EmeraldReason.DOODLE_WIN,
        dayKey,
        now,
      );
      return { emeralds: r.amount };
    });
  }

  /** Купленные скины овечки в «Дудле» и баланс рубинов. */
  async doodleSkins(userId: string) {
    const [rows, profile] = await Promise.all([
      this.prisma.doodleSkinPurchase.findMany({
        where: { userId },
        select: { skinKey: true },
      }),
      this.prisma.flockProfile.findUnique({
        where: { userId },
        select: { rubies: true },
      }),
    ]);
    return {
      rubies: profile?.rubies ?? 0,
      owned: rows.map((r) => r.skinKey),
      price: DOODLE_SKIN_PRICE,
    };
  }

  private readonly doodleOwnedCache = new Map<
    string,
    { at: number; keys: string[] }
  >();

  /** Скин, который можно показать сопернику: только купленный (иначе 'default'). Ответ кэшируется на минуту: проверка идёт на каждом тике состояния игры. */
  async doodleSkinToShow(
    userId: string,
    skin: unknown,
    now = Date.now(),
  ): Promise<string> {
    if (!isDoodleSkinKey(skin)) return 'default';
    let hit = this.doodleOwnedCache.get(userId);
    if (!hit || now - hit.at > 60_000) {
      const rows = await this.prisma.doodleSkinPurchase.findMany({
        where: { userId },
        select: { skinKey: true },
      });
      hit = { at: now, keys: rows.map((r) => r.skinKey) };
      if (this.doodleOwnedCache.size > 2000) this.doodleOwnedCache.clear();
      this.doodleOwnedCache.set(userId, hit);
    }
    return hit.keys.includes(skin) ? skin : 'default';
  }

  /** Покупка скина «Дудла» за DOODLE_SKIN_PRICE рубинов: баланс, запись покупки и журнал - в одной транзакции под блокировкой профиля. */
  async buyDoodleSkin(userId: string, skinKey: unknown) {
    if (!isDoodleSkinKey(skinKey))
      throw fail(BadRequestException, 'invalid_doodle_skin');
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const owned = await tx.doodleSkinPurchase.findUnique({
        where: { userId_skinKey: { userId, skinKey } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      if (balance < DOODLE_SKIN_PRICE)
        throw fail(BadRequestException, 'not_enough', {
          missing: DOODLE_SKIN_PRICE - balance,
        });
      await tx.doodleSkinPurchase.create({
        data: { userId, skinKey, price: DOODLE_SKIN_PRICE },
      });
      const next = await this.apply(tx, userId, balance, {
        delta: -DOODLE_SKIN_PRICE,
        reason: RubyReason.DOODLE_SKIN,
        note: `doodle-skin:${skinKey}`,
      });
      this.doodleOwnedCache.delete(userId);
      return { rubies: next, skinKey };
    });
  }

  async ownedSkins(userId: string): Promise<number[]> {
    const rows = await this.prisma.flockSkinPurchase.findMany({
      where: { userId },
      select: { skinId: true },
    });
    return rows.map((r) => r.skinId).sort((a, b) => a - b);
  }

  /** Чи може користувач грати цим скіном (безкоштовний або куплений). */
  async canUseSkin(userId: string, skin: number): Promise<boolean> {
    if (!isSelectableSkin(skin)) return false;
    // схований у лобі вовк не обирається гравцем (боти й «Замки» беруть його поза цією перевіркою)
    if (isLobbyHiddenSkin(skin)) return false;
    if (!isPaidSkin(skin)) return true;
    const row = await this.prisma.flockSkinPurchase.findUnique({
      where: { userId_skinId: { userId, skinId: skin } },
    });
    return !!row;
  }

  async ownedArtifacts(userId: string): Promise<number[]> {
    const rows = await this.prisma.flockArtifactPurchase.findMany({
      where: { userId },
      select: { artifactId: true },
    });
    return rows.map((r) => r.artifactId).sort((a, b) => a - b);
  }

  /** Чи може користувач надіти артефакт (куплений); 0 - «нічого» - завжди можна. */
  async canUseArtifact(userId: string, artifact: number): Promise<boolean> {
    if (artifact === 0) return true;
    if (!isArtifactId(artifact)) return false;
    const row = await this.prisma.flockArtifactPurchase.findUnique({
      where: { userId_artifactId: { userId, artifactId: artifact } },
    });
    return !!row;
  }

  /**
   * Артефакт для входу на арену: запитаний клієнтом (0 - без нього) має бути куплений, інакше null (відмова).
   * Без запиту (старий клієнт) беремо надітий у профілі, якщо він ще куплений.
   */
  async resolveArtifact(
    userId: string,
    requested: number | undefined,
  ): Promise<number | null> {
    if (requested === undefined) {
      const profile = await this.prisma.flockProfile.findUnique({
        where: { userId },
        select: { selectedArtifact: true },
      });
      const sel = profile?.selectedArtifact ?? 0;
      return (await this.canUseArtifact(userId, sel)) ? sel : 0;
    }
    return (await this.canUseArtifact(userId, requested)) ? requested : null;
  }

  /** Лише баланс рубінів і смарагдів (без бонусів і побічних ефектів): для показу валюти по всьому застосунку. */
  async getWallet(userId: string, now = new Date()) {
    const [profile, giftedTo] = await Promise.all([
      this.prisma.flockProfile.findUnique({
        where: { userId },
        select: { rubies: true, emeralds: true },
      }),
      this.giftedToIds(this.prisma, userId, now),
    ]);
    return {
      rubies: profile?.rubies ?? 0,
      emeralds: profile?.emeralds ?? 0,
      // giftedToday - для старых клиентов (дарил хоть кому-то); giftedTo - кому именно уже подарено сегодня
      giftedToday: giftedTo.length > 0,
      giftedTo,
    };
  }

  /** Кому уже дарил рубин сегодня (доба за rubies.dailyTimeZone): лимит - один подарок в день каждому другу. */
  private async giftedToIds(
    db: Tx | PrismaService,
    userId: string,
    now: Date,
  ): Promise<string[]> {
    const rows = await db.rubyTransaction.findMany({
      where: {
        userId,
        reason: RubyReason.FRIEND_GIFT_SENT,
        createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
      },
      select: { note: true },
    });
    const ids = new Set<string>();
    for (const r of rows) {
      if (r.note?.startsWith(GIFT_TO_PREFIX))
        ids.add(r.note.slice(GIFT_TO_PREFIX.length));
    }
    return [...ids];
  }

  /**
   * Подарок другу: 1 рубин из баланса дарителя, не чаще раза в сутки одному и тому же другу (разным друзьям - по рубину каждому). Дружбу проверяет вызывающий (`areFriends`).
   * Оба профиля блокируются в порядке id (без взаимной блокировки), две записи журнала - в одной транзакции.
   * Подарок не входит в добовий потолок заработка: рубин переходит от человека к человеку, новых не появляется.
   */
  async giftRuby(
    fromId: string,
    toId: string,
    areFriends: boolean,
    now = new Date(),
  ): Promise<{ rubies: number; giftedToday: true }> {
    if (fromId === toId) throw fail(BadRequestException, 'gift_self');
    if (!areFriends) throw fail(ForbiddenException, 'not_friends');
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: toId },
        select: { id: true },
      });
      if (!target) throw fail(NotFoundException, 'user_not_found');
      const [first, second] = fromId < toId ? [fromId, toId] : [toId, fromId];
      const balances = new Map<string, number>();
      balances.set(first, await this.lockProfile(tx, first));
      balances.set(second, await this.lockProfile(tx, second));
      if ((await this.giftedToIds(tx, fromId, now)).includes(toId))
        throw fail(ConflictException, 'gift_limit');
      const mine = balances.get(fromId) ?? 0;
      if (mine < 1) throw fail(BadRequestException, 'not_enough');
      const next = await this.apply(tx, fromId, mine, {
        delta: -1,
        reason: RubyReason.FRIEND_GIFT_SENT,
        note: `${GIFT_TO_PREFIX}${toId}`,
      });
      await this.apply(tx, toId, balances.get(toId) ?? 0, {
        delta: 1,
        reason: RubyReason.FRIEND_GIFT_RECEIVED,
        note: `gift-from:${fromId}`,
        actorId: fromId,
      });
      return { rubies: next, giftedToday: true as const };
    });
  }

  async getMe(userId: string) {
    const [profile, skins, artifacts] = await Promise.all([
      this.prisma.flockProfile.findUnique({ where: { userId } }),
      this.ownedSkins(userId),
      this.ownedArtifacts(userId),
    ]);
    // надітий артефакт без покупки (напр. відкликано адміном) не показуємо як надітий
    const selectedArtifact = artifacts.includes(profile?.selectedArtifact ?? 0)
      ? (profile?.selectedArtifact ?? 0)
      : 0;
    return {
      rubies: profile?.rubies ?? 0,
      emeralds: profile?.emeralds ?? 0,
      coliseum: coliseumProgress(profile?.coliseumWins ?? 0),
      ownedSkins: skins,
      ownedArtifacts: artifacts,
      selectedArtifact,
      // недоступний збережений скін віддаємо як 0 (клієнт покаже повідомлення); у БД він замінюється при наступному виборі
      selectedSkin: (() => {
        const sel = profile?.selectedSkin ?? 0;
        // знятий скін, схований вовк і платний скін без покупки (відкликаний) віддаємо як 0; куплений (навіть знятий із продажу) лишається
        if (!isSelectableSkin(sel) || isLobbyHiddenSkin(sel)) return 0;
        return isPaidSkin(sel) && !skins.includes(sel) ? 0 : sel;
      })(),
      whatsNewSeen: profile?.whatsNewSeen ?? 0,
      premiumCollectionClaimed: !!profile?.premiumCollectionAt,
      statsImported: !!profile?.statsImportedAt,
      stats: toStats(profile),
      config: {
        skinPrice: R.skinPrice,
        premiumSkinPrice: R.premiumSkinPrice,
        specialSkinPrice: R.specialSkinPrice,
        festiveSkinPrice: FLOCK_CONFIG.festive.rubyPrice,
        festiveEmeraldPrice: FLOCK_CONFIG.festive.emeraldPrice,
        legendaryForSale: R.legendaryForSale,
        legendaryEmeraldPrice: EM.legendaryEmeraldPrice,
        legendaryEmeraldSale: EM.legendaryEmeraldSale,
        emeraldCap: EM.cap,
        shieldPrice: FLOCK_CONFIG.artifacts.shieldEmeraldPrice,
        premiumCollectionReward: R.premiumCollectionReward,
        artifactPrice: FLOCK_CONFIG.artifacts.price,
        totalArtifacts: NUM_ARTIFACTS,
        freeSkinIds: [...FREE_SKIN_IDS],
        premiumSkinIds: [...PREMIUM_SKIN_IDS],
        festiveSkinIds: [...FESTIVE_SKIN_IDS],
        specialFrom: SPECIAL_FROM,
        hiddenSkins: hiddenSkinIds(),
        winterSkinPrices: { ...winterShop().prices },
        totalSkins: NUM_SKINS,
        top1Reward: R.top1Reward,
        top1MassThreshold: R.top1MassThreshold,
        game: clientGameConfig(),
      },
    };
  }

  /** Запам'ятовує переглянуту версію «Що нового»: лише вперед (максимум), значення обмежене. */
  async markWhatsNewSeen(userId: string, version: unknown) {
    const v =
      typeof version === 'number' && Number.isFinite(version) && version > 0
        ? Math.min(1000, Math.floor(version))
        : 0;
    if (v === 0) throw fail(BadRequestException, 'invalid_version');
    await this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      await tx.flockProfile.updateMany({
        where: { userId, whatsNewSeen: { lt: v } },
        data: { whatsNewSeen: v },
      });
    });
    return { whatsNewSeen: v };
  }

  /**
   * Вікно-оголошення «Отари» при вході: остання переглянута версія оголошення, остання переглянута версія «Що нового» гри
   * (гравець уже бачив оновлення в лобі) і чи є в користувача чати (новим без чатів оголошення не показуємо). Один легкий запит.
   */
  async getAnnouncement(userId: string) {
    const [profile, chats] = await Promise.all([
      this.prisma.flockProfile.findUnique({
        where: { userId },
        select: { announcementSeen: true, whatsNewSeen: true },
      }),
      this.prisma.roomMember.count({ where: { userId } }),
    ]);
    return {
      seen: profile?.announcementSeen ?? 0,
      gameSeen: profile?.whatsNewSeen ?? 0,
      hasChats: chats > 0,
    };
  }

  /** Позначає оголошення переглянутим: лише вперед (максимум), значення обмежене. */
  async markAnnouncementSeen(userId: string, version: unknown) {
    const v =
      typeof version === 'number' && Number.isFinite(version) && version > 0
        ? Math.min(1000, Math.floor(version))
        : 0;
    if (v === 0) throw fail(BadRequestException, 'invalid_version');
    await this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      await tx.flockProfile.updateMany({
        where: { userId, announcementSeen: { lt: v } },
        data: { announcementSeen: v },
      });
    });
    return { seen: v };
  }

  /**
   * Нагорода за 1-ше місце. Повертає null, якщо добовий ліміт вичерпано (сума обрізається до залишку).
   * Добу рахуємо за часом Києва.
   */
  /** Перемога в режимі «Звужуване коло»: та сама добова межа арени, що й за 1-ше місце (причина ARENA_TOP1), інша сума. */
  async awardCircleWin(
    userId: string,
    now = new Date(),
  ): Promise<AwardResult | null> {
    return this.awardTop1(userId, now, FLOCK_CONFIG.circle.winReward);
  }

  /** Скільки нагород за матчі проти ботів ще доступно (лічильник у БД; за період 'day' - з початку доби за Києвом). */
  private async botOnlyUsed(tx: Tx | PrismaService, userId: string, now: Date) {
    const T = FLOCK_CONFIG.teamMode;
    return tx.flockTeamReward.count({
      where: {
        userId,
        botOnly: true,
        amount: { gt: 0 },
        // 'lifetime' рахується лише з botOnlyCountFrom (м'яке впровадження: попередні перемоги не враховуються)
        createdAt: {
          gte:
            T.botOnlyRewardPeriod === 'day'
              ? dayStartInZone(now, R.dailyTimeZone)
              : new Date(`${T.botOnlyCountFrom}T00:00:00Z`),
        },
      },
    });
  }

  /** Лише залишок нагород проти ботів (для картки тих, кому нагорода не належить). */
  async botOnlyLeft(userId: string, now = new Date()): Promise<number> {
    const T = FLOCK_CONFIG.teamMode;
    return Math.max(
      0,
      T.botOnlyRewardLimit - (await this.botOnlyUsed(this.prisma, userId, now)),
    );
  }

  /**
   * Нагорода переможцю гонки (усі гоночні режими): журнал RACE_WIN, у межах dailyEarnCap. Одна транзакція під блокуванням профілю:
   * рядок журналу з note = ключ раунду - ознака «уже виплачено», тож повторний розрахунок того ж раунду нічого не нараховує.
   * Не більше race.reward.dailyWinLimit оплачуваних перемог на добу (за Києвом) на ВСІ гоночні режими разом (спільний лічильник
   * за причиною RACE_WIN, а не за режимом).
   */
  async awardRaceWin(
    userId: string,
    roundKey: string,
    now = new Date(),
  ): Promise<{
    rubies: number;
    balance: number;
    reason?: 'daily' | 'cap';
    duplicate?: boolean;
  }> {
    const Rw = FLOCK_CONFIG.race.reward;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const done = await tx.rubyTransaction.findFirst({
        where: { userId, reason: RubyReason.RACE_WIN, note: roundKey },
      });
      if (done) return { rubies: done.delta, balance, duplicate: true };
      const paidToday = await tx.rubyTransaction.count({
        where: {
          userId,
          reason: RubyReason.RACE_WIN,
          delta: { gt: 0 },
          createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
        },
      });
      if (paidToday >= Rw.dailyWinLimit)
        return { rubies: 0, balance, reason: 'daily' as const };
      const capLeft = await this.earnCapLeft(tx, userId, now);
      if (capLeft <= 0) {
        this.log.log(`daily earn cap reached: RACE_WIN ${Rw.rubies} cut to 0`);
        return { rubies: 0, balance, reason: 'cap' as const };
      }
      const amount = Math.min(Rw.rubies, capLeft);
      const next = await this.apply(tx, userId, balance, {
        delta: amount,
        reason: RubyReason.RACE_WIN,
        note: roundKey,
      });
      return { rubies: amount, balance: next };
    });
  }

  /**
   * «Королівство»: разова нагорода за главу. Ключ `chapter:N` унікальний на гравця (PK KingdomReward) і пишеться в тій же транзакції,
   * що й баланс, під блокуванням профілю: повторний виклик (перезапуск, нова кімната, гонка) нічого не нараховує вдруге.
   * Поза добовим потолком арени (разова). За звичайне добування ресурсів гра рубінів не дає.
   */
  async awardKingdomChapter(
    userId: string,
    chapter: number,
    amount: number,
  ): Promise<{ rubies: number; balance: number; duplicate: boolean }> {
    return this.prisma.$transaction((tx) => this.awardKingdomChapterIn(tx, userId, chapter, amount));
  }

  /** Разовая нагорода «Королівства» за произвольный ключ (напр. `secret:diamond`): та же гарантія, що й за главу (PK userId+key, одна транзакція з балансом). */
  /** Ключи журнала наград игрока с данным началом (достижения). */
  async kingdomKeys(userId: string, prefix: string): Promise<string[]> {
    const rows = await this.prisma.kingdomReward.findMany({ where: { userId, key: { startsWith: prefix } }, select: { key: true } });
    return rows.map((r) => r.key);
  }

  async awardKingdomKey(userId: string, key: string, amount: number): Promise<{ rubies: number; balance: number; duplicate: boolean }> {
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const done = await tx.kingdomReward.findUnique({ where: { userId_key: { userId, key } } });
      if (done || amount <= 0) return { rubies: 0, balance, duplicate: true };
      await tx.kingdomReward.create({ data: { userId, key, amount } });
      const next = await this.apply(tx, userId, balance, { delta: amount, reason: RubyReason.KINGDOM_CHAPTER, note: key });
      return { rubies: amount, balance: next, duplicate: false };
    });
  }

  async awardKingdomFinale(
    userIds: readonly string[],
    chapter: number,
    amount: number,
    save: (tx: Tx) => Promise<boolean>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (!await save(tx)) return [];
      const grants: { userId: string; rubies: number; balance: number; duplicate: boolean }[] = [];
      for (const userId of [...new Set(userIds)].sort()) {
        grants.push({ userId, ...await this.awardKingdomChapterIn(tx, userId, chapter, amount) });
      }
      return grants;
    });
  }

  private async awardKingdomChapterIn(tx: Tx, userId: string, chapter: number, amount: number) {
    const key = `chapter:${chapter}`;
    const balance = await this.lockProfile(tx, userId);
    const done = await tx.kingdomReward.findUnique({ where: { userId_key: { userId, key } } });
    if (done || amount <= 0) return { rubies: 0, balance, duplicate: true };
    await tx.kingdomReward.create({ data: { userId, key, amount } });
    const next = await this.apply(tx, userId, balance, {
      delta: amount,
      reason: RubyReason.KINGDOM_CHAPTER,
      note: key,
    });
    return { rubies: amount, balance: next, duplicate: false };
  }

  /**
   * Нагорода переможцю матчу «Замки»: журнал TEAM_WIN, поза добовим лімітом арени. Рядок (matchId, userId) пишеться в тій же
   * транзакції, що й баланс, тож повторний розрахунок не нараховує вдруге. Ліміти: оплачуваних перемог на добу (за Києвом) і,
   * для матчів проти ботів, botOnlyRewardLimit за період (ці перемоги теж входять у добовий ліміт).
   */
  async awardTeamWin(
    userId: string,
    matchId: string,
    botOnly: boolean,
    now = new Date(),
  ): Promise<{
    rubies: number;
    balance: number;
    reason?: 'daily' | 'botLimit';
    botLeft: number;
  }> {
    const T = FLOCK_CONFIG.teamMode;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const used = await this.botOnlyUsed(tx, userId, now);
      const botLeft = Math.max(0, T.botOnlyRewardLimit - used);
      const done = await tx.flockTeamReward.findUnique({
        where: { matchId_userId: { matchId, userId } },
      });
      if (done) return { rubies: done.amount, balance, botLeft };
      const paidToday = await tx.flockTeamReward.count({
        where: {
          userId,
          amount: { gt: 0 },
          createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
        },
      });
      if (paidToday >= T.dailyWinLimit)
        return { rubies: 0, balance, reason: 'daily', botLeft };
      if (botOnly && botLeft <= 0)
        return { rubies: 0, balance, reason: 'botLimit', botLeft: 0 };
      // общий дневной потолок на ігрові джерела: виплата обрізається до залишку, при нулі - без нагороди (слот перемоги не витрачається)
      const capLeft = await this.earnCapLeft(tx, userId, now);
      if (capLeft <= 0) {
        this.log.log(`daily earn cap reached: TEAM_WIN ${T.reward} cut to 0`);
        return { rubies: 0, balance, reason: 'daily', botLeft };
      }
      const amount = Math.min(T.reward, capLeft);
      if (amount < T.reward)
        this.log.log(`daily earn cap: TEAM_WIN ${T.reward} cut to ${amount}`);
      const next = await this.apply(tx, userId, balance, {
        delta: amount,
        reason: RubyReason.TEAM_WIN,
        note: matchId,
      });
      await tx.flockTeamReward.create({
        data: { matchId, userId, botOnly, amount },
      });
      return {
        rubies: amount,
        balance: next,
        botLeft: botOnly ? botLeft - 1 : botLeft,
      };
    });
  }

  async awardTop1(
    userId: string,
    now = new Date(),
    reward: number = R.top1Reward,
  ): Promise<AwardResult | null> {
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const since = dayStartInZone(now, R.dailyTimeZone);
      const agg = await tx.rubyTransaction.aggregate({
        _sum: { delta: true },
        where: {
          userId,
          reason: RubyReason.ARENA_TOP1,
          createdAt: { gte: since },
        },
      });
      const left = R.dailyLimit - (agg._sum.delta ?? 0);
      const capLeft = await this.earnCapLeft(tx, userId, now);
      const amount = Math.min(reward, left, capLeft);
      if (amount < reward)
        this.log.log(
          `daily limit: ARENA_TOP1 ${reward} cut to ${Math.max(0, amount)} (arena left ${left}, earn cap left ${capLeft})`,
        );
      if (amount <= 0) return null;
      const next = await this.apply(tx, userId, balance, {
        delta: amount,
        reason: RubyReason.ARENA_TOP1,
      });
      return { amount, balance: next };
    });
  }

  /** Нагорода за серію днів на 1-му місці: у транзакції закриття доби, поза добовим лімітом арени. */
  async grantStreakInTx(tx: Tx, userId: string, amount: number, note?: string) {
    const balance = await this.lockProfile(tx, userId);
    return this.apply(tx, userId, balance, {
      delta: amount,
      reason: RubyReason.ARENA_STREAK,
      ...(note ? { note } : {}),
    });
  }

  /** Нагорода за перемогу над «Вожаком»: фіксована, не входить у добовий ліміт. */
  async awardBossKill(
    userId: string,
    now = new Date(),
  ): Promise<AwardResult | null> {
    if (R.bossKillReward <= 0) return null;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      // ліміт за Вожака на добу (bossKillDailyLimit) і спільний добовий потолок (dailyEarnCap): виплата обрізається до залишку
      const agg = await tx.rubyTransaction.aggregate({
        _sum: { delta: true },
        where: {
          userId,
          reason: RubyReason.ARENA_BOSS,
          createdAt: { gte: dayStartInZone(now, R.dailyTimeZone) },
        },
      });
      const bossLeft = R.bossKillDailyLimit - (agg._sum.delta ?? 0);
      const capLeft = await this.earnCapLeft(tx, userId, now);
      const amount = Math.min(R.bossKillReward, bossLeft, capLeft);
      if (amount < R.bossKillReward)
        this.log.log(
          `daily limit: ARENA_BOSS ${R.bossKillReward} cut to ${Math.max(0, amount)} (boss left ${bossLeft}, earn cap left ${capLeft})`,
        );
      if (amount <= 0) return null;
      const next = await this.apply(tx, userId, balance, {
        delta: amount,
        reason: RubyReason.ARENA_BOSS,
      });
      return { amount, balance: next };
    });
  }

  /**
   * Разовий бонус за перший вхід у гру: +entryBonus рубінів, один раз на гравця (під блокуванням профілю,
   * тож паралельні запити не нарахують двічі). Повертає null, якщо бонус уже отримано.
   */
  async claimEntryBonus(userId: string): Promise<AwardResult | null> {
    if (R.entryBonus <= 0) return null;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const profile = await tx.flockProfile.findUniqueOrThrow({
        where: { userId },
        select: { entryBonusAt: true },
      });
      if (profile.entryBonusAt) return null;
      const next = await this.apply(tx, userId, balance, {
        delta: R.entryBonus,
        reason: RubyReason.ENTRY_BONUS,
      });
      await tx.flockProfile.update({
        where: { userId },
        data: { entryBonusAt: new Date() },
      });
      return { amount: R.entryBonus, balance: next };
    });
  }

  /**
   * Нагорода за проходження знайомства з додатком: один раз на акаунт (під блокуванням профілю, тож паралельні запити не нарахують
   * двічі), лише після завершеного туру. Повертає null, якщо вже отримано, тур не завершено або нагороди нема.
   */
  async claimOnboardingReward(userId: string, amount: number): Promise<AwardResult | null> {
    if (amount <= 0) return null;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const st = await tx.onboardingState.findUnique({
        where: { userId },
        select: { tourDoneAt: true, rewardClaimedAt: true },
      });
      if (!st || !st.tourDoneAt || st.rewardClaimedAt) return null;
      const next = await this.apply(tx, userId, balance, {
        delta: amount,
        reason: RubyReason.ONBOARDING,
      });
      await tx.onboardingState.update({
        where: { userId },
        data: { rewardClaimedAt: new Date() },
      });
      return { amount, balance: next };
    });
  }

  /**
   * Разова нагорода за повну колекцію преміум-скінів у продажу (без прихованих): під блокуванням профілю, у тій самій
   * транзакції, що й покупка; поза добовим лімітом арени. Повторно не нараховується (premiumCollectionAt).
   * Повертає суму або 0.
   */
  private async claimPremiumCollectionInTx(
    tx: Tx,
    userId: string,
    balance: number,
  ): Promise<{ amount: number; balance: number }> {
    const reward = R.premiumCollectionReward;
    if (reward <= 0) return { amount: 0, balance };
    const profile = await tx.flockProfile.findUniqueOrThrow({
      where: { userId },
      select: { premiumCollectionAt: true },
    });
    if (profile.premiumCollectionAt) return { amount: 0, balance };
    const need = premiumCollectionIds();
    const have = await tx.flockSkinPurchase.count({
      where: { userId, skinId: { in: need } },
    });
    if (need.length === 0 || have < need.length) return { amount: 0, balance };
    const next = await this.apply(tx, userId, balance, {
      delta: reward,
      reason: RubyReason.PREMIUM_COLLECTION,
    });
    await tx.flockProfile.update({
      where: { userId },
      data: { premiumCollectionAt: new Date() },
    });
    return { amount: reward, balance: next };
  }

  /** Гравець уже володіє всією колекцією на момент виходу оновлення: нагорода при наступному вході (один раз). */
  async claimPremiumCollection(userId: string): Promise<AwardResult | null> {
    if (R.premiumCollectionReward <= 0) return null;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const r = await this.claimPremiumCollectionInTx(tx, userId, balance);
      return r.amount > 0 ? r : null;
    });
  }

  /** Покупка: перевірка балансу, списання, запис покупки й журналу - атомарно. */
  async buySkin(
    userId: string,
    skinId: number,
    currency: 'ruby' | 'emerald' = 'ruby',
  ) {
    if (!isSelectableSkin(skinId))
      throw fail(BadRequestException, 'invalid_skin');
    if (!isPaidSkin(skinId)) throw fail(BadRequestException, 'skin_free');
    // скриті скіни купити не можна (вже куплені лишаються доступними, див. canUseSkin)
    if (isHiddenSkin(skinId)) throw fail(BadRequestException, 'skin_hidden');
    // «Легендарні»: лише за смарагди, і лише коли відкрито продаж (EM.legendaryEmeraldSale); перевірка саме тут, у єдиній точці покупки
    if (isLegendarySkin(skinId)) return this.buyLegendarySkin(userId, skinId);
    // «Святкові»: на вибір гравця рубіни або смарагди; решта скінів за смарагди не продаються
    if (currency === 'emerald') {
      if (!isFestiveSkin(skinId))
        throw fail(BadRequestException, 'currency_not_supported');
      return this.buyFestiveSkinWithEmeralds(userId, skinId);
    }
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const owned = await tx.flockSkinPurchase.findUnique({
        where: { userId_skinId: { userId, skinId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = skinPriceOf(skinId);
      if (balance < price)
        throw fail(BadRequestException, 'not_enough', {
          missing: price - balance,
        });
      await tx.flockSkinPurchase.create({
        data: { userId, skinId, price },
      });
      const next = await this.apply(tx, userId, balance, {
        delta: -price,
        reason: RubyReason.SKIN_PURCHASE,
        skinId,
      });
      // особливий скін куплено самим гравцем: фіксуємо, якщо тепер зібрано всі особливі, що в продажу (нагороду забирають в «Завданнях»)
      if (isSpecialSkin(skinId)) await latchSpecialsInTx(tx, userId);
      // купили останній преміум-скін колекції: нагорода в тій самій транзакції
      const bonus = isPremiumSkin(skinId)
        ? await this.claimPremiumCollectionInTx(tx, userId, next)
        : { amount: 0, balance: next };
      return {
        rubies: bonus.balance,
        skinId,
        ...(bonus.amount > 0 ? { premiumCollection: bonus.amount } : {}),
      };
    });
  }

  /** «Святковий» скін за смарагди (festive.emeraldPrice): баланс, списання, запис покупки й журналу - в одній транзакції (як у легендарних, без прапора продажу). */
  private async buyFestiveSkinWithEmeralds(userId: string, skinId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const balance = await this.emeraldBalance(tx, userId);
      const owned = await tx.flockSkinPurchase.findUnique({
        where: { userId_skinId: { userId, skinId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = FLOCK_CONFIG.festive.emeraldPrice;
      if (balance < price)
        throw fail(BadRequestException, 'not_enough', {
          missing: price - balance,
        });
      await tx.flockSkinPurchase.create({ data: { userId, skinId, price } });
      const next = await this.applyEmerald(tx, userId, balance, {
        delta: -price,
        reason: EmeraldReason.SKIN_PURCHASE_EMERALD,
        skinId,
      });
      return { emeralds: next, skinId };
    });
  }

  /** «Легендарний» скін за смарагди: прапор продажу, баланс, списання, запис покупки й журналу - в одній транзакції. */
  private async buyLegendarySkin(userId: string, skinId: number) {
    if (!EM.legendaryEmeraldSale)
      throw fail(BadRequestException, 'skin_not_for_sale');
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const balance = await this.emeraldBalance(tx, userId);
      const owned = await tx.flockSkinPurchase.findUnique({
        where: { userId_skinId: { userId, skinId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = EM.legendaryEmeraldPrice;
      if (balance < price)
        throw fail(BadRequestException, 'not_enough', {
          missing: price - balance,
        });
      await tx.flockSkinPurchase.create({ data: { userId, skinId, price } });
      const next = await this.applyEmerald(tx, userId, balance, {
        delta: -price,
        reason: EmeraldReason.SKIN_PURCHASE_EMERALD,
        skinId,
      });
      return { emeralds: next, skinId };
    });
  }

  /** Покупка артефакта: перевірка балансу, списання, запис покупки й журналу - атомарно (як у скінів). */
  async buyArtifact(userId: string, artifactId: number) {
    if (!isArtifactId(artifactId))
      throw fail(BadRequestException, 'invalid_artifact');
    // «Щит» - лише за смарагди; решта артефактів - за рубіни
    if (artifactId === ARTIFACT.shield) return this.buyShield(userId);
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const owned = await tx.flockArtifactPurchase.findUnique({
        where: { userId_artifactId: { userId, artifactId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = artifactPriceOf(artifactId);
      if (balance < price)
        throw fail(BadRequestException, 'not_enough', {
          missing: price - balance,
        });
      await tx.flockArtifactPurchase.create({
        data: { userId, artifactId, price },
      });
      const next = await this.apply(tx, userId, balance, {
        delta: -price,
        reason: RubyReason.ARTIFACT_PURCHASE,
        artifactId,
      });
      return { rubies: next, artifactId };
    });
  }

  private async buyShield(userId: string) {
    const artifactId = ARTIFACT.shield;
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const balance = await this.emeraldBalance(tx, userId);
      const owned = await tx.flockArtifactPurchase.findUnique({
        where: { userId_artifactId: { userId, artifactId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = FLOCK_CONFIG.artifacts.shieldEmeraldPrice;
      if (balance < price)
        throw fail(BadRequestException, 'not_enough', {
          missing: price - balance,
        });
      await tx.flockArtifactPurchase.create({
        data: { userId, artifactId, price },
      });
      const next = await this.applyEmerald(tx, userId, balance, {
        delta: -price,
        reason: EmeraldReason.ARTIFACT_PURCHASE_EMERALD,
        artifactId,
      });
      return { emeralds: next, artifactId };
    });
  }

  /** Адмін: видати артефакт безкоштовно (запис у журналі з delta 0, щоб лишився слід). */
  /** Адмін: видати скін безкоштовно (рубіни не списуються); єдиний шлях отримати «Легендарний» скін, поки продаж закрито. */
  async adminGrantSkin(actorId: string, userId: string, skinId: number) {
    if (!isSelectableSkin(skinId) || !isPaidSkin(skinId))
      throw fail(BadRequestException, 'invalid_skin');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw fail(NotFoundException, 'user_not_found');
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const owned = await tx.flockSkinPurchase.findUnique({
        where: { userId_skinId: { userId, skinId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      await tx.flockSkinPurchase.create({
        data: { userId, skinId, price: 0 },
      });
      await this.apply(tx, userId, balance, {
        delta: 0,
        reason: RubyReason.SKIN_PURCHASE,
        skinId,
        note: 'admin grant',
        actorId,
      });
      return { skinId };
    });
  }

  async adminGrantArtifact(
    actorId: string,
    userId: string,
    artifactId: number,
  ) {
    if (!isArtifactId(artifactId))
      throw fail(BadRequestException, 'invalid_artifact');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw fail(NotFoundException, 'user_not_found');
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const owned = await tx.flockArtifactPurchase.findUnique({
        where: { userId_artifactId: { userId, artifactId } },
      });
      if (owned) throw fail(ConflictException, 'already_owned');
      await tx.flockArtifactPurchase.create({
        data: { userId, artifactId, price: 0 },
      });
      await this.apply(tx, userId, balance, {
        delta: 0,
        reason: RubyReason.ARTIFACT_PURCHASE,
        artifactId,
        note: 'admin grant',
        actorId,
      });
      return { artifactId };
    });
  }

  /** Адмін: нарахувати або списати (delta ≠ 0), причина обов'язкова, баланс не йде нижче нуля. */
  async adminAdjust(
    actorId: string,
    userId: string,
    delta: number,
    note: string,
  ) {
    const reason = typeof note === 'string' ? note.trim() : '';
    if (!reason) throw fail(BadRequestException, 'reason_required');
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1_000_000)
      throw fail(BadRequestException, 'invalid_amount');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw fail(NotFoundException, 'user_not_found');
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      if (balance + delta < 0)
        throw fail(BadRequestException, 'insufficient_balance', { balance });
      const next = await this.apply(tx, userId, balance, {
        delta,
        reason: RubyReason.ADMIN_ADJUST,
        note: reason.slice(0, 300),
        actorId,
      });
      return { rubies: next };
    });
  }

  /** Адмін: нарахувати або списати смарагди (delta ≠ 0), причина обов'язкова, баланс між 0 і стелею, запис у журналі EmeraldTransaction. */
  async adminAdjustEmeralds(
    actorId: string,
    userId: string,
    delta: number,
    note: string,
  ) {
    const reason = typeof note === 'string' ? note.trim() : '';
    if (!reason) throw fail(BadRequestException, 'reason_required');
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1_000_000)
      throw fail(BadRequestException, 'invalid_amount');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw fail(NotFoundException, 'user_not_found');
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const balance = await this.emeraldBalance(tx, userId);
      if (balance + delta < 0)
        throw fail(BadRequestException, 'insufficient_balance', { balance });
      if (balance + delta > EM.cap)
        throw fail(BadRequestException, 'emerald_cap', {
          balance,
          cap: EM.cap,
        });
      const next = await this.applyEmerald(tx, userId, balance, {
        delta,
        reason: EmeraldReason.ADMIN_ADJUST,
        note: reason.slice(0, 300),
        actorId,
      });
      return { emeralds: next };
    });
  }

  /**
   * Нагорода за промокод усередині чужої транзакції: профіль блокується, баланс і журнал оновлюються разом з активацією коду,
   * тож нагорода й факт активації або є обидва, або немає жодного.
   */
  async grantPromoInTx(
    tx: Tx,
    userId: string,
    kind: 'rubies' | 'emeralds',
    amount: number,
    code: string,
  ): Promise<{ rubies?: number; emeralds?: number }> {
    if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000)
      throw fail(BadRequestException, 'invalid_amount');
    const note = `promo:${code}`.slice(0, 300);
    const rubies = await this.lockProfile(tx, userId);
    if (kind === 'rubies') {
      const next = await this.apply(tx, userId, rubies, {
        delta: amount,
        reason: RubyReason.ADMIN_ADJUST,
        note,
      });
      return { rubies: next };
    }
    const balance = await this.emeraldBalance(tx, userId);
    if (balance + amount > EM.cap)
      throw fail(BadRequestException, 'emerald_cap', { balance, cap: EM.cap });
    const next = await this.applyEmerald(tx, userId, balance, {
      delta: amount,
      reason: EmeraldReason.ADMIN_ADJUST,
      note,
    });
    return { emeralds: next };
  }

  /**
   * Перемога над тигром («Арена»): одна транзакція з унікальним ключем (winId, userId), тож повторний розрахунок нічого не нараховує вдруге.
   * Засчитується не більше dailyWinLimit на добу за Києвом. Нагороди: рубіни (ARENA_COLISEUM, у межах dailyEarnCap), смарагд
   * (не більше emeraldDailyLimit на добу, у межах стелі), лічильник перемог і кожна winsPerSkin-та перемога - скін другого ряду
   * «Легендарних» (запис покупки з ціною 0) або, коли всі вже є, смарагди/рубіни.
   */
  async settleColiseumWin(
    userId: string,
    winId: string,
    now = new Date(),
    rng: () => number = Math.random,
  ): Promise<ColiseumWinResult> {
    const K = FLOCK_CONFIG.coliseum;
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockProfile(tx, userId);
      const profile = await tx.flockProfile.findUniqueOrThrow({
        where: { userId },
        select: { coliseumWins: true },
      });
      const done = await tx.flockColiseumWin.findUnique({
        where: { winId_userId: { winId, userId } },
      });
      if (done) {
        return {
          counted: done.counted,
          ...(done.counted ? {} : { reason: 'daily' as const }),
          rubies: done.rubies,
          emeralds: done.emeralds,
          ...(done.skinId ? { skinId: done.skinId } : {}),
          ...coliseumProgress(profile.coliseumWins),
          duplicate: true,
        };
      }
      const since = dayStartInZone(now, R.dailyTimeZone);
      const countedToday = await tx.flockColiseumWin.count({
        where: { userId, counted: true, createdAt: { gte: since } },
      });
      if (countedToday >= K.reward.dailyWinLimit) {
        await tx.flockColiseumWin.create({
          data: { winId, userId, counted: false },
        });
        return {
          counted: false,
          reason: 'daily' as const,
          rubies: 0,
          emeralds: 0,
          ...coliseumProgress(profile.coliseumWins),
        };
      }
      let bal = balance;
      // рубіни: у межах спільного добового потолка
      const capLeft = await this.earnCapLeft(tx, userId, now);
      const rubies = Math.max(
        0,
        Math.min(K.reward.rubies + K.reward.tigerBonusRubies, capLeft),
      );
      if (rubies > 0)
        bal = await this.apply(tx, userId, bal, {
          delta: rubies,
          reason: RubyReason.ARENA_COLISEUM,
          note: winId,
        });
      // смарагд: за кожну засчитану перемогу emeraldPerWin, не більше emeraldDailyLimit на добу, у межах стелі накопичення
      let emeralds = 0;
      if (K.reward.emeraldDropEnabled) {
        const dropsToday = await tx.flockColiseumWin.count({
          where: { userId, emeralds: { gt: 0 }, createdAt: { gte: since } },
        });
        if (dropsToday < K.reward.emeraldDailyLimit) {
          const r = await this.grantEmeraldsInTx(
            tx,
            userId,
            K.reward.emeraldPerWin,
            EmeraldReason.ARENA_TIGER_DROP,
            winId,
          );
          emeralds = r.amount;
        }
      }
      const wins = profile.coliseumWins + 1;
      await tx.flockProfile.update({
        where: { userId },
        data: { coliseumWins: wins },
      });
      // кожна winsPerSkin-та перемога: скін (або запасна нагорода)
      let skinId: number | undefined;
      let fallback: { emeralds?: number; rubies?: number } | undefined;
      if (wins % K.skins.winsPerSkin === 0) {
        const owned = new Set(
          (
            await tx.flockSkinPurchase.findMany({
              where: { userId, skinId: { in: [...K.skins.ids] } },
              select: { skinId: true },
            })
          ).map((r) => r.skinId),
        );
        const left = K.skins.ids.filter((id) => !owned.has(id));
        if (left.length > 0) {
          skinId = left[Math.floor(rng() * left.length)];
          await tx.flockSkinPurchase.create({
            data: { userId, skinId, price: 0 },
          });
          bal = await this.apply(tx, userId, bal, {
            delta: 0,
            reason: RubyReason.ARENA_COLISEUM_SKIN,
            skinId,
            note: winId,
          });
        } else {
          // запасні смарагди вимкнено (смарагди лише з досягнень): одразу рубіни
          const e = K.skins.fallbackEmeraldsEnabled
            ? await this.grantEmeraldsInTx(
                tx,
                userId,
                K.skins.fallbackEmeralds,
                EmeraldReason.ARENA_COLISEUM_SKIN_FALLBACK,
                winId,
              )
            : { amount: 0, balance: bal };
          if (e.amount > 0) {
            fallback = { emeralds: e.amount };
            emeralds += e.amount;
          } else {
            const left2 = await this.earnCapLeft(tx, userId, now);
            const give = Math.max(0, Math.min(K.skins.fallbackRubies, left2));
            if (give > 0) {
              bal = await this.apply(tx, userId, bal, {
                delta: give,
                reason: RubyReason.ARENA_COLISEUM_SKIN,
                note: winId,
              });
              fallback = { rubies: give };
            }
          }
        }
      }
      const totalRubies = rubies + (fallback?.rubies ?? 0);
      await tx.flockColiseumWin.create({
        data: {
          winId,
          userId,
          counted: true,
          rubies: totalRubies,
          emeralds,
          skinId: skinId ?? null,
        },
      });
      return {
        counted: true,
        rubies: totalRubies,
        emeralds,
        balance: bal,
        ...(skinId ? { skinId } : {}),
        ...(fallback ? { fallback } : {}),
        ...coliseumProgress(wins),
      };
    });
  }

  /** Прогрес лічильника «Арени» (для картки тих, кому нагорода не належить). */
  async coliseumProgressOf(userId: string) {
    const p = await this.prisma.flockProfile.findUnique({
      where: { userId },
      select: { coliseumWins: true },
    });
    return coliseumProgress(p?.coliseumWins ?? 0);
  }

  /** Адмін: скоригувати лічильник перемог над тигром (з причиною, запис у журналі); виданих скінів це не змінює. */
  async adminAdjustColiseumWins(
    actorId: string,
    userId: string,
    delta: number,
    note: string,
  ) {
    const reason = typeof note === 'string' ? note.trim() : '';
    if (!reason) throw fail(BadRequestException, 'reason_required');
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000)
      throw fail(BadRequestException, 'invalid_amount');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw fail(NotFoundException, 'user_not_found');
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const p = await tx.flockProfile.findUniqueOrThrow({
        where: { userId },
        select: { coliseumWins: true },
      });
      const wins = Math.max(0, p.coliseumWins + delta);
      await tx.flockProfile.update({
        where: { userId },
        data: { coliseumWins: wins },
      });
      await tx.flockColiseumLog.create({
        data: {
          userId,
          delta: wins - p.coliseumWins,
          winsAfter: wins,
          note: reason.slice(0, 300),
          actorId,
        },
      });
      return coliseumProgress(wins);
    });
  }

  async adminOverview(userId: string) {
    const [me, transactions, emeraldTransactions] = await Promise.all([
      this.getMe(userId),
      this.prisma.rubyTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.emeraldTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    return { ...me, transactions, emeraldTransactions };
  }

  /** Статистика після смерті: пише сервер за власними даними арени. */
  async recordRun(
    userId: string,
    run: { maxMass: number; kills: number; topMs: number },
  ) {
    const mass = Math.max(0, Math.round(run.maxMass));
    const kills = Math.max(0, run.kills);
    const topMs = BigInt(Math.max(0, Math.round(run.topMs)));
    // Один атомарний запит замість транзакції з блокуванням (було ~6 звернень до БД на кожну смерть): рубіни не чіпаємо.
    await this.prisma.$executeRaw`
      INSERT INTO "FlockProfile" ("userId", "bestMass", "eaten", "topMs", "games")
      VALUES (${userId}, ${mass}, ${kills}, ${topMs}, 1)
      ON CONFLICT ("userId") DO UPDATE SET
        "bestMass" = GREATEST("FlockProfile"."bestMass", EXCLUDED."bestMass"),
        "eaten" = "FlockProfile"."eaten" + EXCLUDED."eaten",
        "topMs" = "FlockProfile"."topMs" + EXCLUDED."topMs",
        "games" = "FlockProfile"."games" + 1`;
  }

  /** Разовий перенос статистики з localStorage: повторні виклики ігноруються, значення обмежені. */
  async importStats(userId: string, input: Partial<FlockStatsDto>) {
    const n = (v: unknown, max: number) =>
      typeof v === 'number' && Number.isFinite(v) && v > 0
        ? Math.min(max, Math.floor(v))
        : 0;
    const add = {
      bestMass: n(input.bestMass, 1_000_000),
      eaten: n(input.eaten, 1_000_000),
      topMs: n(input.topMs, 1e10),
      games: n(input.games, 1_000_000),
    };
    return this.prisma.$transaction(async (tx) => {
      await this.lockProfile(tx, userId);
      const p = await tx.flockProfile.findUniqueOrThrow({ where: { userId } });
      if (p.statsImportedAt) return { imported: false, stats: toStats(p) };
      const updated = await tx.flockProfile.update({
        where: { userId },
        data: {
          bestMass: Math.max(p.bestMass, add.bestMass),
          eaten: p.eaten + add.eaten,
          topMs: p.topMs + BigInt(add.topMs),
          games: p.games + add.games,
          statsImportedAt: new Date(),
        },
      });
      return { imported: true, stats: toStats(updated) };
    });
  }

  /** Надіти (1..7) або зняти (0) артефакт: лише куплений, зберігається в профілі (усі пристрої). */
  async setSelectedArtifact(userId: string, artifact: number) {
    if (!(await this.canUseArtifact(userId, artifact)))
      throw fail(BadRequestException, 'invalid_artifact');
    await this.prisma.flockProfile.upsert({
      where: { userId },
      create: { userId, selectedArtifact: artifact },
      update: { selectedArtifact: artifact },
    });
  }

  /** Обраний скін профілю (для старого клієнта без поля skin у вході); недоступний або чужий - 0. */
  async selectedSkinOf(userId: string): Promise<number> {
    const sel = await this.storedSkinOf(userId);
    return (await this.canUseSkin(userId, sel)) ? sel : 0;
  }

  /** Право на сохранённый облик проверяется по правилам конкретной игры. */
  async storedSkinOf(userId: string): Promise<number> {
    const profile = await this.prisma.flockProfile.findUnique({
      where: { userId },
      select: { selectedSkin: true },
    });
    return profile?.selectedSkin ?? 0;
  }

  /** Запам'ятати скін, з яким гравець успішно зайшов на арену (перевірка доступності вже пройшла); пише лише при зміні. */
  async rememberSelectedSkin(userId: string, skin: number) {
    const profile = await this.prisma.flockProfile.findUnique({
      where: { userId },
      select: { selectedSkin: true },
    });
    if (profile?.selectedSkin === skin) return;
    await this.prisma.flockProfile.upsert({
      where: { userId },
      create: { userId, selectedSkin: skin },
      update: { selectedSkin: skin },
    });
  }

  async setSelectedSkin(userId: string, skin: number) {
    if (!(await this.canUseSkin(userId, skin)))
      throw fail(BadRequestException, 'invalid_skin');
    await this.prisma.flockProfile.upsert({
      where: { userId },
      create: { userId, selectedSkin: skin },
      update: { selectedSkin: skin },
    });
  }
}

/** Результат розрахунку перемоги над тигром для картки гравця. */
export interface ColiseumWinResult {
  counted: boolean;
  reason?: 'daily';
  rubies: number;
  emeralds: number;
  balance?: number;
  skinId?: number;
  fallback?: { emeralds?: number; rubies?: number };
  duplicate?: boolean;
  wins: number;
  perSkin: number;
  toSkin: number;
}

/** Лічильник «Арени»: усього перемог і прогрес до наступного скіна (N з winsPerSkin). */
export function coliseumProgress(wins: number) {
  const per = FLOCK_CONFIG.coliseum.skins.winsPerSkin;
  return { wins, perSkin: per, toSkin: wins % per };
}

function toStats(
  p: { bestMass: number; eaten: number; topMs: bigint; games: number } | null,
): FlockStatsDto {
  return {
    bestMass: p?.bestMass ?? 0,
    eaten: p?.eaten ?? 0,
    topMs: Number(p?.topMs ?? 0),
    games: p?.games ?? 0,
  };
}
