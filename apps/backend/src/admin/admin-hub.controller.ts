import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors, NotFoundException, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminGuard } from './admin.guard';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminInsightsService } from './admin-insights.service';
import { AdminPromoService, type PromoInput } from './admin-promo.service';
import { RateLimiter } from './admin-rate-limit';
import { clampInt } from './admin-insights.service';

/** Новая админ-панель: сводка, пользователи (серверная пагинация), королевства, аналитика, промокоды, аудит. Только чтение + промокоды. */
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminHubController {
  private readonly promoWrites = new RateLimiter(30, 60_000);
  constructor(
    private readonly insights: AdminInsightsService,
    private readonly promo: AdminPromoService,
  ) {}

  private actor(req: Request): string {
    const id = (req.user as { id?: string } | undefined)?.id;
    if (!id) throw new ForbiddenException('Invalid admin session');
    return id;
  }

  @Get('dashboard')
  dashboard() {
    return this.insights.dashboard();
  }

  @Get('users')
  users(@Query() q: Record<string, string>) {
    return this.insights.users(q);
  }

  @Get('users/:id')
  async user(@Param('id') id: string) {
    const u = await this.insights.userDetail(id);
    if (!u) throw new NotFoundException('member_not_found');
    return u;
  }

  @Get('kingdoms')
  kingdoms(@Query() q: Record<string, string>) {
    return this.insights.kingdoms(q);
  }

  @Get('kingdoms/stats')
  kingdomStats() {
    return this.insights.kingdomStats();
  }

  @Get('analytics')
  analytics(@Query() q: Record<string, string>) {
    return this.insights.analytics(q);
  }

  @Get('audit')
  audit(@Query() q: Record<string, string>) {
    return this.insights.audit(q);
  }

  @Get('promo-codes')
  promos(@Query() q: Record<string, string>) {
    return this.promo.list({ search: q.search?.trim().slice(0, 32), status: q.status, page: clampInt(q.page, 1, 1, 10_000), pageSize: clampInt(q.pageSize, 25, 5, 50) });
  }

  @Post('promo-codes')
  createPromo(@Req() req: Request, @Body() body: PromoInput) {
    const actor = this.actor(req);
    this.promoWrites.check(actor);
    return this.promo.create(actor, body ?? {});
  }

  @Get('promo-codes/:id/redemptions')
  promoRedemptions(@Param('id') id: string, @Query() q: Record<string, string>) {
    return this.promo.redemptions(id, clampInt(q.page, 1, 1, 10_000), clampInt(q.pageSize, 20, 5, 50));
  }

  @Patch('promo-codes/:id')
  updatePromo(@Req() req: Request, @Param('id') id: string, @Body() body: PromoInput) {
    this.promoWrites.check(this.actor(req));
    return this.promo.update(id, body ?? {});
  }

  @Delete('promo-codes/:id')
  deletePromo(@Req() req: Request, @Param('id') id: string) {
    this.promoWrites.check(this.actor(req));
    return this.promo.remove(id);
  }
}
