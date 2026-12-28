import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { BackgroundsService } from './backgrounds.service';

@Controller('backgrounds')
@UseGuards(JwtAuthGuard)
export class BackgroundsController {
  constructor(private readonly backgrounds: BackgroundsService) {}

  private who(req: Request) {
    const u = req.user as { id: string; username?: string | null };
    return { id: u.id, username: u.username };
  }

  /** Баланси, ціни й доступні фони. */
  @Get()
  state(@Req() req: Request) {
    const u = this.who(req);
    return this.backgrounds.getState(u.id, u.username);
  }

  /** Купити фон за смарагди або рубіни (повертає оновлений стан). */
  @Post(':id/buy')
  buy(@Req() req: Request, @Param('id') id: string) {
    const u = this.who(req);
    return this.backgrounds.buy(u.id, u.username, id);
  }
}
