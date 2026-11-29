import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { VIDEO_ID_RE, normalizePlaylist, type FlatEntry, type PlaylistTrackMeta } from './playlist-meta';
import type { ImportFailureCode } from './music-import.types';

export const MAX_TRACKS_PER_IMPORT = 100;
/** Длиннее - скорее всего стрим или многочасовой микс, а не трек. */
const MAX_DURATION_SEC = 20 * 60;
const MAX_FILESIZE = '50M';
const METADATA_TIMEOUT_MS = 90_000;
const DOWNLOAD_TIMEOUT_MS = 5 * 60_000;

export class YtDlpError extends Error {
  constructor(
    readonly code: ImportFailureCode | 'playlist_unavailable',
    detail: string,
  ) {
    super(detail);
  }
}

/** Сообщение stderr -> код причины (клиент показывает локализованный текст по коду). */
export function classifyYtDlpError(stderr: string): ImportFailureCode {
  if (/sign in to confirm|not a bot|confirm you.?re not a bot/i.test(stderr)) return 'bot_check';
  if (/private video|video unavailable|been removed|deleted|not available|age[- ]restricted|members-only|copyright/i.test(stderr)) {
    return 'unavailable';
  }
  return 'download_failed';
}

function run(bin: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    // execFile без shell: аргументы не интерпретируются, инъекции через ссылку невозможны
    execFile(bin, args, { timeout, maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        const text = `${stderr || ''}${err.message}`;
        reject(new YtDlpError(classifyYtDlpError(text), text.slice(0, 500)));
        return;
      }
      resolve(stdout);
    });
  });
}

@Injectable()
export class YtDlpService {
  private readonly log = new Logger(YtDlpService.name);
  private readonly bin: string;
  private readonly cookiesPath: string | null;
  /** mp3 играют все браузеры, включая Safari; m4a не перекодируется, если источник уже AAC (дешевле по CPU). */
  readonly audioFormat: 'mp3' | 'm4a';

  constructor(config: ConfigService) {
    this.bin = config.get<string>('YTDLP_BIN')?.trim() || 'yt-dlp';
    this.audioFormat = config.get<string>('YTDLP_AUDIO_FORMAT')?.trim() === 'm4a' ? 'm4a' : 'mp3';
    const cookies = config.get<string>('YOUTUBE_COOKIES_PATH')?.trim();
    if (cookies && !existsSync(cookies)) {
      this.log.warn(`YOUTUBE_COOKIES_PATH=${cookies} does not exist: cookies are ignored.`);
      this.cookiesPath = null;
    } else {
      this.cookiesPath = cookies || null;
    }
  }

  private common(): string[] {
    // YouTube требует решать JS-проверку (n challenge); по умолчанию yt-dlp ищет только deno, а в образе есть Node
    return ['--no-warnings', '--socket-timeout', '30', '--js-runtimes', 'node', ...(this.cookiesPath ? ['--cookies', this.cookiesPath] : [])];
  }

  /** Шаг 1: быстрый список без скачивания (`--flat-playlist`). Приватные/удалённые отфильтрованы, максимум 100 треков. */
  async fetchPlaylist(url: string): Promise<{ tracks: PlaylistTrackMeta[]; skipped: number }> {
    let stdout: string;
    try {
      stdout = await run(
        this.bin,
        [
          '--flat-playlist',
          '--dump-single-json',
          '--yes-playlist',
          '--playlist-end',
          String(MAX_TRACKS_PER_IMPORT),
          ...this.common(),
          '--',
          url,
        ],
        METADATA_TIMEOUT_MS,
      );
    } catch (err) {
      if (err instanceof YtDlpError && err.code === 'bot_check') throw err;
      throw new YtDlpError('playlist_unavailable', err instanceof Error ? err.message : String(err));
    }
    try {
      return normalizePlaylist(JSON.parse(stdout) as FlatEntry & { entries?: FlatEntry[] });
    } catch {
      throw new YtDlpError('playlist_unavailable', 'yt-dlp returned invalid JSON');
    }
  }

  /** Длительность файла или ссылки в секундах (ffprobe из комплекта ffmpeg); null, если определить не удалось. */
  async probeDurationSec(src: string): Promise<number | null> {
    try {
      const out = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', src], 30_000);
      const sec = Math.round(Number(out.trim()));
      return Number.isFinite(sec) && sec > 0 ? sec : null;
    } catch {
      return null;
    }
  }

  /**
   * Шаг 3: скачивает аудио одного видео в `dir` и возвращает путь к файлу.
   * Слишком длинное или тяжёлое yt-dlp пропускает без ошибки (выход 0, файла нет) - это `too_long_or_big`.
   */
  async downloadAudio(videoId: string, dir: string): Promise<string> {
    if (!VIDEO_ID_RE.test(videoId)) throw new YtDlpError('unavailable', 'bad video id');
    const file = join(dir, `${videoId}.${this.audioFormat}`);
    await run(
      this.bin,
      [
        '--no-playlist',
        '--no-progress',
        '-f',
        'bestaudio/best',
        '--max-filesize',
        MAX_FILESIZE,
        // `?` - пропускать фильтр, если длительность неизвестна
        '--match-filter',
        `duration<=?${MAX_DURATION_SEC} & !is_live`,
        '--retries',
        '3',
        '--extract-audio',
        '--audio-format',
        this.audioFormat,
        '--audio-quality',
        '192K',
        '-o',
        join(dir, '%(id)s.%(ext)s'),
        ...this.common(),
        '--',
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      DOWNLOAD_TIMEOUT_MS,
    );
    const info = await stat(file).catch(() => null);
    if (!info?.isFile() || info.size === 0) throw new YtDlpError('too_long_or_big', 'filtered by duration or size');
    return file;
  }
}
