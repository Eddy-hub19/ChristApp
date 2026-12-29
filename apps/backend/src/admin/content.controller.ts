import { BadRequestException, Body, Controller, Get, Put, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { flags } from 'src/flags/flag-registry';
import { PrismaService } from 'src/prisma/prisma.service';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { RequirePermission } from './access/require-permission.decorator';
import { auditDetails } from './audit-context';
import { FlagsService } from './flags.service';

const PAGE = 25;
const DAY_MS = 24 * 3600_000;
const PERSON = { id: true, username: true, nickname: true, avatarUrl: true } as const;

/** Контент, оформление, Premium и журнал валют: всё из существующих таблиц. */
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flagsService: FlagsService,
  ) {}

  @RequirePermission('content.manage')
  @Get('decor')
  decor() {
    return flags.decor();
  }

  @RequirePermission('content.manage')
  @Put('decor')
  async setDecor(@Req() req: Request, @Body() body: { snow?: unknown; garland?: unknown }) {
    if (typeof body?.snow !== 'boolean' || typeof body.garland !== 'boolean') throw new BadRequestException('invalid_decor');
    const next = { snow: body.snow, garland: body.garland };
    auditDetails(req, { action: 'content.decor', before: flags.decor(), after: next });
    const value = JSON.stringify(next);
    await this.prisma.appSetting.upsert({ where: { key: 'decor' }, create: { key: 'decor', value }, update: { value } });
    await this.flagsService.reload();
    return next;
  }

  /** Чтение Библии за 30 дней: анонимные счётчики глав. */
  @RequirePermission('content.manage')
  @Get('bible-stats')
  async bible() {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [byBook, byDay] = await Promise.all([
      this.prisma.bibleReadDaily.groupBy({ by: ['bookId'], where: { day: { gte: since } }, _sum: { reads: true }, orderBy: { _sum: { reads: 'desc' } }, take: 15 }),
      this.prisma.bibleReadDaily.groupBy({ by: ['day'], where: { day: { gte: since } }, _sum: { reads: true }, orderBy: { day: 'asc' } }),
    ]);
    return {
      books: byBook.map((r) => ({ bookId: r.bookId, reads: r._sum.reads ?? 0 })),
      days: byDay.map((r) => ({ day: r.day.toISOString().slice(0, 10), reads: r._sum.reads ?? 0 })),
    };
  }

  /** Premium выдаётся только администратором (платежей в приложении нет): кто сейчас имеет и кто выдавал. */
  @RequirePermission('economy.view')
  @Get('premium')
  async premium(@Query('page') pageRaw?: string) {
    const page = Math.max(1, Math.floor(Number(pageRaw)) || 1);
    const [total, users, history] = await Promise.all([
      this.prisma.user.count({ where: { isVip: true } }),
      this.prisma.user.findMany({ where: { isVip: true }, select: { ...PERSON, lastSeenAt: true }, orderBy: { username: 'asc' }, skip: (page - 1) * PAGE, take: PAGE }),
      this.prisma.adminAuditLog.findMany({ where: { action: 'users.vip', status: { lt: 400 } }, orderBy: { createdAt: 'desc' }, take: 30 }),
    ]);
    const targets = await this.prisma.user.findMany({ where: { id: { in: history.flatMap((h) => (h.targetId ? [h.targetId] : [])) } }, select: { id: true, username: true } });
    const names = new Map(targets.map((u) => [u.id, u.username]));
    return {
      total,
      page,
      pageSize: PAGE,
      items: users,
      history: history.map((h) => ({ id: h.id, createdAt: h.createdAt, actor: h.actorName, target: h.targetId ? (names.get(h.targetId) ?? h.targetId) : '', granted: (h.after as { vip?: boolean } | null)?.vip === true, reason: h.reason })),
    };
  }

  /** Журнал рубинов или изумрудов: все начисления и списания. */
  @RequirePermission('economy.view')
  @Get('ledger')
  async ledger(@Query('currency') currency?: string, @Query('q') q?: string, @Query('reason') reason?: string, @Query('page') pageRaw?: string) {
    const emerald = currency === 'emerald';
    const page = Math.max(1, Math.floor(Number(pageRaw)) || 1);
    const name = q?.trim().replace(/^@/, '').slice(0, 60);
    const table = (emerald ? this.prisma.emeraldTransaction : this.prisma.rubyTransaction) as unknown as Prisma.RubyTransactionDelegate;
    const where = {
      ...(name ? { user: { username: { contains: name, mode: 'insensitive' as const } } } : {}),
      ...(reason && /^[A-Z0-9_]{2,40}$/.test(reason) ? { reason: reason as never } : {}),
    };
    const since = new Date(Date.now() - 30 * DAY_MS);
    try {
      const [total, rows, summary] = await Promise.all([
        table.count({ where }),
        table.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: PERSON } } }),
        table.groupBy({ by: ['reason'], where: { createdAt: { gte: since } }, _sum: { delta: true }, _count: { _all: true }, orderBy: { reason: 'asc' } }),
      ]);
      return {
        total,
        page,
        pageSize: PAGE,
        items: rows.map((r) => ({ id: r.id, createdAt: r.createdAt, delta: r.delta, balanceAfter: r.balanceAfter, reason: r.reason, note: r.note, byAdmin: Boolean(r.actorId), user: (r as unknown as { user: unknown }).user })),
        summary: summary.map((s) => ({ reason: s.reason, sum: s._sum?.delta ?? 0, count: (s._count as { _all: number })._all })),
      };
    } catch (e) {
      // причина из другой валюты: такого значения в этом журнале нет
      if (e instanceof Prisma.PrismaClientValidationError) throw new BadRequestException('invalid_reason');
      throw e;
    }
  }
}
