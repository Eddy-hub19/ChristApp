import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Server } from 'socket.io';
import { ChatGateway } from 'src/chat/chat.gateway';
import { NAMESPACE_SECTIONS } from 'src/flags/flag-gate';
import { FLAG_KEYS, flags, isAudience, isFlagKey } from 'src/flags/flag-registry';
import { PrismaService } from 'src/prisma/prisma.service';

const RELOAD_MS = 30_000;
const MESSAGE_MAX = 300;

export type FlagInput = { audience?: unknown; userIds?: unknown; percent?: unknown; value?: unknown; message?: unknown };

/** Feature Flags и режим обслуживания: хранение, проверка ввода и немедленное применение. */
@Injectable()
export class FlagsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Flags');
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatGateway,
  ) {}

  async onModuleInit() {
    try {
      await this.reload();
    } catch (e) {
      this.log.warn(`not loaded: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.reload().catch(() => undefined), RELOAD_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async reload() {
    const [rows, testers, decor] = await Promise.all([
      this.prisma.featureFlag.findMany(),
      this.prisma.user.findMany({ where: { kingdomTester: true }, select: { id: true } }),
      this.prisma.appSetting.findUnique({ where: { key: 'decor' } }),
    ]);
    flags.setDecor(decor?.value);
    flags.replace(rows, testers.map((t) => t.id));
  }

  async list() {
    const rows = new Map((await this.prisma.featureFlag.findMany()).map((r) => [r.key, r]));
    const ids = [...new Set([...rows.values()].flatMap((r) => r.userIds))];
    const users = ids.length ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } }) : [];
    return {
      flags: FLAG_KEYS.map((key) => {
        const r = rows.get(key);
        return { key, audience: r?.audience ?? 'all', percent: r?.percent ?? 0, value: r?.value ?? null, message: (r?.message as Record<string, string> | null) ?? null, updatedAt: r?.updatedAt ?? null, userIds: r?.userIds ?? [] };
      }),
      users,
    };
  }

  /** Возвращает прежнее и новое состояние (для журнала). */
  async set(actorId: string, key: string, input: FlagInput) {
    if (!isFlagKey(key)) throw new NotFoundException('unknown_flag');
    const prev = await this.prisma.featureFlag.findUnique({ where: { key } });
    const data = { audience: 'all', userIds: [] as string[], percent: 0, value: null as number | null, message: Prisma.DbNull as Prisma.InputJsonValue | typeof Prisma.DbNull, updatedById: actorId };
    if (key === 'maintenance') {
      if (input.value !== 0 && input.value !== 1) throw new BadRequestException('invalid_value');
      data.value = input.value;
      const raw = (input.message ?? {}) as Record<string, unknown>;
      data.message = Object.fromEntries(['ru', 'ua', 'en'].flatMap((l) => (typeof raw[l] === 'string' && (raw[l] as string).trim() ? [[l, (raw[l] as string).trim().slice(0, MESSAGE_MAX)]] : [])));
    } else {
      if (!isAudience(input.audience)) throw new BadRequestException('invalid_audience');
      data.audience = input.audience;
      if (input.audience === 'percent') {
        const p = Number(input.percent);
        if (!(Number.isInteger(p) && p >= 0 && p <= 100)) throw new BadRequestException('invalid_percent');
        data.percent = p;
      }
      if (input.audience === 'users') {
        const names = Array.isArray(input.userIds) ? input.userIds.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean).slice(0, 200) : [];
        // принимаем и id, и @username
        const found = await this.prisma.user.findMany({ where: { OR: [{ id: { in: names } }, ...names.map((n) => ({ username: { equals: n.replace(/^@/, ''), mode: 'insensitive' as const } }))] }, select: { id: true } });
        if (!found.length) throw new BadRequestException('users_not_found');
        data.userIds = found.map((u) => u.id);
      }
      if (key === 'kingdom.chapters') {
        const v = input.value === null || input.value === undefined ? null : Number(input.value);
        if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 500)) throw new BadRequestException('invalid_value');
        data.value = v;
      }
    }
    const row = await this.prisma.featureFlag.upsert({ where: { key }, create: { key, ...data }, update: data });
    await this.reload();
    this.dropSockets();
    const view = (r: typeof prev) => (r ? { audience: r.audience, percent: r.percent, value: r.value, users: r.userIds.length } : null);
    return { before: view(prev), after: view(row) };
  }

  /** Открытые соединения тех, кому раздел только что закрыли, разрываются сразу. */
  private dropSockets() {
    const root = this.chat.server as (Server & { _nsps?: Server['_nsps'] }) | undefined;
    for (const nsp of root?._nsps?.values() ?? []) {
      const section = NAMESPACE_SECTIONS[nsp.name];
      for (const socket of nsp.sockets.values()) {
        const data = socket.data as { userId?: string; watchUserId?: string; user?: { id?: string } };
        const userId = data.userId ?? data.user?.id ?? data.watchUserId;
        if (flags.blockedByMaintenance(userId) || (section && !flags.sectionOpen(section, userId))) socket.disconnect(true);
      }
    }
  }
}
