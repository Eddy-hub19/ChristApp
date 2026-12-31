import { RequirePermission } from './access/require-permission.decorator';
import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import type { PersistedRoom } from 'src/kingdom/kingdom.room';
import { KingdomTesterService } from 'src/kingdom/kingdom.tester';
import { PrismaService } from 'src/prisma/prisma.service';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';

/** Режим тестировщика Sheep Kingdom: выдача доступа, тестовые королевства, результаты. Только администратор. */
@Controller('admin/kingdom-testers')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminKingdomTestersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: KingdomGateway,
    private readonly tester: KingdomTesterService,
  ) {}

  @RequirePermission('games.view')
  @Get()
  async overview() {
    const [testers, rooms, results] = await Promise.all([
      this.prisma.user.findMany({ where: { kingdomTester: true }, select: { id: true, username: true, nickname: true }, orderBy: { username: 'asc' } }),
      this.prisma.kingdomTestRoom.findMany({ orderBy: { updatedAt: 'desc' }, take: 100, select: { id: true, ownerId: true, guestId: true, chapter: true, name: true, mode: true, updatedAt: true } }),
      this.prisma.kingdomTestResult.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);
    const ids = [...new Set(rooms.flatMap((r) => [r.ownerId, r.guestId]).filter((v): v is string => !!v))];
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } });
    const nameOf = (id: string | null) => (id ? (users.find((u) => u.id === id)?.username ?? '?') : null);
    return {
      testers,
      rooms: rooms.map((r) => ({ code: r.id, name: r.name, mode: r.mode, chapter: r.chapter, updatedAt: r.updatedAt, owner: nameOf(r.ownerId), guest: nameOf(r.guestId), online: this.gateway.testManager.onlineIn(r.id) ?? 0 })),
      results,
    };
  }

  @RequirePermission('games.view')
  @Get('members/:id')
  async state(@Param('id') id: string) {
    return { tester: await this.tester.allowed(id) };
  }

  @RequirePermission('games.manage')
  @Post('members/:id')
  async set(@Param('id') id: string, @Body() body: { tester?: unknown }) {
    if (typeof body?.tester !== 'boolean') throw new BadRequestException('tester required');
    const r = await this.prisma.user.updateMany({ where: { id }, data: { kingdomTester: body.tester } });
    if (!r.count) throw new NotFoundException();
    // сначала запрет в БД, затем выгоняем из активных комнат
    if (!body.tester) await this.gateway.revokeTester(id);
    return { tester: body.tester };
  }

  @RequirePermission('games.manage')
  @Delete('rooms/:code')
  async removeRoom(@Param('code') code: string) {
    const c = code.toUpperCase();
    const row = await this.prisma.kingdomTestRoom.findUnique({ where: { id: c }, select: { ownerId: true } });
    if (!row) throw new NotFoundException();
    await this.gateway.testManager.requestRemove(row.ownerId, c, 'delete', true);
    this.tester.forget(c);
    return { ok: true };
  }

  @RequirePermission('games.manage')
  @Delete('results')
  async clearResults() {
    const done = await this.prisma.kingdomTestResult.deleteMany({});
    return { removed: done.count };
  }

  @RequirePermission('games.manage')
  @Delete('results/:id')
  async removeResult(@Param('id') id: string) {
    const done = await this.prisma.kingdomTestResult.deleteMany({ where: { id } });
    if (!done.count) throw new NotFoundException();
    return { ok: true };
  }

  /** Воспроизвести баг: тестовое королевство администратора с состоянием из отчёта. */
  @RequirePermission('games.manage')
  @Post('reproduce/:bugId')
  async reproduce(@Param('bugId') bugId: string, @Req() req: Request) {
    const adminId = (req.user as { id: string }).id;
    const bug = await this.prisma.kingdomBugReport.findUnique({ where: { id: bugId }, select: { testContext: true, userId: true } });
    const ctx = bug?.testContext as unknown as { state?: PersistedRoom; scenario?: unknown } | null | undefined;
    if (!ctx?.state) throw new NotFoundException('no scenario');
    const state: PersistedRoom = { ...ctx.state, players: ctx.state.players.map((p) => (p.uid === bug!.userId ? { ...p, uid: adminId } : p)).filter((p) => p.uid === adminId) };
    const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    await this.prisma.kingdomTestRoom.create({
      data: {
        id: code,
        ownerId: adminId,
        seed: state.seed,
        chapter: state.chapter,
        state: state as unknown as Prisma.InputJsonValue,
        mode: state.mode === 'solo' ? 'solo' : 'coop',
        name: `bug ${bugId.slice(0, 8)}`,
        scenario: (ctx.scenario ?? { chapter: state.chapter }) as Prisma.InputJsonValue,
      },
    });
    return { code };
  }
}
