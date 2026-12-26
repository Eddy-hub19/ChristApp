import { BadRequestException, Body, Controller, Get, Post, Req, ServiceUnavailableException, UnauthorizedException, UploadedFiles, UseGuards, UseInterceptors, ForbiddenException } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { BUG_LIMITS, cleanBugField, cleanBugText, sniffImage } from './kingdom.bugs';
import { KingdomBugsService } from './kingdom.bugs.service';
import { KingdomGateway } from './kingdom.gateway';
import { KingdomTesterService } from './kingdom.tester';

/** Отправка баг-репорта тестировщиком: текст и/или до 4 картинок; контекст (глава, место, режим) берётся на сервере. */
@Controller('kingdom-bugs')
@UseGuards(JwtAuthGuard)
export class KingdomBugsController {
  constructor(
    private readonly bugs: KingdomBugsService,
    private readonly gateway: KingdomGateway,
    private readonly prisma: PrismaService,
    private readonly tester: KingdomTesterService,
  ) {}

  /** Мои репорты и счётчик непрочитанных уведомлений (доступно и при выключенном режиме тестировщика). */
  @Get('mine')
  async mine(@Req() req: Request) {
    const userId = (req.user as { id?: string } | undefined)?.id;
    if (!userId) throw new UnauthorizedException();
    return this.bugs.mine(userId);
  }

  /** Уведомления просмотрены: `{ ids? }`, без ids - все. Чужие репорты не затрагиваются. */
  @Post('seen')
  async seen(@Body() body: { ids?: unknown }, @Req() req: Request) {
    const userId = (req.user as { id?: string } | undefined)?.id;
    if (!userId) throw new UnauthorizedException();
    const ids = Array.isArray(body?.ids) ? body.ids.filter((v): v is string => typeof v === 'string').slice(0, 50) : undefined;
    return { unread: await this.bugs.markSeen(userId, ids) };
  }

  @Post()
  @UseInterceptors(
    FilesInterceptor('images', BUG_LIMITS.maxImages, {
      storage: memoryStorage(),
      limits: { fileSize: BUG_LIMITS.maxImageBytes, files: BUG_LIMITS.maxImages, fields: 8 },
    }),
  )
  async create(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body() body: { text?: string; code?: string; version?: string; device?: string },
    @Req() req: Request,
  ) {
    const userId = (req.user as { id?: string } | undefined)?.id;
    if (!userId) throw new UnauthorizedException();
    if (!this.bugs.ready()) throw new ServiceUnavailableException('uploads unavailable');
    const text = cleanBugText(body?.text);
    const list = files ?? [];
    if (!text && list.length === 0) throw new BadRequestException('empty report');
    for (const f of list) {
      if (!f?.buffer?.length || !sniffImage(f.buffer)) throw new BadRequestException('unsupported image');
    }
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase().slice(0, 8) : '';
    let ctx = code ? await this.gateway.manager.bugContext(userId, code) : null;
    let testContext: object | undefined;
    if (code && !ctx && (await this.tester.allowed(userId))) {
      ctx = await this.gateway.testManager.bugContext(userId, code);
      if (ctx) testContext = (await this.tester.bugContext(this.gateway.testManager, code, userId)) ?? undefined;
    }
    if (code && !ctx) throw new ForbiddenException('forbidden');
    this.bugs.rateCheck(userId);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { username: true, nickname: true } });
    const row = await this.bugs.create({
      userId,
      username: user?.nickname?.trim() || user?.username || userId,
      text,
      images: list.map((f) => f.buffer),
      roomCode: ctx?.code ?? '',
      roomName: ctx?.name ?? '',
      chapter: ctx?.chapter ?? 0,
      territory: ctx?.territory ?? -1,
      interior: ctx?.interior ?? -1,
      x: ctx?.x ?? 0,
      y: ctx?.y ?? 0,
      mode: ctx?.mode === 'solo' ? 'solo' : 'coop',
      version: cleanBugField(body?.version, 40),
      device: cleanBugField(body?.device, 200),
      testContext,
    });
    return { ok: true, id: row.id };
  }
}
