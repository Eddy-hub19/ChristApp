import { BREATH } from './kingdom.breath';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { INTERIORS } from './kingdom.config';
import { DEEP, Deep, DEEP_POINTS, DEEP_ZONE } from './kingdom.deep';
import { KingdomRoom } from './kingdom.room';

const DT = 50;
const opts = { registry: PRODUCTION_CAMPAIGN, now: () => 1_700_000_000_000, preview: true };
const def = INTERIORS[DEEP_ZONE];
type Hidden = { completePoint(zone: number, id: number): void; cave: unknown[] };
const hidden = (r: KingdomRoom) => r as unknown as Hidden;

function start(mode: 'solo' | 'coop') {
  const base = new KingdomRoom(7, () => 0.9, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 81, mode }, () => 0.9, opts);
  for (const [i, u] of (mode === 'coop' ? ['a', 'b'] : ['a']).entries()) {
    r.addPlayer(u, u, i);
    r.setOnline(u, true);
  }
  r.step(DT);
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const put = (r: KingdomRoom, slot: number, [x, y]: readonly [number, number]) => Object.assign(r.players[slot], { x, y, pw: 0 });
const seen = (r: KingdomRoom, id: number) => !!(r.zones[DEEP_ZONE][1] & (1 << id));
const open = (r: KingdomRoom, ids: number[]) => ids.forEach((id) => hidden(r).completePoint(DEEP_ZONE, id));
const heal = (r: KingdomRoom) => r.players.forEach((p) => (p.hp = 10));
const act = (r: KingdomRoom, uid: string, slot: number, at: readonly [number, number], op: string) => {
  put(r, slot, at);
  return r.zoneAct(uid, 'deep', op);
};
const inspect = (r: KingdomRoom, id: number) => {
  const pt = def.points[id];
  put(r, 0, [pt.x, pt.y]);
  let res = r.zoneAct('a', 'inspect', id);
  for (let i = 0; i < 60 && res === 'guard'; i++) {
    hidden(r).cave = [];
    r.step(DT);
    put(r, 0, [pt.x, pt.y]);
    res = r.zoneAct('a', 'inspect', id);
  }
  return res;
};

/** Бой: отходить от отметок броска и разряда, бить в окно; воздух брать в куполе арены. */
function fight(r: KingdomRoom, coop: boolean) {
  const B = DEEP.boss;
  const p = r.players[0];
  let deaths = 0;
  let dead = false;
  const spots = [[B.at[0] - 75, B.at[1]], [B.at[0] + 75, B.at[1]], [B.at[0], B.at[1] - 85], [B.at[0], B.at[1] + 85]] as const;
  for (let t = 0; t < 240_000 && !seen(r, 27); t += DT) {
    if (p.deadUntil > 0) {
      if (!dead) deaths++;
      dead = true;
      r.step(DT);
      continue;
    }
    dead = false;
    const danger = [...r.deep.marks, ...(r.deep.whirl ? [r.deep.whirl] : [])];
    const safe = spots.find(([x, y]) => danger.every((m) => Math.hypot(x - m.x, y - m.y) > B.whirl.r)) ?? spots[0];
    if ((r.breath.view(['a'])[0][2] ?? 100) < 25) put(r, 0, [18120, 4380]);
    else put(r, 0, safe);
    if (coop) {
      put(r, 1, [18120, 4380]);
      r.players[1].hp = 10;
    }
    r.swing('a');
    r.step(DT);
  }
  return deaths;
}

