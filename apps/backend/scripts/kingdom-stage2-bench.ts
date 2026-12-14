/**
 * Сравнение стоимости тика: комнаты ранних глав и комнаты главы 9 (все здания, жители, склад с едой, игроки на фруктовом острове).
 * Запуск: node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/kingdom-stage2-bench.ts
 */
import { KINGDOM, SITES } from '../src/kingdom/kingdom.config';
import { KingdomRoom } from '../src/kingdom/kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
function make(late: boolean, i: number) {
  const r = new KingdomRoom(1000 + i, Math.random, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  if (late) {
    const rr = r as any;
    rr.setChapter(9);
    SITES.forEach((_, id) => (r.sites[id] = { have: {}, built: true, level: 2, stock: 0 }));
    rr.syncHomes();
    r.store = { f: 40, a: 10, w: 20, s: 20 };
    const n = r.map.nodes.find((x) => x.kind === 'apple')!;
    r.players[0].x = n.x;
    r.players[0].y = n.y + 30;
    r.setInput('b', 1, 0.8);
  }
  return r;
}
function bench(late: boolean) {
  const rooms = Array.from({ length: 50 }, (_, i) => make(late, i));
  const t0 = process.hrtime.bigint();
  let ev = 0;
  for (let t = 0; t < 600; t++) {
    for (const r of rooms) {
      r.step(DT);
      const s = r.snapshot();
      if (s?.e) ev += s.e.length;
      r.store.f = 40; // еда не заканчивается, чтобы рождение работало
    }
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { avgTickMs: ms / 600, perRoomMs: ms / 600 / 50, events: ev, residents: rooms[0].residents.length };
}
console.log('early (глава 1):', bench(false));
console.log('late  (глава 9, все здания, жители, плоды):', bench(true));
