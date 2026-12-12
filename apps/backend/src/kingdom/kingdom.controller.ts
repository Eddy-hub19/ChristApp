import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { PrismaKingdomStore } from './kingdom.store';

@Controller('kingdom')
@UseGuards(JwtAuthGuard)
export class KingdomController {
  constructor(
    private readonly store: PrismaKingdomStore,
    private readonly prisma: PrismaService,
  ) {}

  /** Лобі: є чи ні королівство (для кнопки «Продовжити»), код, глава, партнер. Нічого не створює й не нараховує. */
  @Get('mine')
  async mine(@Req() req: Request) {
    const userId = (req.user as { id: string }).id;
    const row = await this.store.findForUser(userId);
    if (!row) return { room: null };
    const partnerId = row.ownerId === userId ? row.guestId : row.ownerId;
    const partner = partnerId
      ? await this.prisma.user.findUnique({ where: { id: partnerId }, select: { username: true, nickname: true } })
      : null;
    return {
      room: {
        code: row.id,
        owner: row.ownerId === userId,
        chapter: row.chapter,
        partner: partner ? (partner.nickname ?? partner.username) : null,
      },
    };
  }
}
