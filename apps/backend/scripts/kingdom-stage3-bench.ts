/**
 * Этап 3: стоимость тика комнаты поздней главы: все здания (уровень 3), максимум жителей, 3 стражника, осада/похищения/проклятые,
 * до 8 волков; для сравнения - ранняя глава 1 и глава 9 (этап 2).
 * Запуск: node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/kingdom-stage3-bench.ts
 */
import { KINGDOM, SITES } from '../src/kingdom/kingdom.config';
import { KingdomRoom } from '../src/kingdom/kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
type Kind = 'early' | 'ch9' | 'late';
function make(kind: Kind, i: number) {
  const r = new KingdomRoom(1000 + i, Math.random, 'coop');
  const rr = r as any;
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  if (kind !== 'early') {
    rr.setChapter(kind === 'ch9' ? 9 : 14);
    SITES.forEach((d, id) => {
      if (kind === 'ch9' && d.type === 'barracks') return;
      r.sites[id] = { have: {}, built: true, level: kind === 'late' ? 3 : 2, stock: 0 };
      rr.structInit(id);
    });
    rr.syncHomes();
    r.store = { f: 40, a: 10, w: 20, s: 20, i: 20 };
    r.setInput('b', 1, 0.8);
  }
  if (kind === 'late') {
    for (let k = 0; k < 3; k++) r.use('a', 13, 'h');
    r.players[0].x = SITES[13].x;
    r.players[0].y = SITES[13].y + 60;
    for (let k = 0; k < 3; k++) {
      r.store = { w: 99, s: 99, i: 99, f: 40 };
      r.use('a', 13, 'h');
    }
    // максимум пленных и проклятых, чтобы события шли
    r.residents.slice(0, 2).forEach((x, k) => {
      x.st = k === 0 ? 2 : 3;
      x.lair = 0;
      x.until = 1e9;
      if (k === 1) rr.spawnCursedWolf(x, 0);
    });
  }
  return r;
}
function bench(kind: Kind) {
  const rooms = Array.from({ length: 50 }, (_, i) => make(kind, i));
  const t0 = process.hrtime.bigint();
  let ev = 0;
  let maxWolves = 0;
  let snapBytes = 0;
  for (let t = 0; t < 600; t++) {
    for (const r of rooms) {
      r.step(DT);
      if (kind === 'late' && t % 150 === 0) {
        // имитация осады: добираем волков до потолка
        for (let k = r.wolves.length; k < KINGDOM.wolf.hardMax; k++) (r as any).addWolf(1500, 100 + k * 30, r.time, false, k % 2 ? 'fast' : 'armored', { keep: true, force: true });
      }
      const s = r.snapshot();
      if (s) {
        snapBytes += JSON.stringify(s).length;
        if (s.e) ev += s.e.length;
      }
      maxWolves = Math.max(maxWolves, r.wolves.length);
      r.store.f = 40;
      for (const p of r.players) p.hp = 10;
    }
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { avgTickMs: +(ms / 600).toFixed(3), perRoomMs: +(ms / 600 / 50).toFixed(4), events: ev, maxWolves, residents: rooms[0].residents.length, guards: rooms[0].guards.length, snapBytesPerRoomSec: Math.round(snapBytes / 50 / 60) };
}
console.log('early (глава 1):', bench('early'));
console.log('ch9 (этап 2):', bench('ch9'));
console.log('late (глава 14: всё, 3 стражника, 8 волков):', bench('late'));
