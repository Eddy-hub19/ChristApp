import { BadRequestException, Injectable } from '@nestjs/common';
import { ADVANCED_CHAPTER, SECRET } from './kingdom.config';
import { EmeraldReason } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService, kingdomDue } from 'src/flock/flock.rubies.service';
import { KingdomEconomyService } from './economy/economy';
import { KINGDOM_SKIN_PRICES } from './economy/economy.defaults';
import { WINTER_SKIN_IDS, isWinterSkin, winterPrice } from 'src/flock/flock.winter-skins';
import { CARPET, FUN_IDS, WEAR_SLOT, isFunId } from './kingdom.fun';
import { HIDDEN_SKINS, isHiddenSkin, isPremiumSkin, NUM_SKINS, isLobbyHiddenSkin, isRemovedSkin } from 'src/flock/flock.config';

/** Параметры улучшений магазина. Цены - в economy/economy.defaults.ts и панели администратора. */
export const SHOP = {
  /** Прирост скорости по уровням 0..4 (множитель к базовой). */
  speedMul: [1, 1.06, 1.12, 1.18, 1.24] as readonly number[],
  /** Уровни выше этого открываются, когда в одном из королевств игрока пройдена 30-я глава. */
  speedBaseMax: 3,
  /** Телосложение: 0 обычная, 1 стройная, 2 крепкая. Чисто внешний вид. */
  bodies: [0, 1, 2] as readonly number[],
} as const;

/** Общий с «Отарой» скин, которому в королевстве нужна отдельная разблокировка. */
export const needsUnlock = (id: number) => id in KINGDOM_SKIN_PRICES;

/** VIP-скины королевства вне нумерации «Отары». Порядок совпадает с коллекциями в kingdomCostumes.ts. */
export const VIP_SKINS: readonly number[] = [101, 103, 104, 105, 106, 107, 100, 108, 102];
export const isVipSkin = (id: number) => VIP_SKINS.includes(id);
/** Каталог магазина: только эти VIP-скины (Нефритовый лист, Сапфировая искра, Бирюзовый прилив, Алый ткач). Остальные из VIP_SKINS скрыты из каталога, но остаются выбираемыми у тех, у кого они уже есть. */
export const VIP_SHOP_SKINS: readonly number[] = [103, 104, 107, 100];

/** Коллекция «Легенды океана»: косметика только королевства за рубины (капитан, корсар, адмирал, призрачный капитан, мореплаватель, король пиратов). */
export const OCEAN_SKINS: readonly number[] = [110, 111, 112, 113, 114, 115];
export const isOceanSkin = (id: number) => OCEAN_SKINS.includes(id);

const fail = (code: string, extra = {}) => new BadRequestException({ code, ...extra });

export interface PerkRow {
  speedLvl: number;
  body: number;
  bodies: number[];
  wingsOwned: boolean;
  oceanSkins: number[];
  parrotOwned: boolean;
  unlockedSkins: number[];
  funOwned: string[];
  wear: string[];
  carpetReadyAt: number;
}

