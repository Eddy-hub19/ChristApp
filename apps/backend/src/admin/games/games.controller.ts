import { Controller, Get, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminAuditInterceptor } from '../admin-audit.interceptor';
import { AdminGuard } from '../admin.guard';
import { auditDetails } from '../audit-context';
import { RequirePermission } from '../access/require-permission.decorator';
import { AdminGamesService } from './games.service';

@Controller('admin/games')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminGamesController {
  constructor(private readonly games: AdminGamesService) {}

  @RequirePermission('games.view')
  @Get()
  overview() {
    return this.games.overview();
  }

  @RequirePermission('games.view')
  @Get('flock')
  flock() {
    return this.games.flock();
  }

  @RequirePermission('games.view')
  @Get('kingdom')
  kingdom() {
    return this.games.kingdom();
  }

  @RequirePermission('games.view')
  @Get('kingdom/rooms/:code')
  room(@Param('code') code: string) {
    return this.games.kingdomRoom(code);
  }

  /** Вход наблюдателем: короткоживущий билет для `/kingdom` (`ob`); каждая выдача попадает в журнал действий. */
  @RequirePermission('games.manage')
  @Post('kingdom/rooms/:code/observe')
  observe(@Param('code') code: string, @Req() req: Request & { user: { id: string } }) {
    auditDetails(req, { action: 'kingdom.observe', targetType: 'kingdom', targetId: code.toUpperCase() });
    return this.games.observeKingdom(req.user.id, code);
  }

  @RequirePermission('games.view')
  @Get('bethlehem')
  bethlehem() {
    return this.games.bethlehem();
  }
}
