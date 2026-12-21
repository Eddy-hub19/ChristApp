/** Чистые помощники баг-репортов Kingdom: проверка картинок по содержимому и очистка данных клиента. */

export const BUG_LIMITS = {
  maxImages: 4,
  maxImageBytes: 5 * 1024 * 1024,
  maxText: 4000,
  /** Не больше N репортов за окно на пользователя. */
  rateMax: 6,
  rateWindowMs: 10 * 60_000,
} as const;

export const BUG_STATUSES = ['new', 'work', 'fixed'] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];
export const isBugStatus = (v: unknown): v is BugStatus => typeof v === 'string' && (BUG_STATUSES as readonly string[]).includes(v);

/** Тип картинки по первым байтам (Content-Type клиента не доверяем). Только JPEG, PNG, WebP. */
export function sniffImage(b: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// eslint-disable-next-line no-control-regex
const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Текст репорта: без управляющих символов, обрезанный. */
export function cleanBugText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CTRL, '').trim().slice(0, BUG_LIMITS.maxText);
}

/** Короткая строка из клиентских данных (версия, устройство). */
export function cleanBugField(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CTRL, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
