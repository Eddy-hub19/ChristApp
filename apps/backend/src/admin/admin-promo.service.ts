import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaService } from 'src/prisma/prisma.service';

export const PROMO_REWARDS = ['rubies', 'emeralds'] as const;
export type PromoReward = (typeof PROMO_REWARDS)[number];
const CODE_RE = /^[A-Z0-9_-]{3,32}$/;
const MAX_AMOUNT = 10_000;

export type PromoInput = { code?: unknown; rewardType?: unknown; amount?: unknown; maxUses?: unknown; expiresAt?: unknown; active?: unknown; note?: unknown };

/** Нормализация и проверка входа: возвращает только допустимые поля (частичный набор для PATCH). */
export function parsePromoInput(body: PromoInput, partial: boolean) {
  const out: { code?: string; rewardType?: PromoReward; amount?: number; maxUses?: number | null; expiresAt?: Date | null; active?: boolean; note?: string | null } = {};
  if (!partial || body.code !== undefined) {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!CODE_RE.test(code)) throw new BadRequestException('invalid_code');
    out.code = code;
  }
  if (!partial || body.rewardType !== undefined) {
    if (!PROMO_REWARDS.includes(body.rewardType as PromoReward)) throw new BadRequestException('invalid_reward_type');
    out.rewardType = body.rewardType as PromoReward;
  }
  if (!partial || body.amount !== undefined) {
    if (!Number.isInteger(body.amount) || (body.amount as number) < 1 || (body.amount as number) > MAX_AMOUNT) throw new BadRequestException('invalid_amount');
    out.amount = body.amount as number;
  }
  if (body.maxUses !== undefined) {
    if (body.maxUses === null) out.maxUses = null;
    else if (Number.isInteger(body.maxUses) && (body.maxUses as number) >= 1 && (body.maxUses as number) <= 1_000_000) out.maxUses = body.maxUses as number;
    else throw new BadRequestException('invalid_max_uses');
  }
  if (body.expiresAt !== undefined) {
    if (body.expiresAt === null || body.expiresAt === '') out.expiresAt = null;
    else {
      const d = new Date(String(body.expiresAt));
      if (Number.isNaN(d.getTime())) throw new BadRequestException('invalid_expires');
      out.expiresAt = d;
    }
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') throw new BadRequestException('invalid_active');
    out.active = body.active;
  }
  if (body.note !== undefined) {
    if (body.note === null || body.note === '') out.note = null;
    else if (typeof body.note === 'string' && body.note.length <= 200) out.note = body.note.trim();
    else throw new BadRequestException('invalid_note');
  }
  return out;
}

export type PromoStatus = 'active' | 'inactive' | 'expired' | 'exhausted';

export function promoStatus(p: { active: boolean; expiresAt: Date | null; maxUses: number | null; uses: number }, now = Date.now()): PromoStatus {
  if (!p.active) return 'inactive';
  if (p.expiresAt && p.expiresAt.getTime() <= now) return 'expired';
  if (p.maxUses !== null && p.uses >= p.maxUses) return 'exhausted';
  return 'active';
}

@Injectable()
export class AdminPromoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
  ) {}

  async list(q: { search?: string; status?: string; page: number; pageSize: number }) {
    const where: Prisma.PromoCodeWhereInput = {};
    if (q.search) where.code = { contains: q.search.toUpperCase() };
    const now = new Date();
    if (q.status === 'inactive') where.active = false;
    if (q.status === 'active') Object.assign(where, { active: true, AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }] });
    if (q.status === 'expired') Object.assign(where, { active: true, expiresAt: { lte: now } });
    const [total, rows] = await Promise.all([
      this.prisma.promoCode.count({ where }),
      this.prisma.promoCode.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    let items = rows.map((r) => ({ ...r, status: promoStatus(r) }));
    if (q.status === 'exhausted') items = items.filter((i) => i.status === 'exhausted');
    return { total, page: q.page, pageSize: q.pageSize, items };
  }

  async create(actorId: string, body: PromoInput) {
    const data = parsePromoInput(body, false);
    try {
      return await this.prisma.promoCode.create({ data: { ...(data as Required<Pick<typeof data, 'code' | 'rewardType' | 'amount'>>), maxUses: data.maxUses ?? null, expiresAt: data.expiresAt ?? null, active: data.active ?? true, note: data.note ?? null, createdById: actorId } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('code_exists');
      throw e;
    }
  }

  /** Награду/тип/код у уже использованного кода менять нельзя: иначе игроки получили бы разное за один код. */
  async update(id: string, body: PromoInput) {
    const data = parsePromoInput({ ...body, code: undefined, rewardType: undefined, amount: undefined }, true);
    const res = await this.prisma.promoCode.updateMany({ where: { id }, data });
    if (res.count === 0) throw new NotFoundException('promo_not_found');
    return this.prisma.promoCode.findUnique({ where: { id } });
  }

  async remove(id: string) {
    const used = await this.prisma.promoRedemption.count({ where: { promoId: id } });
    if (used > 0) throw new ConflictException('promo_used');
    const res = await this.prisma.promoCode.deleteMany({ where: { id } });
    if (res.count === 0) throw new NotFoundException('promo_not_found');
    return { id, deleted: true };
  }

  /**
   * Активация кода игроком. Повторная выдача невозможна: строка (promoId, userId) уникальна, счётчик растёт условным UPDATE
   * (лимит проверяется в БД, не в коде). Если начисление не прошло, активация откатывается.
   */
  async redeem(userId: string, rawCode: unknown) {
    const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
    if (!CODE_RE.test(code)) throw new BadRequestException('invalid_code');
    const promo = await this.prisma.promoCode.findUnique({ where: { code } });
    if (!promo || promoStatus(promo) !== 'active') throw new NotFoundException('promo_unavailable');
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.promoRedemption.create({ data: { promoId: promo.id, userId } });
        const n = await tx.$executeRaw`UPDATE "PromoCode" SET "uses" = "uses" + 1 WHERE "id" = ${promo.id} AND "active" = true AND ("maxUses" IS NULL OR "uses" < "maxUses") AND ("expiresAt" IS NULL OR "expiresAt" > now())`;
        if (n === 0) throw new HttpException('promo_unavailable', HttpStatus.GONE);
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('promo_already_used');
      throw e;
    }
    try {
      const note = `promo:${promo.code}`;
      if (promo.rewardType === 'rubies') await this.rubies.adminAdjust(promo.createdById, userId, promo.amount, note);
      else await this.rubies.adminAdjustEmeralds(promo.createdById, userId, promo.amount, note);
    } catch (e) {
      await this.prisma.$transaction([
        this.prisma.promoRedemption.deleteMany({ where: { promoId: promo.id, userId } }),
        this.prisma.$executeRaw`UPDATE "PromoCode" SET "uses" = GREATEST("uses" - 1, 0) WHERE "id" = ${promo.id}`,
      ]);
      throw e;
    }
    return { rewardType: promo.rewardType, amount: promo.amount };
  }
}
