/** Импорт плейлистов: разбор ссылки и нормализация метаданных из `yt-dlp --flat-playlist`. Чистые функции, без I/O. */

/** Только YouTube: произвольные хосты через yt-dlp - это SSRF и скачивание чего угодно с нашего сервера. */
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']);

export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const LIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;

export interface ParsedImportUrl {
  url: string;
  /** Стабильный ключ источника (id плейлиста или видео): из него строится id очереди на клиенте. */
  key: string;
}

/** Принимает только https-ссылки на YouTube/YouTube Music с id плейлиста или видео; иначе `null`. */
export function parseImportUrl(raw: unknown): ParsedImportUrl | null {
  if (typeof raw !== 'string' || raw.length > 500) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;

  const list = u.searchParams.get('list');
  if (list && LIST_ID_RE.test(list)) {
    return { url: `https://www.youtube.com/playlist?list=${list}`, key: list };
  }
  const video = host === 'youtu.be' ? u.pathname.split('/')[1] : u.searchParams.get('v');
  if (video && VIDEO_ID_RE.test(video)) {
    return { url: `https://www.youtube.com/watch?v=${video}`, key: video };
  }
  return null;
}

export interface FlatThumbnail {
  url?: string;
  width?: number;
  height?: number;
}

/** Запись плейлиста из `--flat-playlist --dump-single-json` (нужные нам поля, все необязательные). */
export interface FlatEntry {
  id?: string;
  title?: string;
  duration?: number | null;
  uploader?: string | null;
  channel?: string | null;
  thumbnails?: FlatThumbnail[] | null;
  availability?: string | null;
}

export interface PlaylistTrackMeta {
  videoId: string;
  title: string;
  artist: string;
  coverUrl: string;
  durationSec: number | null;
}

const UNAVAILABLE_TITLE_RE = /^\[(private|deleted) video\]$/i;
const SEPARATORS = [' - ', ' – ', ' — '];
const TITLE_MAX = 200;

/** «Artist - Topic» (автоматические каналы YouTube Music) и «VEVO» - это не имя исполнителя. */
function cleanChannel(name: string | null | undefined): string {
  return (name ?? '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .trim();
}

/** «Исполнитель - Название», если по обе стороны от дефиса/тире что-то есть; иначе исполнитель - канал. */
export function splitTitle(rawTitle: string, channel: string | null | undefined): { title: string; artist: string } {
  const title = rawTitle.trim();
  for (const sep of SEPARATORS) {
    const at = title.indexOf(sep);
    if (at > 0) {
      const artist = title.slice(0, at).trim();
      const rest = title.slice(at + sep.length).trim();
      if (artist && rest) {
        // Бывает и «Название - Исполнитель»: если имя канала есть справа, но не слева, стороны меняем местами
        const ch = cleanChannel(channel).toLowerCase();
        const swap = ch.length >= 2 && rest.toLowerCase().includes(ch) && !artist.toLowerCase().includes(ch);
        const [a, b] = swap ? [rest, artist] : [artist, rest];
        return { title: b.slice(0, TITLE_MAX), artist: a.slice(0, TITLE_MAX) };
      }
    }
  }
  return { title: title.slice(0, TITLE_MAX), artist: cleanChannel(channel).slice(0, TITLE_MAX) };
}

/** Самая крупная миниатюра по площади; если размеров нет - стандартная `hqdefault`. */
export function bestThumbnail(thumbs: FlatThumbnail[] | null | undefined, videoId: string): string {
  let best: FlatThumbnail | null = null;
  let bestArea = -1;
  for (const t of thumbs ?? []) {
    if (!t.url?.startsWith('https://')) continue;
    const area = (t.width ?? 0) * (t.height ?? 0);
    if (area > bestArea) {
      best = t;
      bestArea = area;
    }
  }
  return best?.url ?? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/** Нормализует запись; `null` для удалённых/приватных/без валидного id (такие молча пропускаются). */
export function normalizeEntry(entry: FlatEntry, fallbackChannel?: string | null): PlaylistTrackMeta | null {
  const videoId = entry.id ?? '';
  const rawTitle = entry.title?.trim() ?? '';
  if (!VIDEO_ID_RE.test(videoId) || !rawTitle || UNAVAILABLE_TITLE_RE.test(rawTitle)) return null;
  if (entry.availability === 'private' || entry.availability === 'needs_auth') return null;
  const { title, artist } = splitTitle(rawTitle, entry.channel ?? entry.uploader ?? fallbackChannel);
  return {
    videoId,
    title,
    artist,
    coverUrl: bestThumbnail(entry.thumbnails, videoId),
    durationSec: typeof entry.duration === 'number' && entry.duration > 0 ? Math.round(entry.duration) : null,
  };
}

/** Весь ответ `--dump-single-json`: плейлист (`entries`) или одиночное видео. Дубликаты id схлопываются. */
export function normalizePlaylist(json: FlatEntry & { entries?: FlatEntry[] | null }): {
  tracks: PlaylistTrackMeta[];
  skipped: number;
} {
  const entries = Array.isArray(json.entries) ? json.entries.filter(Boolean) : [json];
  const seen = new Set<string>();
  const tracks: PlaylistTrackMeta[] = [];
  for (const entry of entries) {
    const meta = normalizeEntry(entry, json.channel ?? json.uploader);
    if (!meta || seen.has(meta.videoId)) continue;
    seen.add(meta.videoId);
    tracks.push(meta);
  }
  return { tracks, skipped: entries.length - tracks.length };
}
