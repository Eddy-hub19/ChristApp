import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayInit, WebSocketGateway } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { authUserCache } from 'src/auth/auth-user-cache';
import { PrismaService } from 'src/prisma/prisma.service';

type ImportSocket = Socket<any, any, any, { userId?: string }>;

const userRoom = (userId: string) => `user:${userId}`;

/**
 * Namespace `/music-import`: прогресс импорта плейлистов. Авторизация - тот же JWT, что в чате и радио.
 * Каждый сокет сразу попадает в личную комнату пользователя: события получают только его вкладки.
 */
@WebSocketGateway({ namespace: '/music-import', cors: { origin: '*' } })
export class MusicImportGateway implements OnGatewayInit {
  private readonly log = new Logger(MusicImportGateway.name);
  private ns: Namespace | null = null;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(ns: Namespace) {
    this.ns = ns;
    ns.use(async (socket: ImportSocket, next) => {
      try {
        const raw = socket.handshake.auth?.token || socket.handshake.headers?.authorization || '';
        const token = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
        if (!token) return next(new Error('unauthorized'));
        const payload = this.jwt.verify(token);
        const cached = authUserCache.get(payload.sub) as { id: string } | undefined;
        const user = cached ?? (await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true } }));
        if (!user) return next(new Error('unauthorized'));
        socket.data.userId = user.id;
        next();
      } catch {
        next(new Error('unauthorized'));
      }
    });
    ns.on('connection', (socket: ImportSocket) => {
      if (socket.data.userId) void socket.join(userRoom(socket.data.userId));
    });
    this.log.log('Music import gateway ready');
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.ns?.to(userRoom(userId)).emit(event, payload);
  }
}
