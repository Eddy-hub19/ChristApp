import { BadRequestException } from '@nestjs/common';

export const CATEGORIES = ['like', 'dislike', 'idea', 'bug', 'other'] as const;
export const SECTIONS = ['bible', 'messenger', 'channels', 'music', 'cinema', 'flock', 'kingdom', 'games', 'interface', 'other'] as const;
export const STATUSES = ['new', 'reviewed', 'accepted', 'in_progress', 'done', 'rejected'] as const;
export const PRIORITIES = ['none', 'low', 'medium', 'high'] as const;
export type Category = (typeof CATEGORIES)[number];

export const FEEDBACK_LIMITS = {
  items: 30,
  itemsPerCategory: 10,
  textLength: 1000,
  attachments: 6,
  maxBytes: 8 * 1024 * 1024,
  perHour: 5,
  perDay: 15,
  uploadsPerHour: 30,
  pageSize: 20,
} as const;

export const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => list.find((x) => x === v);

const invalid = (code = 'feedback_invalid') => new BadRequestException(code);

/** Разбор отправки: пустые пункты отбрасываются, достаточно оценки или одной строчки. */
export function parseSubmission(body: Record<string, unknown>) {
  const clientId = typeof body.clientId === 'string' && /^[\w-]{8,64}$/.test(body.clientId) ? body.clientId : null;
  if (!clientId) throw invalid();
  const rating = body.rating === null || body.rating === undefined ? null : Number(body.rating);
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) throw invalid();

  const raw = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
  if (raw.length > FEEDBACK_LIMITS.items * 2) throw invalid('feedback_too_long');
  const positions = new Map<Category, number>();
  const items = raw.flatMap((item) => {
    const category = oneOf(CATEGORIES, item?.category);
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    if (!text) return [];
    if (!category) throw invalid();
    if (text.length > FEEDBACK_LIMITS.textLength) throw invalid('feedback_too_long');
    const position = positions.get(category) ?? 0;
    if (position >= FEEDBACK_LIMITS.itemsPerCategory) throw invalid('feedback_too_long');
    positions.set(category, position + 1);
    return [{ category, position, text }];
  });
  if (items.length > FEEDBACK_LIMITS.items) throw invalid('feedback_too_long');

  const files = Array.isArray(body.attachments) ? (body.attachments as Record<string, unknown>[]) : [];
  if (files.length > FEEDBACK_LIMITS.attachments) throw invalid('feedback_too_many_files');
  const attachments = files.flatMap((f) => (typeof f?.id === 'string' ? [{ id: f.id, category: oneOf(CATEGORIES, f.category) ?? '' }] : []));
  if (rating === null && !items.length && !attachments.length) throw invalid('feedback_empty');

  const version = Number(body.updateVersion);
  return {
    clientId,
    rating,
    section: oneOf(SECTIONS, body.section) ?? '',
    updateVersion: Number.isInteger(version) && version > 0 && version < 100_000 ? version : null,
    appVersion: typeof body.appVersion === 'string' ? body.appVersion.slice(0, 40) : '',
    locale: oneOf(['ru', 'ua', 'en'] as const, body.locale) ?? 'ru',
    items,
    attachments,
  };
}
