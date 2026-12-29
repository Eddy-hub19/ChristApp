import { promises as fs } from 'node:fs';

/**
 * Показатели сервера (хост, контейнеры, место под Docker) собирает отдельный скрипт на самом сервере
 * (scripts/host-metrics/collect.py) и кладёт в файл, доступный приложению только для чтения.
 * У приложения нет ни Docker-сокета, ни SSH, ни права запускать команды.
 */
export type HostContainer = { name: string; state: string; health: string | null; restarts: number };
export type HostMetrics = {
  collectedAt: string;
  cpuPct: number | null;
  memory: { usedMb: number; totalMb: number } | null;
  disk: { usedGb: number; totalGb: number } | null;
  uptimeSec: number | null;
  containers: HostContainer[];
  docker: { imagesMb: number | null; containersMb: number | null; volumesMb: number | null; buildCacheMb: number | null; logsMb: number | null };
  deploy: { sha: string | null; at: string | null };
};
export type HostState = { state: 'ok'; data: HostMetrics } | { state: 'stale'; data: HostMetrics } | { state: 'not_configured' | 'unavailable' };

export const STALE_MS = 5 * 60_000;
const MAX_BYTES = 256 * 1024;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : null);
const str = (v: unknown, max = 80): string | null => (typeof v === 'string' && v ? v.slice(0, max) : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Берём из файла только известные поля: лишнее (если скрипт изменят) наружу не уйдёт. */
export function parseHostMetrics(raw: unknown): HostMetrics | null {
  const o = obj(raw);
  const collectedAt = str(o.collectedAt, 40);
  if (!collectedAt || Number.isNaN(Date.parse(collectedAt))) return null;
  const pair = (v: unknown, a: string, b: string) => {
    const p = obj(v);
    const x = num(p[a]);
    const y = num(p[b]);
    return x === null || y === null || y === 0 ? null : ([x, y] as const);
  };
  const mem = pair(o.memory, 'usedMb', 'totalMb');
  const disk = pair(o.disk, 'usedGb', 'totalGb');
  const docker = obj(o.docker);
  const deploy = obj(o.deploy);
  return {
    collectedAt,
    cpuPct: num(o.cpuPct),
    memory: mem ? { usedMb: mem[0], totalMb: mem[1] } : null,
    disk: disk ? { usedGb: disk[0], totalGb: disk[1] } : null,
    uptimeSec: num(o.uptimeSec),
    containers: (Array.isArray(o.containers) ? o.containers : []).slice(0, 40).flatMap((c) => {
      const x = obj(c);
      const name = str(x.name);
      const state = str(x.state, 20);
      return name && state ? [{ name, state, health: str(x.health, 20), restarts: num(x.restarts) ?? 0 }] : [];
    }),
    docker: { imagesMb: num(docker.imagesMb), containersMb: num(docker.containersMb), volumesMb: num(docker.volumesMb), buildCacheMb: num(docker.buildCacheMb), logsMb: num(docker.logsMb) },
    deploy: { sha: str(deploy.sha, 40), at: str(deploy.at, 40) },
  };
}

export async function readHostMetrics(file = process.env.HOST_METRICS_FILE?.trim(), now = Date.now()): Promise<HostState> {
  if (!file) return { state: 'not_configured' };
  try {
    if ((await fs.stat(file)).size > MAX_BYTES) return { state: 'unavailable' };
    const data = parseHostMetrics(JSON.parse(await fs.readFile(file, 'utf8')));
    if (!data) return { state: 'unavailable' };
    return { state: now - Date.parse(data.collectedAt) > STALE_MS ? 'stale' : 'ok', data };
  } catch {
    return { state: 'unavailable' };
  }
}
