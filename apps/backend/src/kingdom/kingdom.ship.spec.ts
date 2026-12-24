import { BAY, SITES, SHIPYARD_SITE, SHIPSTORE_SITE, BIGPIER_SITE } from './kingdom.config';
import { BLOCK2_CHAPTERS, SHIP, SHIP_NEEDS, SHIP_STAGES, SHIP_CODES, type ShipCode } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { insideRects, shipwrightPos, walkRects } from './kingdom.map';
import { ShipBuild, type ShipHost } from './kingdom.ship';
import { KingdomRoom } from './kingdom.room';

const DT = 100;
const T0 = Date.parse('2030-01-01T00:00:00Z');

function host(over: { depot?: Record<string, number>; crew?: number; ready?: boolean } = {}) {
  const h = { depot: { P: 999, F: 999, R: 999, S: 999 } as Record<string, number>, crew: 5, ready: true, touched: 0, ...over };
  const x: ShipHost = {
    yardReady: () => h.ready,
    have: (c) => h.depot[c] ?? 0,
    spend: (need) => {
      for (const c of SHIP_CODES) if ((h.depot[c] ?? 0) < (need[c] ?? 0)) return false;
      for (const c of SHIP_CODES) h.depot[c] -= need[c] ?? 0;
      return true;
    },
    crew: () => h.crew,
    touch: () => void h.touched++,
  };
  return { h, x };
}

describe('корабль: данные', () => {
  it('материалы по этапам в сумме дают SHIP_NEEDS, а размеры корпуса помещаются на стапель и к причалу', () => {
    const sum: Record<ShipCode, number> = { P: 0, F: 0, R: 0, S: 0 };
    for (const st of SHIP_STAGES) for (const c of SHIP_CODES) sum[c] += st.need[c] ?? 0;
    expect(sum).toEqual(SHIP_NEEDS);
    expect(SHIP_STAGES).toHaveLength(8);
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
    expect(BLOCK2_CHAPTERS.find((c) => c.id === 36)!.goals).toEqual([{ kind: 'ship', stage: 8 }]);
  });
});

