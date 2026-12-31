import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { FeedbackService, type AdminFeedbackQuery } from 'src/feedback/feedback.service';
import { RequirePermission } from './access/require-permission.decorator';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';

/** «Обратная связь»: отзывы, статусы пунктов, ответы и уведомления. */
@Controller('admin/feedback')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @RequirePermission('feedback.view')
  @Get()
  list(@Req() req: Request, @Query() query: AdminFeedbackQuery) {
    return this.feedback.adminList((req.user as { id: string }).id, query);
  }

  @RequirePermission('feedback.view')
  @Get('stats')
  stats() {
    return this.feedback.stats();
  }

  @RequirePermission('feedback.view')
  @Get('new-count')
  async newCount() {
    return { count: await this.feedback.newCount() };
  }

  @RequirePermission('feedback.view')
  @Get('campaigns')
  campaigns() {
    return this.feedback.campaigns();
  }

  @RequirePermission('feedback.manage')
  @Post('campaigns')
  createCampaign(@Body() body: Record<string, unknown>) {
    return this.feedback.createCampaign(body.startsAt);
  }

  @RequirePermission('feedback.manage')
  @Post('campaigns/:id/cancel')
  cancelCampaign(@Param('id') id: string) {
    return this.feedback.cancelCampaign(id);
  }

  @RequirePermission('feedback.manage')
  @Patch('items/:id')
  updateItem(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.feedback.updateItem(id, body);
  }

  @RequirePermission('feedback.manage')
  @Post('items/:id/notify')
  notify(@Param('id') id: string) {
    return this.feedback.notify(id);
  }

  @RequirePermission('feedback.manage')
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.feedback.update(id, body);
  }
}
