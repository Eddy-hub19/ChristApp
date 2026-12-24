/**
 * Генератор сцен для бенчмарка рендера Sheep Kingdom.
 * Запускает РЕАЛЬНУЮ серверную симуляцию (KingdomRoom, 10 Гц) и пишет welcome + поток снапшотов в JSON.
 *   cd apps/backend && node -r ts-node/register/transpile-only -r tsconfig-paths/register ../../docs/perf-v2/gen-fixtures.ts
 * Результат: apps/web/public/kingdom-bench/<scene>.json (в .gitignore).
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { ANCIENT, KINGDOM, SITES, SPAWN } from '../../apps/backend/src/kingdom/kingdom.config';
import { KingdomRoom } from '../../apps/backend/src/kingdom/kingdom.room';
import { PRODUCTION_CAMPAIGN } from '../../apps/backend/src/kingdom/kingdom.campaign';

const DT = 1000 / KINGDOM.tickHz;
const OUT = join(__dirname, '../../apps/web/public/kingdom-bench');
const NIGHT = 23 * 30_000;
const NOON = 12 * 30_000;

interface Scene { bay?: boolean; name: string; chapter: number; at: { x: number; y: number }; clock: number; weather?: 0 | 2 | 3; wolves?: number; seconds?: number; coop?: boolean }
const scenes: Scene[] = [
  { name: 'ch01', chapter: 1, at: SPAWN, clock: NOON },
  { name: 'ch26-town', chapter: 26, at: { x: 800, y: 900 }, clock: NOON },
  { name: 'ch26-night', chapter: 26, at: { x: 800, y: 900 }, clock: NIGHT },
  { name: 'ch26-rain', chapter: 26, at: { x: 800, y: 900 }, clock: NOON, weather: 2 },
  { name: 'ch30-ancient', chapter: 30, at: ANCIENT.safe, clock: NOON },
  { name: 'ch30-town-night-storm', chapter: 30, at: { x: 800, y: 900 }, clock: NIGHT, weather: 3 },
  { name: 'bay-day', chapter: 34, at: { x: -130, y: 2400 }, clock: NOON, bay: true },
  { name: 'bay-night', chapter: 34, at: { x: -130, y: 2400 }, clock: NIGHT, bay: true },
  { name: 'ch30-combat', chapter: 30, at: { x: 800, y: 900 }, clock: NIGHT, weather: 2, wolves: 8 },
];

function build(s: Scene) {
  let r = new KingdomRoom(4242, () => 0.37, s.coop === false ? 'solo' : 'coop');
  if (s.bay) {
    r.addPlayer('a', 'A', 0);
    r = KingdomRoom.restore({ ...r.serialize(), chapter: s.chapter, mode: s.coop === false ? 'solo' : 'coop' }, () => 0.37, { registry: PRODUCTION_CAMPAIGN, now: () => Date.parse('2030-01-01T00:00:00Z'), preview: true });
  }
  r.addPlayer('a', 'A', 0); r.setOnline('a', true);
  if (s.coop !== false) { r.addPlayer('b', 'B', 1); r.setOnline('b', true); }
  const any = r as any;
  if (!s.bay) any.setChapter(s.chapter);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt']) any[k] = s.wolves ? any[k] : 1e12;
  r.clockBase = s.clock;
  for (const [i, def] of SITES.entries()) if (def.chapter < s.chapter) { r.sites[i].built = true; r.sites[i].level = 1; }
  if (s.bay) {
    for (const id of [0, 3]) { r.sites[id].built = false; any.finishBuild(id); }
    for (const id of [21, 22, 23]) { if (!r.sites[id].built) any.finishBuild(id); }
    r.residents = r.residents.filter((x: any) => !x.kid);
    const adults = r.residents;
    any.recomputeCrew?.();
    const y = any.yard;
    y.ready = [6, 12, 2, 1]; y.depot = [30, 40, 4, 2];
  }
  any.refreshWalk?.();
  if (s.weather) any.weather.restore([s.weather, 1, r.clockBase - 1000, r.clockBase + 600_000, 0], r.clockBase);
  for (const p of r.players) { p.x = s.at.x; p.y = s.at.y; }
  return r;
}

function record(s: Scene) {
  const r = build(s);
  const any = r as any;
  const run = (ms: number, cb?: (t: number) => void) => { for (let t = 0; t < ms; t += DT) { cb?.(t); r.step(DT); for (const p of r.players) if (p.deadUntil <= 0) p.hp = 10; } };
  run(20_000); // прогрев: жители, облака, погода
  if (s.bay) { for (const a of r.residents.filter((x: any) => !x.kid && x.st === 0).slice(0, 3)) (a as any).job = 9; any.recomputeCrew?.(); run(500); }
  if (s.wolves) for (let i = 0; i < s.wolves; i++) any.addWolf(s.at.x + 120 + i * 20, s.at.y + 80 - i * 15, r.time, false, 'normal', { keep: true, force: true });
  const welcome = r.welcome('a');
  const snaps: unknown[] = [];
  const seconds = s.seconds ?? 30;
  run(seconds * 1000, (t) => {
    // игроки бегают по кругу, второй - в противоположной фазе
    r.setInput('a', (t / 2500) % (Math.PI * 2), 1);
    if (s.coop !== false) r.setInput('b', Math.PI + (t / 3100) % (Math.PI * 2), 1);
    const snap = r.snapshot();
    if (snap) snaps.push(snap);
  });
  return { scene: s.name, tickMs: DT, welcome, snaps };
}

mkdirSync(OUT, { recursive: true });
for (const s of scenes) {
  const f = record(s);
  writeFileSync(join(OUT, `${s.name}.json`), JSON.stringify(f));
  console.log(s.name, 'welcome', JSON.stringify(f.welcome).length, 'B; snaps', f.snaps.length, 'sites built', f.welcome.sites.filter((x: any) => x.built).length, 'residents', (f.welcome as any).residents?.length, 'wolves', (f.welcome as any).wolves?.length);
}