describe('корабль: этапы', () => {
  it('этап начинается только при материалах, списывает их и строится бригадой', () => {
    const { h, x } = host({ depot: { P: 5 } });
    const s = new ShipBuild(x);
    expect(s.start()).toBe('poor');
    h.depot = { P: 10, F: 8 };
    expect(s.start()).toBe('ok');
    expect(h.depot.P).toBe(0);
    expect(s.start()).toBe('busy');
    // полная бригада: этап за свою длительность
    for (let t = 0; t < SHIP_STAGES[0].ms - DT; t += DT) s.step(DT, t);
    expect(s.stage).toBe(0);
    for (let t = 0; t < 2 * DT; t += DT) s.step(DT, t);
    expect(s.stage).toBe(1);
    expect(s.building).toBe(false);
  });

  it('без бригады стройка стоит, половинная бригада вдвое медленнее', () => {
    const a = host({ crew: 0 });
    const s = new ShipBuild(a.x);
    s.start();
    s.step(60_000, 0);
    expect(s.p).toBe(0);
    const b = host({ crew: 2.5 });
    const t = new ShipBuild(b.x);
    t.start();
    t.step(10_000, 0);
    expect(t.p).toBeCloseTo(5000);
  });

  it('верфь не построена - всё заперто', () => {
    const { x } = host({ ready: false });
    const s = new ShipBuild(x);
    expect(s.start()).toBe('locked');
    expect(s.launchNow()).toBe('locked');
  });

  it('все 8 этапов, затем спуск на воду один раз', () => {
    const { x } = host();
    const s = new ShipBuild(x);
    expect(s.launchNow()).toBe('none');
    for (let i = 0; i < 8; i++) {
      expect(s.start()).toBe('ok');
      for (let t = 0; t < SHIP_STAGES[i].ms + 300; t += DT) s.step(DT, t);
      expect(s.stage).toBe(i + 1);
    }
    expect(s.done()).toBe(true);
    expect(s.start()).toBe('none');
    expect(s.launchNow()).toBe('ok');
    expect(s.launchNow()).toBe('busy');
    expect(s.start()).toBe('bad');
    s.step(SHIP.launchMs / 2, 0);
    expect(s.row().slice(3, 5)).toEqual([1, SHIP.launchMs / 2]);
    s.step(SHIP.launchMs, 0);
    expect(s.launch).toBe(2);
  });

  it('сохранение и мусор', () => {
    const { x } = host();
    const s = new ShipBuild(x);
    s.start();
    s.step(7000, 0);
    const r = ShipBuild.restore(x, JSON.parse(JSON.stringify(s.serialize())));
    expect(r.row()).toEqual(s.row());
    expect(new ShipBuild(x).serialize()).toBeUndefined();
    const junk = ShipBuild.restore(x, { s: 99, p: -5, b: 1, l: 7, t: NaN });
    expect(junk.stage).toBe(8);
    expect(junk.launch).toBe(0);
    const early = ShipBuild.restore(x, { s: 2, l: 2 });
    expect(early.launch).toBe(0);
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

  it('этап по действию Sb: материалы со склада верфи, цель главы засчитывается', () => {
    const r = roomAt(35);
    put(r);
    expect(r.use('a', SHIPYARD_SITE, 'Sb')).toBe('poor');
    r.yard.depot = [10, 8, 0, 0];
    expect(r.use('a', SHIPYARD_SITE, 'Sb')).toBe('ok');
    expect(r.yard.depot).toEqual([0, 0, 0, 0]);
    expect(r.use('a', SHIPYARD_SITE, 'Sb')).toBe('held');
    expect(r.exView()?.sh).toEqual([0, 0, 1, 0, 0, 0]);
    r.players[0].x = SITES[SHIPSTORE_SITE].x;
    r.players[0].y = SITES[SHIPSTORE_SITE].y + 100;
    expect(r.use('a', SHIPSTORE_SITE, 'Sb')).toBe('bad');
    put(r);
    expect(r.use('a', SHIPYARD_SITE, 'Sl')).toBe('none');
    expect(r.goalHave({ kind: 'ship', stage: 4 })).toBe(0);
    r.ship.stage = 1;
    r.ship.building = false;
    expect(r.goalHave({ kind: 'ship', stage: 1 })).toBe(1);
    expect(r.goalHave({ kind: 'ship', stage: 4 })).toBe(1);
    r.ship.stage = 6;
    expect(r.goalHave({ kind: 'ship', stage: 4 })).toBe(4);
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
    r.ship.stage = 8;
    expect(r.ship.launchNow()).toBe('ok');
    expect(insideRects(SHIP.slip.cx, mid, walk())).toBe(true);
  });

  it('состояние корабля переживает перезапуск', () => {
    const r = roomAt(35);
    r.ship.stage = 3;
    r.ship.building = true;
    r.ship.p = 4321;
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(back.ship.row()).toEqual([3, 4321, 1, 0, 0, 0]);
  });
});

describe('палуба и трап у причала', () => {
  const W = SHIP.berth;
  const deckWalk = () => walkRects(36, false, false, [], true, false, true);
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
    expect(insideRects(W.cx, W.y0 + 200, walkRects(36, false, false, [], true, false, false))).toBe(false);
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
    r.ship.stage = 8;
    r.ship.launch = 0;
    touch();
    expect(insideRects(W.cx - 36, W.y0 + 152, walk())).toBe(false);
    r.ship.launch = 2;
    touch();
    expect(insideRects(W.cx - 36, W.y0 + 152, walk())).toBe(true);
    expect(insideRects(SHIP.deck.ramp.x0 + 6, W.y0 + SHIP.deck.ramp.u, walk())).toBe(true);
  });
});
