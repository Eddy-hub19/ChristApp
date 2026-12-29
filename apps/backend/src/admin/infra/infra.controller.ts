import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminGuard } from '../admin.guard';
import { RequirePermission } from '../access/require-permission.decorator';
import { InfraService } from './infra.service';

@Controller('admin/infra')
@UseGuards(JwtAuthGuard, AdminGuard)
export class InfraController {
  constructor(private readonly infra: InfraService) {}

  @RequirePermission('system.view')
  @Get()
  current() {
    return this.infra.current();
  }

  @RequirePermission('system.view')
  @Get('history')
  history(@Query('hours') hours?: string) {
    const h = Number(hours);
    return this.infra.history([1, 6, 24, 168].includes(h) ? h : 24);
  }

  @RequirePermission('system.view')
  @Get('alerts')
  alerts() {
    return this.infra.alertLog();
  }
}
