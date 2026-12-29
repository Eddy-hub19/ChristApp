import { Body, Controller, ForbiddenException, Get, Param, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { RequirePermission } from './access/require-permission.decorator';
import { auditDetails } from './audit-context';
import { BroadcastsService, publicRow, type BroadcastInput } from './broadcasts.service';

const actorOf = (req: Request) => {
  const id = (req.user as { id?: string } | undefined)?.id;
  if (!id) throw new ForbiddenException('Invalid admin session');
  return id;
};

@Controller('admin/broadcasts')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminBroadcastsController {
  constructor(private readonly service: BroadcastsService) {}

  @RequirePermission('notifications.view')
  @Get()
  list(@Query('page') page?: string) {
    return this.service.list(Math.max(1, Number(page) || 1));
  }

  /** Сколько людей и устройств в аудитории. */
  @RequirePermission('notifications.view')
  @Post('preview')
  preview(@Body() body: BroadcastInput) {
    return this.service.preview(body ?? {});
  }

  @RequirePermission('notifications.send')
  @Post('test')
  test(@Req() req: Request, @Body() body: BroadcastInput) {
    auditDetails(req, { action: 'notifications.test' });
    return this.service.test(actorOf(req), body ?? {});
  }

  @RequirePermission('notifications.send')
  @Post()
  async create(@Req() req: Request, @Body() body: BroadcastInput) {
    const row = await this.service.create(actorOf(req), body ?? {});
    auditDetails(req, { action: 'notifications.broadcast', targetType: 'broadcast', targetId: row.id, after: { title: row.title, audience: row.audience, status: row.status, scheduledAt: row.scheduledAt, sent: row.sent } });
    return publicRow(row);
  }

  @RequirePermission('notifications.send')
  @Post(':id/cancel')
  cancel(@Req() req: Request, @Param('id') id: string) {
    auditDetails(req, { action: 'notifications.cancel', targetType: 'broadcast', targetId: id });
    return this.service.cancel(id);
  }
}
