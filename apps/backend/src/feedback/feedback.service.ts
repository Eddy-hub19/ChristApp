import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { PushService } from 'src/push/push.service';
import { restrictions } from 'src/restrictions/restriction-registry';
import { FeedbackMediaService } from './feedback-media.service';
import { CATEGORIES, FEEDBACK_LIMITS, oneOf, parseSubmission, PRIORITIES, SECTIONS, STATUSES } from './feedback-rules';

type Body = Record<string, unknown>;
export type AdminFeedbackQuery = Record<'q' | 'status' | 'category' | 'section' | 'priority' | 'rating' | 'view' | 'sort' | 'page', string | undefined>;

const PERSON = { id: true, username: true, nickname: true, avatarUrl: true } as const;
const ORDER = [{ category: 'asc' as const }, { position: 'asc' as const }];

/** Сколько после назначенного времени приглашение ещё показывается тем, кто заходит позже. */
const CAMPAIGN_MS = 7 * 86_400_000;
const CAMPAIGN_AHEAD_MS = 180 * 86_400_000;

const NOTICE = {
  ru: 'Твоя идея реализована! Спасибо, что помогаешь развивать Christ App',
  ua: 'Твою ідею реалізовано! Дякуємо, що допомагаєш розвивати Christ App',
  en: 'Your idea is live! Thank you for helping Christ App grow',
} as const;

