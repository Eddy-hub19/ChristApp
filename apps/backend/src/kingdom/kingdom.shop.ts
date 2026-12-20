import { BadRequestException, Injectable } from '@nestjs/common';
import { SECRET } from './kingdom.config';
import { EmeraldReason } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { NUM_SKINS, isLobbyHiddenSkin, isPaidSkin, isSelectableSkin, skinPriceOf } from 'src/flock/flock.config';

/** Цены и параметры улучшений магазина королевства. */
export const SHOP = {
  /** Прирост скорости по уровням 0..3 (множитель к базовой) и цена перехода на уровень (рубины). */
  speedMul: [1, 1.06, 1.12, 1.18] as readonly number[],
  speedPrice: [0, 40, 90, 160] as readonly number[],
  /** Телосложение: 0 обычная, 1 стройная, 2 крепкая. Чисто внешний вид. */
  bodies: [0, 1, 2] as readonly number[],
  bodyPrice: [0, 30, 30] as readonly number[],
  wingsPrice: 10,
} as const;

/** VIP-скины королевства вне нумерации «Отары». Порядок совпадает с коллекциями в kingdomCostumes.ts. */
export const VIP_SKINS: readonly number[] = [101, 103, 104, 105, 106, 107, 100, 108, 102];
export const isVipSkin = (id: number) => VIP_SKINS.includes(id);

const fail = (code: string, extra = {}) => new BadRequestException({ code, ...extra });

export interface PerkRow {
  speedLvl: number;
  body: number;
  bodies: number[];
  wingsOwned: boolean;
}

@Injectable()
export class KingdomShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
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

  async state(userId: string) {
    const [perk, vip, owned, profile] = await Promise.all([
      this.perks(userId),
      this.isVip(userId),
      this.rubies.ownedSkins(userId),
      this.prisma.flockProfile.findUnique({ where: { userId }, select: { rubies: true, emeralds: true } }),
    ]);
    const have = new Set(owned);
    const skins: { id: number; price: number; owned: boolean }[] = [];
    for (let i = 0; i < NUM_SKINS; i++) {
      if (!isSelectableSkin(i) || isLobbyHiddenSkin(i) || !isPaidSkin(i)) continue;
      const price = skinPriceOf(i);
      if (!(price > 0)) continue;
      skins.push({ id: i, price, owned: have.has(i) });
    }
    return {
      rubies: profile?.rubies ?? 0,
      emeralds: profile?.emeralds ?? 0,
      vip,
      ...perk,
      wingsPrice: SHOP.wingsPrice,
      skins,
      vipSkins: vip ? [...VIP_SKINS] : [],
    };
  }

  async buyWings(userId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Блокировка общего кошелька также сериализует повторные покупки крыльев.
      await this.rubies.lockProfileInTx(tx, userId);
      const user = await tx.user.findUnique({ where: { id: userId }, select: { isVip: true } });
      if (!user?.isVip) throw fail('locked');
      const { emeralds } = await tx.flockProfile.findUniqueOrThrow({ where: { userId }, select: { emeralds: true } });
      const perk = await tx.kingdomPerk.findUnique({ where: { userId }, select: { wingsOwned: true } });
      if (perk?.wingsOwned) return { emeralds, wingsOwned: true };

      const price = SHOP.wingsPrice;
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

  async buySpeed(userId: string) {
    const perk = await this.perks(userId);
    const next = perk.speedLvl + 1;
    if (next >= SHOP.speedMul.length) throw fail('maxed');
    const res = await this.rubies.spend(userId, SHOP.speedPrice[next], `speed:${next}`, (tx) =>
      tx.kingdomPerk.upsert({ where: { userId }, create: { userId, speedLvl: next }, update: { speedLvl: next } }),
    );
    return { rubies: res.rubies, speedLvl: next };
  }

  async buyBody(userId: string, body: number) {
    if (!SHOP.bodies.includes(body)) throw fail('invalid');
    const perk = await this.perks(userId);
    if (perk.bodies.includes(body)) throw fail('owned');
    const bodies = [...perk.bodies, body];
    const res = await this.rubies.spend(userId, SHOP.bodyPrice[body], `body:${body}`, (tx) =>
      tx.kingdomPerk.upsert({ where: { userId }, create: { userId, bodies, body }, update: { bodies, body } }),
    );
    return { rubies: res.rubies, body, bodies };
  }

  /** Выбрать уже купленное телосложение (бесплатно). */
  async selectBody(userId: string, body: number) {
    const perk = await this.perks(userId);
    if (!perk.bodies.includes(body)) throw fail('notowned');
    await this.prisma.kingdomPerk.upsert({ where: { userId }, create: { userId, body, bodies: perk.bodies }, update: { body } });
    return { body };
  }
}
