import { BAY, SITES, SHIPYARD_SITE, SHIPSTORE_SITE, BIGPIER_SITE } from './kingdom.config';
import { BLOCK2_CHAPTERS, DINGHY, SHIP, SHIP_NEEDS, SHIP_STAGES, SHIP_CODES, type ShipCode } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { insideRects, shipwrightPos, walkRects, worldToDeck } from './kingdom.map';
import { ShipBuild, type ShipHost } from './kingdom.ship';
import { KingdomRoom } from './kingdom.room';

const DT = 100;
const T0 = Date.parse('2030-01-01T00:00:00Z');

function host(over: { ready?: boolean } = {}) {
  const h = { ready: true, touched: 0, ...over };
  const x: ShipHost = { yardReady: () => h.ready, touch: () => void h.touched++ };
  return { h, x };
}
/** Сдать всё, что просит текущий этап. */
const fill = (s: ShipBuild) => {
  const stage = s.stage;
  for (const c of SHIP_CODES) while (s.stage === stage && s.remaining(c) > 0) s.add(c);
};

describe('корабль: данные', () => {
  it('материалы по этапам в сумме дают SHIP_NEEDS, а размеры корпуса помещаются на стапель и к причалу', () => {
    const sum: Record<ShipCode, number> = { P: 0, F: 0, R: 0, S: 0 };
    for (const st of SHIP_STAGES) for (const c of SHIP_CODES) sum[c] += st.need[c] ?? 0;
    expect(sum).toEqual(SHIP_NEEDS);
    expect(SHIP_STAGES).toHaveLength(9);
    // стапель: ось корпуса на оси полозов, корма на земле, нос к воде
    expect(SHIP.slip.cx).toBe(BAY.slip.x);
    expect(SHIP.slip.y0).toBeGreaterThan(BAY.slip.y0 - 40);
    expect(SHIP.slip.y0 + SHIP.len).toBeLessThanOrEqual(BAY.slip.y1 + 40);
    // у причала: борт у настила, корпус целиком в бассейне
    const b = BAY.basin;
    expect(SHIP.berth.cx + SHIP.beam / 2).toBeLessThanOrEqual(BAY.pier.x - BAY.pier.half);
    expect(SHIP.berth.cx - SHIP.beam / 2).toBeGreaterThan(b.x0 + 300);
    expect(SHIP.berth.y0).toBeGreaterThanOrEqual(b.y0);
    expect(SHIP.berth.y0 + SHIP.len).toBeLessThan(b.y1 - 200);
  });

  it('главы 35-36: цели по этапам корабля', () => {
    expect(BLOCK2_CHAPTERS.find((c) => c.id === 35)!.goals).toEqual([{ kind: 'ship', stage: 4 }]);
    expect(BLOCK2_CHAPTERS.find((c) => c.id === 36)!.goals).toEqual([{ kind: 'ship', stage: 9 }]);
  });
});

