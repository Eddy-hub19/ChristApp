import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { PrismaService } from 'src/prisma/prisma.service';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { CHAT_REACTIONS } from 'src/common/chat-reactions';
import { advanceStation, nextTrackId, trackEndsAt, type RadioPosition } from './radio.schedule';
import { backgroundTasks } from 'src/admin/background-tasks';

const STATE_ID = 'main';
const RECENT_LIMIT = 10;
/** Как часто сверяем очередь с Cloudinary. */
const CLOUDINARY_SYNC_MS = 60 * 60_000;

export interface RadioTrackDto {
  id: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  audioUrl: string;
  durationSec: number;
}

export interface RadioStateDto {
  /** false - очередь пуста, эфир офлайн. */
  online: boolean;
  track: RadioTrackDto | null;
  startedAtMs: number | null;
  /** Время сервера в момент ответа: клиент по нему считает сдвиг своих часов. */
  serverNow: number;
}

type Track = RadioTrackDto & { position: number; listens: number };

export interface RadioTrackStats {
  listens: number;
  likes: number;
  liked: boolean;
  /** Последние лайкнувшие (до 3), для маленьких аватарок рядом с сердцем. */
  likers: { id: string; label: string; avatarUrl: string | null }[];
  reactions: { type: string; count: number; mine: boolean }[];
}

const LIKERS_PREVIEW = 3;
const LIKER_SELECT = { createdAt: true, user: { select: { id: true, username: true, nickname: true, avatarUrl: true } } } as const;
type LikerRow = { user: { id: string; username: string; nickname: string | null; avatarUrl: string | null } };
const toLiker = (r: LikerRow) => ({ id: r.user.id, label: r.user.nickname || r.user.username, avatarUrl: r.user.avatarUrl });

/**
 * «Christ Radio»: единый эфир. Сервер - источник истины: хранит, какой трек и с какого момента играет,
 * сам переключает треки по таймеру (при рестарте догоняет по времени) и сообщает об изменениях подписчикам.
 * Расписание в памяти одного процесса: при нескольких инстансах бэкенда нужен общий лидер (см. отчёт).
 */
