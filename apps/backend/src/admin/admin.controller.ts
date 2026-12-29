import {
  Body,
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { isAdminDashboardUsername } from 'src/config/admin-dashboard';
import { PasswordResetService } from 'src/auth/password-reset.service';
import { authUserCache } from 'src/auth/auth-user-cache';
import { PrismaService } from 'src/prisma/prisma.service';
import { AdminGuard } from './admin.guard';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { PuzzleUserImagesService } from 'src/chat/puzzle/user-images/puzzle-user-images.service';
import { activeMemberWhere, isRecentlyActive } from './member-activity';
import { ServerMetricsService } from './server-metrics.service';
import { CpuBenchmarkService } from './cpu-benchmark.service';
import { DbLatencyService } from './db-latency.service';
import { describeDatabaseUrl, describeServerLocation } from 'src/prisma/db-info';
import { ChatGateway } from 'src/chat/chat.gateway';
import { FlockGateway } from 'src/flock/flock.gateway';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import { PushService } from 'src/push/push.service';
import { WatchPartyService } from 'src/watch-party/watch-party.service';
import { AdminStatsService } from './admin-stats.service';
import { AdminOverviewService } from './admin-overview.service';
import { backgroundTasks, taskStatus } from './background-tasks';
import { RateLimiter } from './admin-rate-limit';
import { AdminAnnouncementsService } from './admin-announcements.service';
import { isValidPromoCards, normalizePromoCards } from './promo-cards';
import { normalizeAnnouncementHref, normalizeAnnouncementTitle } from './announcement-fields';
import { resolveGlobalRoomId } from 'src/config/global-room';
import { PUBLIC_USER_SELECT } from 'src/common/public-user';

/** Пауза между рассылками «всем»: защита от двойного нажатия и случайного повтора. */
const BROADCAST_COOLDOWN_MS = 60_000;
/** Пауза между объявлениями: защита от двойного нажатия. */
const ANNOUNCEMENT_COOLDOWN_MS = 5_000;

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: ServerMetricsService,
    private readonly chatGateway: ChatGateway,
    private readonly cpuBenchmark: CpuBenchmarkService,
    private readonly dbLatency: DbLatencyService,
    private readonly flockRubies: FlockRubiesService,
    private readonly flockGateway: FlockGateway,
    private readonly puzzleImages: PuzzleUserImagesService,
    private readonly push: PushService,
    private readonly passwordReset: PasswordResetService,
    private readonly watchParty: WatchPartyService,
    private readonly stats: AdminStatsService,
    private readonly announcements: AdminAnnouncementsService,
    private readonly overviewService: AdminOverviewService,
    private readonly kingdomGateway: KingdomGateway,
  ) {}

  private lastBroadcastAt = 0;
  /** Не чаще 3 ручных запусков одной задачи в минуту. */
  private readonly taskRuns = new RateLimiter(3, 60_000);
  private lastAnnouncementAt = 0;

  private normalizeUsername(value: string | null | undefined): string {
    return value?.trim().toLowerCase() ?? '';
  }

  /** Полная картина для вкладки «Обзор»: вердикт, сервер, БД, пуши, ошибки, копии. Только чтение; кэш 15/60 с; не чаще 30 раз в минуту. */
  @Get('overview')
  async overview() {
    if (this.overviewService.tooMany()) {
      throw new HttpException('overview_rate_limited', HttpStatus.TOO_MANY_REQUESTS);
    }
    const [overview, usersOnline] = [await this.overviewService.overview(), this.chatGateway.getRealtimeStats()];
    return { ...overview, realtime: { onlineUsers: usersOnline.onlineUsers, sockets: usersOnline.connectedSockets } };
  }

  /** Вкладка «Процессы»: фоновые задачи (когда запускались, чем закончились) и состояние игровых серверов. Только чтение. */
  @Get('processes')
  processes() {
    const now = Date.now();
    const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
    const tasks = backgroundTasks.snapshot().map((t) => ({
      id: t.id,
      intervalMs: t.intervalMs,
      lastRunAt: iso(t.lastRunAt),
      nextRunAt: iso(t.nextRunAt),
      lastSuccessAt: iso(t.lastSuccessAt),
      lastDurationMs: t.lastDurationMs,
      lastError: t.lastError,
      lastErrorAt: iso(t.lastErrorAt),
      runs: t.runs,
      successes: t.successes,
      failures: t.failures,
      manual: t.manual,
      unavailable: t.unavailable,
      history: t.history.map((r) => ({ ...r, at: iso(r.at) })),
      status: taskStatus(t, now),
    }));
    return {
      generatedAt: new Date(now).toISOString(),
      tasks,
      games: {
        flock: { arenas: this.flockGateway.getAdminStats().map((a) => ({ id: a.id, mode: a.mode, mapId: a.mapId, humans: a.humans, bots: a.bots, hz: a.hz, lateMs: a.load?.lateMs ?? null, mapChangesAt: a.mapChangesAt ?? null })), maps: this.flockGateway.mapAdmin() },
        kingdoms: this.kingdomGateway.getStats(),
      },
    };
  }

  /** Ручной запуск фоновой задачи. Не ждёт завершения; параллельно с уже идущим запуском не стартует. */
  @Post('processes/:id/run')
  runProcess(@Param('id') id: string) {
    this.taskRuns.check(id);
    const result = backgroundTasks.runNow(id);
    if (result === 'unknown') throw new NotFoundException('task_not_found');
    if (result !== 'started') throw new ConflictException(result === 'busy' ? 'task_running' : 'task_not_runnable');
    return { ok: true };
  }

  /** Стан сервера для вкладки «Процеси»: процес, хост, БД, реалтайм. */
  @Get('server')
  async serverStatus() {
    const dbStartedAt = performance.now();
    const [dbOk, usersTotal, usersActive] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(
        () => true,
        () => false,
      ),
      this.prisma.user.count(),
      this.prisma.user.count({ where: activeMemberWhere() }),
    ]);
    const dbPingMs = Math.round((performance.now() - dbStartedAt) * 10) / 10;
    const { pool } = this.prisma;

    return {
      generatedAt: new Date().toISOString(),
      ...this.metrics.snapshot(),
      db: {
        ok: dbOk,
        /** Час відповіді трьох паралельних запитів (ping + 2 count) — верхня оцінка RTT до БД. */
        pingMs: dbPingMs,
        pool: {
          total: pool.totalCount,
          idle: pool.idleCount,
          waiting: pool.waitingCount,
          max: pool.options.max ?? 10,
        },
        /** Де база (хост з DATABASE_URL: на цьому ж сервері чи ні) і де сервер (SERVER_PROVIDER / SERVER_REGION, за замовчуванням Hetzner). */
        location: {
          database: describeDatabaseUrl(),
          server: describeServerLocation(),
        },
        /** Чистий RTT до БД (SELECT 1 x50); null - ще не мірили. */
        latency: this.dbLatency.latest(),
      },
      realtime: this.chatGateway.getRealtimeStats(),
      /** Арени «Отари»: люди, боти, нагрузка и последние решения регулятора ботов. */
      flock: { arenas: this.flockGateway.getAdminStats(), says: this.flockGateway.recentSays(), maps: this.flockGateway.mapAdmin() },
      users: { total: usersTotal, active: usersActive },
    };
  }

  /** Заміряти RTT до БД: 50 `SELECT 1` на одному з'єднанні (~5 с при 100 мс RTT). */
  @Post('db-latency')
  async runDbLatency() {
    return this.dbLatency.measure();
  }

  /** Останній замір швидкості CPU (null - ще не міряли від запуску процесу). */
  @Get('cpu-benchmark')
  latestCpuBenchmark() {
    return { result: this.cpuBenchmark.latest() };
  }

  /** Заміряти швидкість ядра цього сервера відносно M2 (синхронно, ~100 мс). */
  @Post('cpu-benchmark')
  runCpuBenchmark() {
    return this.cpuBenchmark.run();
  }

  /** Усі учасники: максимум полів для огляду в адмінці. */
  @Get('members')
  async listMembers() {
    const rows = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        username: true,
        nickname: true,
        createdAt: true,
        isActive: true,
        lastSeenAt: true,
        avatarUrl: true,
      },
    });
    // «Активний» в адмінці: акаунт увімкнено й заходив за останні 2 місяці (прапорець у БД не змінюємо).
    const now = Date.now();
    return rows.map((m) => ({ ...m, isActive: isRecentlyActive(m, now) }));
  }

  /** Рубіни, куплені скіни, статистика й історія транзакцій учасника. */
  @Get('members/:id/flock')
  memberFlock(@Param('id') id: string) {
    return this.flockRubies.adminOverview(id);
  }

  /** Нарахувати (amount > 0) або списати (amount < 0) рубіни; причина обов'язкова. */
  @Post('members/:id/rubies')
  async adjustRubies(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: { amount?: unknown; reason?: unknown },
  ) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.flockRubies.adminAdjust(
      actor.id,
      id,
      typeof body?.amount === 'number' ? body.amount : NaN,
      typeof body?.reason === 'string' ? body.reason : '',
    );
  }

  /** Нарахувати (amount > 0) або списати (amount < 0) смарагди; причина обов'язкова, запис у журналі смарагдів. */
  @Post('members/:id/emeralds')
  async adjustEmeralds(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: { amount?: unknown; reason?: unknown },
  ) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.flockRubies.adminAdjustEmeralds(
      actor.id,
      id,
      typeof body?.amount === 'number' ? body.amount : NaN,
      typeof body?.reason === 'string' ? body.reason : '',
    );
  }

  /** Скоригувати лічильник перемог над тигром («Арена»); причина обов'язкова, запис у журналі. */
  @Post('members/:id/coliseum')
  async adjustColiseum(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: { amount?: unknown; reason?: unknown },
  ) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.flockRubies.adminAdjustColiseumWins(
      actor.id,
      id,
      typeof body?.amount === 'number' ? body.amount : NaN,
      typeof body?.reason === 'string' ? body.reason : '',
    );
  }

  /** Видати учаснику скін «Отари» безкоштовно (в т.ч. «Легендарний», поки продаж закрито). */
  @Post('members/:id/skins')
  async grantSkin(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: { skin?: unknown },
  ) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.flockRubies.adminGrantSkin(
      actor.id,
      id,
      typeof body?.skin === 'number' ? body.skin : NaN,
    );
  }

  /** Видати учаснику артефакт «Отари» безкоштовно (рубіни не списуються). */
  @Post('members/:id/artifacts')
  async grantArtifact(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: { artifact?: unknown },
  ) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.flockRubies.adminGrantArtifact(
      actor.id,
      id,
      typeof body?.artifact === 'number' ? body.artifact : NaN,
    );
  }

  /** Карта «Отари»: призначити наступній створеній арені (mapId = null - зняти) і/або закрити чинні арени для нових гравців. */
  @Post('flock/next-map')
  setFlockNextMap(@Body() body: { mapId?: unknown; retire?: unknown; recreateEmpty?: unknown }) {
    if (body?.mapId !== undefined) {
      const id = body.mapId === null ? null : typeof body.mapId === 'number' ? body.mapId : NaN;
      if (!this.flockGateway.setNextMap(Number.isInteger(id as number) || id === null ? (id as number | null) : null)) {
        throw new BadRequestException('invalid_map');
      }
    }
    if (body?.retire === true) this.flockGateway.retireArenas();
    if (body?.recreateEmpty === true) this.flockGateway.recreateEmptyArenas();
    return this.flockGateway.mapAdmin();
  }

  /** Статистика: регистрации по дням, активность по часам, самые читаемые книги. */
  @Get('stats')
  getStats(@Query('days') days?: string) {
    return this.stats.getStats(Number(days) || 30);
  }

  /** Переключатель: показывать ли пользователям окно «Что нового» при запуске. */
  @Get('whats-new-popup')
  async getWhatsNewPopup() {
    return { enabled: await this.announcements.whatsNewPopupEnabled() };
  }

  @Post('whats-new-popup')
  setWhatsNewPopup(@Body() body: { enabled?: unknown }) {
    if (typeof body?.enabled !== 'boolean') throw new BadRequestException('invalid_enabled');
    return this.announcements.setWhatsNewPopup(body.enabled);
  }

  /** Вид таб-бара: подписи и «пузырёк» активной вкладки. */
  @Get('tab-bar')
  getTabBar() {
    return this.announcements.tabBarConfig();
  }

  @Post('tab-bar')
  setTabBar(@Body() body: { labels?: unknown; activeBubble?: unknown }) {
    if (typeof body?.labels !== 'boolean' || typeof body?.activeBubble !== 'boolean') {
      throw new BadRequestException('invalid_tab_bar');
    }
    return this.announcements.setTabBarConfig({ labels: body.labels, activeBubble: body.activeBubble });
  }

  /** Сезонная вкладка «Вифлеем»: включение и даты. */
  @Get('bethlehem')
  getBethlehem() {
    return this.announcements.bethlehemConfig();
  }

  @Post('bethlehem')
  setBethlehem(@Body() body: { enabled?: unknown; startsAt?: unknown; endsAt?: unknown }) {
    if (typeof body?.enabled !== 'boolean') throw new BadRequestException('invalid_enabled');
    for (const k of ['startsAt', 'endsAt'] as const) {
      const v = body[k];
      if (v !== null && v !== undefined && v !== '' && (typeof v !== 'string' || !Number.isFinite(Date.parse(v)))) throw new BadRequestException('invalid_date');
    }
    return this.announcements.setBethlehemConfig({
      enabled: body.enabled,
      startsAt: (body.startsAt as string | null | undefined) || null,
      endsAt: (body.endsAt as string | null | undefined) || null,
    });
  }

  /** Промо-плашки над чатами: что крутится слева и справа. */
  @Get('promo-cards')
  getPromoCards() {
    return this.announcements.promoCardsConfig();
  }

  @Post('promo-cards')
  setPromoCards(@Body() body: unknown) {
    if (!isValidPromoCards(body)) throw new BadRequestException('invalid_promo_cards');
    return this.announcements.setPromoCardsConfig(normalizePromoCards(body));
  }

  /** Объявления: последние баннеры (и какой показывается сейчас). */
  @Get('announcements')
  listAnnouncements() {
    return this.announcements.list();
  }

  /**
   * Объявление: баннер в приложении (на `hours` часов) и/или сообщение в общий чат от имени админа.
   * Оба канала необязательны по отдельности, но хотя бы один должен быть включён.
   */
  @Post('announcements')
  async createAnnouncement(
    @Body() body: { text?: unknown; title?: unknown; actionHref?: unknown; banner?: unknown; chat?: unknown; hours?: unknown },
    @Req() req: Request,
  ) {
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 500) throw new BadRequestException('invalid_text');
    const title = normalizeAnnouncementTitle(body?.title);
    if (!title.ok) throw new BadRequestException('invalid_title');
    const actionHref = normalizeAnnouncementHref(body?.actionHref);
    if (!actionHref.ok) throw new BadRequestException('invalid_action_href');
    const banner = body?.banner === true;
    const chat = body?.chat === true;
    if (!banner && !chat) throw new BadRequestException('no_channel');
    const hours = banner ? Math.round(Number(body?.hours ?? 24)) : 0;
    if (banner && !(hours >= 1 && hours <= 168)) throw new BadRequestException('invalid_hours');

    const actor = (req as Request & { user?: { id?: string; username?: string } }).user;
    if (!actor?.id) throw new ForbiddenException('Admin only');

    const now = Date.now();
    if (now - this.lastAnnouncementAt < ANNOUNCEMENT_COOLDOWN_MS) {
      throw new HttpException('broadcast_cooldown', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.lastAnnouncementAt = now;

    let bannerId: string | null = null;
    if (banner) {
      bannerId = (await this.announcements.createBanner(text, hours, actor.id, title.value, actionHref.value)).id;
    }
    let messageId: string | null = null;
    if (chat) {
      const roomId = resolveGlobalRoomId();
      const message = await this.prisma.message.create({
        data: { type: 'TEXT', content: text, senderId: actor.id, roomId },
        include: { sender: { select: PUBLIC_USER_SELECT } },
      });
      await this.chatGateway.broadcastNewChatMessage(roomId, message);
      messageId = message.id;
    }
    // eslint-disable-next-line no-console
    console.log(`admin announcement by ${actor.username ?? 'unknown'}: banner=${bannerId ?? '-'} chat=${messageId ?? '-'}`);
    return { bannerId, messageId };
  }

  /** Снять баннер досрочно. */
  @Delete('announcements/:id')
  stopAnnouncement(@Param('id') id: string) {
    return this.announcements.stop(id);
  }

  /** Push-рассылка: сколько устройств и пользователей получат уведомление. */
  @Get('push/broadcast')
  broadcastRecipients() {
    return this.push.countBroadcastRecipients();
  }

  /** Push-рассылка всем подписанным устройствам (например, «мы переехали на новый сайт»). */
  @Post('push/broadcast')
  async sendBroadcast(
    @Body() body: { title?: unknown; body?: unknown; url?: unknown },
    @Req() req: Request,
  ) {
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const text = typeof body?.body === 'string' ? body.body.trim() : '';
    if (!title || title.length > 80) throw new BadRequestException('invalid_title');
    if (!text || text.length > 300) throw new BadRequestException('invalid_body');

    // Путь внутри приложения: клик по пушу открывает его в уже установленном сайте/PWA.
    let targetUrl = '/chat';
    if (body?.url !== undefined && body.url !== null && body.url !== '') {
      if (
        typeof body.url !== 'string' ||
        !body.url.startsWith('/') ||
        body.url.startsWith('//') ||
        body.url.length > 200
      ) {
        throw new BadRequestException('invalid_url');
      }
      targetUrl = body.url;
    }

    const now = Date.now();
    if (now - this.lastBroadcastAt < BROADCAST_COOLDOWN_MS) {
      throw new HttpException('broadcast_cooldown', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.lastBroadcastAt = now;

    const actor = (req as Request & { user?: { username?: string } }).user
      ?.username;
    const result = await this.push.broadcast({ title, body: text, targetUrl });
    // eslint-disable-next-line no-console
    console.log(`admin push broadcast by ${actor ?? 'unknown'}: ${JSON.stringify(result)}`);
    return result;
  }

  /** «Пазли»: все загруженные пользователями картинки (превью, автор, дата). */
  @Get('puzzle-images')
  listPuzzleImages() {
    return this.puzzleImages.listAll();
  }

  /** Заблокированные для загрузки пазлов. Маршрут до `puzzle-images/:id`, чтобы не путаться с id. */
  @Get('puzzle-image-blocks')
  listPuzzleBlocks() {
    return this.puzzleImages.listBlocks();
  }

  @Delete('puzzle-images/:id')
  async deletePuzzleImage(@Param('id') id: string, @Req() req: Request) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    await this.puzzleImages.remove(id, actor.id, true);
    return { deleted: true };
  }

  /** Заблокировать (blocked = true) или разблокировать пользователю загрузку своих картинок. */
  @Post('puzzle-image-blocks/:userId')
  setPuzzleBlock(@Param('userId') userId: string, @Body() body: { blocked?: unknown }) {
    return this.puzzleImages.setBlocked(userId, body?.blocked !== false);
  }

  /** Лента своїх текстів гравців «Отари» (нові першими; пам'ять процесу): вкладка «Отара» в адмінці. */
  @Get('flock-says')
  flockSays() {
    return { says: this.flockGateway.recentSays() };
  }

  /** Усі чинні муті «Отари» (userId -> until): для фільтра «Заглушені». Маршрут окремий від `members/:id/...`. */
  @Get('flock-mutes')
  flockMutes() {
    return { mutes: this.flockGateway.activeMutes() };
  }

  /** Чи заглушений учасник у своєму тексті «Отари» (пам'ять процесу). */
  @Get('members/:id/flock-mute')
  memberFlockMute(@Param('id') id: string) {
    return { mutedUntil: this.flockGateway.mutedUntil(id) };
  }

  /** Заглушити учасника у своєму тексті «Отари» на minutes хв (0 - зняти); готові фрази лишаються. Без БД. */
  @Post('members/:id/flock-mute')
  setMemberFlockMute(@Param('id') id: string, @Body() body: { minutes?: unknown }) {
    const m = typeof body?.minutes === 'number' && Number.isFinite(body.minutes) ? Math.floor(body.minutes) : NaN;
    if (!(m >= 0 && m <= 60 * 24 * 7)) throw new BadRequestException('invalid_minutes');
    return { mutedUntil: this.flockGateway.muteUser(id, m) };
  }

  /** VIP участника (открывает эксклюзивные скины «Королевства отары»). */
  @Get('members/:id/vip')
  async getMemberVip(@Param('id') id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, select: { isVip: true } });
    if (!u) throw new NotFoundException('member_not_found');
    return { vip: u.isVip };
  }

  @Post('members/:id/vip')
  async setMemberVip(@Param('id') id: string, @Body() body: { vip?: unknown }) {
    if (typeof body?.vip !== 'boolean') throw new BadRequestException('invalid_vip');
    const res = await this.prisma.user.updateMany({ where: { id }, data: { isVip: body.vip } });
    if (res.count === 0) throw new NotFoundException('member_not_found');
    authUserCache.invalidate(id);
    return { vip: body.vip };
  }

  /** Одноразовая ссылка сброса пароля (час): админ передаёт её человеку, почты в проекте нет. */
  @Post('members/:id/password-reset')
  async issuePasswordReset(@Param('id') id: string, @Req() req: Request) {
    const actor = req.user as { id?: string } | undefined;
    if (!id?.trim()) throw new BadRequestException('Member id is required');
    return this.passwordReset.issue(id, actor?.id ?? 'unknown');
  }

  /** «Киношка»: все созданные комнаты (агрегаты) для чистки и входа. */
  @Get('watch-rooms')
  listWatchRooms() {
    return this.watchParty.adminListRooms();
  }

  /** Удалить любую комнату «Киношки» (освобождает память рантайма, участники получат roomDeleted). */
  @Delete('watch-rooms/:id')
  deleteWatchRoom(@Param('id') id: string) {
    return this.watchParty.adminDeleteRoom(id);
  }

  /** Стать участником комнаты, чтобы зайти в неё как обычный зритель. */
  @Post('watch-rooms/:id/join')
  joinWatchRoom(@Param('id') id: string, @Req() req: Request) {
    const actor = req.user as { id?: string } | undefined;
    if (!actor?.id) throw new ForbiddenException('Invalid admin session');
    return this.watchParty.adminJoinRoom(id, actor.id);
  }

  @Delete('members/:id')
  async deleteMember(@Param('id') id: string, @Req() req: Request) {
    const actor = req.user as { id?: string; username?: string } | undefined;
    if (!id?.trim()) {
      throw new BadRequestException('Member id is required');
    }

    if (!actor?.id) {
      throw new ForbiddenException('Invalid admin session');
    }

    if (actor.id === id) {
      throw new ForbiddenException('You cannot delete your own account');
    }

    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, email: true },
    });

    if (!target) {
      throw new NotFoundException('Member not found');
    }

    const targetUsername = this.normalizeUsername(target.username);
    if (targetUsername && isAdminDashboardUsername(targetUsername)) {
      throw new ForbiddenException('Cannot delete another admin account');
    }

    // файлы пользовательских пазлов в Cloudinary удаляем до каскадного удаления строк
    await this.puzzleImages.removeAllOfUser(target.id);
    await this.prisma.user.delete({ where: { id: target.id } });
    authUserCache.invalidate(target.id);
    return {
      id: target.id,
      username: target.username,
      email: target.email,
      deleted: true,
    };
  }
}
