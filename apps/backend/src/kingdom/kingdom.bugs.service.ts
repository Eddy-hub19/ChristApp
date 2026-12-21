import { Injectable, Logger } from '@nestjs/common';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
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
    return { items, total };
  }

  countNew() {
    return this.prisma.kingdomBugReport.count({ where: { status: 'new' } });
  }

  async setStatus(id: string, status: BugStatus) {
    const r = await this.prisma.kingdomBugReport.updateMany({ where: { id }, data: { status } });
    return r.count > 0;
  }

  async remove(id: string) {
    const row = await this.prisma.kingdomBugReport.findUnique({ where: { id }, select: { images: true } });
    if (!row) return false;
    await this.prisma.kingdomBugReport.delete({ where: { id } });
    void this.cloud.destroyBugImages(row.images).catch((e) => this.log.warn(String(e)));
    return true;
  }
}