@Injectable()
export class FeedbackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: FeedbackMediaService,
    private readonly push: PushService,
  ) {}

  assertMayWrite(userId: string) {
    if (restrictions.has(userId, 'ban')) throw new ForbiddenException('restricted');
  }

  async submit(userId: string, body: Body) {
    this.assertMayWrite(userId);
    const { attachments, items, ...data } = parseSubmission(body);
    const sameDraft = () => this.prisma.feedback.findUnique({ where: { userId_clientId: { userId, clientId: data.clientId } }, select: { id: true } });
    // повторное нажатие или повтор после обрыва связи не создаёт второй отзыв
    const existing = await sameDraft();
    if (existing) return existing;

    const since = (ms: number) => this.prisma.feedback.count({ where: { userId, createdAt: { gt: new Date(Date.now() - ms) } } });
    const [hour, day] = await Promise.all([since(3600_000), since(86_400_000)]);
    if (hour >= FEEDBACK_LIMITS.perHour || day >= FEEDBACK_LIMITS.perDay) throw new HttpException('too_many_feedback', HttpStatus.TOO_MANY_REQUESTS);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.feedback.create({ data: { ...data, userId, items: { create: items } }, select: { id: true } });
        for (const file of attachments) {
          // чужие, неготовые и уже прикреплённые файлы молча пропускаем
          await tx.feedbackAttachment.updateMany({ where: { id: file.id, userId, ready: true, feedbackId: null }, data: { feedbackId: created.id, category: file.category } });
        }
        return created;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const twin = await sameDraft();
        if (twin) return twin;
      }
      throw e;
    }
  }

  /** Только свои отзывы и без внутренних полей (заметки, приоритет, архив). */
  async mine(userId: string) {
    const rows = await this.prisma.feedback.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { items: { orderBy: ORDER, select: { id: true, category: true, text: true, status: true, reply: true, repliedAt: true } }, attachments: true },
    });
    return rows.map((f) => ({
      id: f.id,
      createdAt: f.createdAt,
      rating: f.rating,
      section: f.section,
      items: f.items,
      attachments: f.attachments.map((a) => ({ id: a.id, category: a.category, url: this.media.urlFor(a, userId) })),
    }));
  }

  /** Приглашение после обновления: по одному разу на версию и аккаунт, в том числе с разных устройств. */
  async claimPrompt(userId: string, raw: unknown) {
    const version = Number(raw);
    if (!Number.isInteger(version) || version < 1 || version >= 100_000) throw new BadRequestException('feedback_invalid');
    const claimed = await this.prisma.user.updateMany({ where: { id: userId, feedbackPromptSeen: { lt: version } }, data: { feedbackPromptSeen: version } });
    return { show: claimed.count > 0 };
  }

  // ─── приглашения по времени ───

  /** Ближайшее идущее или будущее приглашение, которое этот человек ещё не видел. */
  async nextCampaign(userId: string) {
    const row = await this.prisma.feedbackCampaign.findFirst({
      where: { cancelledAt: null, startsAt: { gt: new Date(Date.now() - CAMPAIGN_MS) }, views: { none: { userId } } },
      orderBy: { startsAt: 'asc' },
      select: { id: true, startsAt: true },
    });
    // время клиента может отличаться: сколько ждать, считает сервер
    return { campaign: row ? { id: row.id, waitMs: Math.max(0, row.startsAt.getTime() - Date.now()) } : null };
  }

  async claimCampaign(userId: string, id: string) {
    const now = Date.now();
    const live = await this.prisma.feedbackCampaign.findFirst({ where: { id, cancelledAt: null, startsAt: { lte: new Date(now), gt: new Date(now - CAMPAIGN_MS) } } });
    if (!live) return { show: false };
    const added = await this.prisma.feedbackCampaignView.createMany({ data: [{ campaignId: id, userId }], skipDuplicates: true });
    return { show: added.count > 0 };
  }

  async campaigns() {
    const rows = await this.prisma.feedbackCampaign.findMany({ orderBy: { startsAt: 'desc' }, take: 20, include: { _count: { select: { views: true } } } });
    const now = Date.now();
    return rows.map((c) => ({
      id: c.id,
      startsAt: c.startsAt,
      seen: c._count.views,
      state: c.cancelledAt ? 'cancelled' : c.startsAt.getTime() > now ? 'scheduled' : c.startsAt.getTime() > now - CAMPAIGN_MS ? 'active' : 'finished',
    }));
  }

  /** Без времени - показать прямо сейчас. */
  async createCampaign(raw: unknown) {
    const startsAt = raw === undefined || raw === null || raw === '' ? new Date() : new Date(typeof raw === 'string' ? raw : NaN);
    const at = startsAt.getTime();
    if (!Number.isFinite(at) || at < Date.now() - 5 * 60_000 || at > Date.now() + CAMPAIGN_AHEAD_MS) throw new BadRequestException('invalid_time');
    await this.prisma.feedbackCampaign.create({ data: { startsAt } });
    return { ok: true };
  }

  async cancelCampaign(id: string) {
    const done = await this.prisma.feedbackCampaign.updateMany({ where: { id, cancelledAt: null }, data: { cancelledAt: new Date() } });
    if (!done.count) throw new NotFoundException('campaign_not_found');
    return { ok: true };
  }

  async file(id: string, token: string) {
    if (!this.media.validToken(id, token)) throw new ForbiddenException('token_invalid');
    const file = await this.prisma.feedbackAttachment.findUnique({ where: { id } });
    if (!file?.ready) throw new NotFoundException('asset_not_found');
    return this.media.originUrl(file);
  }

  // ─── админка ───

  async adminList(adminId: string, query: AdminFeedbackQuery) {
    const page = Math.max(1, Math.floor(Number(query.page)) || 1);
    const q = (query.q ?? '').trim().slice(0, 80);
    const item: Prisma.FeedbackItemWhereInput = {
      ...(oneOf(STATUSES, query.status) ? { status: query.status } : {}),
      ...(oneOf(CATEGORIES, query.category) ? { category: query.category } : {}),
      ...(oneOf(PRIORITIES, query.priority) ? { priority: query.priority } : {}),
    };
    const rating = Number(query.rating);
    const text = { contains: q.replace(/^@/, ''), mode: 'insensitive' as const };
    const where: Prisma.FeedbackWhereInput = {
      archivedAt: query.view === 'archived' ? { not: null } : null,
      ...(query.view === 'unread' ? { readAt: null } : {}),
      ...(oneOf(SECTIONS, query.section) ? { section: query.section } : {}),
      ...(rating >= 1 && rating <= 5 ? { rating } : {}),
      ...(Object.keys(item).length ? { items: { some: item } } : {}),
      ...(q ? { OR: [{ items: { some: { text } } }, { user: { OR: [{ username: text }, { nickname: text }] } }] } : {}),
    };
    const newest = { createdAt: 'desc' as const };
    const orderBy: Prisma.FeedbackOrderByWithRelationInput[] =
      query.sort === 'old' ? [{ createdAt: 'asc' }] : query.sort === 'rating_low' ? [{ rating: { sort: 'asc', nulls: 'last' } }, newest] : query.sort === 'rating_high' ? [{ rating: { sort: 'desc', nulls: 'last' } }, newest] : [newest];
    const [total, rows] = await Promise.all([
      this.prisma.feedback.count({ where }),
      this.prisma.feedback.findMany({
        where,
        orderBy,
        skip: (page - 1) * FEEDBACK_LIMITS.pageSize,
        take: FEEDBACK_LIMITS.pageSize,
        include: { user: { select: PERSON }, items: { orderBy: ORDER }, attachments: true },
      }),
    ]);
    return {
      total,
      page,
      pageSize: FEEDBACK_LIMITS.pageSize,
      items: rows.map(({ attachments, ...f }) => ({
        ...f,
        clientId: undefined,
        userId: undefined,
        attachments: attachments.map((a) => ({ id: a.id, category: a.category, url: this.media.urlFor(a, adminId) })),
      })),
    };
  }

  async stats() {
    const [total, unread, ideas, bugs, done, rating] = await Promise.all([
      this.prisma.feedback.count(),
      this.newCount(),
      this.prisma.feedbackItem.count({ where: { category: 'idea' } }),
      this.prisma.feedbackItem.count({ where: { category: 'bug' } }),
      this.prisma.feedbackItem.count({ where: { category: 'idea', status: 'done' } }),
      this.prisma.feedback.aggregate({ _avg: { rating: true } }),
    ]);
    return { total, unread, ideas, bugs, done, rating: rating._avg.rating };
  }

  newCount() {
    return this.prisma.feedback.count({ where: { readAt: null, archivedAt: null } });
  }

  async update(id: string, body: Body) {
    const data: Prisma.FeedbackUpdateManyMutationInput = {};
    if (typeof body.read === 'boolean') data.readAt = body.read ? new Date() : null;
    if (typeof body.archived === 'boolean') data.archivedAt = body.archived ? new Date() : null;
    const done = await this.prisma.feedback.updateMany({ where: { id }, data });
    if (!done.count) throw new NotFoundException('feedback_not_found');
    return { ok: true };
  }

  async updateItem(id: string, body: Body) {
    const item = await this.prisma.feedbackItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('feedback_not_found');
    const data: Prisma.FeedbackItemUpdateInput = {};
    if (body.status !== undefined) {
      data.status = oneOf(STATUSES, body.status);
      if (!data.status) throw new BadRequestException('feedback_invalid');
    }
    if (body.priority !== undefined) {
      data.priority = oneOf(PRIORITIES, body.priority);
      if (!data.priority) throw new BadRequestException('feedback_invalid');
    }
    for (const field of ['note', 'reply'] as const) {
      const value = body[field];
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.length > 2000) throw new BadRequestException('feedback_invalid');
      data[field] = value.trim();
    }
    if (data.reply !== undefined && data.reply !== item.reply) data.repliedAt = data.reply ? new Date() : null;
    await this.prisma.feedbackItem.update({ where: { id }, data });
    return { ok: true };
  }

  /** Уведомление «идея реализована» - только по кнопке администратора и один раз на пункт. */
  async notify(id: string) {
    const item = await this.prisma.feedbackItem.findUnique({ where: { id }, include: { feedback: true } });
    if (!item) throw new NotFoundException('feedback_not_found');
    if (item.status !== 'done') throw new BadRequestException('not_implemented');
    const claimed = await this.prisma.feedbackItem.updateMany({ where: { id, notifiedAt: null }, data: { notifiedAt: new Date() } });
    if (!claimed.count) throw new BadRequestException('already_notified');
    const locale = oneOf(['ru', 'ua', 'en'] as const, item.feedback.locale) ?? 'ru';
    await this.push.sendFeedbackPush(item.feedback.userId, { title: 'Christ App', body: NOTICE[locale], targetUrl: '/chat?feedback=mine', itemId: id });
    return { ok: true };
  }
}
