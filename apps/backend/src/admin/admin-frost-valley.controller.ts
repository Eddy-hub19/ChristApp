import { BadRequestException, Body, Controller, Get, Put, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { valleySettings } from 'src/flock/flock.valley';
import { FlockValleyService } from 'src/flock/flock.valley.service';
import { RequirePermission } from './access/require-permission.decorator';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';
import { auditDetails } from './audit-context';

/** Карта «Рождественская история»: вкл/выкл и период доступности. Начатые матчи не прерываются; зимний сезон королевства ни при чём. */
@Controller('admin/flock/frost-valley')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminFrostValleyController {
  constructor(private readonly valley: FlockValleyService) {}

  @RequirePermission('games.manage')
  @Get()
  get() {
    return this.valley.get();
  }

  @RequirePermission('games.manage')
  @Put()
  save(@Req() req: Request, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('settings required');
    const { from, to } = body as { from?: unknown; to?: unknown };
    if (typeof from === 'string' && typeof to === 'string' && Date.parse(from) >= Date.parse(to)) throw new BadRequestException('from must be before to');
    auditDetails(req, { action: 'flock.frost_valley', targetType: 'flock_map', before: valleySettings(), after: body });
    return this.valley.save(body);
  }
}