describe('корабль: этапы', () => {
  it('принимает только нужное и только остаток; этап закрывается последним предметом', () => {
    const { x } = host();
    const s = new ShipBuild(x);
    expect(s.add('R')).toBe(false);
    expect(s.add('w')).toBe(false);
    for (let i = 0; i < 10; i++) expect(s.add('P')).toBe(true);
    expect(s.add('P')).toBe(false);
    for (let i = 0; i < 7; i++) s.add('F');
    expect(s.stage).toBe(0);
    expect(s.add('F')).toBe(true);
    expect(s.stage).toBe(1);
    expect(s.delivered).toEqual([0, 0, 0, 0]);
  });

  it('верфь не построена - всё заперто', () => {
    const { x } = host({ ready: false });
    const s = new ShipBuild(x);
    expect(s.add('P')).toBe(false);
    expect(s.launchNow()).toBe('locked');
  });

  it('все 9 этапов, затем спуск на воду один раз', () => {
    const { x } = host();
    const s = new ShipBuild(x);
    expect(s.launchNow()).toBe('none');
    for (let i = 0; i < 9; i++) {
      fill(s);
      expect(s.stage).toBe(i + 1);
    }
    expect(s.done()).toBe(true);
    expect(s.add('P')).toBe(false);
    expect(s.launchNow()).toBe('ok');
    expect(s.launchNow()).toBe('busy');
    s.step(SHIP.launchMs / 2);
    expect(s.row().slice(3, 5)).toEqual([1, SHIP.launchMs / 2]);
    s.step(SHIP.launchMs);
    expect(s.launch).toBe(2);
  });

  it('сохранение частичного этапа и мусор', () => {
    const { x } = host();
    const s = new ShipBuild(x);
    fill(s);
    s.add('P');
    s.add('R');
    const r = ShipBuild.restore(x, JSON.parse(JSON.stringify(s.serialize())));
    expect([r.stage, r.delivered]).toEqual([1, [1, 0, 1, 0]]);
    expect(new ShipBuild(x).serialize()).toBeUndefined();
    const junk = ShipBuild.restore(x, { v: 2, s: 99, d: [999, -5], l: 7, t: NaN });
    expect([junk.stage, junk.launch]).toEqual([9, 0]);
    expect(ShipBuild.restore(x, { v: 2, s: 0, d: [999, NaN, 5, 1] }).delivered).toEqual([10, 0, 0, 0]);
    expect(ShipBuild.restore(x, { v: 2, s: 2, l: 2 }).launch).toBe(0);
  });

  it('старые 8 этапов: готовый корабль остаётся готовым, оплаченный этап не пропадает', () => {
    const { x } = host();
    const done = ShipBuild.restore(x, { s: 8, l: 2 });
    expect([done.stage, done.launch]).toEqual([9, 2]);
    expect(ShipBuild.restore(x, { s: 3 }).stage).toBe(3);
    expect(ShipBuild.restore(x, { s: 3, b: 1 }).stage).toBe(4);
    expect(ShipBuild.restore(x, { s: 4, b: 1 }).stage).toBe(6);
    expect(ShipBuild.restore(x, { s: 7, b: 1 }).stage).toBe(9);
  });
});

describe('корабелы у стапеля', () => {
  it('при стройке корабелы работают у борта и не заходят в корпус', () => {
    const hw = SHIP.beam / 2;
    let works = 0;
    for (let id = 1; id <= 3; id++) {
      for (let T = 0; T < 400_000; T += 250) {
        const W = shipwrightPos(id, id - 1, T, 12, true);
        const inHull = Math.abs(W.x - SHIP.slip.cx) < hw + 6 && W.y > SHIP.slip.y0 + 10 && W.y < SHIP.slip.y0 + SHIP.len - 10;
        expect(inHull).toBe(false);
        if (W.act === 1) {
          works++;
          expect(Math.abs(W.x - SHIP.slip.cx)).toBeLessThan(hw + 60);
        }
      }
    }
    expect(works).toBeGreaterThan(100);
  });
});

describe('корпус на стапеле: проходы', () => {
  it('сквозь корпус не пройти, борта, корма и нос свободны, мост и причал связаны', () => {
    const walk = walkRects(36, false, false, [], true, true);
    const c = SHIP.slip.cx;
    expect(insideRects(c, SHIP.slip.y0 + SHIP.len / 2, walk)).toBe(false);
    expect(insideRects(c + 30, SHIP.slip.y0 + 100, walk)).toBe(false);
    // борта: места работы корабелов и коридор для игроков
    for (const dx of [SHIP.beam / 2 + 14, SHIP.beam / 2 + 40, -(SHIP.beam / 2 + 40)]) expect(insideRects(c + dx, SHIP.slip.y0 + 190, walk)).toBe(true);
    expect(insideRects(c, SHIP.slip.y0 - 30, walk)).toBe(true);
    // строительная зона целиком доступна пешком
    for (const x of [SHIP.site.x0 + 4, SHIP.site.x1 - 4]) for (const y of [SHIP.site.y0 + 4, SHIP.site.y1 - 4]) expect(insideRects(x, y, walk)).toBe(true);
    // без корабля проход прежний
    expect(insideRects(c, SHIP.slip.y0 + SHIP.len / 2, walkRects(36, false, false, [], true, false))).toBe(true);
    // площадь у причала и настил остаются проходимыми
    expect(insideRects(BAY.muster.x, BAY.muster.y, walk)).toBe(true);
    expect(insideRects(BAY.pier.x, BAY.pier.y1 - 10, walk)).toBe(true);
  });
});

