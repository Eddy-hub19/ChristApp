import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ChatGateway } from 'src/chat/chat.gateway';
import { FlockGateway } from 'src/flock/flock.gateway';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import { httpMetrics, type HttpWindow } from 'src/observability/http-metrics';
import { PrismaService } from 'src/prisma/prisma.service';
import { AdminOverviewService, isUnavailable } from '../admin-overview.service';
import { backgroundTasks } from '../background-tasks';
import { evaluateAlerts, type Alert } from './alerts';
import { readHostMetrics } from './host-metrics';

const SAMPLE_MS = 60_000;
const KEEP_MS = 7 * 86_400_000;
const KEEP_ALERTS_MS = 90 * 86_400_000;
const MAX_POINTS = 180;

export type Sample = {
  cpu: number | null; mem: number | null; disk: number | null; dbConn: number | null; dbMb: number | null; dbRtt: number | null;
  req: number; c4xx: number; c5xx: number; avg: number | null; p95: number | null; p99: number | null;
  online: number; sockets: number; flockPlayers: number; kingdomPlayers: number; rxKbps: number | null; txKbps: number | null;
};

/** Среднее по точкам окна; счётчики запросов складываются, перцентили берутся худшие. */
export function downsample(rows: Array<{ at: Date; data: Sample }>, maxPoints = MAX_POINTS) {
  const size = Math.max(1, Math.ceil(rows.length / maxPoints));
  const out: Array<{ at: string } & Sample> = [];
  for (let i = 0; i < rows.length; i += size) {
    const part = rows.slice(i, i + size);
    const acc = { ...part[part.length - 1].data };
    for (const key of Object.keys(acc) as Array<keyof Sample>) {
      const values = part.map((r) => r.data[key]).filter((v): v is number => typeof v === 'number');
      if (!values.length) continue;
      const sum = values.reduce((a, b) => a + b, 0);
      acc[key] = key === 'req' || key === 'c4xx' || key === 'c5xx' ? sum : key === 'p95' || key === 'p99' ? Math.max(...values) : Math.round((sum / values.length) * 10) / 10;
    }
    out.push({ at: part[part.length - 1].at.toISOString(), ...acc });
  }
  return out;
}

