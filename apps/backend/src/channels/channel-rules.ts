import { BadRequestException } from '@nestjs/common';

/** Правила каналов: лимиты, форматы, разбор полей. Проверяет только сервер. */
export const CHANNEL_LIMITS = {
  channelsPerUser: 5,
  adminsPerChannel: 10,
  cardsPerChannel: 12,
  postsPerDay: 30,
  attachmentsPerPost: 10,
  reportsPerHour: 10,
  uploadsPerHour: 60,
  pageSize: 15,
  sectionsPerChannel: 12,
  collectionsPerChannel: 50,
  tracksPerCollection: 100,
  pollOptions: 10,
  commentsPer10Min: 20,
  commentPageSize: 30,
  savedPageSize: 50,
} as const;

export const ROLES = ['OWNER', 'ADMIN', 'SUBSCRIBER'] as const;
export type Role = (typeof ROLES)[number];
export const isStaff = (role: string | undefined) => role === 'OWNER' || role === 'ADMIN';

export const REACTION_EMOJI = ['❤️', '🙏', '🔥', '👍', '😊', '😢'] as const;

const IMAGE_FORMATS = 'jpg,png,webp,gif,heic';
const AUDIO_FORMATS = 'mp3,m4a,aac,ogg,wav';
const MB = 1024 * 1024;

export const UPLOAD_KINDS = {
  avatar: { resourceType: 'image', formats: IMAGE_FORMATS, maxBytes: 5 * MB, size: 512 },
  cover: { resourceType: 'image', formats: IMAGE_FORMATS, maxBytes: 8 * MB, size: 2000 },
  image: { resourceType: 'image', formats: IMAGE_FORMATS, maxBytes: 10 * MB, size: 2048 },
  // аудио в Cloudinary - тип `video`; 80 МБ укладывается в обычную (не частями) загрузку
  audio: { resourceType: 'video', formats: AUDIO_FORMATS, maxBytes: 80 * MB, size: 0 },
} as const;
export type UploadKind = keyof typeof UPLOAD_KINDS;
export const isUploadKind = (v: unknown): v is UploadKind => typeof v === 'string' && Object.hasOwn(UPLOAD_KINDS, v);

const USERNAME_RE = /^[a-z][a-z0-9_]{3,31}$/;
const RESERVED = new Set(['admin', 'christapp', 'support', 'channel', 'channels', 'create', 'search', 'official', 'join', 'moderator', 'media', 'posts', 'uploads', 'views', 'saved', 'public']);

export function parseUsername(v: unknown): string {
  const name = typeof v === 'string' ? v.trim().toLowerCase().replace(/^@/, '') : '';
  if (!USERNAME_RE.test(name) || RESERVED.has(name)) throw new BadRequestException('username_invalid');
  return name;
}

export function parseText(v: unknown, max: number, code: string, required = false): string {
  const text = typeof v === 'string' ? v.trim() : '';
  if ((required && !text) || text.length > max) throw new BadRequestException(code);
  return text;
}

export function parseAccent(v: unknown): string {
  if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new BadRequestException('accent_invalid');
  return v.toLowerCase();
}

export const parseAccess = (v: unknown): 'PUBLIC' | 'SUBSCRIBERS' => (v === 'SUBSCRIBERS' ? 'SUBSCRIBERS' : 'PUBLIC');

export const SLIDER_SIZES = ['small', 'medium', 'large'] as const;
export const BACKGROUND_TYPES = ['default', 'image', 'color', 'gradient'] as const;

export type ChannelDesign = {
  background: (typeof BACKGROUND_TYPES)[number];
  /** Однотонный фон - первый цвет, градиент - два или три. */
  colors: string[];
  angle: number;
  /** Затемнение картинки, %. */
  dim: number;
  /** Непрозрачность карточек, %. */
  cardOpacity: number;
  /** Второй цвет градиентного акцента; null - акцент однотонный. */
  accent2: string | null;
  imageAssetId: string | null;
  /** Живые эффекты поверх фона канала (VIP владельца). */
  effects: ChannelEffect[];
};

export const LIVE_EFFECTS = ['snow', 'stars', 'fireflies', 'fog', 'rain', 'aurora', 'leaves', 'petals', 'sparks', 'dust'] as const;
export const MAX_CHANNEL_EFFECTS = 3;
export type ChannelEffect = { id: (typeof LIVE_EFFECTS)[number]; intensity: number; speed: number; opacity: number };

function parseEffects(raw: unknown): ChannelEffect[] {
  const list = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
  return LIVE_EFFECTS.flatMap((id) => {
    const v = list.find((e) => e?.id === id);
    return v ? [{ id, intensity: clamp(v.intensity, 20, 100, 60), speed: clamp(v.speed, 50, 200, 100), opacity: clamp(v.opacity, 20, 100, 80) }] : [];
  }).slice(0, MAX_CHANNEL_EFFECTS);
}

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/** Оформление из запроса или из БД: всё непонятное заменяется стандартным. */
export function parseDesign(raw: unknown): ChannelDesign {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const colors = (Array.isArray(v.colors) ? v.colors : []).slice(0, 3).map(parseAccent);
  const background = BACKGROUND_TYPES.find((type) => type === v.background) ?? 'default';
  if ((background === 'color' && !colors.length) || (background === 'gradient' && colors.length < 2)) {
    throw new BadRequestException('design_invalid');
  }
  return {
    background,
    colors,
    angle: clamp(v.angle, 0, 360, 160),
    dim: clamp(v.dim, 0, 80, 40),
    // ниже 40% текст на карточках перестаёт читаться
    cardOpacity: clamp(v.cardOpacity, 40, 100, 86),
    accent2: v.accent2 ? parseAccent(v.accent2) : null,
    imageAssetId: typeof v.imageAssetId === 'string' ? v.imageAssetId : null,
    effects: parseEffects(v.effects),
  };
}
