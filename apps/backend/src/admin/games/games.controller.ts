import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminGuard } from '../admin.guard';
import { RequirePermission } from '../access/require-permission.decorator';
import { AdminGamesService } from './games.service';

@Controller('admin/games')
@UseGuards(JwtAuthGuard, AdminGuard)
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

  @RequirePermission('games.view')
  @Get('bethlehem')
  bethlehem() {
    return this.games.bethlehem();
  }
}
