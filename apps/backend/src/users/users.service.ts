import {
  CHAT_PREFS_MAX_BYTES,
  jsonBytes,
  sanitizeChatBackgrounds,
  sanitizeFontPrefs,
} from 'src/config/chat-prefs';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { authUserCache } from '../auth/auth-user-cache';
import { PrismaService } from '../prisma/prisma.service';
import { TtlCache } from '../common/ttl-cache';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { normalizeUsernameHandle } from './username.util';
import { PUBLIC_USER_PROFILE_SELECT } from '../common/public-user';
import { FriendsService } from '../friends/friends.service';
import { adminCan } from '../admin/access/role-registry';
import { buildProfileStats, parseBibleProgress } from './profile-stats';
import { totalPlayOf, type PlayFields } from '../kingdom/kingdom.playtime';
import {
  applyVisit,
  effectiveStreak,
  isPlausibleYmd,
  sanitizeSeed,
} from './day-streak';
import { canUseBubbleStyles } from '../config/bubble-styles';

const ACTIVITY_CACHE_MS = 60_000;
/** Префиксы тестовых логинов: `autotest|autoui|autoreopen` и `test*` (зеркало apps/web/src/lib/testerUsers.ts). */
const TESTER_USERNAME_PREFIXES = ['autotest', 'autoui', 'autoreopen', 'test'];

function latestDate(a?: Date | null, b?: Date | null): Date | undefined {
  if (a && b) return a.getTime() >= b.getTime() ? a : b;
  return a ?? b ?? undefined;
}

