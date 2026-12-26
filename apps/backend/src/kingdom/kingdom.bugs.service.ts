import { Injectable, Logger } from '@nestjs/common';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import type { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { RateLimiter } from 'src/admin/admin-rate-limit';
import { BUG_LIMITS, type BugStatus } from './kingdom.bugs';

export interface BugInput {
  userId: string;
  username: string;
  text: string;
  images: Buffer[];
  roomCode: string;
  roomName: string;
  chapter: number;
  territory: number;
  interior: number;
  x: number;
  y: number;
  mode: 'solo' | 'coop';
  version: string;
  device: string;
  testContext?: object;
}

export interface BugListQuery {
  status?: BugStatus;
  chapter?: number;
  skip: number;
  take: number;
}

@Injectable()
export class KingdomBugsService {
  private readonly log = new Logger(KingdomBugsService.name);
  private readonly limiter = new RateLimiter(BUG_LIMITS.rateMax, BUG_LIMITS.rateWindowMs);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloud: CloudinaryService,
  ) {}

  ready(): boolean {
    return this.cloud.isReady();
  }

  /** Лимит частоты: бросает 429. Вызывается до загрузки картинок. */
  rateCheck(userId: string) {
    this.limiter.check(userId);
  }

  async create(i: BugInput) {
    const urls: string[] = [];
    try {
      for (const b of i.images) urls.push(await this.cloud.uploadBugImage(b));
    } catch (e) {
      await this.cloud.destroyBugImages(urls);
      throw e;
    }
    const row = await this.prisma.kingdomBugReport.create({
      data: {
        userId: i.userId,
        username: i.username.slice(0, 64),
        text: i.text,
        images: urls,
        roomCode: i.roomCode.slice(0, 8),
        roomName: i.roomName.slice(0, 80),
        chapter: i.chapter,
        territory: i.territory,
        interior: i.interior,
        x: i.x,
        y: i.y,
        mode: i.mode,
        version: i.version,
        device: i.device,
        testContext: i.testContext as Prisma.InputJsonValue | undefined,
      },
      select: { id: true },
    });
    return row;
  }

  async list(q: BugListQuery) {
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.chapter ? { chapter: q.chapter } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.kingdomBugReport.findMany({ where, orderBy: { createdAt: 'desc' }, skip: q.skip, take: q.take }),
      this.prisma.kingdomBugReport.count({ where }),
    ]);
    // полное состояние комнаты администратору в список не отдаём: для воспроизведения оно читается на сервере
    return {
      items: items.map(({ testContext, ...r }) => {
        const t = testContext as { scenario?: unknown; perks?: unknown; god?: unknown; goals?: unknown } | null;
        return { ...r, test: t ? { scenario: t.scenario, perks: t.perks, god: t.god, goals: t.goals } : null };
      }),
      total,
    };
  }

  countNew() {
    return this.prisma.kingdomBugReport.count({ where: { status: 'new' } });
  }

  /**
   * Смена статуса. Уведомление автору - это `fixedAt` без `seenAt`: ставится один раз, при первом переходе в «Исправлен»;
   * повторное нажатие на тот же статус ничего не меняет.
   */
  async setStatus(id: string, status: BugStatus) {
    const r = await this.prisma.kingdomBugReport.updateMany({ where: { id, status: { not: status } }, data: { status } });
    if (r.count === 0) return (await this.prisma.kingdomBugReport.count({ where: { id } })) > 0;
    if (status === 'fixed') await this.prisma.kingdomBugReport.updateMany({ where: { id, fixedAt: null }, data: { fixedAt: new Date() } });
    return true;
  }

  /** Автор репорта (для уведомления по WebSocket после смены статуса). */
  async ownerOf(id: string): Promise<string | null> {
    const r = await this.prisma.kingdomBugReport.findUnique({ where: { id }, select: { userId: true } });
    return r?.userId ?? null;
  }

  /** Мои репорты: новые исправленные первыми, дальше по дате отправки; со скриншотами. Плюс число непрочитанных уведомлений. */
  async mine(userId: string) {
    const [rows, unread] = await Promise.all([
      this.prisma.kingdomBugReport.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, text: true, status: true, images: true, createdAt: true, fixedAt: true, seenAt: true },
      }),
      this.unread(userId),
    ]);
    const items = rows.map((r) => ({
      id: r.id,
      text: r.text,
      status: r.status,
      images: r.images,
      createdAt: r.createdAt,
      fixedAt: r.fixedAt,
      unseen: r.status === 'fixed' && !r.seenAt,
    }));
    // стабильная сортировка: непрочитанные исправления сверху, порядок по дате отправки сохраняется
    items.sort((a, b) => Number(b.unseen) - Number(a.unseen));
    return { unread, items };
  }

  unread(userId: string) {
    return this.prisma.kingdomBugReport.count({ where: { userId, status: 'fixed', seenAt: null } });
  }

  /** Автор посмотрел уведомления: помечаем только его собственные исправленные репорты (все или перечисленные). Возвращает остаток. */
  async markSeen(userId: string, ids?: string[]) {
    await this.prisma.kingdomBugReport.updateMany({
      where: { userId, status: 'fixed', seenAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { seenAt: new Date() },
    });
    return this.unread(userId);
  }

  async remove(id: string) {
    const row = await this.prisma.kingdomBugReport.findUnique({ where: { id }, select: { images: true } });
    if (!row) return false;
    await this.prisma.kingdomBugReport.delete({ where: { id } });
    void this.cloud.destroyBugImages(row.images).catch((e) => this.log.warn(String(e)));
    return true;
  }
}
