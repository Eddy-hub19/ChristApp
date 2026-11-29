import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { RadioService } from 'src/radio/radio.service';
import { RADIO_MAX_SEC, RADIO_MIN_SEC } from 'src/radio/radio.upload';
import { MusicImportGateway } from './music-import.gateway';
import type {
  ImportAudioTrack,
  ImportDoneEvent,
  ImportErrorEvent,
  ImportFailure,
  ImportFailureCode,
  ImportJobSnapshot,
  ImportJobStatus,
  ImportProgressEvent,
  ImportStartedEvent,
} from './music-import.types';
import { parseImportUrl, type PlaylistTrackMeta } from './playlist-meta';
import { YtDlpError, YtDlpService } from './ytdlp.service';

/** Одновременно качаем не больше двух плейлистов на весь сервер: ffmpeg съедает CPU. Треки внутри плейлиста - строго по одному. */
const MAX_CONCURRENT_JOBS = 2;
/** На пользователя: один активный импорт и не больше 4 запусков за час. */
const JOBS_PER_HOUR = 4;
const HOUR_MS = 60 * 60 * 1000;
/** Сколько держим результат завершённого импорта для догрузки после обрыва сокета. */
const JOB_TTL_MS = 30 * 60 * 1000;
/** Подряд столько проверок «вы не бот» - YouTube блокирует IP, дальше качать бессмысленно. */
const BOT_CHECK_ABORT_AFTER = 3;
const QUEUE_ID_RE = /^[A-Za-z0-9:_-]{1,64}$/;

interface Job {
  id: string;
  userId: string;
  queueId: string;
  status: ImportJobStatus;
  total: number;
  tracks: ImportAudioTrack[];
  failures: ImportFailure[];
  /** Последний трек этой задачи в очереди радио: следующий встаёт за ним. До первого - undefined (первый включается сразу). */
  radioAnchorId?: string;
  errorCode?: ImportErrorEvent['code'];
}