describe('корабль в комнате', () => {
  function roomAt(chapter: number) {
    const base = new KingdomRoom(7, () => 0.1, 'coop');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode: 'coop' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    return r;
  }
  const put = (r: KingdomRoom) => {
    const p = r.players[0];
    p.x = SITES[SHIPYARD_SITE].x + 100;
    p.y = SITES[SHIPYARD_SITE].y;
    p.stunUntil = 0;
  };

  const inSite = (r: KingdomRoom, slot = 0) => {
    const p = r.players[slot];
    p.x = (SHIP.site.x0 + SHIP.site.x1) / 2;
    p.y = SHIP.site.y0 + 100 + slot * 20;
    p.stunUntil = 0;
  };
  const run = (r: KingdomRoom, ms: number) => {
    for (let t = 0; t < ms; t += DT) r.step(DT);
  };

  it('овечка в зоне стройки сдаёт по одному только нужные материалы, без действий', () => {
    const r = roomAt(35);
    r.players[0].carry = ['P', 'P', 'w', 'S', 'F'];
    r.players[0].x = SITES[SHIPSTORE_SITE].x;
    run(r, 1000);
    expect(r.players[0].carry).toHaveLength(5);
    inSite(r);
    r.step(DT);
    expect(r.players[0].carry).toHaveLength(4);
    run(r, 1000);
    expect(r.players[0].carry).toEqual(['w', 'S']);
    expect(r.ship.delivered).toEqual([2, 1, 0, 0]);
    expect(r.exView()?.sd).toEqual([2, 1, 0, 0]);
    expect(r.use('a', SHIPYARD_SITE, 'Sb')).not.toBe('ok');
  });

  it('до главы 35 материалы не забираются; этапы засчитываются в цель', () => {
    const early = roomAt(34);
    early.players[0].carry = ['P'];
    inSite(early);
    run(early, 500);
    expect(early.players[0].carry).toEqual(['P']);
    const r = roomAt(35);
    r.players[0].carry = [...Array(10).fill('P'), ...Array(8).fill('F')];
    inSite(r);
    run(r, 4000);
    expect(r.ship.stage).toBe(1);
    expect(r.goalHave({ kind: 'ship', stage: 4 })).toBe(1);
    expect(r.players[0].carry).toEqual([]);
  });

  it('корпус на стапеле непроходим, после спуска проход открыт', () => {
    const r = roomAt(36);
    const walk = () => (r as unknown as { walk: { x0: number; x1: number; y0: number; y1: number }[] }).walk;
    const mid = SHIP.slip.y0 + SHIP.len / 2;
    const touch = () => (r.ship as unknown as { host: ShipHost }).host.touch();
    expect(insideRects(SHIP.slip.cx, mid, walk())).toBe(true);
    r.ship.stage = 1;
    touch();
    expect(insideRects(SHIP.slip.cx, mid, walk())).toBe(false);
    r.ship.stage = 9;
    expect(r.ship.launchNow()).toBe('ok');
    expect(insideRects(SHIP.slip.cx, mid, walk())).toBe(true);
  });

  it('состояние корабля переживает перезапуск', () => {
    const r = roomAt(35);
    r.ship.stage = 3;
    r.ship.delivered = [5, 0, 0, 0];
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect([back.ship.stage, back.ship.delivered]).toEqual([3, [5, 0, 0, 0]]);
  });
});