@Injectable()
export class InfraService implements OnModuleInit, OnModuleDestroy {
  private stop: (() => void) | null = null;
  private lastHttp: HttpWindow | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly overview: AdminOverviewService,
    private readonly chat: ChatGateway,
    private readonly flock: FlockGateway,
    private readonly kingdom: KingdomGateway,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.stop = backgroundTasks.schedule('metrics-sample', SAMPLE_MS, () => this.sample(), { manual: false });
  }

  onModuleDestroy() {
    this.stop?.();
  }

  /** Кто сейчас играет: для сводки и раздела игр. */
  playing() {
    const arenas = this.flock.getAdminStats();
    const manager = this.kingdom.manager.stats();
    const test = this.kingdom.testManager.stats();
    return {
      flock: { arenas: arenas.length, humans: arenas.reduce((a, x) => a + x.humans, 0), bots: arenas.reduce((a, x) => a + x.bots, 0) },
      kingdom: { rooms: manager.rooms + test.rooms, active: manager.active + test.active, players: manager.players + test.players },
    };
  }

  private async measure(http: HttpWindow, now: number) {
    const [o, host] = await Promise.all([this.overview.overview(now), readHostMetrics(undefined, now)]);
    const realtime = this.chat.getRealtimeStats();
    const games = this.playing();
    const server = o.server;
    const disk = isUnavailable(server.disk) ? null : server.disk;
    const net = isUnavailable(server.net) ? null : server.net;
    const connections = o.db.connections && !isUnavailable(o.db.connections) ? o.db.connections : null;
    const size = o.db.size && !isUnavailable(o.db.size) ? o.db.size : null;
    // показатели хоста точнее контейнерных: берём их, когда сборщик работает
    const h = host.state === 'ok' ? host.data : null;
    const cpu = h?.cpuPct ?? server.cpu?.loadPct ?? null;
    const mem = h?.memory ? Math.round((h.memory.usedMb / h.memory.totalMb) * 1000) / 10 : (server.memory?.usedPct ?? null);
    const diskPct = h?.disk ? Math.round((h.disk.usedGb / h.disk.totalGb) * 1000) / 10 : (disk?.usedPct ?? null);
    const data: Sample = {
      cpu, mem, disk: diskPct, dbConn: connections?.used ?? null, dbMb: size?.mb ?? null, dbRtt: o.db.rttMs ?? null,
      req: http.requests, c4xx: http.c4xx, c5xx: http.c5xx, avg: http.avgMs, p95: http.p95Ms, p99: http.p99Ms,
      online: realtime.onlineUsers, sockets: realtime.connectedSockets, flockPlayers: games.flock.humans, kingdomPlayers: games.kingdom.players,
      rxKbps: net?.rxKbps ?? null, txKbps: net?.txKbps ?? null,
    };
    const alerts = evaluateAlerts({
      cpuPct: cpu, memoryPct: mem, diskPct, dbOk: o.db.ok, dbConnectionsPct: connections?.usedPct ?? null,
      errorsLastHour: o.errors.lastHour, http, host,
    });
    return { data, alerts, host, games, realtime, overview: o };
  }

  /** Раз в минуту: точка истории, открытие и закрытие тревог, чистка старого. */
  async sample(now = Date.now()) {
    const http = httpMetrics.take();
    this.lastHttp = http;
    const { data, alerts } = await this.measure(http, now);
    await this.prisma.metricSample.create({ data: { at: new Date(now), data } });
    await this.syncAlerts(alerts, now);
    await this.prisma.metricSample.deleteMany({ where: { at: { lt: new Date(now - KEEP_MS) } } });
    await this.prisma.alertEvent.deleteMany({ where: { closedAt: { lt: new Date(now - KEEP_ALERTS_MS) } } });
  }

  async syncAlerts(alerts: Alert[], now = Date.now()) {
    const open = await this.prisma.alertEvent.findMany({ where: { closedAt: null } });
    const current = new Map(alerts.map((a) => [a.key, a]));
    for (const row of open) {
      const a = current.get(row.key);
      // тревога пропала или сменила уровень: прежнюю запись закрываем
      if (!a || a.level !== row.level) await this.prisma.alertEvent.update({ where: { id: row.id }, data: { closedAt: new Date(now) } });
      else current.delete(row.key);
    }
    for (const a of current.values()) {
      await this.prisma.alertEvent.create({ data: { code: a.code, key: a.key, level: a.level, value: a.value, detail: a.detail, openedAt: new Date(now) } });
    }
  }

  /** Текущее состояние. Счётчики HTTP - за последнюю полную минуту. */
  async current(now = Date.now()) {
    const http = this.lastHttp ?? httpMetrics.peek();
    const m = await this.measure(http, now);
    const image = process.env.APP_IMAGE_TAG?.replace(/^sha-/, '');
    return {
      generatedAt: new Date(now).toISOString(),
      http,
      sockets: m.realtime.connectedSockets,
      online: m.realtime.onlineUsers,
      games: m.games,
      host: m.host,
      alerts: m.alerts,
      version: { app: m.overview.server.app.version, commit: (image || process.env.GIT_COMMIT_SHA || '').slice(0, 8) || null },
    };
  }

  async history(hours: number, now = Date.now()) {
    const rows = await this.prisma.metricSample.findMany({ where: { at: { gte: new Date(now - hours * 3_600_000) } }, orderBy: { at: 'asc' }, select: { at: true, data: true } });
    return { hours, points: downsample(rows.map((r) => ({ at: r.at, data: r.data as unknown as Sample }))) };
  }

  alertLog() {
    return this.prisma.alertEvent.findMany({ orderBy: [{ openedAt: 'desc' }], take: 50, select: { id: true, code: true, level: true, value: true, detail: true, openedAt: true, closedAt: true } });
  }
}
