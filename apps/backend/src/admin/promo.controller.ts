import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminPromoService } from './admin-promo.service';
import { RateLimiter } from './admin-rate-limit';

/** Активация промокода игроком (награда один раз на пользователя; серверная проверка лимитов и срока). */
@Controller('promo')
@UseGuards(JwtAuthGuard)
export class PromoController {
  private readonly limiter = new RateLimiter(10, 60_000);
  constructor(private readonly promo: AdminPromoService) {}

  @Post('redeem')
  redeem(@Req() req: Request, @Body() body: { code?: unknown }) {
    const id = (req.user as { id: string }).id;
    this.limiter.check(id);
    return this.promo.redeem(id, body?.code);
  }
}