describe('палуба и трап у причала', () => {
  const W = SHIP.berth;
  const deckWalk = () => walkRects(36, false, false, [], true, false, 2);
  /** Достижима ли точка пешком (шаг сетки 4) из точки старта по объединению прямоугольников. */
  const reach = (walk: ReturnType<typeof walkRects>, from: [number, number], to: [number, number]): boolean => {
    const step = 4;
    const key = (x: number, y: number) => `${Math.round(x / step)},${Math.round(y / step)}`;
    const seen = new Set<string>([key(from[0], from[1])]);
    const q: [number, number][] = [from];
    while (q.length) {
      const [x, y] = q.pop()!;
      if (Math.hypot(x - to[0], y - to[1]) < step * 1.5) return true;
      for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const nx = x + dx;
        const ny = y + dy;
        const k = key(nx, ny);
        if (seen.has(k) || !insideRects(nx, ny, walk)) continue;
        seen.add(k);
        q.push([nx, ny]);
      }
    }
    return false;
  };

  it('пока корабль не на плаву, палуба - вода: пройти нельзя', () => {
    expect(insideRects(W.cx, W.y0 + 200, walkRects(36, false, false, [], true, false, 0))).toBe(false);
    expect(insideRects(W.cx - 40, W.y0 + 150, deckWalk())).toBe(true);
  });

  it('на палубу поднимаются по трапу с причала и сходят обратно', () => {
    const walk = deckWalk();
    const pier: [number, number] = [-130, 2700];
    const ramp = SHIP.deck.ramp;
    expect(insideRects(ramp.x1 - 4, W.y0 + ramp.u, walk)).toBe(true);
    expect(insideRects(ramp.x0 + 4, W.y0 + ramp.u, walk)).toBe(true);
    for (const [v, u] of [[-36, 152], [36, 156], [-38, 212], [38, 216], [-34, 262], [34, 268], [-24, 340], [24, 346]] as const) {
      expect(insideRects(W.cx + v, W.y0 + u, walk)).toBe(true);
      expect(reach(walk, pier, [W.cx + v, W.y0 + u])).toBe(true);
      expect(reach(walk, [W.cx + v, W.y0 + u], pier)).toBe(true);
    }
  });

  it('каюта, мачты, штурвал, люк и шпиль непроходимы, как и вода за бортом', () => {
    const walk = deckWalk();
    for (const [v, u] of [[0, 70], [0, 184], [0, 317], [0, 132], [0, 262], [0, 364]] as const) expect(insideRects(W.cx + v, W.y0 + u, walk)).toBe(false);
    expect(insideRects(W.cx + 90, W.y0 + 200, walk)).toBe(false);
    expect(insideRects(W.cx - 90, W.y0 + 200, walk)).toBe(false);
    expect(insideRects(W.cx, W.y0 + 440, walk)).toBe(false);
  });

  it('вся палуба и трап сообщаются: любая проходимая клетка достижима с причала', () => {
    const walk = deckWalk();
    const deckRects = walk.filter((r) => r.x0 > -300 && r.x1 < -140 && r.y0 >= W.y0);
    expect(deckRects.length).toBeGreaterThan(20);
    for (const r of deckRects) expect(reach(walk, [-130, 2700], [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2])).toBe(true);
  });

  it('комната: после спуска (launch 2) овечка у причала проходит на палубу; на стапеле - нет', () => {
    const base = new KingdomRoom(7, () => 0.1, 'coop');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 36, mode: 'coop' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    const walk = () => (r as unknown as { walk: { x0: number; x1: number; y0: number; y1: number }[] }).walk;
    const touch = () => (r.ship as unknown as { host: ShipHost }).host.touch();
    r.ship.stage = 9;
    r.ship.launch = 0;
    touch();
    expect(insideRects(W.cx - 36, W.y0 + 152, walk())).toBe(false);
    r.ship.launch = 2;
    touch();
    expect(insideRects(W.cx - 36, W.y0 + 152, walk())).toBe(true);
    expect(insideRects(SHIP.deck.ramp.x0 + 6, W.y0 + SHIP.deck.ramp.u, walk())).toBe(true);
  });
});

