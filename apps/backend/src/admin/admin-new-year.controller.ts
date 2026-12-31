import { Body, Controller, Delete, Get, Param, Patch, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { NewYearService } from 'src/new-year/new-year.service';
import { RequirePermission } from './access/require-permission.decorator';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';

/** Новогоднее событие: расписание, статистика и модерация пожеланий. */
@Controller('admin/new-year')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminNewYearController {
  constructor(private readonly events: NewYearService) {}

  @RequirePermission('content.manage')
  @Get()
  overview() {
    return this.events.adminOverview();
  }

  @RequirePermission('content.manage')
  @Patch()
  schedule(@Body() body: Record<string, unknown>) {
    return this.events.saveSchedule(body);
  }

  @RequirePermission('content.manage')
  @Patch('items/:id')
  hide(@Param('id') id: string, @Body() body: { hidden?: unknown }) {
    return this.events.setWishHidden(id, body.hidden === true);
  }

  @RequirePermission('content.manage')
  @Delete('items/:id')
  remove(@Param('id') id: string) {
    return this.events.remove(id);
  }
}
