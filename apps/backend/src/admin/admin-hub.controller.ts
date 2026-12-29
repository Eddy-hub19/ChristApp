import { RequirePermission } from './access/require-permission.decorator';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminGuard } from './admin.guard';
import { AdminAccessService } from './access/admin-access.service';
import { ADMIN_ROLES, ROLE_PERMISSIONS, roleAllows, type AdminRole } from './access/permissions';
import { auditDetails, reasonFrom } from './audit-context';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminInsightsService } from './admin-insights.service';
import { InfraService } from './infra/infra.service';
import { RestrictionsService } from './restrictions.service';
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
    private readonly access: AdminAccessService,
    private readonly restrictions: RestrictionsService,
    private readonly games: InfraService,
  ) {}

  private actor(req: Request): string {
    const id = (req.user as { id?: string } | undefined)?.id;
    if (!id) throw new ForbiddenException('Invalid admin session');
    return id;
  }

  @RequirePermission('dashboard.view')
  @Get('dashboard')
  async dashboard(@Req() req: Request) {
    const data = await this.insights.dashboard();
    // журнал действий - только тем, кому он разрешён
    const role = (req as Request & { adminRole?: AdminRole }).adminRole ?? null;
    // список людей и ошибки - только при соответствующих правах
    const latestErrors = roleAllows(role, 'system.view') ? await this.insights.latestErrors() : null;
    return {
      ...data,
      recentAudit: roleAllows(role, 'audit.view') ? data.recentAudit : [],
      latestUsers: roleAllows(role, 'users.view') ? data.latestUsers : null,
      latestErrors,
      games: this.games.playing(),
    };
  }

  @RequirePermission('users.view')
  @Get('users')
  users(@Query() q: Record<string, string>) {
    return this.insights.users(q);
  }

  @RequirePermission('users.view')
  @Get('users/:id')
  async user(@Req() req: Request, @Param('id') id: string) {
    const u = await this.insights.userDetail(id);
    if (!u) throw new NotFoundException('member_not_found');
    const role = (req as Request & { adminRole?: AdminRole }).adminRole ?? null;
    const [history, adminHistory] = await Promise.all([
      this.restrictions.history(id),
      roleAllows(role, 'audit.view') ? this.insights.userAdminHistory(id) : null,
    ]);
    return { ...u, restrictionHistory: history, adminHistory };
  }

  /** Блокировка (ban), запрет писать (chat_mute) или играть (games): срок в часах, null - бессрочно; причина обязательна. */
  @RequirePermission('users.moderate')
  @Post('users/:id/restrictions')
  async restrict(@Req() req: Request, @Param('id') id: string, @Body() body: { kind?: unknown; hours?: unknown }) {
    const actor = { ...(req.user as { id?: string; username?: string }), id: this.actor(req) };
    const res = await this.restrictions.add(actor, id, { kind: body?.kind, hours: body?.hours, reason: reasonFrom(req) });
    auditDetails(req, { action: `users.restrict.${res.kind}`, targetType: 'user', targetId: id, after: { until: res.until?.toISOString() ?? null } });
    return res;
  }

  @RequirePermission('users.moderate')
  @Delete('users/:id/restrictions/:restrictionId')
  async unrestrict(@Req() req: Request, @Param('id') id: string, @Param('restrictionId') restrictionId: string) {
    const actor = { ...(req.user as { id?: string; username?: string }), id: this.actor(req) };
    if (reasonFrom(req).length < 3) throw new BadRequestException('reason_required');
    auditDetails(req, { action: 'users.unrestrict', targetType: 'user', targetId: id, before: { restrictionId } });
    return this.restrictions.revoke(actor, id, restrictionId);
  }

  @RequirePermission('games.view')
  @Get('kingdoms')
  kingdoms(@Query() q: Record<string, string>) {
    return this.insights.kingdoms(q);
  }

  @RequirePermission('games.view')
  @Get('kingdoms/stats')
  kingdomStats() {
    return this.insights.kingdomStats();
  }

  @RequirePermission('analytics.view')
  @Get('analytics')
  analytics(@Query() q: Record<string, string>) {
    return this.insights.analytics(q);
  }

  @RequirePermission('audit.view')
  @Get('audit')
  audit(@Query() q: Record<string, string>) {
    return this.insights.audit(q);
  }

  @RequirePermission('roles.view')
  @Get('roles')
  async roles() {
    return { roles: ADMIN_ROLES.map((id) => ({ id, permissions: ROLE_PERMISSIONS[id] })), staff: await this.access.staff() };
  }

  /** Назначить или снять (role = null) роль сотрудника; причина обязательна. */
  @RequirePermission('roles.manage')
  @Post('roles/:userId')
  async setRole(@Req() req: Request, @Param('userId') userId: string, @Body() body: { role?: unknown }) {
    const actor = this.actor(req);
    if (reasonFrom(req).length < 3) throw new BadRequestException('reason_required');
    const change = await this.access.setRole(actor, userId, (body?.role ?? null) as AdminRole | null);
    auditDetails(req, { action: 'roles.set', targetType: 'user', targetId: userId, before: { role: change.before }, after: { role: change.after } });
    return { role: change.after };
  }

  @RequirePermission('promo.view')
  @Get('promo-codes')
  promos(@Query() q: Record<string, string>) {
    return this.promo.list({ search: q.search?.trim().slice(0, 32), status: q.status, page: clampInt(q.page, 1, 1, 10_000), pageSize: clampInt(q.pageSize, 25, 5, 50) });
  }

  @RequirePermission('promo.manage')
  @Post('promo-codes')
  createPromo(@Req() req: Request, @Body() body: PromoInput) {
    const actor = this.actor(req);
    this.promoWrites.check(actor);
    return this.promo.create(actor, body ?? {});
  }

  @RequirePermission('promo.view')
  @Get('promo-codes/:id/redemptions')
  promoRedemptions(@Param('id') id: string, @Query() q: Record<string, string>) {
    return this.promo.redemptions(id, clampInt(q.page, 1, 1, 10_000), clampInt(q.pageSize, 20, 5, 50));
  }

  @RequirePermission('promo.manage')
  @Patch('promo-codes/:id')
  updatePromo(@Req() req: Request, @Param('id') id: string, @Body() body: PromoInput) {
    this.promoWrites.check(this.actor(req));
    return this.promo.update(id, body ?? {});
  }

  @RequirePermission('promo.manage')
  @Delete('promo-codes/:id')
  deletePromo(@Req() req: Request, @Param('id') id: string) {
    this.promoWrites.check(this.actor(req));
    return this.promo.remove(id);
  }
}