describe('Молчание глубин: прохождение', () => {
  it.each(['solo', 'coop'] as const)('%s: подглавы 81-90 проходятся, Левиафан освобождён песней', (mode) => {
    const r = start(mode);
    const other = mode === 'coop' ? ([1, 'b'] as const) : ([0, 'a'] as const);
    expect(act(r, 'a', 0, DEEP.armor, 'mask')).toBe('ok');
    for (const id of [0, 1, 2, 3, 4, 5]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    for (const id of DEEP.bells.order) expect(act(r, 'a', 0, DEEP.bells.spots[id], `bell:${id}`)).toBe('ok');
    expect([seen(r, 6), seen(r, 7), seen(r, 8)]).toEqual([true, true, true]);
    heal(r);
    for (const id of [9, 10, 11, 12, 13, 14]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    for (const [id, pearl] of Object.entries(DEEP.pearls.goal)) {
      expect(act(r, other[1], other[0], DEEP.pearls.spots[pearl], `take:${pearl}`)).toBe('ok');
      expect(act(r, other[1], other[0], DEEP.pearls.pedestals[Number(id)], `place:${id}`)).toBe('ok');
    }
    for (const id of [18, 19]) for (let n = 0; n < 4 && !seen(r, id); n++) {
      if (r.deep.wheels[id - 18] === DEEP.wheels.goal[id]) break;
      expect(act(r, 'a', 0, DEEP.wheels.spots[id], `wheel:${id}`)).toBe('ok');
    }
    expect([seen(r, 18), seen(r, 19)]).toEqual([true, true]);
    expect(inspect(r, 20)).toBe('ok');
    for (const id of DEEP.lights.order) expect(act(r, 'a', 0, DEEP.lights.spots[id], `light:${id}`)).toBe('ok');
    heal(r);
    for (const id of [24, 25, 26]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    heal(r);
    const deaths = fight(r, mode === 'coop');
    expect([seen(r, 27), r.deep.phase, deaths <= 2]).toEqual([true, 2, true]);
    heal(r);
    for (const i of DEEP.song.order) expect(act(r, 'a', 0, DEEP.song.spots[i], `song:${i}`)).toBe('ok');
    expect(seen(r, 28)).toBe(true);
    expect(inspect(r, 29)).toBe('ok');
    run(r, 500);
    expect(r.chapter).toBe(91);
  });

  it('осмотром механики не пройти', () => {
    const r = start('solo');
    r.zones[DEEP_ZONE][0] = 1023;
    for (const id of DEEP_POINTS) {
      put(r, 0, [def.points[id].x, def.points[id].y]);
      expect([id, r.zoneAct('a', 'inspect', id)]).toEqual([id, 'locked']);
    }
  });
});

describe('Молчание глубин: воздух, течения и порядок', () => {
  it('под водой воздух кончается и выносит к последнему куполу живой; с даром - не расходуется', () => {
    const r = start('solo');
    open(r, [2]);
    put(r, 0, [15430, 4380]);
    r.step(DT);
    put(r, 0, [15650, 4300]);
    r.step(DT);
    expect(r.zoneAct('a', 'deep', 'surface')).toBe('locked');
    run(r, BREATH.airMs + 200);
    expect([r.players[0].x, r.players[0].deadUntil, r.players[0].hp > 0]).toEqual([15430, 0, true]);
    r.breath.give('a', 'gift');
    put(r, 0, [15650, 4300]);
    run(r, BREATH.maskMs * 2);
    expect(r.players[0].x).toBe(15650);
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.9, opts);
    expect(again.breath.has('a', 'gift')).toBe(true);
  });

  it('течение сносит назад, но пройти можно, а после своей точки стихает', () => {
    const r = start('solo');
    r.breath.give('a', 'gift');
    open(r, [2]);
    const c = DEEP.currents[0];
    put(r, 0, [15560, 4380]);
    run(r, 1000);
    expect(r.players[0].x).toBeLessThan(15540);
    for (let t = 0; t < 20_000 && r.players[0].x < c.box[2] + 20; t += DT) {
      r.setInput('a', 0, 1);
      r.step(DT);
    }
    expect(r.players[0].x).toBeGreaterThan(c.box[2]);
    open(r, [5]);
    r.setInput('a', 0, 0);
    put(r, 0, [15560, 4380]);
    run(r, 5000);
    expect(r.players[0].x).toBe(15560);
  });

  it('колокола не по порядку или слишком медленно начинают мелодию заново', () => {
    const d = new Deep(true);
    const all = (id: number) => id === 5;
    const ring = (id: number) => d.command(0, `bell:${id}`, DEEP.bells.spots[id][0], DEEP.bells.spots[id][1], all);
    ring(7);
    expect(ring(8).events).toContainEqual({ k: 'fx', name: 'wrong', a: 8 });
    expect(d.bells).toBe(0);
    ring(7);
    d.step(DT, DEEP.bells.limitMs + 1, [], all);
    expect(d.bells).toBe(0);
  });

  it('коралл спасает от разряда; фаза переживает перезапуск и уход, доспехи - повтор главы', () => {
    const d = new Deep(true);
    const fighting = (id: number) => id === 26;
    const strike = () => d.hit(DEEP.boss.at[0], DEEP.boss.at[1], false, fighting, 0);
    d.openUntil = 1e9;
    for (let i = 0; i < 8; i++) strike();
    expect([d.phase, d.hp(), strike().r]).toEqual([1, 16, 'locked']);
    d.coral.add('a');
    const again = Deep.restore(true, JSON.parse(JSON.stringify(d.serialize())));
    expect([again.phase, again.hp(), again.restartChapter().phase, again.restartChapter().coral.has('a')]).toEqual([1, 16, 0, true]);
    const hurt = (coral: boolean) => {
      const r = start('solo');
      open(r, [2, 5, 8, 11, 14, 17, 20, 23, 26]);
      if (coral) r.giveCoralArmor('a');
      (r as unknown as { deepOut(e: unknown[]): void }).deepOut([{ k: 'strike', slot: 0, dmg: DEEP.boss.shock.dmg, x: 0, y: 0, shock: true }]);
      return r.players[0].hp;
    };
    expect(hurt(true)).toBeGreaterThan(hurt(false));
  });
});