@Injectable()
export class RadioService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RadioService.name);
  private readonly events = new EventEmitter();
  private queue: Track[] = [];
  private position: RadioPosition | null = null;
  private timer: NodeJS.Timeout | null = null;
  private stopSync: (() => void) | null = null;
  private busy: Promise<void> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async onModuleInit() {
    try {
      await this.reload();
    } catch (err) {
      // таблицы ещё не созданы (миграция не применена) - приложение должно подняться, эфир будет офлайн
      this.log.warn(`Radio disabled until DB is ready: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (this.cloudinary.isReady()) {
      this.stopSync = backgroundTasks.schedule('radio-sync', CLOUDINARY_SYNC_MS, () => this.dropMissingFiles(), { firstRunMs: 15_000, manual: true });
    } else {
      backgroundTasks.markUnavailable('radio-sync', CLOUDINARY_SYNC_MS, 'storage_not_configured');
    }
  }

  /** Убирает из очереди треки, чьё аудио удалили в Cloudinary (иначе в эфире тишина и ошибка загрузки). */
  async dropMissingFiles(): Promise<number> {
    try {
      const rows = await this.prisma.radioTrack.findMany({ select: { id: true, audioUrl: true } });
      const missing = await this.cloudinary.findMissingVideoUrls(rows.map((r) => r.audioUrl));
      const gone = rows.filter((r) => missing.has(r.audioUrl));
      for (const r of gone) await this.deleteTrack(r.id);
      if (gone.length) this.log.log(`radio: removed ${gone.length} track(s) deleted from Cloudinary`);
      return gone.length;
    } catch (err) {
      this.log.warn(`radio: cloudinary sync failed: ${String(err)}`);
      backgroundTasks.fail('radio-sync', err);
      return 0;
    }
  }

  onModuleDestroy() {
    if (this.timer) clearTimeout(this.timer);
    this.stopSync?.();
    this.events.removeAllListeners();
  }

  /** Подписка на смену трека/очереди (для сокет-шлюза). */
  onChange(listener: (state: RadioStateDto) => void) {
    this.events.on('change', listener);
    return () => this.events.off('change', listener);
  }

  /** Операции над очередью выполняются строго по одной, чтобы позиции не гонялись друг с другом. */
  private serial<T>(job: () => Promise<T>): Promise<T> {
    const run = this.busy.then(job, job);
    this.busy = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  getState(now = Date.now()): RadioStateDto {
    const track = this.position ? (this.queue.find((t) => t.id === this.position!.trackId) ?? null) : null;
    return {
      online: Boolean(track),
      track: track ? this.publicTrack(track) : null,
      startedAtMs: track && this.position ? this.position.startedAtMs : null,
      serverNow: now,
    };
  }

  listTracks(): Track[] {
    return this.queue.map((t) => ({ ...t }));
  }

  /** Очередь со статистикой для пользователя: прослушивания, лайки и реакции (с пометкой «моё»). */
  async listTracksWithStats(userId: string) {
    const tracks = this.listTracks();
    if (tracks.length === 0) return [];
    const ids = tracks.map((t) => t.id);
    const [likeCounts, myLikes, reactionCounts, myReactions, recentLikes] = await Promise.all([
      this.prisma.radioTrackLike.groupBy({ by: ['trackId'], where: { trackId: { in: ids } }, _count: { _all: true } }),
      this.prisma.radioTrackLike.findMany({ where: { userId, trackId: { in: ids } }, select: { trackId: true } }),
      this.prisma.radioTrackReaction.groupBy({ by: ['trackId', 'type'], where: { trackId: { in: ids } }, _count: { _all: true } }),
      this.prisma.radioTrackReaction.findMany({ where: { userId, trackId: { in: ids } }, select: { trackId: true, type: true } }),
      this.prisma.radioTrackLike.findMany({ where: { trackId: { in: ids } }, orderBy: { createdAt: 'desc' }, select: { trackId: true, ...LIKER_SELECT } }),
    ]);
    const likers = new Map<string, ReturnType<typeof toLiker>[]>();
    for (const r of recentLikes) {
      const list = likers.get(r.trackId) ?? [];
      if (list.length < LIKERS_PREVIEW) list.push(toLiker(r));
      likers.set(r.trackId, list);
    }
    const likes = new Map(likeCounts.map((r) => [r.trackId, r._count._all]));
    const liked = new Set(myLikes.map((r) => r.trackId));
    const mine = new Set(myReactions.map((r) => `${r.trackId}|${r.type}`));
    return tracks.map((t) => ({
      ...t,
      likes: likes.get(t.id) ?? 0,
      liked: liked.has(t.id),
      likers: likers.get(t.id) ?? [],
      reactions: reactionCounts
        .filter((r) => r.trackId === t.id)
        .map((r) => ({ type: r.type, count: r._count._all, mine: mine.has(`${t.id}|${r.type}`) }))
        .sort((a, b) => b.count - a.count),
    }));
  }

  private async statsFor(trackId: string, userId: string): Promise<RadioTrackStats> {
    const [likes, liked, reactionCounts, myReactions, track, recent] = await Promise.all([
      this.prisma.radioTrackLike.count({ where: { trackId } }),
      this.prisma.radioTrackLike.findUnique({ where: { trackId_userId: { trackId, userId } }, select: { userId: true } }),
      this.prisma.radioTrackReaction.groupBy({ by: ['type'], where: { trackId }, _count: { _all: true } }),
      this.prisma.radioTrackReaction.findMany({ where: { trackId, userId }, select: { type: true } }),
      this.prisma.radioTrack.findUnique({ where: { id: trackId }, select: { listens: true } }),
      this.prisma.radioTrackLike.findMany({ where: { trackId }, orderBy: { createdAt: 'desc' }, take: LIKERS_PREVIEW, select: LIKER_SELECT }),
    ]);
    const mine = new Set(myReactions.map((r) => r.type));
    return {
      listens: track?.listens ?? 0,
      likes,
      liked: Boolean(liked),
      likers: recent.map(toLiker),
      reactions: reactionCounts.map((r) => ({ type: r.type, count: r._count._all, mine: mine.has(r.type) })).sort((a, b) => b.count - a.count),
    };
  }

  /** Лайк трека: повторный вызов снимает его. null - такого трека нет. */
  async toggleLike(trackId: string, userId: string): Promise<RadioTrackStats | null> {
    const exists = await this.prisma.radioTrack.findUnique({ where: { id: trackId }, select: { id: true } });
    if (!exists) return null;
    const key = { trackId_userId: { trackId, userId } };
    const had = await this.prisma.radioTrackLike.findUnique({ where: key, select: { userId: true } });
    if (had) await this.prisma.radioTrackLike.delete({ where: key });
    else await this.prisma.radioTrackLike.create({ data: { trackId, userId } });
    return this.statsFor(trackId, userId);
  }

  /** Эмодзи-реакция из общего набора чатов; повторный вызов снимает её. null - такого трека нет. */
  async toggleReaction(trackId: string, userId: string, type: string): Promise<RadioTrackStats | null> {
    const exists = await this.prisma.radioTrack.findUnique({ where: { id: trackId }, select: { id: true } });
    if (!exists) return null;
    const key = { trackId_userId_type: { trackId, userId, type } };
    const had = await this.prisma.radioTrackReaction.findUnique({ where: key, select: { userId: true } });
    if (had) await this.prisma.radioTrackReaction.delete({ where: key });
    else await this.prisma.radioTrackReaction.create({ data: { trackId, userId, type } });
    return this.statsFor(trackId, userId);
  }

  isAllowedReaction(type: unknown): type is string {
    return typeof type === 'string' && (CHAT_REACTIONS as readonly string[]).includes(type);
  }

  /** Подписка на начало нового трека в эфире (для подсчёта прослушиваний в шлюзе). */
  onTrackStart(listener: (trackId: string) => void) {
    this.events.on('trackStart', listener);
    return () => this.events.off('trackStart', listener);
  }

  /** +n прослушиваний треку (и в БД, и в копии очереди в памяти). */
  async addListens(trackId: string, n: number) {
    if (!Number.isInteger(n) || n <= 0) return;
    await this.prisma.radioTrack.updateMany({ where: { id: trackId }, data: { listens: { increment: n } } });
    const t = this.queue.find((x) => x.id === trackId);
    if (t) t.listens += n;
  }

  async recent() {
    const rows = await this.prisma.radioPlay.findMany({ orderBy: { startedAt: 'desc' }, take: RECENT_LIMIT });
    return rows.map((r) => ({ id: r.id, title: r.title, artist: r.artist, coverUrl: r.coverUrl, startedAtMs: r.startedAt.getTime() }));
  }

  async addTrack(input: { title: string; artist: string; audioUrl: string; coverUrl: string | null; durationSec: number }) {
    return this.serial(async () => {
      const last = await this.prisma.radioTrack.findFirst({ orderBy: { position: 'desc' }, select: { position: true } });
      const row = await this.prisma.radioTrack.create({ data: { ...input, position: (last?.position ?? -1) + 1 } });
      await this.sync();
      return row;
    });
  }

  /**
   * Трек из импорта плейлиста. Без `placeAfterId` (первый трек задачи) встаёт сразу за текущим и тут же включается в эфир;
   * с `placeAfterId` встаёт за этим треком (так плейлист идёт по порядку) и эфир не переключает.
   * Тот же файл повторно не добавляется - берётся уже существующий трек. Возвращает id трека в очереди.
   */
  async addImportedTrack(
    input: { title: string; artist: string; audioUrl: string; coverUrl: string | null; durationSec: number },
    placeAfterId?: string,
  ): Promise<string> {
    return this.serial(async () => {
      let id = (await this.prisma.radioTrack.findFirst({ where: { audioUrl: input.audioUrl }, select: { id: true } }))?.id;
      if (!id) {
        const last = await this.prisma.radioTrack.findFirst({ orderBy: { position: 'desc' }, select: { position: true } });
        id = (await this.prisma.radioTrack.create({ data: { ...input, position: (last?.position ?? -1) + 1 } })).id;
      }
      const ids = (await this.ordered()).map((t) => t.id).filter((x) => x !== id);
      const anchor = placeAfterId ?? this.position?.trackId;
      const at = anchor ? ids.indexOf(anchor) : -1;
      ids.splice(at >= 0 ? at + 1 : 0, 0, id);
      await this.writeOrder(ids);
      if (placeAfterId === undefined && this.position?.trackId !== id) await this.sync({ forceStartFrom: id, restart: true });
      else await this.sync();
      return id;
    });
  }

  /** Удаляет трек; если он играл - эфир сразу переходит на следующий. */
  async deleteTrack(id: string): Promise<boolean> {
    return this.serial(async () => {
      const exists = await this.prisma.radioTrack.findUnique({ where: { id }, select: { id: true, audioUrl: true, coverUrl: true } });
      if (!exists) return false;
      const wasCurrent = this.position?.trackId === id;
      const next = wasCurrent ? nextTrackId(this.asQueue(), id) : null;
      await this.prisma.radioTrack.delete({ where: { id } });
      await this.normalizePositions();
      await this.sync({ forceStartFrom: wasCurrent ? (next === id ? null : next) : undefined, restart: wasCurrent });
      await this.purgeFiles(exists.audioUrl, exists.coverUrl);
      return true;
    });
  }

  /**
   * Чистит Cloudinary после удаления трека: аудио, обложку и кэш импорта (иначе повторный импорт взял бы мёртвую ссылку).
   * Файл, который ещё нужен другому треку очереди, не трогаем. Сбой Cloudinary удаление трека не ломает.
   */
  private async purgeFiles(audioUrl: string, coverUrl: string | null) {
    try {
      const [audioShared, coverShared] = await Promise.all([
        this.prisma.radioTrack.count({ where: { audioUrl } }),
        coverUrl ? this.prisma.radioTrack.count({ where: { coverUrl } }) : 0,
      ]);
      if (audioShared === 0) {
        await this.prisma.importedTrack.deleteMany({ where: { audioUrl } });
        await this.cloudinary.destroyByUrl(audioUrl);
      }
      if (coverUrl && coverShared === 0) {
        const cachedCover = await this.prisma.importedTrack.count({ where: { coverUrl } });
        if (cachedCover === 0) await this.cloudinary.destroyByUrl(coverUrl);
      }
    } catch (err) {
      this.log.warn(`radio: cloudinary cleanup failed: ${String(err)}`);
    }
  }

  async move(id: string, direction: 'up' | 'down'): Promise<boolean> {
    return this.serial(async () => {
      const ids = (await this.ordered()).map((t) => t.id);
      const i = ids.indexOf(id);
      const j = direction === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= ids.length) return i >= 0;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await this.writeOrder(ids);
      await this.sync();
      return true;
    });
  }

  /**
   * Переключает эфир сразу: на `id` или (без него) на следующий по кругу трек; новый трек стартует с начала.
   * В очереди из одного трека «следующий» - он же, играет заново. false - такого трека нет или эфир офлайн.
   */
  async switchTo(id?: string): Promise<boolean> {
    return this.serial(async () => {
      if (this.queue.length === 0) return false;
      const target = id ?? nextTrackId(this.asQueue(), this.position?.trackId ?? null);
      if (!target || !this.queue.some((t) => t.id === target)) return false;
      await this.sync({ forceStartFrom: target, restart: true });
      return true;
    });
  }

  /** «Играть следующим»: трек встаёт сразу за текущим. */
  async playNext(id: string): Promise<boolean> {
    return this.serial(async () => {
      const ids = (await this.ordered()).map((t) => t.id);
      if (!ids.includes(id)) return false;
      const currentId = this.position?.trackId;
      if (currentId && currentId !== id) {
        const rest = ids.filter((x) => x !== id);
        rest.splice(rest.indexOf(currentId) + 1, 0, id);
        await this.writeOrder(rest);
      }
      await this.sync();
      return true;
    });
  }

  async reload() {
    return this.serial(async () => {
      const row = await this.prisma.radioState.findUnique({ where: { id: STATE_ID } });
      this.position =
        row?.currentTrackId && row.startedAt ? { trackId: row.currentTrackId, startedAtMs: row.startedAt.getTime() } : null;
      await this.sync({ silent: true });
    });
  }

  private publicTrack(t: Track): RadioTrackDto {
    return { id: t.id, title: t.title, artist: t.artist, coverUrl: t.coverUrl, audioUrl: t.audioUrl, durationSec: t.durationSec };
  }

  private asQueue() {
    return this.queue.map((t) => ({ id: t.id, durationMs: t.durationSec * 1000 }));
  }

  private async ordered() {
    return this.prisma.radioTrack.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] });
  }

  private async writeOrder(ids: string[]) {
    await this.prisma.$transaction(ids.map((id, position) => this.prisma.radioTrack.update({ where: { id }, data: { position } })));
  }

  private async normalizePositions() {
    await this.writeOrder((await this.ordered()).map((t) => t.id));
  }

  /**
   * Перечитывает очередь, приводит позицию эфира к текущему моменту, сохраняет и (если трек сменился) оповещает.
   * `restart` - текущий трек удалён: эфир начинается заново с `forceStartFrom` (или с первого).
   */
  private async sync(opts: { silent?: boolean; forceStartFrom?: string | null; restart?: boolean } = {}) {
    const before = this.position;
    this.queue = (await this.ordered()).map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      coverUrl: t.coverUrl,
      audioUrl: t.audioUrl,
      durationSec: t.durationSec,
      position: t.position,
      listens: t.listens,
    }));
    const now = Date.now();
    const current = opts.restart ? null : this.position;
    const after = advanceStation(this.asQueue(), current, now, opts.forceStartFrom);
    this.position = after;
    const changed = before?.trackId !== after?.trackId || before?.startedAtMs !== after?.startedAtMs;
    if (changed) await this.persist(after);
    this.arm();
    // очередь могла измениться и без смены трека (порядок/новый трек): клиентам полезно знать и об этом
    if (!opts.silent) this.events.emit('change', this.getState());
  }

  private async persist(pos: RadioPosition | null) {
    const startedAt = pos ? new Date(pos.startedAtMs) : null;
    await this.prisma.radioState.upsert({
      where: { id: STATE_ID },
      create: { id: STATE_ID, currentTrackId: pos?.trackId ?? null, startedAt },
      update: { currentTrackId: pos?.trackId ?? null, startedAt },
    });
    const track = pos ? this.queue.find((t) => t.id === pos.trackId) : null;
    if (pos && track) {
      await this.prisma.radioPlay.create({
        data: { trackId: track.id, title: track.title, artist: track.artist, coverUrl: track.coverUrl, startedAt: new Date(pos.startedAtMs) },
      });
      this.events.emit('trackStart', track.id);
    }
  }

  private arm() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const end = trackEndsAt(this.asQueue(), this.position);
    if (end === null) return;
    // +50 мс, чтобы таймер не сработал чуть раньше границы и не прошёл вхолостую
    const delay = Math.min(Math.max(end - Date.now() + 50, 50), 2_000_000_000);
    this.timer = setTimeout(() => {
      this.serial(() => this.sync()).catch((err) => this.log.warn(`Radio tick failed: ${err instanceof Error ? err.message : String(err)}`));
    }, delay);
    this.timer.unref?.();
  }
}
