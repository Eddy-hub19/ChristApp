import type { INestApplicationContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions, Socket } from 'socket.io';
import { NAMESPACE_SECTIONS } from 'src/flags/flag-gate';
import { flags } from 'src/flags/flag-registry';
import { restrictions } from './restriction-registry';

/** Пространства имён, где идёт сама игра: для них действует ограничение «игры». */
const GAME_NAMESPACES = new Set(['/flock', '/kingdom', '/bethlehem']);

/**
 * Проверка ограничений при подключении любого сокета - одна точка на все шлюзы.
 * Подлинность токена здесь не решается: это делает каждый шлюз, а мы только отказываем заблокированным.
 */
export function restrictionMiddleware(jwt: JwtService, namespace: string) {
  return (socket: Socket, next: (err?: Error) => void) => {
    const auth = socket.handshake.auth as { token?: unknown } | undefined;
    const raw = auth?.token || socket.handshake.headers?.authorization || '';
    const token = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
    let userId: string | undefined;
    try {
      userId = token ? (jwt.verify(token) as { sub?: string }).sub : undefined;
    } catch {
      userId = undefined;
    }
    if (restrictions.has(userId, 'ban')) return next(new Error('account_blocked'));
    if (GAME_NAMESPACES.has(namespace) && restrictions.has(userId, 'games')) return next(new Error('games_restricted'));
    // без токена решение за самим шлюзом: он такие соединения не принимает
    if (userId && flags.blockedByMaintenance(userId)) return next(new Error('maintenance'));
    const section = NAMESPACE_SECTIONS[namespace];
    if (userId && section && !flags.sectionOpen(section, userId)) return next(new Error('section_disabled'));
    next();
  };
}

export class RestrictionIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly jwt: JwtService,
  ) {
    super(app);
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, options) as Server;
    server.use(restrictionMiddleware(this.jwt, '/'));
    // остальные пространства имён появляются позже, по мере подключения шлюзов
    server.on('new_namespace', (nsp) => nsp.use(restrictionMiddleware(this.jwt, nsp.name)));
    return server;
  }
}
