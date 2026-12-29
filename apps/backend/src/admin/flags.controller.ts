import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Put, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { userIdFromToken } from 'src/flags/flag-gate';
import { flags } from 'src/flags/flag-registry';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { RequirePermission } from './access/require-permission.decorator';
import { auditDetails, reasonFrom } from './audit-context';
import { FlagsService, type FlagInput } from './flags.service';

@Controller('admin/flags')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminFlagsController {
  constructor(private readonly service: FlagsService) {}

  @RequirePermission('settings.manage')
  @Get()
  list() {
    return this.service.list();
  }

  /** Изменение флага влияет на всех пользователей: причина обязательна. */
  @RequirePermission('settings.manage')
  @Put(':key')
  async set(@Req() req: Request, @Param('key') key: string, @Body() body: FlagInput) {
    const actor = (req.user as { id?: string } | undefined)?.id;
    if (!actor) throw new ForbiddenException('Invalid admin session');
    if (reasonFrom(req).length < 3) throw new BadRequestException('reason_required');
    const change = await this.service.set(actor, key, body ?? {});
    auditDetails(req, { action: key === 'maintenance' ? 'app.maintenance' : 'app.flag', targetType: 'flag', targetId: key, before: change.before ?? undefined, after: change.after ?? undefined });
    return change;
  }
}

@Controller('app-status')
export class AppStatusController {
  constructor(private readonly jwt: JwtService) {}

  /** Что сейчас закрыто именно для этого человека. Доступно и без входа. */
  @Get()
  status(@Req() req: Request) {
    const userId = userIdFromToken(this.jwt, req.headers.authorization);
    const m = flags.maintenance();
    return { maintenance: { on: flags.blockedByMaintenance(userId), message: m.message }, closed: flags.closedSections(userId), decor: flags.decor() };
  }
}
