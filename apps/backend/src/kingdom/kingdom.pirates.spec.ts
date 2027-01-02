import { BAY, BIGPIER_SITE, INTERIORS, ISLE, KINGDOM, SHIPSTORE_SITE, SHIPYARD_SITE, SITES } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { DINGHY, MS, ROUTE_ZONES, SHIP, SHIP_CODES, TROPHY } from './kingdom.block2';
import { RABBIT_SHIP } from './kingdom.block3';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { PO, PQ, ROUTE } from './kingdom.expedition';
import { PIRATES } from './kingdom.pirates';
import { PRISON, PRISON_ACTS } from './kingdom.prison';
import { GEAR_BOW } from './kingdom.config';
import { STORM } from './kingdom.storm';
import { BERTH_X, BERTH_Y } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';

const DT = 100;
const T0 = Date.parse('2030-01-01T00:00:00Z');
type Any = { nav: Record<string, unknown> & { x: number; y: number }; deckSync(): void };
const restore = (data: unknown) => KingdomRoom.restore(JSON.parse(JSON.stringify(data)), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });

function atSea(mode: 'solo' | 'coop' = 'coop') {
  const base = new KingdomRoom(7, () => 0.1, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 40, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  (mode === 'coop' ? ['a', 'b'] : ['a']).forEach((u, i) => {
    r.addPlayer(u, u, i);
    r.setOnline(u, true);
  });
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  r.ship.stage = 9;
  r.ship.launch = 2;
  r.ex.ms |= 1 << MS.plan;
  (r.ex as unknown as { rt: number }).rt = ROUTE.pirates;
  Object.assign((r as unknown as Any).nav, { moored: false, x: ROUTE_ZONES.pirates.x, y: ROUTE_ZONES.pirates.y, h: 0, v: 0, sailWant: false, sailK: 0 });
  (r as unknown as Any).deckSync();
  r.players.forEach((p, i) => {
    p.deck = true;
    p.lv = i ? -36 : 36;
    p.lu = 250;
  });
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const intro = (r: KingdomRoom) => run(r, PIRATES.introMs + DT * 2);
/** Бить ближайшего врага, стоя рядом с ним, пока враги не кончатся. */
const clearDeck = (r: KingdomRoom, slot: number, theirs: boolean) => {
  const p = r.players[slot];
  for (let i = 0; i < 600 && r.pirates?.foes.length; i++) {
    const f = r.pirates.foes[0];
    const at = theirs ? r.pirates.boarders.get(slot)! : null;
    if (at) Object.assign(at, { v: f.v, u: f.u });
    else Object.assign(p, { lv: f.v, lu: f.u });
    p.hp = KINGDOM.player.maxHp;
    r.swing(p.uid);
    r.step(DT);
  }
};

describe('пираты: перехват и погоня', () => {
  it('боец вышел из игры на их палубе - пираты снова в море, а не застывают в абордаже', () => {
    const r = atSea('coop');
    intro(r);
    r.pirates!.startBoarding(1);
    r.pirates!.boarders.set(0, { slot: 0, v: 36, u: 200 });
    r.step(DT);
    expect(r.pirates!.mode).toBe(1);
    r.setOnline('a', false);
    r.step(DT);
    expect([r.pirates!.mode, r.pirates!.foes.length]).toEqual([0, 0]);
  });

  it('связанный и вышедший из игры напарник не мешает уйти домой', () => {
    const r = atSea('coop');
    intro(r);
    r.pirates!.tied.add(1);
    r.setOnline('b', false);
    Object.assign((r as unknown as Any).nav, { x: BERTH_X, y: BERTH_Y, moored: true });
    r.step(DT);
    expect(r.ex.po()).toBe(PO.fled);
  });

  it('катсцена, потом погоня; пробоины заделываются; ушли домой - исход «fled»', () => {
    const r = atSea();
    r.step(DT);
    expect(r.ex.pq()).toBe(PQ.spotted);
    expect(r.ship.dinghy.open).toBe(true);
    const x0 = r.pirates!.x;
    run(r, 2000);
    expect(r.pirates!.x).toBe(x0);
    intro(r);
    expect(r.ex.pq()).toBe(PQ.chase);
    expect(r.pirates!.x).toBeLessThan(x0);
    const nav = (r as unknown as Any).nav;
    r.pirates!.x = nav.x + PIRATES.ramDist - 10;
    r.pirates!.y = nav.y;
    nav.v = 30;
    r.step(DT);
    const [spot] = [...r.pirates!.leaks.keys()];
    const p = r.players[1];
    expect(r.shipCmd(p.uid, 'patch')).toBe('far');
    p.lv = STORM.spots[spot][0];
    p.lu = STORM.spots[spot][1];
    for (let i = 0; i < 3; i++) {
      expect(r.shipCmd(p.uid, 'patch')).toBe('ok');
      run(r, PIRATES.patchMs + DT);
    }
    expect(r.pirates!.leaks.has(spot)).toBe(false);
    nav.moored = true;
    r.step(DT);
    expect(r.ex.po()).toBe(PO.fled);
    expect(r.pirates).toBeNull();
  });

  it('огненные стрелы: нужен лук и запас; корабль сгорает и не достаётся', () => {
    const r = atSea('solo');
    r.step(DT);
    intro(r);
    const nav = (r as unknown as Any).nav;
    r.pirates!.x = nav.x + 400;
    r.pirates!.y = nav.y;
    expect(r.shipCmd('a', 'flame')).toBe('locked');
    r.players[0].gear |= GEAR_BOW;
    expect(r.shipCmd('a', 'flame')).toBe('none');
    r.ship.gear.flames = 20;
    expect(r.shipCmd('a', 'flame')).toBe('ok');
    expect(r.ex.pq()).toBe(PQ.battle);
    for (let i = 0; i < 60 && r.pirates; i++) {
      if (r.pirates.fire < 100) r.shipCmd('a', 'flame');
      run(r, PIRATES.flame.reloadMs + DT);
    }
    expect(r.ex.po()).toBe(PO.sunk);
    expect(r.ship.trophy).toBeNull();
  });
});

describe('пираты: абордаж и плен', () => {
  it.each(['solo', 'coop'] as const)('они лезут на стоящий корабль, капитан повержен - корабль захвачен: %s', (mode) => {
    const r = atSea(mode);
    r.step(DT);
    intro(r);
    const nav = (r as unknown as Any).nav;
    r.pirates!.x = nav.x + 210;
    r.pirates!.y = nav.y;
    run(r, PIRATES.boardStillMs + DT * 3);
    expect(r.pirates!.mode).toBe(2);
    expect(r.pirates!.foes).toHaveLength(mode === 'solo' ? PIRATES.raidersSolo : PIRATES.raiders);
    clearDeck(r, 0, false);
    expect(r.ex.po()).toBe(PO.captured);
    expect(r.ship.trophy).not.toBeNull();
    expect(restore(r.serialize()).ship.trophy).not.toBeNull();
  });

  it('первыми на абордаж из шлюпки', () => {
    const r = atSea('solo');
    r.step(DT);
    for (const need of DINGHY.stages) for (const c of SHIP_CODES) for (let i = 0; i < (need[c] ?? 0); i++) r.ship.dinghy.add(c);
    intro(r);
    const nav = (r as unknown as Any).nav;
    Object.assign(nav, { anchorWant: true, anchorK: 1 });
    r.pirates!.x = nav.x + 450;
    r.pirates!.y = nav.y;
    const p = r.players[0];
    p.lv = DINGHY.ladder.v;
    p.lu = DINGHY.ladder.u;
    expect(r.shipCmd('a', 'dinghy', 'lower')).toBe('ok');
    run(r, DINGHY.lowerMs + DT);
    expect(r.shipCmd('a', 'dinghy', 'board')).toBe('ok');
    const boat = r.boats.find((b) => b.id === DINGHY.id)!;
    expect(r.shipCmd('a', 'raid')).toBe('far');
    boat.x = r.pirates!.x - 100;
    boat.y = r.pirates!.y;
    expect(r.shipCmd('a', 'raid')).toBe('ok');
    expect([r.pirates!.mode, r.ex.pq()]).toEqual([1, PQ.battle]);
    clearDeck(r, 0, true);
    expect(r.ex.po()).toBe(PO.captured);
    expect(p.boatId).toBe(DINGHY.id);
  });

  it('связанный не гибнет и не действует; напарник побеждает и освобождает; оба связаны - плен сохраняется', () => {
    const board = () => {
      const r = atSea('coop');
      r.step(DT);
      intro(r);
      r.pirates!.startBoarding(2);
      r.step(DT);
      return r;
    };
    const tie = (r: KingdomRoom, slot: number) => {
      const p = r.players[slot];
      p.hp = 1;
      p.invulnUntil = 0;
      (r as unknown as { pirateHit(f: unknown, s: number, d: number, T: number): void }).pirateHit(r.pirates, slot, 5, 1e9);
    };
    const a = board();
    tie(a, 1);
    expect(a.players[1].deadUntil).toBeLessThanOrEqual(0);
    expect(a.shipCmd('b', 'patch')).toBe('held');
    clearDeck(a, 0, false);
    expect(a.ex.po()).toBe(PO.captured);
    expect(a.players[1].hp).toBeGreaterThanOrEqual(KINGDOM.player.maxHp / 2);
    const b = board();
    tie(b, 1);
    tie(b, 0);
    b.step(DT);
    expect(b.ex.captive()).toBe(true);
    expect(b.pirates).toBeNull();
    expect(b.ex.po()).toBe(0);
    expect(restore(b.serialize()).ex.captive()).toBe(true);
  });

  it('отключился свободный напарник связанного - это плен, а не победа', () => {
    const r = atSea('coop');
    r.step(DT);
    intro(r);
    r.pirates!.startBoarding(2);
    r.pirates!.tied.add(1);
    r.setOnline('a', false);
    r.step(DT);
    expect(r.ex.captive()).toBe(true);
  });
});

describe('трофейный корабль', () => {
  const captured = (mode: 'solo' | 'coop') => {
    const r = atSea(mode);
    const nav = (r as unknown as Any).nav;
    Object.assign(r.ex as unknown as { pirate: unknown }, { pirate: { q: PQ.battle, o: PO.captured, c: false } });
    r.ship.trophy = { x: nav.x + 200, y: nav.y, h: 0, towed: false, home: false };
    r.step(DT);
    return r;
  };

  it('в паре: второй переходит на трофей, берёт штурвал и ведёт его отдельно от нашего корабля', () => {
    const r = captured('coop');
    const nav = (r as unknown as Any).nav;
    const b = r.players[1];
    expect(r.shipCmd('b', 'trophy', 'man')).toBe('ok');
    expect(r.shipCmd('b', 'anchor')).toBe('busy');
    const c = r.trophyCrew.get(1)!;
    Object.assign(c, { v: SHIP.nav.helm.v, u: SHIP.nav.helm.u });
    expect(r.shipCmd('b', 'trophy', 'helm')).toBe('ok');
    expect(r.shipCmd('b', 'trophy', 'anchor')).toBe('ok');
    expect(r.shipCmd('b', 'trophy', 'sail')).toBe('ok');
    const t0 = { x: r.ship.trophy!.x, y: r.ship.trophy!.y };
    const main = { x: nav.x, y: nav.y };
    run(r, 8000);
    expect(Math.hypot(r.ship.trophy!.x - t0.x, r.ship.trophy!.y - t0.y)).toBeGreaterThan(40);
    expect([nav.x, nav.y]).toEqual([main.x, main.y]);
    expect(Math.hypot(b.x - r.ship.trophy!.x, b.y - r.ship.trophy!.y)).toBeLessThan(SHIP.len);
    r.setOnline('b', false);
    expect(r.trophyCrew.size).toBe(0);
  });

  it('в одиночку: буксир тянет за кормой, ход тяжелее, канат переживает перезапуск, в бухте трофей дома', () => {
    const r = captured('solo');
    const nav = (r as unknown as Any).nav;
    expect(r.shipCmd('a', 'trophy', 'tow')).toBe('ok');
    Object.assign(nav, { sailWant: false, sailK: 0 });
    expect(restore(r.serialize()).ship.trophy!.towed).toBe(true);
    const x0 = r.ship.trophy!.x;
    for (let i = 0; i < 400; i++) {
      nav.x = (nav.x as number) + 3;
      r.step(DT);
    }
    expect(r.ship.trophy!.x).toBeGreaterThan(x0);
    expect(Math.hypot(r.ship.trophy!.x - nav.x, r.ship.trophy!.y - nav.y)).toBeLessThan(SHIP.len + TROPHY.rope + 200);
    nav.v = SHIP.nav.vMax;
    r.step(DT);
    expect(nav.v as number).toBeLessThanOrEqual(SHIP.nav.vMax * TROPHY.towSpeed);
    Object.assign(r.ship.trophy!, { x: BAY.basin.x0 + 200, y: BAY.basin.y0 + 300 });
    r.step(DT);
    expect(r.ship.trophy).toMatchObject({ home: true, towed: false });
    expect(r.shipCmd('a', 'trophy', 'tow')).toBe('bad');
    expect(restore(r.serialize()).ship.trophy!.home).toBe(true);
    expect(r.achieved.fleet).toBeUndefined();
    Object.assign(nav, { moored: true, docking: null });
    r.step(DT);
    expect(r.achieved.fleet).toEqual(['a']);
  });
});

describe('пираты: побег из плена', () => {
  it('из клетки до своего корабля: позиции в лагере, перезапуск хранит сделанное, побег ставит исход', () => {
    const r = atSea('solo');
    Object.assign(r.ex as unknown as { pirate: unknown }, { pirate: { q: PQ.battle, o: 0, c: true } });
    r.step(DT);
    const camp = r.prison!;
    expect(r.players[0].x).toBeGreaterThanOrEqual(PRISON.origin.x);
    expect(r.shipCmd('a', 'anchor')).toBe('held');
    camp.guards.length = 0;
    expect(r.shipCmd('a', 'prison', 'key')).toBe('ok');
    run(r, PRISON_ACTS.key + 200);
    expect(camp.inmate(0).caged).toBe(false);
    Object.assign(camp.progress, { gear: true, gate: true, anchor: true, ropes: 3 });

    const again = restore(r.serialize());
    again.setOnline('a', true);
    again.step(DT);
    expect(again.prison!.progress).toMatchObject({ gear: true, gate: true, ropes: 3 });
    expect(again.prison!.inmate(0).caged).toBe(true);

    Object.assign(camp.inmate(0), { x: PRISON.ship[0], y: PRISON.ship[1] });
    expect(r.shipCmd('a', 'prison', 'sail')).toBe('ok');
    expect(r.ex.po()).toBe(PO.escaped);
    // ни разу не поймали
    expect(r.achieved.quietShadow).toEqual(['a']);
    expect(r.ex.captive()).toBe(false);
    expect(r.prison).toBeNull();
    expect(r.players[0].x).toBeLessThan(PRISON.origin.x);
    run(r, 500);
    expect(r.players[0].deck).toBe(true);
  });
});

describe('крушение главы 12 и корабли главы 11', () => {
  it.each(['solo', 'coop'] as const)('(%s) с трофея и буксира все попадают на остров, трофей остаётся в сохранении, второй аварии нет', (mode) => {
    const base = atSea(mode);
    const r = restore({ ...base.serialize(), chapter: 41 });
    const uids = mode === 'coop' ? ['a', 'b'] : ['a'];
    uids.forEach((u) => r.setOnline(u, true));
    r.testOpenSea();
    const nav = (r as unknown as Any).nav;
    Object.assign(r.ex as unknown as { pirate: unknown }, { pirate: { q: PQ.battle, o: PO.captured, c: false } });
    Object.assign(nav, { moored: false, docking: null, x: -600, y: 4200 });
    r.ship.trophy = { x: -400, y: 4200, h: 0, towed: true, home: false };
    if (mode === 'coop') expect(r.shipCmd('b', 'trophy', 'man')).toBe('ok');
    r.step(DT);
    const storm = (r as unknown as { storm: { step: () => string } }).storm;
    storm.step = () => 'crash';
    r.step(DT);
    r.step(DT);
    expect(r.ex.has(ISLE.storm)).toBe(true);
    expect(r.trophyCrew.size).toBe(0);
    for (const p of r.players.slice(0, uids.length)) expect(interiorAt(p.x, p.y)).toBe(ISLE.zone);
    const kept = { ...r.ship.trophy! };
    expect(kept.towed).toBe(false);
    run(r, 1000);
    expect(r.ship.trophy).toMatchObject({ x: kept.x, y: kept.y, home: false });
    const again = restore(r.serialize());
    expect(again.ship.trophy).not.toBeNull();
    expect(again.ship.launch).toBe(2);
    expect(again.ex.has(ISLE.storm)).toBe(true);
    expect(again.ship.wrecked).toBe(true);
    uids.forEach((u) => again.setOnline(u, true));
    expect(again.shipCmd('a', 'anchor')).toBe('locked');
    expect(again.exView()!.sw).toBe(1);
  });
});

describe('кроличий корабль после главы 12', () => {
  const ashore = (mode: 'solo' | 'coop') => {
    const base = atSea(mode);
    const r = restore({ ...base.serialize(), chapter: 50 });
    const uids = mode === 'coop' ? ['a', 'b'] : ['a'];
    uids.forEach((u) => r.setOnline(u, true));
    r.ex.set(ISLE.storm);
    r.step(DT);
    // к финалу главы весь остров открыт
    r.zones[ISLE.zone][0] = (1 << INTERIORS[ISLE.zone].sections.length) - 1;
    (r as unknown as { setChapter: (n: number) => void }).setChapter(51);
    r.step(DT);
    return r;
  };
  const raft = INTERIORS[ISLE.zone].exit;

  it.each(['solo', 'coop'] as const)('(%s) с острова не уйти домой: все садятся на плот, потом Варрен', (mode) => {
    const r = ashore(mode);
    const n = mode === 'coop' ? 2 : 1;
    const zones = () => r.players.slice(0, n).map((p) => interiorAt(p.x, p.y));
    expect(zones()).toEqual(Array(n).fill(ISLE.zone));
    Object.assign(r.players[0], { x: raft.x, y: raft.y });
    expect(r.zoneAct('a', 'exit', ISLE.zone)).toBe('locked');
    run(r, RABBIT_SHIP.ms + 500);
    if (mode === 'coop') {
      // ждём напарника
      expect(zones()).toEqual([ISLE.zone, ISLE.zone]);
      Object.assign(r.players[1], { x: raft.x, y: raft.y });
      run(r, RABBIT_SHIP.ms + 500);
    }
    expect(zones()).toEqual(Array(n).fill(RABBIT_SHIP.to));
    expect(r.rabbit.aboard.size).toBe(0);
  });

  it('вышедший напарник не держит корабль, а вернувшись, доплывает сам', () => {
    const r = ashore('coop');
    r.setOnline('b', false);
    Object.assign(r.players[0], { x: raft.x, y: raft.y });
    run(r, RABBIT_SHIP.ms + 500);
    expect(interiorAt(r.players[0].x, r.players[0].y)).toBe(RABBIT_SHIP.to);
    r.setOnline('b', true);
    run(r, 200);
    expect(interiorAt(r.players[1].x, r.players[1].y)).toBe(ISLE.zone);
    Object.assign(r.players[1], { x: raft.x, y: raft.y });
    run(r, RABBIT_SHIP.ms + 500);
    expect(interiorAt(r.players[1].x, r.players[1].y)).toBe(RABBIT_SHIP.to);
  });
});
