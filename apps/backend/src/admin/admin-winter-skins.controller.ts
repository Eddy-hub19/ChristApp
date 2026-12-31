import { RequirePermission } from './access/require-permission.decorator';
import { BadRequestException, Body, Controller, Get, Put, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { winterShop } from 'src/flock/flock.winter-skins';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { auditDetails } from './audit-context';

/** Коллекция «Зимняя сказка 2027»: продажа всей коллекции, отдельных скинов и цены. Выдача - через карточку участника. */
@Controller('admin/winter-skins')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminWinterSkinsController {
  constructor(private readonly rubies: FlockRubiesService) {}

  @RequirePermission('economy.view')
  @Get()
  get() {
    return winterShop();
  }

  @RequirePermission('economy.manage')
  @Put()
  save(@Req() req: Request, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('settings required');
    auditDetails(req, { action: 'economy.winter_skins', targetType: 'flock_winter_skins', before: winterShop(), after: body });
    return this.rubies.saveWinterShop(body);
  }
}