describe('шлюпка', () => {
  type Any = { nav: Record<string, unknown> & { x: number; y: number; h: number }; deckSync(): void };
  function atSea(mode: 'solo' | 'coop' = 'coop') {
    const base = new KingdomRoom(7, () => 0.1, mode);
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 39, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.ship.stage = 9;
    r.ship.launch = 2;
    const x = r as unknown as Any;
    Object.assign(x.nav, { moored: false, x: -420, y: 3000, h: 0, v: 0, anchorWant: true, anchorK: 1 });
    x.deckSync();
    const p = r.players[0];
    p.deck = true;
    p.lv = DINGHY.ladder.v;
    p.lu = DINGHY.ladder.u;
    return r;
  }
  const build = (r: KingdomRoom) => {
    r.openDinghy();
    for (const need of DINGHY.stages) for (const c of SHIP_CODES) for (let i = 0; i < (need[c] ?? 0); i++) expect(r.ship.dinghy.add(c)).toBe(true);
  };
  const wait = (r: KingdomRoom) => {
    for (let t = 0; t <= DINGHY.lowerMs; t += DT) r.step(DT);
  };

  it('закрыта до сюжета, потом строится овечкой в той же зоне по частям', () => {
    const r = atSea('solo');
    expect(r.shipCmd('a', 'dinghy', 'lower')).toBe('locked');
    expect(r.ship.dinghy.add('P')).toBe(false);
    r.openDinghy();
    const p = r.players[0];
    p.deck = false;
    p.x = SHIP.site.x0 + 40;
    p.y = SHIP.site.y0 + 100;
    p.carry = ['P', 'P', 'F'];
    for (let t = 0; t < 1000; t += DT) r.step(DT);
    expect(p.carry).toEqual(['F']);
    expect(r.exView()?.dg).toEqual([0, 0, 2, 0, 0, 0]);
  });

  it('спуск только на якоре; посадка, трап и подъём; корабль не уходит без шлюпки', () => {
    const r = atSea();
    build(r);
    const x = r as unknown as Any;
    x.nav.anchorK = 0;
    expect(r.shipCmd('a', 'dinghy', 'lower')).toBe('anchor');
    x.nav.anchorK = 1;
    expect(r.shipCmd('a', 'dinghy', 'lower')).toBe('ok');
    expect(r.shipCmd('a', 'dinghy', 'board')).toBe('busy');
    wait(r);
    expect(r.shipCmd('a', 'anchor', false)).toBe('busy');
    expect(r.shipCmd('a', 'dinghy', 'board')).toBe('ok');
    expect(r.players[0].boatId).toBe(DINGHY.id);
    expect(r.shipCmd('a', 'dinghy', 'ladder')).toBe('ok');
    expect(r.players[0].deck).toBe(true);
    expect(r.shipCmd('a', 'dinghy', 'hoist')).toBe('ok');
    expect(r.boats.some((b) => b.id === DINGHY.id)).toBe(false);
  });

  it('гребля не проходит сквозь корабль; спущенная шлюпка переживает перезапуск и не теряется', () => {
    const r = atSea();
    build(r);
    r.shipCmd('a', 'dinghy', 'lower');
    wait(r);
    r.shipCmd('a', 'dinghy', 'board');
    const p = r.players[0];
    const boat = r.boats.find((b) => b.id === DINGHY.id)!;
    const start = { x: boat.x, y: boat.y };
    boat.ang = Math.PI;
    for (let t = 0; t < 2000; t += DT) {
      p.pw = 1;
      p.ang = Math.PI;
      (r as unknown as { stepAboard(q: unknown, dt: number, T: number): void }).stepAboard(p, DT, t + 10_000);
    }
    const nav = (r as unknown as Any).nav;
    const [v, u] = worldToDeck(nav.x, nav.y, nav.h, boat.x, boat.y);
    expect(Math.abs(v) >= SHIP.beam / 2 || u < 0 || u > SHIP.len).toBe(true);
    expect(Math.hypot(boat.x - start.x, boat.y - start.y)).toBeGreaterThan(0);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    const saved = back.boats.find((b) => b.id === DINGHY.id)!;
    expect([Math.round(saved.x), Math.round(saved.y)]).toEqual([Math.round(boat.x), Math.round(boat.y)]);
    expect(back.ship.dinghy.done()).toBe(true);
  });
});
