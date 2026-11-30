import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { EmeraldReason, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { isAdminDashboardUsername } from 'src/config/admin-dashboard';
import { BACKGROUND_PRICE_EMERALDS, PAID_BACKGROUND_IDS, isPaidBackgroundId } from './backgrounds.config';

type Tx = Prisma.TransactionClient;

export type BackgroundsState = {
  /** Смарагди гравця. */
  emeralds: number;
  /** Ціна одного фону. */
  price: number;
  /** Фони (scene-*), доступні гравцеві: куплені або всі, якщо це адмін. */
  owned: string[];
  admin: boolean;
};

export type BackgroundsErrorCode = 'invalid_background' | 'already_owned' | 'not_enough';

const fail = (Ex: typeof BadRequestException, code: BackgroundsErrorCode, extra?: Record<string, unknown>) =>
  new Ex({ code, ...extra });

@Injectable()
export class BackgroundsService {
  constructor(private readonly prisma: PrismaService) {}

  private async emeraldsOf(userId: string): Promise<number> {
    const p = await this.prisma.flockProfile.findUnique({ where: { userId }, select: { emeralds: true } });
    return p?.emeralds ?? 0;
  }

  /** Стан для екрана «Фон застосунку»: баланс, ціна й що вже доступне. */
  async getState(userId: string, username: string | undefined | null): Promise<BackgroundsState> {
    const admin = isAdminDashboardUsername(username);
    const [emeralds, rows] = await Promise.all([
      this.emeraldsOf(userId),
      admin ? Promise.resolve([]) : this.prisma.backgroundPurchase.findMany({ where: { userId }, select: { backgroundId: true } }),
    ]);
    const owned = admin ? [...PAID_BACKGROUND_IDS] : rows.map((r) => r.backgroundId).filter(isPaidBackgroundId);
    return { emeralds, price: BACKGROUND_PRICE_EMERALDS, owned, admin };
  }

  /**
   * Покупка фону за смарагди: перевірка id за білим списком, ідемпотентність (повторна покупка - 409 already_owned), баланс, списання,
   * запис покупки й журналу - в одній транзакції (профіль блокується, як у покупці скінів). Адміну купувати не треба (повертаємо стан без списання).
   */
  async buy(userId: string, username: string | undefined | null, backgroundId: unknown): Promise<BackgroundsState> {
    if (!isPaidBackgroundId(backgroundId)) throw fail(BadRequestException, 'invalid_background');
    if (isAdminDashboardUsername(username)) return this.getState(userId, username);

    await this.prisma.$transaction(async (tx: Tx) => {
      await tx.$executeRaw`INSERT INTO "FlockProfile" ("userId") VALUES (${userId}) ON CONFLICT ("userId") DO NOTHING`;
      const rows = await tx.$queryRaw<{ emeralds: number }[]>`
        SELECT "emeralds" FROM "FlockProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      const balance = rows[0]?.emeralds ?? 0;
      const owned = await tx.backgroundPurchase.findUnique({ where: { userId_backgroundId: { userId, backgroundId } } });
      if (owned) throw fail(ConflictException, 'already_owned');
      const price = BACKGROUND_PRICE_EMERALDS;
      if (balance < price) throw fail(BadRequestException, 'not_enough', { missing: price - balance });
      const next = balance - price;
      await tx.backgroundPurchase.create({ data: { userId, backgroundId, price } });
      await tx.flockProfile.update({ where: { userId }, data: { emeralds: next } });
      await tx.emeraldTransaction.create({
        data: { userId, delta: -price, balanceAfter: next, reason: EmeraldReason.BACKGROUND_PURCHASE_EMERALD, note: backgroundId },
      });
    });
    return this.getState(userId, username);
  }
}
