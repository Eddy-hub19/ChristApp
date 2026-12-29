import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, type Broadcast } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { PushService } from 'src/push/push.service';
import { adminRoles } from './access/role-registry';
import { AdminAnnouncementsService } from './admin-announcements.service';
import { backgroundTasks } from './background-tasks';

export const BROADCAST_AUDIENCES = ['all', 'admins', 'testers', 'premium', 'active', 'users'] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

const TICK_MS = 30_000;
const ACTIVE_DAYS = 7;
const MAX_AHEAD_MS = 90 * 24 * 3600_000;

export type BroadcastInput = {
  requestId?: unknown;
  title?: unknown;
  body?: unknown;
  url?: unknown;
  audience?: unknown;
  userIds?: unknown;
  push?: unknown;
  bannerHours?: unknown;
  scheduledAt?: unknown;
};

/** Текст и ссылка уведомления: те же ограничения, что были у рассылки «всем». */
export function parseContent(input: BroadcastInput) {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if (!title || title.length > 80) throw new BadRequestException('invalid_title');
  if (!body || body.length > 300) throw new BadRequestException('invalid_body');
  const url = input.url === undefined || input.url === null || input.url === '' ? '/chat' : input.url;
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//') || url.length > 200) throw new BadRequestException('invalid_url');
  return { title, body, url };
}

/** Без служебного `requestId` и списка id получателей: только их число. */
export function publicRow(row: Broadcast) {
  const out: Partial<Broadcast> & { selected: number } = { ...row, selected: row.userIds.length };
  delete out.requestId;
  delete out.userIds;
  delete out.createdById;
  return out;
}

