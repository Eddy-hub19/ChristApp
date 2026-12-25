import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConnectedSocket, MessageBody, OnGatewayInit, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { authUserCache } from 'src/auth/auth-user-cache';
import { PrismaService } from 'src/prisma/prisma.service';
import { BethlehemService, tupleOf, type GiftTuple } from './bethlehem.service';
import { extentFor } from './bethlehem.geometry';

interface BSocket extends Socket {
  data: { userId?: string; name?: string; lastPlaceAt?: number; lastEditAt?: number };
}

/** Namespace `/bethlehem`: общая сцена, события только по факту изменений (без опроса). */
@WebSocketGateway({ namespace: '/bethlehem', cors: { origin: '*' } })
export class BethlehemGateway implements OnGatewayInit {
  private readonly log = new Logger(BethlehemGateway.name);
  private ns!: Namespace;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly service: BethlehemService,
  ) {}

  afterInit(ns: Namespace) {
    this.ns = ns;
    ns.use(async (socket: BSocket, next) => {
      try {
        const raw = socket.handshake.auth?.token || socket.handshake.headers?.authorization || '';
        const token = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
        if (!token) return next(new Error('unauthorized'));
        const payload = this.jwt.verify(token);
        const cached = authUserCache.get(payload.sub) as { id: string; username: string; nickname: string | null } | undefined;
        const user = cached ?? (await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, username: true, nickname: true } }));
        if (!user) return next(new Error('unauthorized'));
        socket.data.userId = user.id;
        socket.data.name = user.nickname ?? user.username;
        next();
      } catch {
        next(new Error('unauthorized'));
      }
    });
    ns.on('connection', (s: BSocket) => {
      void s.join(`u:${s.data.userId}`);
      void this.service
        .snapshot(s.data.userId!)
        .then((snap) => s.emit('init', snap))
        .catch((e) => this.log.error(`init failed: ${(e as Error).message}`));
    });
  }

  /** Сообщить всем актуальные счётчики и размер луга. */
  private pushStats() {
    const stats = this.service.stats();
    this.ns?.emit('stats', { ...stats, extent: extentFor(stats.gifts) });
  }

  /** Свои дары - на все устройства автора. `left` оставлен для уже открытых старых клиентов. */
  private pushOwn(userId: string) {
    const own = this.service.ownState(userId);
    this.ns?.to(`u:${userId}`).emit('mine', own);
    this.ns?.to(`u:${userId}`).emit('left', own.left);
  }

  private tooOften(c: BSocket): boolean {
    const now = Date.now();
    if (now - (c.data.lastEditAt ?? 0) < 400) return true;
    c.data.lastEditAt = now;
    return false;
  }

  @SubscribeMessage('note')
  async note(@ConnectedSocket() c: BSocket, @MessageBody() body: { id?: unknown; note?: unknown } | undefined) {
    const id = Number(body?.id);
    if (!Number.isInteger(id) || this.tooOften(c)) return { ok: false };
    const ok = await this.service.editNote(c.data.userId!, id, body?.note);
    if (ok) this.pushOwn(c.data.userId!);
    return { ok };
  }

  @SubscribeMessage('take')
  async take(@ConnectedSocket() c: BSocket, @MessageBody() body: { id?: unknown } | undefined) {
    const id = Number(body?.id);
    if (!Number.isInteger(id) || this.tooOften(c)) return { ok: false };
    const ok = await this.service.take(c.data.userId!, id);
    if (ok) {
      this.ns?.emit('rm', id);
      this.pushOwn(c.data.userId!);
      this.pushStats();
    }
    return { ok };
  }

  @SubscribeMessage('place')
  async place(@ConnectedSocket() c: BSocket, @MessageBody() body: { kind?: unknown; x?: unknown; y?: unknown; note?: unknown } | undefined) {
    const now = Date.now();
    if (now - (c.data.lastPlaceAt ?? 0) < 600) return { ok: false, error: 'bad' };
    c.data.lastPlaceAt = now;
    const res = await this.service.place(c.data.userId!, c.data.name ?? '', body ?? {});
    if (res.ok) {
      // остальным - событие; сам автор получает его в ack
      c.broadcast.emit('gift', res.gift);
      this.pushOwn(c.data.userId!);
      this.pushStats();
    }
    return res;
  }

  @SubscribeMessage('info')
  async info(@MessageBody() body: { id?: unknown } | undefined) {
    const id = Number(body?.id);
    if (!Number.isInteger(id)) return null;
    return this.service.info(id);
  }

  // ---- вызовы модерации (из admin-контроллера) ----
  announceHidden(id: number) {
    this.ns?.emit('rm', id);
    this.pushStats();
  }
  announceShown(g: GiftTuple) {
    this.ns?.emit('gift', g);
    this.pushStats();
  }
  announceAdded(g: Parameters<typeof tupleOf>[0]) {
    this.ns?.emit('gift', tupleOf(g));
    this.pushStats();
  }
}
