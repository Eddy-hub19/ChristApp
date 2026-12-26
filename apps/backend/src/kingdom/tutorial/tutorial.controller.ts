import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { EMPTY_TUTORIAL, sanitizeProgress } from './tutorial.progress';

/** Прогресс обучения «Королевства»: строго свой (userId из токена), один на все королевства игрока. */
@Controller('kingdom/tutorial')
@UseGuards(JwtAuthGuard)
export class KingdomTutorialController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async load(@Req() req: Request) {
    const userId = (req.user as { id: string }).id;
    const row = await this.prisma.kingdomTutorial.findUnique({ where: { userId } });
    return { fresh: !row, progress: row ? sanitizeProgress(row) : EMPTY_TUTORIAL };
  }

  @Put()
  async save(@Req() req: Request, @Body() body: unknown) {
    const userId = (req.user as { id: string }).id;
    const data = sanitizeProgress(body);
    await this.prisma.kingdomTutorial.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return { ok: true };
  }
}