const profileSelect = {
  id: true,
  email: true,
  username: true,
  nickname: true,
  createdAt: true,
  lastSeenAt: true,
  isActive: true,
  avatarUrl: true,
  themeForegroundHex: true,
  themeBackgroundHex: true,
  themeFontKey: true,
  bio: true,
  bubbleStyle: true,
  chatBackgrounds: true,
  fontPrefs: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private friends: FriendsService,
  ) {}

  /** Каталог для одного зрителя: single-flight + 5 с кэша — всплеск запросов (старт приложения, friends:changed) не множит запросы. */
  private readonly directoryCache = new TtlCache<Array<Record<string, unknown> & { id: string }>>(5_000, 500);

  // Отримати всіх користувачів. «Був у мережі» бачать лише друзі (і сам користувач): в решти lastSeenAt = null.
  getAllUsers(viewerId: string) {
    return this.directoryCache.get(viewerId, () => this.buildDirectory(viewerId));
  }

  private async buildDirectory(viewerId: string) {
    const [users, friendIds] = await Promise.all([
      this.prisma.user.findMany({
        // справочник виден всем: без email и прочего приватного
        select: PUBLIC_USER_PROFILE_SELECT,
        orderBy: { createdAt: 'asc' },
      }),
      this.friends.friendIds(viewerId),
    ]);
    // Админ видит «был в сети» у всех.
    const viewerIsAdmin = adminCan(viewerId, 'users.view');
    // Активность нужна только тем, чей lastSeenAt зритель вправе увидеть (он сам, друзья, у админа - все):
    // раньше считалась по ВСЕЙ таблице сообщений для всех пользователей.
    const visibleIds = viewerIsAdmin
      ? users.map((u) => u.id)
      : [viewerId, ...friendIds];
    const activity = await this.getLastActivityFor(visibleIds);
    return this.applyLastSeen(users, viewerId, viewerIsAdmin, friendIds, activity);
  }

  private applyLastSeen<T extends { id: string; lastSeenAt: Date | null }>(
    users: T[],
    viewerId: string,
    viewerIsAdmin: boolean,
    friendIds: ReadonlySet<string>,
    activity: Map<string, Date>,
  ) {
    // `lastSeenAt` пишеться лише при відключенні сокета; у кого його ще немає, відновлюємо
    // з останнього повідомлення чи входу — щоб список учасників мав чесний порядок.
    return users.map((user) => ({
      ...user,
      lastSeenAt:
        viewerIsAdmin || user.id === viewerId || friendIds.has(user.id)
          ? (latestDate(user.lastSeenAt, activity.get(user.id)) ?? null)
          : null,
    }));
  }

  /**
   * Серверная пагинация и поиск по каталогу: `q` — подстрока ника/логина, `cursor` — id последнего элемента
   * предыдущей страницы. Правила видимости lastSeenAt те же, что у полного списка.
   */
  async searchUsers(
    viewerId: string,
    opts: { q?: string; limit?: number; cursor?: string; ids?: string[] },
  ) {
    const limit = Math.min(Math.max(Math.floor(opts.limit ?? 50) || 50, 1), 200);
    const q = opts.q?.trim().slice(0, 64);
    // Пакетный поиск по id (имена/аватары отправителей): до 100 id за запрос, без пагинации.
    const ids = opts.ids?.filter(Boolean).slice(0, 100);
    const where: Prisma.UserWhereInput = ids
      ? { id: { in: ids } }
      : {
          // тестовые аккаунты не показываем (то же правило, что lib/testerUsers на клиенте)
          NOT: TESTER_USERNAME_PREFIXES.map((prefix) => ({
            username: { startsWith: prefix, mode: 'insensitive' as const },
          })),
          ...(q
            ? {
                OR: [
                  { username: { contains: q, mode: 'insensitive' as const } },
                  { nickname: { contains: q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        };
    const [rows, friendIds, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: PUBLIC_USER_PROFILE_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: ids ? undefined : limit + 1,
        ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      }),
      this.friends.friendIds(viewerId),
      // общее число нужно только первой странице (счётчик «в сети из N»)
      opts.cursor || ids ? Promise.resolve<number | null>(null) : this.prisma.user.count({ where }),
    ]);
    const hasMore = !ids && rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const viewerIsAdmin = adminCan(viewerId, 'users.view');
    const visibleIds = page
      .map((u) => u.id)
      .filter((id) => viewerIsAdmin || id === viewerId || friendIds.has(id));
    const activity = await this.getLastActivityFor(visibleIds);
    return {
      items: this.applyLastSeen(page, viewerId, viewerIsAdmin, friendIds, activity),
      nextCursor: hasMore ? page[page.length - 1].id : null,
      ...(total === null ? {} : { total }),
    };
  }

  private readonly activityById = new Map<string, { at: number; date: Date | null }>();

  /**
   * Остання активність (повідомлення / вхід) для заданих користувачів; кеш на хвилину по id.
   * Запит — по індексу (senderId, createdAt): MAX без сканування всієї таблиці повідомлень.
   */
  private async getLastActivityFor(ids: string[]): Promise<Map<string, Date>> {
    const now = Date.now();
    const result = new Map<string, Date>();
    const missing: string[] = [];
    for (const id of new Set(ids)) {
      const hit = this.activityById.get(id);
      if (hit && now - hit.at < ACTIVITY_CACHE_MS) {
        if (hit.date) result.set(id, hit.date);
      } else {
        missing.push(id);
      }
    }
    if (missing.length) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string; last: Date | null }>>`
        SELECT s.id AS id,
               GREATEST(
                 (SELECT MAX(m."createdAt") FROM "Message" m WHERE m."senderId" = s.id),
                 (SELECT MAX(rs."createdAt") FROM "RefreshSession" rs WHERE rs."userId" = s.id)
               ) AS last
        FROM unnest(${missing}::text[]) AS s(id)
      `;
      if (this.activityById.size > 20_000) this.activityById.clear();
      for (const row of rows) {
        this.activityById.set(row.id, { at: now, date: row.last });
        if (row.last) result.set(row.id, row.last);
      }
    }
    return result;
  }

  // Отримати одного користувача за id
  async getUserById(id: string, viewerId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_PROFILE_SELECT,
    });

    if (!user) throw new NotFoundException('Пользователь не найден');

    // «Был в сети» - друзьям, самому пользователю и админу
    if (id !== viewerId && !(await this.friends.areFriends(viewerId, id))) {
      if (adminCan(viewerId, 'users.view')) return user;
      return { ...user, lastSeenAt: null };
    }
    return user;
  }

  /** Публичная сводка профиля: серия, чтение Библии, сохранённые стихи, друзья и статистика «Отары». */
  async getUserStats(id: string) {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: {
        streakLastYmd: true,
        streakCount: true,
        bibleChaptersRead: true,
        bibleLastBook: true,
        bibleLastChapter: true,
        bibleLastReadAt: true,
        quizGames: true,
        quizWins: true,
        flockProfile: {
          select: {
            rubies: true,
            games: true,
            bestMass: true,
            eaten: true,
            coliseumWins: true,
            topMs: true,
          },
        },
        _count: { select: { savedVerses: true } },
      },
    });
    if (!row) throw new NotFoundException('Пользователь не найден');
    const today = new Date().toISOString().slice(0, 10);
    const streak = effectiveStreak(
      { lastYmd: row.streakLastYmd, count: row.streakCount },
      today,
    );
    const friends = (await this.friends.friendIds(id)).size;
    const learned = await this.prisma.memorizeVerse.findMany({
      where: { userId: id, learnedAt: { not: null } },
      select: { verseStart: true, verseEnd: true },
    });
    const memorized = learned.reduce((n, r) => n + (r.verseEnd - r.verseStart + 1), 0);
    const rooms = await this.prisma.kingdomRoom.findMany({
      where: { OR: [{ ownerId: id }, { guestId: id }] },
      select: { chapter: true, state: true },
    });
    const kingdoms = rooms.map((r) => ({ chapter: r.chapter, playMs: r.state ? totalPlayOf(r.state as PlayFields) : 0 }));
    return buildProfileStats(row, streak, row._count.savedVerses, friends, memorized, kingdoms);
  }

  /** Клиент присылает свой прогресс чтения: число глав только растёт, последнее место перезаписывается. */
  async recordBibleProgress(userId: string, body: unknown) {
    const input = parseBibleProgress(body);
    if (!input) throw new BadRequestException('Некорректный прогресс');
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { bibleChaptersRead: true },
    });
    if (!row) throw new NotFoundException('Пользователь не найден');
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        bibleChaptersRead: Math.max(row.bibleChaptersRead, input.chapters),
        ...(input.lastBook
          ? {
              bibleLastBook: input.lastBook,
              bibleLastChapter: input.lastChapter,
              bibleLastReadAt: new Date(),
            }
          : {}),
      },
    });
    return { ok: true };
  }

  /**
   * Засчитывает сегодняшний визит (день - по календарю клиента) и возвращает серию. Идемпотентно в пределах дня.
   * `seed` - одноразовый перенос серии из старого localStorage: берётся лишь если на сервере серии ещё не было.
   * Запись условная (compare-and-swap по прежнему дню): две вкладки не засчитают один день дважды.
   */
  async recordStreakVisit(userId: string, ymd: unknown, seed?: unknown) {
    if (!isPlausibleYmd(ymd, Date.now()))
      throw new BadRequestException('Некорректная дата');
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { streakLastYmd: true, streakCount: true },
    });
    if (!row) throw new NotFoundException('Пользователь не найден');
    let prev = { lastYmd: row.streakLastYmd, count: row.streakCount };
    if (!prev.lastYmd) prev = sanitizeSeed(seed, ymd) ?? prev;
    const next = applyVisit(prev, ymd);
    if (next.lastYmd !== row.streakLastYmd || next.count !== row.streakCount) {
      await this.prisma.user.updateMany({
        where: { id: userId, streakLastYmd: row.streakLastYmd },
        data: { streakLastYmd: next.lastYmd, streakCount: next.count },
      });
    }
    return {
      streak: effectiveStreak(next, ymd),
      countedToday: next.lastYmd === ymd,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const hasIdentity =
      dto.username !== undefined || dto.nickname !== undefined;
    const hasAppearance =
      dto.themeForegroundHex !== undefined ||
      dto.themeBackgroundHex !== undefined ||
      dto.themeFontKey !== undefined;
    const hasBio = dto.bio !== undefined;
    const hasBubbleStyle = dto.bubbleStyle !== undefined;
    const hasChatBackgrounds = dto.chatBackgrounds !== undefined;
    const hasFontPrefs = dto.fontPrefs !== undefined;

    if (
      !hasIdentity &&
      !hasAppearance &&
      !hasBio &&
      !hasBubbleStyle &&
      !hasChatBackgrounds &&
      !hasFontPrefs
    ) {
      throw new BadRequestException('Нет данных для обновления');
    }

    const nextUsername =
      dto.username !== undefined
        ? normalizeUsernameHandle(dto.username)
        : undefined;
    const nextNickname =
      dto.nickname !== undefined ? dto.nickname.trim() : undefined;

    if (nextNickname !== undefined && !nextNickname) {
      throw new BadRequestException('Ник не может быть пустым');
    }

    if (nextUsername !== undefined) {
      const taken = await this.prisma.user.findFirst({
        where: { username: nextUsername, NOT: { id: userId } },
        select: { id: true },
      });
      if (taken) {
        throw new ConflictException('Этот @username уже занят');
      }
    }

    const themeFg =
      dto.themeForegroundHex === undefined
        ? undefined
        : dto.themeForegroundHex === null || dto.themeForegroundHex === ''
          ? null
          : dto.themeForegroundHex;
    const themeBg =
      dto.themeBackgroundHex === undefined
        ? undefined
        : dto.themeBackgroundHex === null || dto.themeBackgroundHex === ''
          ? null
          : dto.themeBackgroundHex;
    const themeFont =
      dto.themeFontKey === undefined
        ? undefined
        : dto.themeFontKey === null || dto.themeFontKey === ''
          ? null
          : dto.themeFontKey;

    const nextBio =
      dto.bio === undefined
        ? undefined
        : dto.bio.trim() === ''
          ? null
          : dto.bio.trim();

    // личные фоны и шрифты: размер ограничен, значения чистятся по спискам (config/chat-prefs.ts); null - сброс
    if (
      (hasChatBackgrounds &&
        jsonBytes(dto.chatBackgrounds) > CHAT_PREFS_MAX_BYTES) ||
      (hasFontPrefs && jsonBytes(dto.fontPrefs) > CHAT_PREFS_MAX_BYTES)
    ) {
      throw new BadRequestException('Слишком большие настройки чата');
    }
    const chatBackgrounds = hasChatBackgrounds
      ? sanitizeChatBackgrounds(dto.chatBackgrounds)
      : null;
    const fontPrefs = hasFontPrefs ? sanitizeFontPrefs(dto.fontPrefs) : null;

    if (hasBubbleStyle && dto.bubbleStyle !== 'default') {
      // при BUBBLE_STYLES_ACCESS = 'admin' (тестовый режим) менять стиль может только админ; при 'all' - любой
      if (!canUseBubbleStyles(userId)) {
        throw new ForbiddenException('Стили пузырей пока недоступны');
      }
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(hasBubbleStyle ? { bubbleStyle: dto.bubbleStyle } : {}),
          ...(hasChatBackgrounds
            ? {
                chatBackgrounds: chatBackgrounds
                  ? (chatBackgrounds as unknown as Prisma.InputJsonValue)
                  : Prisma.DbNull,
              }
            : {}),
          ...(hasFontPrefs
            ? {
                fontPrefs: fontPrefs
                  ? (fontPrefs as unknown as Prisma.InputJsonValue)
                  : Prisma.DbNull,
              }
            : {}),
          ...(nextUsername !== undefined ? { username: nextUsername } : {}),
          ...(nextNickname !== undefined ? { nickname: nextNickname } : {}),
          ...(themeFg !== undefined ? { themeForegroundHex: themeFg } : {}),
          ...(themeBg !== undefined ? { themeBackgroundHex: themeBg } : {}),
          ...(themeFont !== undefined ? { themeFontKey: themeFont } : {}),
          ...(nextBio !== undefined ? { bio: nextBio } : {}),
        },
        select: profileSelect,
      });
      // JwtStrategy кешує користувача на 30 с: власна правка має бути видна одразу.
      authUserCache.invalidate(userId);
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = error.meta?.target;
        const fields = Array.isArray(target)
          ? target.map((item) => String(item).toLowerCase())
          : [];
        if (fields.some((f) => f.includes('username'))) {
          throw new ConflictException('Этот @username уже занят');
        }
      }
      throw error;
    }
  }

  async setAvatarUrl(userId: string, avatarUrl: string) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      select: profileSelect,
    });
    authUserCache.invalidate(userId);
    return updated;
  }

  async getAvatarLikesReceivedCount(targetUserId: string) {
    const count = await this.prisma.avatarLike.count({
      where: { targetUserId },
    });
    return { receivedCount: count };
  }

  async getAvatarLikeState(targetUserId: string, viewerId: string) {
    const [receivedCount, existing] = await Promise.all([
      this.prisma.avatarLike.count({ where: { targetUserId } }),
      this.prisma.avatarLike.findUnique({
        where: {
          targetUserId_likerUserId: { targetUserId, likerUserId: viewerId },
        },
      }),
    ]);
    return {
      receivedCount: receivedCount,
      likedByMe: Boolean(existing),
    };
  }

  async toggleAvatarLike(targetUserId: string, likerUserId: string) {
    if (targetUserId === likerUserId) {
      throw new BadRequestException('Нельзя лайкнуть свой аватар');
    }

    const targetExists = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!targetExists) {
      throw new NotFoundException('Пользователь не найден');
    }

    const existing = await this.prisma.avatarLike.findUnique({
      where: {
        targetUserId_likerUserId: { targetUserId, likerUserId },
      },
    });

    if (existing) {
      await this.prisma.avatarLike.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.avatarLike.create({
        data: { targetUserId, likerUserId },
      });
    }

    return this.getAvatarLikeState(targetUserId, likerUserId);
  }

  async hiddenChats(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { hiddenChatIds: true } });
    return { ids: user?.hiddenChatIds ?? [] };
  }

  /** Только список скрытых: сами переписки, участие в комнатах и уведомления не меняются. */
  async setHiddenChats(userId: string, ids: string[], hidden: boolean) {
    const current = new Set((await this.hiddenChats(userId)).ids);
    for (const id of ids) {
      if (hidden) current.add(id);
      else current.delete(id);
    }
    const next = [...current].slice(-500);
    await this.prisma.user.update({ where: { id: userId }, data: { hiddenChatIds: next } });
    return { ids: next };
  }
}
