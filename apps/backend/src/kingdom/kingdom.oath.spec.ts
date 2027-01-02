import { BREATH } from './kingdom.breath';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { INTERIORS, KINGDOM } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { insideRects } from './kingdom.map';
import { OATH, Oath, OATH_POINTS, OATH_ZONE } from './kingdom.oath';
import { KingdomRoom } from './kingdom.room';

const DT = 50;
const opts = { registry: PRODUCTION_CAMPAIGN, now: () => 1_700_000_000_000, preview: true };
const def = INTERIORS[OATH_ZONE];
type Hidden = { completePoint(zone: number, id: number): void; storyMobs(): unknown[]; cave: { x: number; kind: number }[] };
const hidden = (r: KingdomRoom) => r as unknown as Hidden;

function start(mode: 'solo' | 'coop') {
  const base = new KingdomRoom(7, () => 0.9, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 71, mode }, () => 0.9, opts);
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
const seen = (r: KingdomRoom, id: number) => !!(r.zones[OATH_ZONE][1] & (1 << id));
const open = (r: KingdomRoom, ids: number[]) => ids.forEach((id) => hidden(r).completePoint(OATH_ZONE, id));
const heal = (r: KingdomRoom) => r.players.forEach((p) => (p.hp = KINGDOM.player.maxHp));
const act = (r: KingdomRoom, uid: string, slot: number, at: readonly [number, number], op: string) => {
  put(r, slot, at);
  return r.zoneAct(uid, 'oath', op);
};
const spot = (id: number) => [def.points[id].x, def.points[id].y] as const;
const inspect = (r: KingdomRoom, id: number) => {
  put(r, 0, spot(id));
  let res = r.zoneAct('a', 'inspect', id);
  for (let i = 0; i < 60 && res === 'guard'; i++) {
    hidden(r).cave = [];
    r.step(DT);
    put(r, 0, spot(id));
    res = r.zoneAct('a', 'inspect', id);
  }
  return res;
};
/** Нырнуть в проходе перед аркой и осмотреть точку под водой. */
const dive = (r: KingdomRoom, from: readonly [number, number], id: number) => {
  if (!r.breath.under(0)) expect(act(r, 'a', 0, from, 'dive')).toBe('ok');
  r.step(DT);
  const res = inspect(r, id);
  r.step(DT);
  return res;
};

/** Бой со Стражем: уходить с корней, затопленной половины и трескающихся плит, открывать механизм, бить. */
function fight(r: KingdomRoom, coop: boolean) {
  const B = OATH.boss;
  const p = r.players[0];
  const q = r.players[coop ? 1 : 0];
  const at = [B.at[0] - 70, B.at[1]] as const;
  let deaths = 0;
  let dead = false;
  for (let t = 0; t < 240_000 && !seen(r, 27); t += DT) {
    if (p.deadUntil > 0) {
      if (!dead) deaths++;
      dead = true;
      r.step(DT);
      continue;
    }
    dead = false;
    const closed = r.time >= r.oath.openUntil;
    if (coop) {
      if (closed) act(r, 'b', 1, B.mechanisms[0], 'open:0');
      put(r, 1, B.mechanisms[0]);
    } else if (closed && act(r, 'a', 0, B.mechanisms[0], 'open:0') !== 'ok') put(r, 0, B.mechanisms[1]);
    // удар с той стороны, что не залита и не проваливается
    const side = r.oath.floodSide === 0 ? 60 : -60;
    const bad = [...r.oath.tiles.keys()].map((i) => B.tiles[i]);
    const stand = [[B.at[0] + side, B.at[1]], [B.at[0], B.at[1] - 80], [B.at[0], B.at[1] + 80], [B.at[0] - side, B.at[1]]].find(([x, y]) => bad.every(([a, b]) => Math.hypot(x - a, y - b) > B.tileR)) as [number, number] | undefined;
    // шаг в сторону от корней: они бьют туда, где стояли секунду назад
    const swayed = [(stand ?? at)[0], (stand ?? at)[1] + (Math.floor(r.time / B.roots.everyMs) % 2 ? 40 : -40)] as const;
    put(r, 0, swayed);
    r.swing('a');
    r.step(DT);
    if (q.hp < 3) heal(r);
  }
  return deaths;
}