@Injectable()
export class MusicImportService {
  private readonly log = new Logger(MusicImportService.name);
  private readonly jobs = new Map<string, Job>();
  private readonly starts = new Map<string, number[]>();
  private running = 0;
  private readonly waiters: Array<() => void> = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
    private readonly ytdlp: YtDlpService,
    private readonly gateway: MusicImportGateway,
    private readonly radio: RadioService,
  ) {}

  /** Валидирует запрос, создаёт фоновую задачу и сразу возвращает её id: скачивание идёт уже после ответа. */
  start(userId: string, rawUrl: unknown, rawRoomId: unknown): { jobId: string; queueId: string } {
    if (!this.cloudinary.isReady()) {
      throw new ServiceUnavailableException('Импорт недоступен: не настроен Cloudinary.');
    }
    const parsed = parseImportUrl(rawUrl);
    if (!parsed) throw new BadRequestException('Нужна ссылка https на плейлист, альбом или видео YouTube');
    if (rawRoomId != null && (typeof rawRoomId !== 'string' || !QUEUE_ID_RE.test(rawRoomId))) {
      throw new BadRequestException('roomId: до 64 символов, буквы, цифры и : _ -');
    }
    for (const job of this.jobs.values()) {
      if (job.userId === userId && job.status === 'running') {
        throw new HttpException('Предыдущий импорт ещё идёт', HttpStatus.CONFLICT);
      }
    }
    this.checkRate(userId);

    const job: Job = {
      id: randomUUID(),
      userId,
      queueId: typeof rawRoomId === 'string' ? rawRoomId : `import:${parsed.key}`,
      status: 'running',
      total: 0,
      tracks: [],
      failures: [],
    };
    this.jobs.set(job.id, job);
    // fire-and-forget: run() сам ловит все ошибки и сообщает о них событием
    void this.run(job, parsed.url);
    return { jobId: job.id, queueId: job.queueId };
  }

  snapshot(userId: string, jobId: string): ImportJobSnapshot {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) throw new NotFoundException('Импорт не найден');
    return {
      jobId: job.id,
      queueId: job.queueId,
      status: job.status,
      total: job.total,
      tracks: job.tracks,
      failures: job.failures,
      errorCode: job.errorCode,
    };
  }

  private checkRate(userId: string) {
    const now = Date.now();
    const recent = (this.starts.get(userId) ?? []).filter((at) => now - at < HOUR_MS);
    if (recent.length >= JOBS_PER_HOUR) {
      this.starts.set(userId, recent);
      throw new HttpException('Слишком часто: можно запустить не больше 4 импортов в час', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.starts.set(userId, recent);
    if (this.starts.size > 5000) {
      for (const [k, list] of this.starts) if (!list.some((at) => now - at < HOUR_MS)) this.starts.delete(k);
    }
  }

  private async acquire() {
    if (this.running < MAX_CONCURRENT_JOBS) {
      this.running += 1;
      return;
    }
    await new Promise<void>((resolve) => this.waiters.push(resolve));
  }

  private release() {
    const next = this.waiters.shift();
    if (next) next(); // слот переходит следующему без изменения счётчика
    else this.running -= 1;
  }

  private emit(job: Job, event: string, payload: unknown) {
    this.gateway.emitToUser(job.userId, event, payload);
  }

  private async run(job: Job, url: string) {
    await this.acquire();
    try {
      await this.process(job, url);
    } catch (err) {
      this.log.error(`import ${job.id} crashed: ${err instanceof Error ? err.stack : String(err)}`);
      this.fail(job, 'internal');
    } finally {
      this.release();
      const timer = setTimeout(() => this.jobs.delete(job.id), JOB_TTL_MS);
      timer.unref?.();
    }
  }

  private fail(job: Job, code: ImportErrorEvent['code']) {
    job.status = 'error';
    job.errorCode = code;
    this.emit(job, 'playlist:import:error', { jobId: job.id, code } satisfies ImportErrorEvent);
  }

  private async process(job: Job, url: string) {
    let tracks: PlaylistTrackMeta[];
    let skipped: number;
    try {
      ({ tracks, skipped } = await this.ytdlp.fetchPlaylist(url));
    } catch (err) {
      this.log.warn(`import ${job.id}: playlist fetch failed: ${err instanceof Error ? err.message : String(err)}`);
      this.fail(job, err instanceof YtDlpError && err.code === 'bot_check' ? 'bot_check' : 'playlist_unavailable');
      return;
    }
    if (tracks.length === 0) {
      this.fail(job, 'empty');
      return;
    }
    job.total = tracks.length;
    this.emit(job, 'playlist:import:started', {
      jobId: job.id,
      queueId: job.queueId,
      total: job.total,
      skipped,
    } satisfies ImportStartedEvent);

    let processed = 0;
    let botChecks = 0;
    for (const meta of tracks) {
      processed += 1;
      const base = { jobId: job.id, queueId: job.queueId, index: processed, total: job.total };
      try {
        const { track, cached, durationSec } = await this.importOne(job, meta);
        botChecks = 0;
        job.tracks.push(track);
        await this.addToRadio(job, track, durationSec);
        this.emit(job, 'playlist:import:progress', { ...base, status: 'ready', cached, track } satisfies ImportProgressEvent);
      } catch (err) {
        // сбой одного видео не роняет остальной плейлист
        const code: ImportFailureCode = err instanceof YtDlpError && err.code !== 'playlist_unavailable' ? err.code : 'upload_failed';
        this.log.warn(`import ${job.id}: ${meta.videoId} failed (${code}): ${err instanceof Error ? err.message : String(err)}`);
        botChecks = code === 'bot_check' ? botChecks + 1 : 0;
        const failure: ImportFailure = { videoId: meta.videoId, title: meta.title, code };
        job.failures.push(failure);
        this.emit(job, 'playlist:import:progress', { ...base, status: 'failed', failure } satisfies ImportProgressEvent);
        if (botChecks >= BOT_CHECK_ABORT_AFTER) {
          this.fail(job, 'bot_check');
          return;
        }
      }
    }

    job.status = 'done';
    this.emit(job, 'playlist:import:done', {
      jobId: job.id,
      queueId: job.queueId,
      total: job.total,
      ready: job.tracks.length,
      failed: job.failures.length,
    } satisfies ImportDoneEvent);
  }

  /** Кладёт скачанный трек в общую очередь «Christ Radio». Сбой радио не должен ронять импорт - трек и так уже в плеере. */
  private async addToRadio(job: Job, track: ImportAudioTrack, durationSec: number | null) {
    if (!durationSec || durationSec < RADIO_MIN_SEC || durationSec > RADIO_MAX_SEC) {
      this.log.warn(`import ${job.id}: ${track.id} not added to radio (duration ${durationSec ?? 'unknown'})`);
      return;
    }
    try {
      job.radioAnchorId = await this.radio.addImportedTrack(
        {
          title: track.title.slice(0, 120),
          artist: (track.artist ?? '').slice(0, 120),
          audioUrl: track.audioUrl,
          coverUrl: track.cover ?? null,
          durationSec,
        },
        job.radioAnchorId,
      );
    } catch (err) {
      this.log.warn(`import ${job.id}: ${track.id} radio add failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /** Шаг 2 (дедупликация) + шаги 3-4 (скачать, залить): уже скачанный трек берём из БД без повторной загрузки. */
  private async importOne(job: Job, meta: PlaylistTrackMeta): Promise<{ track: ImportAudioTrack; cached: boolean; durationSec: number | null }> {
    const sourceVideoId = `youtube:${meta.videoId}`;
    const toTrack = (row: { audioUrl: string; title: string; artist: string; coverUrl: string | null }): ImportAudioTrack => ({
      id: sourceVideoId,
      audioUrl: row.audioUrl,
      title: row.title,
      artist: row.artist || undefined,
      cover: row.coverUrl ?? undefined,
      roomId: job.queueId,
    });

    const existing = await this.prisma.importedTrack.findUnique({ where: { sourceVideoId } });
    if (existing) {
      const durationSec = meta.durationSec ?? (await this.ytdlp.probeDurationSec(existing.audioUrl));
      return { track: toTrack(existing), cached: true, durationSec };
    }

    const dir = await mkdtemp(join(tmpdir(), 'music-import-'));
    try {
      const file = await this.ytdlp.downloadAudio(meta.videoId, dir);
      let audioUrl: string;
      try {
        audioUrl = await this.cloudinary.uploadImportedAudioFile(file, meta.videoId);
      } catch (err) {
        throw new YtDlpError('upload_failed', err instanceof Error ? err.message : String(err));
      }
      const durationSec = meta.durationSec ?? (await this.ytdlp.probeDurationSec(file));
      const row = await this.prisma.importedTrack.upsert({
        where: { sourceVideoId },
        create: { sourceVideoId, title: meta.title, artist: meta.artist, audioUrl, coverUrl: meta.coverUrl },
        update: {},
      });
      return { track: toTrack(row), cached: false, durationSec };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