@Injectable()
export class BroadcastsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Broadcasts');
  private stop: (() => void) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly announcements: AdminAnnouncementsService,
  ) {}

  async onModuleInit() {
    try {
      // прерванную перезапуском отправку не повторяем: часть людей уведомление уже получила
      await this.prisma.broadcast.updateMany({ where: { status: 'sending' }, data: { status: 'failed', error: 'interrupted' } });
    } catch (e) {
      this.log.warn(e instanceof Error ? e.message : String(e));
    }
    this.stop = backgroundTasks.schedule('broadcasts', TICK_MS, () => this.tick());
  }

  onModuleDestroy() {
    this.stop?.();
  }

  private async audience(audience: unknown, userIds: unknown): Promise<{ audience: BroadcastAudience; userIds: string[] }> {
    if (!(BROADCAST_AUDIENCES as readonly unknown[]).includes(audience)) throw new BadRequestException('invalid_audience');
    if (audience !== 'users') return { audience: audience as BroadcastAudience, userIds: [] };
    const names = Array.isArray(userIds) ? userIds.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean).slice(0, 500) : [];
    const found = names.length
      ? await this.prisma.user.findMany({ where: { OR: [{ id: { in: names } }, ...names.map((n) => ({ username: { equals: n.replace(/^@/, ''), mode: 'insensitive' as const } }))] }, select: { id: true } })
      : [];
    if (!found.length) throw new BadRequestException('users_not_found');
    return { audience: 'users', userIds: found.map((u) => u.id) };
  }

  /** Кому уйдёт: undefined - все подписанные. Состав берётся в момент отправки, а не создания. */
  private async recipients(audience: string, userIds: string[]): Promise<string[] | undefined> {
    if (audience === 'all') return undefined;
    if (audience === 'users') return userIds;
    const where: Prisma.UserWhereInput =
      audience === 'testers' ? { kingdomTester: true }
      : audience === 'premium' ? { isVip: true }
      : audience === 'active' ? { lastSeenAt: { gte: new Date(Date.now() - ACTIVE_DAYS * 24 * 3600_000) } }
      : { id: { in: adminRoles.staff() } };
    return (await this.prisma.user.findMany({ where, select: { id: true } })).map((u) => u.id);
  }

  async preview(input: BroadcastInput) {
    const a = await this.audience(input.audience, input.userIds);
    const ids = await this.recipients(a.audience, a.userIds);
    const counts = await this.push.countBroadcastRecipients(ids);
    return { ...counts, audienceUsers: ids ? ids.length : await this.prisma.user.count() };
  }

  test(actorId: string, input: BroadcastInput) {
    const c = parseContent(input);
    return this.push.sendPreview(actorId, { title: c.title, body: c.body, targetUrl: c.url });
  }

  async list(page = 1) {
    const pageSize = 15;
    const [total, rows] = await Promise.all([
      this.prisma.broadcast.count(),
      this.prisma.broadcast.findMany({ orderBy: { createdAt: 'desc' }, skip: (Math.max(1, page) - 1) * pageSize, take: pageSize }),
    ]);
    const authors = await this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.createdById))] } }, select: { id: true, username: true } });
    const names = new Map(authors.map((u) => [u.id, u.username]));
    return { total, page, pageSize, items: rows.map((row) => ({ ...publicRow(row), author: names.get(row.createdById) ?? row.createdById })) };
  }

  /** Отправить сейчас или поставить в расписание. Повтор с тем же `requestId` возвращает первую рассылку. */
  async create(actorId: string, input: BroadcastInput): Promise<Broadcast> {
    const requestId = typeof input.requestId === 'string' ? input.requestId.trim() : '';
    if (requestId.length < 8 || requestId.length > 64) throw new BadRequestException('invalid_request_id');
    const existing = await this.prisma.broadcast.findUnique({ where: { requestId } });
    if (existing) return existing;
    const content = parseContent(input);
    const a = await this.audience(input.audience, input.userIds);
    const push = input.push === true;
    const bannerHours = input.bannerHours ? Number(input.bannerHours) : 0;
    if (bannerHours && !(Number.isInteger(bannerHours) && bannerHours >= 1 && bannerHours <= 168)) throw new BadRequestException('invalid_hours');
    // баннер в приложении общий для всех, адресным он быть не умеет
    if (bannerHours && a.audience !== 'all') throw new BadRequestException('banner_only_for_all');
    if (!push && !bannerHours) throw new BadRequestException('no_channel');
    const now = Date.now();
    let at = now;
    if (input.scheduledAt) {
      at = Date.parse(String(input.scheduledAt));
      if (!Number.isFinite(at) || at < now - 60_000 || at > now + MAX_AHEAD_MS) throw new BadRequestException('invalid_schedule');
    }
    const later = at > now;
    try {
      const row = await this.prisma.broadcast.create({
        data: { requestId, ...content, ...a, push, bannerHours, status: later ? 'scheduled' : 'sending', scheduledAt: new Date(at), createdById: actorId },
      });
      return later ? row : await this.deliver(row);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return this.prisma.broadcast.findUniqueOrThrow({ where: { requestId } });
      }
      throw e;
    }
  }

  async cancel(id: string) {
    const res = await this.prisma.broadcast.updateMany({ where: { id, status: 'scheduled' }, data: { status: 'canceled' } });
    if (!res.count) throw new NotFoundException('not_scheduled');
    return { ok: true };
  }

  /** Пришедшие по расписанию. Захват через updateMany: каждую рассылку берёт только один проход. */
  async tick(now = new Date()) {
    const due = await this.prisma.broadcast.findMany({ where: { status: 'scheduled', scheduledAt: { lte: now } }, orderBy: { scheduledAt: 'asc' }, take: 5 });
    for (const row of due) {
      const claimed = await this.prisma.broadcast.updateMany({ where: { id: row.id, status: 'scheduled' }, data: { status: 'sending' } });
      if (claimed.count) await this.deliver(row);
    }
  }

  private async deliver(row: Broadcast): Promise<Broadcast> {
    const stats = { users: 0, devices: 0, sent: 0, failed: 0, removed: 0 };
    let error: string | null = null;
    try {
      if (row.bannerHours) await this.announcements.createBanner(row.body, row.bannerHours, row.createdById, row.title.slice(0, 60), /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(row.url) ? row.url : null);
      if (row.push) {
        const ids = await this.recipients(row.audience, row.userIds);
        Object.assign(stats, await this.push.broadcast({ title: row.title, body: row.body, targetUrl: row.url, userIds: ids }));
      }
    } catch (e) {
      error = (e instanceof Error ? e.message : String(e)).slice(0, 200);
    }
    return this.prisma.broadcast.update({ where: { id: row.id }, data: { ...stats, error, status: error ? 'failed' : 'sent', sentAt: new Date() } });
  }
}
