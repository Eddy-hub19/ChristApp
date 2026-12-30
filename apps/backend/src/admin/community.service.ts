import { ChannelsService } from 'src/channels/channels.service';
import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { ChatGateway } from 'src/chat/chat.gateway';
import { resolveGlobalRoomId } from 'src/config/global-room';
import { PrismaService } from 'src/prisma/prisma.service';

const PAGE = 20;
const DAY_MS = 24 * 3600_000;
const REPORTS_PER_HOUR = 20;
const PERSON = { id: true, username: true, nickname: true, avatarUrl: true } as const;

function fillDays(rows: { day: Date; c: bigint }[], now: number) {
  const counts = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), Number(r.c)]));
  return Array.from({ length: 30 }, (_, i) => {
    const day = new Date(now - (29 - i) * DAY_MS).toISOString().slice(0, 10);
    return { day, count: counts.get(day) ?? 0 };
  });
}

/**
 * Жалобы, модерация и статистика чатов. Содержимое доступно только для общего чата: личные и групповые переписки
 * здесь не читаются, по ним есть только количества.
 */
@Injectable()
export class CommunityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatGateway,
    private readonly channels: ChannelsService,
  ) {}

  async channelReports(page: number) {
    const rows = await this.prisma.channelReport.findMany({
      where: { status: 'open' },
      include: { channel: { select: { username: true, title: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE,
      take: PAGE,
    });
    const posts = await this.prisma.channelPost.findMany({
      where: { id: { in: rows.map((r) => r.postId).filter(Boolean) } },
      select: { id: true, text: true },
    });
    const text = new Map(posts.map((p) => [p.id, p.text.slice(0, 300)]));
    const people = await this.people(rows.map((r) => r.reporterId));
    return rows.map((r) => ({ ...r, postText: text.get(r.postId) ?? '', reporter: people.get(r.reporterId) ?? null }));
  }

  /** `delete` удаляет то, на что жаловались (публикацию или канал), иначе жалоба отклоняется. */
  async resolveChannelReport(actorId: string, id: string, action: unknown) {
    const report = await this.prisma.channelReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('report_not_found');
    const target = { targetType: report.postId ? 'channel_post' : 'channel', targetId: report.postId || report.channelId };
    await this.prisma.channelReport.updateMany({
      where: { channelId: report.channelId, postId: report.postId, status: 'open' },
      data: { status: 'resolved', resolvedAt: new Date(), resolvedById: actorId },
    });
    if (action === 'delete') {
      if (report.postId) await this.channels.purgePost(report.postId);
      else await this.channels.purge(report.channelId);
    }
    return target;
  }

  async report(reporterId: string, messageId: string) {
    const m = await this.prisma.message.findUnique({ where: { id: messageId }, select: { id: true, roomId: true, senderId: true, content: true, type: true } });
    if (!m || m.roomId !== resolveGlobalRoomId()) throw new NotFoundException('message_not_found');
    if (m.senderId === reporterId) throw new ForbiddenException('own_message');
    const recent = await this.prisma.messageReport.count({ where: { reporterId, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent >= REPORTS_PER_HOUR) throw new HttpException('too_many_reports', HttpStatus.TOO_MANY_REQUESTS);
    const content = (m.content?.trim() || `[${m.type}]`).slice(0, 1000);
    await this.prisma.messageReport.upsert({
      where: { messageId_reporterId: { messageId, reporterId } },
      create: { messageId, reporterId, authorId: m.senderId, content },
      update: {},
    });
    return { ok: true };
  }

  private async people(ids: string[]) {
    const rows = await this.prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: PERSON });
    return new Map(rows.map((u) => [u.id, u]));
  }

  async reports(status: string, page: number) {
    const where = { status: status === 'all' ? undefined : status === 'resolved' ? { not: 'open' } : 'open' };
    const [total, rows] = await Promise.all([
      this.prisma.messageReport.count({ where }),
      this.prisma.messageReport.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE }),
    ]);
    const people = await this.people(rows.flatMap((r) => [r.authorId, r.reporterId]));
    return { total, page, pageSize: PAGE, items: rows.map((r) => ({ id: r.id, messageId: r.messageId, content: r.content, status: r.status, createdAt: r.createdAt, author: people.get(r.authorId) ?? null, reporter: people.get(r.reporterId)?.username ?? null })) };
  }

  /** Отклонить жалобу или удалить сообщение (тогда закрываются все жалобы на него). */
  async resolve(actorId: string, id: string, action: unknown) {
    if (action !== 'dismiss' && action !== 'delete') throw new BadRequestException('invalid_action');
    const r = await this.prisma.messageReport.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('report_not_found');
    if (action === 'delete') await this.remove(r.messageId).catch((e) => { if (!(e instanceof NotFoundException)) throw e; });
    await this.prisma.messageReport.updateMany({
      where: action === 'delete' ? { messageId: r.messageId, status: 'open' } : { id, status: 'open' },
      data: { status: action === 'delete' ? 'deleted' : 'dismissed', resolvedAt: new Date(), resolvedById: actorId },
    });
    return { ok: true, authorId: r.authorId, messageId: r.messageId };
  }

  async publicMessages(q: string, page: number) {
    const where = { roomId: resolveGlobalRoomId(), ...(q ? { content: { contains: q.slice(0, 100), mode: 'insensitive' as const } } : {}) };
    const [total, rows] = await Promise.all([
      this.prisma.message.count({ where }),
      this.prisma.message.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, type: true, content: true, createdAt: true, sender: { select: PERSON } } }),
    ]);
    return { total, page, pageSize: PAGE, items: rows };
  }

  /** Удаление сообщения общего чата; у открытых клиентов оно исчезает сразу. */
  async remove(messageId: string) {
    const roomId = resolveGlobalRoomId();
    const res = await this.prisma.message.deleteMany({ where: { id: messageId, roomId } });
    if (!res.count) throw new NotFoundException('message_not_found');
    this.chat.server?.to(roomId).emit('messageDeleted', { messageId, roomId });
    return { ok: true };
  }

  /** Только агрегаты. */
  async messengerStats(now = Date.now()) {
    const global = resolveGlobalRoomId();
    const d30 = new Date(now - 30 * DAY_MS);
    const d7 = new Date(now - 7 * DAY_MS);
    const [rooms, total, byType, files, perDay, senders7, senders30, openReports] = await Promise.all([
      this.prisma.$queryRaw<{ direct: bigint; groups: bigint; personal: bigint }[]>`
        SELECT count(*) FILTER (WHERE title LIKE 'dm:%') AS direct,
               count(*) FILTER (WHERE title LIKE 'share-with-jesus:%') AS personal,
               count(*) FILTER (WHERE title NOT LIKE 'dm:%' AND title NOT LIKE 'share-with-jesus:%' AND id <> ${global}::uuid) AS groups
        FROM "Room"`,
      this.prisma.message.count(),
      this.prisma.message.groupBy({ by: ['type'], where: { createdAt: { gte: d30 } }, _count: { _all: true } }),
      this.prisma.message.aggregate({ where: { fileUrl: { not: null } }, _count: { _all: true, fileSize: true }, _sum: { fileSize: true } }),
      this.prisma.$queryRaw<{ day: Date; c: bigint }[]>`SELECT "createdAt"::date AS day, count(*) AS c FROM "Message" WHERE "createdAt" >= ${d30} GROUP BY 1 ORDER BY 1`,
      this.prisma.message.groupBy({ by: ['senderId'], where: { createdAt: { gte: d7 } } }),
      this.prisma.message.groupBy({ by: ['senderId'], where: { createdAt: { gte: d30 } } }),
      this.prisma.messageReport.count({ where: { status: 'open' } }),
    ]);
    return {
      rooms: { direct: Number(rooms[0]?.direct ?? 0), groups: Number(rooms[0]?.groups ?? 0), personal: Number(rooms[0]?.personal ?? 0) },
      messages: total,
      byType30d: byType.map((r) => ({ type: r.type, count: r._count._all })),
      files: { count: files._count._all, sized: files._count.fileSize, bytes: files._sum.fileSize ?? 0 },
      // все 30 дней, включая пустые: иначе график из одной точки не нарисовать
      perDay: fillDays(perDay, now),
      senders: { d7: senders7.length, d30: senders30.length },
      openReports,
    };
  }
}
