import { Body, Controller, Get, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import { seasonActive } from 'src/kingdom/kingdom.season';
import { KingdomSeasonService } from 'src/kingdom/kingdom.season.service';
import { RequirePermission } from './access/require-permission.decorator';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';

/** Сезоны Sheep Kingdom: глобальные настройки, действуют сразу, без деплоя. */
@Controller('admin/kingdom-season')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminKingdomSeasonController {
  constructor(
    private readonly season: KingdomSeasonService,
    private readonly gateway: KingdomGateway,
  ) {}

  private view() {
    const settings = this.season.settings();
    return { settings, active: seasonActive(settings, Date.now()), flags: this.season.flags(), now: new Date().toISOString() };
  }

  @RequirePermission('games.view')
  @Get()
  get() {
    return this.view();
  }

  @RequirePermission('games.manage')
  @Put()
  async put(@Body() body: unknown) {
    await this.season.save(body);
    this.gateway.applySeason();
    return this.view();
  }
}