@Injectable()
export class KingdomShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
    private readonly economy: KingdomEconomyService,
  ) {}

  async isVip(userId: string): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { isVip: true } });
    return u?.isVip === true;
  }

  async perks(userId: string): Promise<PerkRow> {
    const r = await this.prisma.kingdomPerk.findUnique({ where: { userId } });
    return {
      speedLvl: r?.speedLvl ?? 0,
      body: r?.body ?? 0,
      bodies: r?.bodies?.length ? r.bodies : [0],
      wingsOwned: r?.wingsOwned === true,
      oceanSkins: r?.oceanSkins ?? [],
      parrotOwned: r?.parrotOwned === true,
      unlockedSkins: r?.unlockedSkins ?? [],
      funOwned: r?.funOwned ?? [],
      wear: r?.wear ?? [],
      carpetReadyAt: r?.carpetReadyAt?.getTime() ?? 0,
    };
  }

  async canUseWings(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isVip: true, kingdomPerk: { select: { wingsOwned: true } } },
    });
    return user?.isVip === true && user.kingdomPerk?.wingsOwned === true;
  }

  /** Алмазная овечка: награда секретной ветки, подтверждается записью разовой нагороды (покупок в «Отаре» не касается). */
  async ownsDiamondSkin(userId: string): Promise<boolean> {
    return (await this.prisma.kingdomReward.count({ where: { userId, key: SECRET.rewardKey } })) > 0;
  }

  /** Можно ли игроку выйти в королевство с таким VIP-скином. */
  async canUseVipSkin(userId: string, skin: number): Promise<boolean> {
    return isVipSkin(skin) && (await this.isVip(userId));
  }

  /** Пройдена ли 30-я глава хотя бы в одном королевстве игрока. */
  async reachedAdvanced(userId: string): Promise<boolean> {
    return (await this.prisma.kingdomRoom.count({ where: { OR: [{ ownerId: userId }, { guestId: userId }], chapter: { gte: ADVANCED_CHAPTER } } })) > 0;
  }

  async ownsOceanSkin(userId: string, skin: number): Promise<boolean> {
    return isOceanSkin(skin) && (await this.perks(userId)).oceanSkins.includes(skin);
  }

  /** Цена, которую видел игрок, должна совпасть с действующей: иначе он заплатил бы не то, что на кнопке. */
  private async priceOf(key: string, expected?: number): Promise<number> {
    const price = (await this.economy.load()).get(key);
    if (expected !== undefined && expected !== price) throw fail('price_changed');
    return price;
  }

  /** Покупка скина «Легенд океана» за рубины: повторная покупка невозможна (проверка под блокировкой профиля). */
  async buyOceanSkin(userId: string, skin: number, expected?: number) {
    if (!isOceanSkin(skin)) throw fail('invalid');
    const price = await this.priceOf(`ocean:${skin}`, expected);
    const res = await this.rubies.spend(userId, price, `ocean:${skin}`, async (tx) => {
      const row = await tx.kingdomPerk.findUnique({ where: { userId }, select: { oceanSkins: true } });
      const have = row?.oceanSkins ?? [];
      if (have.includes(skin)) throw fail('owned');
      const oceanSkins = [...have, skin];
      await tx.kingdomPerk.upsert({ where: { userId }, create: { userId, oceanSkins }, update: { oceanSkins } });
      return oceanSkins;
    });
    return { rubies: res.rubies, oceanSkins: res.result };
  }

  /** Общий с «Отарой» скин: покупка или доплата. */
  async buySkin(userId: string, skin: number, expected?: number) {
    // «Зимняя сказка»: одна цена и одна покупка на обе игры, без доплаты за королевство
    if (isWinterSkin(skin)) {
      if (isHiddenSkin(skin)) throw fail('invalid');
      if (expected !== undefined && expected !== winterPrice(skin)) throw fail('price_changed');
      return this.rubies.buySkin(userId, skin);
    }
    if (!needsUnlock(skin) || isHiddenSkin(skin)) throw fail('invalid');
    const price = (await this.economy.load()).get(`skin:${skin}`);
    return this.rubies.buyForKingdom(userId, skin, price, expected);
  }

  /** Проверка прав при выборе и при восстановлении облика из профиля. */
  async canUseSkin(userId: string, skin: number): Promise<boolean> {
    if (!Number.isInteger(skin) || skin < 0) return false;
    if (isVipSkin(skin)) return this.canUseVipSkin(userId, skin);
    if (isOceanSkin(skin)) return this.ownsOceanSkin(userId, skin);
    if (skin === SECRET.skin) return this.ownsDiamondSkin(userId);
    return skin < NUM_SKINS && !isRemovedSkin(skin) && !isLobbyHiddenSkin(skin) && (await this.canUseFlockSkin(userId, skin));
  }

  /** Временная замена недоступного облика без изменения выбора в профиле. */
  async activeSkin(userId: string, requested?: unknown): Promise<number> {
    const skin = requested === undefined ? await this.rubies.storedSkinOf(userId) : requested;
    return typeof skin === 'number' && (await this.canUseSkin(userId, skin)) ? skin : 0;
  }

  /** Можно ли играть в королевстве обычным скином «Отары» (общие платные - только разблокированные). */
  async canUseFlockSkin(userId: string, skin: number): Promise<boolean> {
    if (needsUnlock(skin)) return (await this.perks(userId)).unlockedSkins.includes(skin);
    return this.rubies.canUseSkin(userId, skin);
  }
  async state(userId: string) {
    const [perk, vip, purchases, profile, prices] = await Promise.all([
      this.perks(userId),
      this.isVip(userId),
      this.rubies.purchases(userId),
      this.prisma.flockProfile.findUnique({ where: { userId }, select: { rubies: true, emeralds: true } }),
      this.economy.load(),
    ]);
    const speedMax = (await this.reachedAdvanced(userId)) ? SHOP.speedMul.length - 1 : SHOP.speedBaseMax;
    const bought = new Map(purchases.map((p) => [p.skinId, p]));
    const unlocked = new Set(perk.unlockedSkins);
    const skins: { id: number; price: number; owned: boolean; upgrade?: boolean }[] = [];
    for (const id of Object.keys(KINGDOM_SKIN_PRICES).map(Number)) {
      const owned = unlocked.has(id);
      // снятые с продажи в витрину не попадают: они видны только владельцу
      if (isHiddenSkin(id) && !owned) continue;
      const p = bought.get(id) ?? null;
      skins.push({ id, price: owned ? 0 : kingdomDue(id, prices.get(`skin:${id}`), p), owned, ...(!owned && p ? { upgrade: true } : {}) });
    }
    for (const id of WINTER_SKIN_IDS) {
      const owned = bought.has(id);
      if (!isHiddenSkin(id) || owned) skins.push({ id, price: owned ? 0 : winterPrice(id), owned });
    }
    // снятые с продажи, уже принадлежащие игроку
    for (const id of HIDDEN_SKINS) if (!needsUnlock(id) && bought.has(id) && !isPremiumSkin(id)) skins.push({ id, price: 0, owned: true });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { unlockedSkins: _unlocked, oceanSkins, funOwned, wear, carpetReadyAt, ...own } = perk;
    return {
      rubies: profile?.rubies ?? 0,
      emeralds: profile?.emeralds ?? 0,
      vip,
      ...own,
      oceanSkins,
      wingsPrice: prices.get('wings'),
      parrotPrice: prices.get('parrot'),
      speedPrice: [0, 1, 2, 3, 4].map((n) => (n ? prices.get(`speed:${n}`) : 0)),
      bodyPrice: [0, 1, 2].map((n) => (n ? prices.get(`body:${n}`) : 0)),
      speedMax,
      ocean: OCEAN_SKINS.map((id) => ({ id, price: prices.get(`ocean:${id}`), owned: oceanSkins.includes(id) })).sort((a, b) => a.price - b.price),
      skins: skins.sort((a, b) => Number(b.owned) - Number(a.owned) || a.price - b.price || a.id - b.id),
      vipSkins: vip ? [...VIP_SHOP_SKINS] : [],
      fun: FUN_IDS.map((id) => ({ id, price: prices.get(`fun:${id}`), owned: funOwned.includes(id) })),
      wear,
      carpet: { premium: vip, readyIn: Math.max(0, carpetReadyAt - Date.now()), flyMs: CARPET.durationMs, cooldownMs: CARPET.cooldownMs },
    };
  }

  /** Аксессуар или развлечение: один раз на аккаунт, повторное нажатие не списывает (проверка под блокировкой профиля). */
  async buyFun(userId: string, id: unknown, expected?: number) {
    if (!isFunId(id)) throw fail('invalid');
    const res = await this.rubies.spend(userId, await this.priceOf(`fun:${id}`, expected), `fun:${id}`, async (tx) => {
      const row = await tx.kingdomPerk.findUnique({ where: { userId }, select: { funOwned: true, wear: true } });
      const have = row?.funOwned ?? [];
      if (have.includes(id)) throw fail('owned');
      const funOwned = [...have, id];
      // купленная вещь сразу надевается вместо той, что занимала её слот
      const slot = WEAR_SLOT[id];
      const wear = slot ? [...(row?.wear ?? []).filter((x) => !isFunId(x) || WEAR_SLOT[x] !== slot), id] : (row?.wear ?? []);
      await tx.kingdomPerk.upsert({ where: { userId }, create: { userId, funOwned, wear }, update: { funOwned, wear } });
      return { funOwned, wear };
    });
    return { rubies: res.rubies, ...res.result };
  }

  /** Что надето: только купленное и не больше одной вещи на слот. */
  async setWear(userId: string, ids: unknown) {
    if (!Array.isArray(ids) || ids.length > FUN_IDS.length) throw fail('invalid');
    const { funOwned } = await this.perks(userId);
    const bySlot = new Map<string, string>();
    for (const id of ids) {
      if (!isFunId(id) || !WEAR_SLOT[id] || !funOwned.includes(id)) throw fail('notowned');
      bySlot.set(WEAR_SLOT[id]!, id);
    }
    const wear = [...bySlot.values()];
    await this.prisma.kingdomPerk.upsert({ where: { userId }, create: { userId, wear }, update: { wear } });
    return { wear };
  }

  /** Морской попугай: за рубины, один раз на аккаунт. */
  async buyParrot(userId: string, expected?: number) {
    return this.rubies.spend(userId, await this.priceOf('parrot', expected), 'parrot', async (tx) => {
      const perk = await tx.kingdomPerk.findUnique({ where: { userId }, select: { parrotOwned: true } });
      if (perk?.parrotOwned) throw fail('owned');
      await tx.kingdomPerk.upsert({ where: { userId }, create: { userId, parrotOwned: true }, update: { parrotOwned: true } });
    });
  }

  async buyWings(userId: string, expected?: number) {
    const price = (await this.economy.load()).get('wings');
    return this.prisma.$transaction(async (tx) => {
      // Блокировка общего кошелька также сериализует повторные покупки крыльев.
      await this.rubies.lockProfileInTx(tx, userId);
      const user = await tx.user.findUnique({ where: { id: userId }, select: { isVip: true } });
      if (!user?.isVip) throw fail('locked');
      const { emeralds } = await tx.flockProfile.findUniqueOrThrow({ where: { userId }, select: { emeralds: true } });
      const perk = await tx.kingdomPerk.findUnique({ where: { userId }, select: { wingsOwned: true } });
      if (perk?.wingsOwned) return { emeralds, wingsOwned: true };

      if (expected !== undefined && expected !== price) throw fail('price_changed');
      if (emeralds < price) throw fail('not_enough_emeralds');
      const next = emeralds - price;
      await tx.kingdomPerk.upsert({
        where: { userId },
        create: { userId, wingsOwned: true },
        update: { wingsOwned: true },
      });
      await tx.flockProfile.update({ where: { userId }, data: { emeralds: next } });
      await tx.emeraldTransaction.create({
        data: { userId, delta: -price, balanceAfter: next, reason: EmeraldReason.KINGDOM_WINGS_PURCHASE },
      });
      return { emeralds: next, wingsOwned: true };
    });
  }

  async buySpeed(userId: string, expected?: number) {
    const perk = await this.perks(userId);
    const next = perk.speedLvl + 1;
    if (next >= SHOP.speedMul.length) throw fail('maxed');
    if (next > SHOP.speedBaseMax && !(await this.reachedAdvanced(userId))) throw fail('locked');
    const res = await this.rubies.spend(userId, await this.priceOf(`speed:${next}`, expected), `speed:${next}`, async (tx) => {
      // повторная проверка уже под блокировкой: два одновременных нажатия не спишут дважды
      const row = await tx.kingdomPerk.findUnique({ where: { userId }, select: { speedLvl: true } });
      if ((row?.speedLvl ?? 0) !== next - 1) throw fail('owned');
      return tx.kingdomPerk.upsert({ where: { userId }, create: { userId, speedLvl: next }, update: { speedLvl: next } });
    });
    return { rubies: res.rubies, speedLvl: next };
  }

  async buyBody(userId: string, body: number, expected?: number) {
    if (!SHOP.bodies.includes(body) || body === 0) throw fail('invalid');
    const res = await this.rubies.spend(userId, await this.priceOf(`body:${body}`, expected), `body:${body}`, async (tx) => {
      const row = await tx.kingdomPerk.findUnique({ where: { userId }, select: { bodies: true } });
      const have = row?.bodies?.length ? row.bodies : [0];
      if (have.includes(body)) throw fail('owned');
      const bodies = [...have, body];
      await tx.kingdomPerk.upsert({ where: { userId }, create: { userId, bodies, body }, update: { bodies, body } });
      return bodies;
    });
    return { rubies: res.rubies, body, bodies: res.result };
  }

  /** Выбрать уже купленное телосложение (бесплатно). */
  async selectBody(userId: string, body: number) {
    const perk = await this.perks(userId);
    if (!perk.bodies.includes(body)) throw fail('notowned');
    await this.prisma.kingdomPerk.upsert({ where: { userId }, create: { userId, body, bodies: perk.bodies }, update: { body } });
    return { body };
  }
}
