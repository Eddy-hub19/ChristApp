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

/** Почему код сейчас нельзя активировать: отдельный код ошибки на каждую причину (интерфейс показывает своё сообщение). */
export function unavailableReason(p: { active: boolean; expiresAt: Date | null; maxUses: number | null; uses: number }, now = Date.now()): 'promo_inactive' | 'promo_expired' | 'promo_exhausted' {
  const st = promoStatus(p, now);
  return st === 'expired' ? 'promo_expired' : st === 'exhausted' ? 'promo_exhausted' : 'promo_inactive';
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
    return { total, page: q.page, pageSize: q.pageSize, items, totals: await this.totals() };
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

  /** Кто и когда активировал код (новые сверху), с постраничной выдачей. */
  async redemptions(promoId: string, page: number, pageSize: number) {
    const promo = await this.prisma.promoCode.findUnique({ where: { id: promoId }, select: { id: true, code: true, rewardType: true, amount: true, uses: true } });
    if (!promo) throw new NotFoundException('promo_not_found');
    const [total, rows] = await Promise.all([
      this.prisma.promoRedemption.count({ where: { promoId } }),
      this.prisma.promoRedemption.findMany({ where: { promoId }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    const users = await this.prisma.user.findMany({ where: { id: { in: rows.map((r) => r.userId) } }, select: { id: true, nickname: true, username: true, avatarUrl: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    return {
      promo: { code: promo.code, rewardType: promo.rewardType, amount: promo.amount, uses: promo.uses },
      total,
      page,
      pageSize,
      items: rows.map((r) => {
        const u = byId.get(r.userId);
        return { userId: r.userId, name: u?.nickname || u?.username || null, handle: u?.username ?? null, avatarUrl: u?.avatarUrl ?? null, at: r.createdAt };
      }),
    };
  }

  /** Итоги по всем кодам: сколько активаций и сколько наград выдано суммарно (счётчик uses растёт только вместе с выдачей). */
  async totals() {
    const rows = await this.prisma.$queryRaw<{ rewardType: string; codes: bigint; activations: bigint; issued: bigint }[]>`
      SELECT "rewardType", count(*) AS codes, COALESCE(sum("uses"), 0) AS activations, COALESCE(sum("uses" * "amount"), 0) AS issued FROM "PromoCode" GROUP BY "rewardType"`;
    const out = { codes: 0, activations: 0, rubies: 0, emeralds: 0 };
    for (const r of rows) {
      out.codes += Number(r.codes);
      out.activations += Number(r.activations);
      if (r.rewardType === 'rubies') out.rubies = Number(r.issued);
      if (r.rewardType === 'emeralds') out.emeralds = Number(r.issued);
    }
    return out;
  }

  /**
   * Активация кода игроком - одна транзакция: запись об активации (уникальна по паре «код, игрок»), условное увеличение счётчика
   * (лимит, срок и флаг проверяются самой базой в одном UPDATE) и начисление награды. Любой сбой откатывает всё целиком,
   * поэтому награду нельзя получить дважды ни повторным, ни параллельным запросом, а лимит нельзя превысить.
   */
  async redeem(userId: string, rawCode: unknown) {
    const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
    if (!CODE_RE.test(code)) throw new BadRequestException('promo_not_found');
    const promo = await this.prisma.promoCode.findUnique({ where: { code } });
    if (!promo) throw new NotFoundException('promo_not_found');
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.promoRedemption.create({ data: { promoId: promo.id, userId } });
        const n = await tx.$executeRaw`UPDATE "PromoCode" SET "uses" = "uses" + 1 WHERE "id" = ${promo.id} AND "active" = true AND ("maxUses" IS NULL OR "uses" < "maxUses") AND ("expiresAt" IS NULL OR "expiresAt" > now())`;
        if (n === 0) {
          const fresh = await tx.promoCode.findUnique({ where: { id: promo.id } });
          throw new HttpException(unavailableReason(fresh ?? promo), HttpStatus.GONE);
        }
        const balances = await this.rubies.grantPromoInTx(tx, userId, promo.rewardType === 'emeralds' ? 'emeralds' : 'rubies', promo.amount, promo.code);
        return { rewardType: promo.rewardType, amount: promo.amount, ...balances };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('promo_already_used');
      throw e;
    }
  }
}
