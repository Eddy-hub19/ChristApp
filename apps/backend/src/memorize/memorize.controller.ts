import { Body, Controller, Delete, Get, HttpCode, HttpException, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { MEMORIZE_CONFIG as C } from './memorize.config';
import { MemorizeService } from './memorize.service';

type AuthedReq = { user: { id: string } };

/** Скользящее окно на человека (в памяти процесса): защита от случайного шквала запросов на запись. */
export class WriteLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(private readonly windowMs: number, private readonly max: number) {}
  allow(key: string, now = Date.now()): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (v.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
    return true;
  }
}

/** «Запоминание стихов»: всё только для авторизованного владельца (userId берётся из токена, чужие карточки недоступны). */
@Controller('memorize')
@UseGuards(JwtAuthGuard)
export class MemorizeController {
  private readonly limiter = new WriteLimiter(C.writeRateLimit.windowMs, C.writeRateLimit.max);
  constructor(private readonly memorize: MemorizeService) {}

  private write(req: AuthedReq) {
    if (!this.limiter.allow(req.user.id)) throw new HttpException({ code: 'rate_limited' }, HttpStatus.TOO_MANY_REQUESTS);
  }

  @Get()
  overview(@Req() req: AuthedReq) {
    return this.memorize.overview(req.user.id);
  }

  @Get('queue')
  queue(@Req() req: AuthedReq) {
    return this.memorize.queue(req.user.id);
  }

  @Post()
  add(@Req() req: AuthedReq, @Body() body: Record<string, unknown>) {
    this.write(req);
    return this.memorize.add(req.user.id, {
      translation: body?.translation as string,
      bookId: body?.bookId as string,
      chapter: body?.chapter as number,
      verseStart: body?.verseStart as number,
      verseEnd: (body?.verseEnd ?? body?.verseStart) as number,
    });
  }

  @Post(':id/answer')
  @HttpCode(200)
  answer(@Req() req: AuthedReq, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    this.write(req);
    return this.memorize.answer(req.user.id, id, body ?? {});
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Req() req: AuthedReq, @Param('id') id: string) {
    this.write(req);
    await this.memorize.remove(req.user.id, id);
  }
}