describe('Старая клятва: прохождение', () => {
  it.each(['solo', 'coop'] as const)('%s: подглавы 71-80 проходятся, Страж освобождён без добивания', (mode) => {
    const r = start(mode);
    const coop = mode === 'coop';
    const other = coop ? ([1, 'b'] as const) : ([0, 'a'] as const);
    expect(inspect(r, 0)).toBe('ok');
    expect(act(r, 'a', 0, OATH.mask, 'mask')).toBe('ok');
    put(r, 0, spot(1));
    expect(r.zoneAct('a', 'inspect', 1)).toBe('locked');
    expect(dive(r, spot(1), 1)).toBe('ok');
    expect(dive(r, spot(1), 2)).toBe('ok');
    expect(r.zoneAct('a', 'oath', 'surface')).toBe('ok');
    for (const id of [3, 4, 5]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    // 73: корни по порядку, вода идёт не во все желоба сразу
    expect(act(r, 'a', 0, OATH.roots.spots[0], 'channel:0')).toBe('locked');
    for (const id of OATH.roots.order) {
      expect(act(r, 'a', 0, OATH.roots.spots[id - 6], `channel:${id - 6}`)).toBe('ok');
      run(r, OATH.roots.growMs + 100);
      expect(seen(r, id)).toBe(true);
    }
    // 74: заслонки и рычаг, пока вода не поднялась
    for (const id of OATH.flood.order) expect(act(r, id === 9 ? other[1] : 'a', id === 9 ? other[0] : 0, OATH.flood.spots[id], `sluice:${id}`)).toBe('ok');
    heal(r);
    for (const id of [12, 13, 14]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    // 76: зеркала
    for (const id of OATH.mirrors.order) for (let n = 0; n < 8 && !seen(r, id); n++) expect(act(r, 'a', 0, OATH.mirrors.spots[id], `mirror:${id}`)).toBe('ok');
    // 77: факелы в порядке вспышек
    expect(act(r, 'a', 0, OATH.fire.torches[18], 'torch:18')).toBe('locked');
    for (const id of OATH.fire.order) expect(act(r, 'a', 0, OATH.fire.torches[id], `torch:${id}`)).toBe('ok');
    heal(r);
    expect(dive(r, [17500, 3070], 21)).toBe('ok');
    expect(dive(r, [17500, 3070], 22)).toBe('ok');
    r.zoneAct('a', 'oath', 'surface');
    for (const id of [23, 24, 25, 26]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
    heal(r);
    // 80: три фазы, затем свет в кристалл
    const deaths = fight(r, coop);
    expect([seen(r, 27), r.oath.phase, deaths <= 2]).toEqual([true, 2, true]);
    heal(r);
    for (let i = 0; i < 3; i++) for (let n = 0; n < OATH.boss.light[i]; n++) expect(act(r, i === 1 ? other[1] : 'a', i === 1 ? other[0] : 0, OATH.boss.mechanisms[i], `align:${i}`)).toBe('ok');
    expect(seen(r, 28)).toBe(true);
    expect(inspect(r, 29)).toBe('ok');
    run(r, 500);
    expect(r.chapter).toBe(81);
  });

  it('осмотром механики не пройти', () => {
    const r = start('solo');
    r.zones[OATH_ZONE][0] = 1023;
    for (const id of OATH_POINTS) {
      put(r, 0, spot(id));
      expect([id, r.zoneAct('a', 'inspect', id)]).toEqual([id, 'locked']);
    }
  });
});

describe('Старая клятва: воздух, вода и Страж без тупиков', () => {
  it('без нырка в затопленный проход не пройти; воздух кончился - выносит назад живой; в кармане восстанавливается', () => {
    const r = start('solo');
    open(r, [2]);
    const arch = [15255, 3130] as const;
    put(r, 0, [15220, 3130]);
    r.step(DT);
    put(r, 0, arch);
    r.step(DT);
    expect(r.players[0].x).toBe(15220);
    expect(r.zoneAct('a', 'oath', 'dive')).toBe('ok');
    put(r, 0, arch);
    r.step(DT);
    expect([r.players[0].x, r.zoneAct('a', 'oath', 'surface')]).toEqual([arch[0], 'locked']);
    run(r, BREATH.airMs + 200);
    expect([r.players[0].x, r.players[0].deadUntil, r.breath.under(0), r.players[0].hp > 0]).toEqual([15220, 0, false, true]);
    r.breath.give('a', 'gift');
    r.zoneAct('a', 'oath', 'dive');
    run(r, BREATH.maskMs * 2);
    expect(r.breath.under(0)).toBe(true);
  });

  it('огонь жжёт только без огнестойких доспехов и не убивает', () => {
    for (const armored of [false, true]) {
      const r = start('solo');
      open(r, [2, 5, 8, 11, 14, 17]);
      if (armored) expect(r.giveFireArmor('a')).toBe(true);
      const [x, y] = OATH.fire.vents[20];
      put(r, 0, [x, y]);
      r.players[0].hp = 5;
      run(r, 12_000);
      expect([r.players[0].hp < 5, r.players[0].deadUntil, r.players[0].hp > 0]).toEqual([!armored, 0, true]);
    }
  });

  it('вода поднялась - смывает к началу участка, пройденные заслонки остаются', () => {
    const r = start('solo');
    open(r, [2, 5, 8]);
    expect(act(r, 'a', 0, OATH.flood.spots[10], 'sluice:10')).toBe('ok');
    put(r, 0, [16300, 3180]);
    run(r, OATH.flood.riseMs + 200);
    expect([seen(r, 10), r.players[0].x, interiorAt(r.players[0].x, r.players[0].y)]).toEqual([true, def.sections[3].checkpoint.x, OATH_ZONE]);
  });

  it('фаза Стража переживает перезапуск и уход, огнестойкость остаётся после повтора главы', () => {
    const o = new Oath(true);
    const seenFight = (id: number) => id === 26;
    const strike = () => o.hit(OATH.boss.at[0], OATH.boss.at[1], false, seenFight, 0);
    o.openUntil = 1e9;
    for (let i = 0; i < 8; i++) strike();
    // фаза сменилась: камень сомкнулся, нужен механизм
    expect([o.phase, o.hp(), strike().r]).toEqual([1, 16, 'locked']);
    o.openUntil = 1e9;
    strike();
    expect(o.hp()).toBe(15);
    o.step(DT, 0, [], seenFight, () => [0, 0]);
    expect(o.hp()).toBe(16);
    o.fire.add('a');
    const again = Oath.restore(true, JSON.parse(JSON.stringify(o.serialize())));
    expect([again.phase, again.hp(), again.restartChapter().phase, again.restartChapter().fire.has('a')]).toEqual([1, 16, 0, true]);
  });

  it('пока механизм не снял камень, удар не ранит', () => {
    const r = start('solo');
    open(r, [2, 5, 8, 11, 14, 17, 20, 23, 26]);
    put(r, 0, [OATH.boss.at[0] - 70, OATH.boss.at[1]]);
    r.step(DT);
    expect(r.swing('a')).toBe('locked');
    expect(r.oath.hp()).toBe(OATH.boss.hpSolo);
  });

  it('эхо-стражи появляются только на участке, а соло перед каждой волной подлечивается', () => {
    const r = start('solo');
    open(r, [2, 5, 8, 11, 14, 17, 20, 23]);
    r.players[0].hp = 1;
    inspect(r, 24);
    const walk = (r as unknown as { walk: Parameters<typeof insideRects>[2] }).walk;
    const mobs = hidden(r).storyMobs() as { x: number; y: number }[];
    expect([mobs.length, mobs.every((m) => insideRects(m.x, m.y, walk)), r.players[0].hp]).toEqual([2, true, 6]);
  });
});
