import { Body, Controller, Get, Param, Post, Query, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Readable } from 'stream';
import type { ReadableStream } from 'stream/web';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { FeedbackMediaService } from './feedback-media.service';
import { FeedbackService } from './feedback.service';

type Json = Record<string, unknown>;

function me(req: Request) {
  const id = (req.user as { id?: string } | undefined)?.id;
  if (!id) throw new UnauthorizedException();
  return id;
}

/** Байты скриншотов. Без JwtAuthGuard: <img> не шлёт заголовки, пропуск в адресе. */
@Controller('feedback/media')
export class FeedbackFileController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get(':id')
  async stream(@Param('id') id: string, @Query('t') token: string, @Res() res: Response) {
    const origin = await fetch(await this.feedback.file(id, String(token ?? '')));
    res.status(origin.status);
    for (const name of ['content-type', 'content-length']) {
      const value = origin.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader('cache-control', 'private, max-age=600');
    if (!origin.body) {
      res.end();
      return;
    }
    const stream = Readable.fromWeb(origin.body as ReadableStream);
    res.on('close', () => stream.destroy());
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  }
}

@Controller('feedback')
@UseGuards(JwtAuthGuard)
export class FeedbackController {
  constructor(
    private readonly feedback: FeedbackService,
    private readonly media: FeedbackMediaService,
  ) {}

  @Post()
  submit(@Req() req: Request, @Body() body: Json) {
    return this.feedback.submit(me(req), body);
  }

  @Get('mine')
  mine(@Req() req: Request) {
    return this.feedback.mine(me(req));
  }

  @Post('uploads')
  sign(@Req() req: Request) {
    const id = me(req);
    this.feedback.assertMayWrite(id);
    return this.media.sign(id);
  }

  @Post('uploads/:id/complete')
  complete(@Req() req: Request, @Param('id') id: string) {
    return this.media.complete(id, me(req));
  }

  @Get('campaign')
  campaign(@Req() req: Request) {
    return this.feedback.nextCampaign(me(req));
  }

  @Post('campaign/:id/claim')
  claim(@Req() req: Request, @Param('id') id: string) {
    return this.feedback.claimCampaign(me(req), id);
  }

  @Post('prompt')
  prompt(@Req() req: Request, @Body() body: Json) {
    return this.feedback.claimPrompt(me(req), body.version);
  }
}
