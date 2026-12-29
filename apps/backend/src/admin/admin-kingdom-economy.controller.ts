import { RequirePermission } from './access/require-permission.decorator';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { KingdomEconomyService } from 'src/kingdom/economy/economy';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { auditDetails } from './audit-context';

/** Экономика Sheep Kingdom: цены, награды кампании и история изменений. Только администратор. */
@Controller('admin/kingdom-economy')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminKingdomEconomyController {
  constructor(private readonly economy: KingdomEconomyService) {}

  @RequirePermission('economy.view')
  @Get()
  overview() {
    return this.economy.overview();
  }

  @RequirePermission('economy.manage')
  @Put()
  update(@Req() req: Request, @Body() body: { changes?: unknown }) {
    const changes = body?.changes;
    if (!changes || typeof changes !== 'object' || Array.isArray(changes))
      throw new BadRequestException('changes required');
    auditDetails(req, { action: 'economy.kingdom_prices', targetType: 'kingdom_economy', after: changes });
    return this.economy.update(
      changes as Record<string, unknown>,
      (req.user as { id: string }).id,
    );
  }
}
