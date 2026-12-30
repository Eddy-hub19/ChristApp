import { Body, Controller, Delete, ForbiddenException, Get, Param, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { RequirePermission } from './access/require-permission.decorator';
import { auditDetails, reasonFrom } from './audit-context';
import { CommunityService } from './community.service';

const actorOf = (req: Request) => {
  const id = (req.user as { id?: string } | undefined)?.id;
  if (!id) throw new ForbiddenException('Invalid session');
  return id;
};
const pageOf = (v?: string) => Math.max(1, Math.min(10_000, Math.floor(Number(v)) || 1));

/** Жалоба от обычного пользователя. */
@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessageReportController {
  constructor(private readonly service: CommunityService) {}

  @Post(':id/report')
  report(@Req() req: Request, @Param('id') id: string) {
    return this.service.report(actorOf(req), id);
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminCommunityController {
  constructor(private readonly service: CommunityService) {}

  @RequirePermission('analytics.view')
  @Get('messenger')
  stats() {
    return this.service.messengerStats();
  }

  @RequirePermission('chat.moderate')
  @Get('reports')
  reports(@Query('status') status?: string, @Query('page') page?: string) {
    return this.service.reports(status ?? 'open', pageOf(page));
  }

  @RequirePermission('chat.moderate')
  @Post('reports/:id/resolve')
  async resolve(@Req() req: Request, @Param('id') id: string, @Body() body: { action?: unknown }) {
    const res = await this.service.resolve(actorOf(req), id, body?.action);
    auditDetails(req, { action: body.action === 'delete' ? 'chat.delete' : 'chat.report_dismiss', targetType: 'message', targetId: res.messageId, after: { author: res.authorId } });
    return { ok: true };
  }

  @RequirePermission('chat.moderate')
  @Get('channel-reports')
  channelReports(@Query('page') page?: string) {
    return this.service.channelReports(pageOf(page));
  }

  @RequirePermission('chat.moderate')
  @Post('channel-reports/:id/resolve')
  async resolveChannelReport(@Req() req: Request, @Param('id') id: string, @Body() body: { action?: unknown }) {
    const res = await this.service.resolveChannelReport(actorOf(req), id, body?.action);
    auditDetails(req, { action: body.action === 'delete' ? 'chat.delete' : 'chat.report_dismiss', targetType: res.targetType, targetId: res.targetId });
    return { ok: true };
  }

  @RequirePermission('chat.moderate')
  @Get('chat/public')
  publicMessages(@Query('q') q?: string, @Query('page') page?: string) {
    return this.service.publicMessages(q?.trim() ?? '', pageOf(page));
  }

  @RequirePermission('chat.moderate')
  @Delete('chat/public/:id')
  async remove(@Req() req: Request, @Param('id') id: string) {
    auditDetails(req, { action: 'chat.delete', targetType: 'message', targetId: id, reason: reasonFrom(req) });
    return this.service.remove(id);
  }
}
