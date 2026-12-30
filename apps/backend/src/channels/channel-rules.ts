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
const RESERVED = new Set(['admin', 'christapp', 'support', 'channel', 'channels', 'create', 'search', 'official', 'join', 'moderator', 'media', 'posts', 'uploads', 'views']);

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
