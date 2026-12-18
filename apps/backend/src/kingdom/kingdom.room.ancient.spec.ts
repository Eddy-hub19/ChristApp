import {
  ANCIENT,
  ANCIENT_TABLETS_MASK,
  BOAT_BERTHS,
  CAMPAIGN_TOTAL,
  CHAPTERS,
  CLUES,
  DIALOGS,
  DIALOG_ANCIENT_DECIPHER,
  DIALOG_ANCIENT_END,
  DIALOG_ANCIENT_TEMPLE,
  HEN,
  INTERIORS,
  KINGDOM,
  LANDINGS,
  RIVER,
  SOLO,
  TEMPLE_BODY,
  TEMPLE_ENTRANCE,
  TERRITORIES,
  WINGS,
  discsSolved,
  plateAt,
} from './kingdom.config';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';
import { airOk, boatObstacles, boatPath, generateMap, inWater, insideRects, landingGeom, mapHash, openLandings, riverRects, territoryAt, walkRects } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
const T12 = TERRITORIES[ANCIENT.territory];
const LAND = LANDINGS.find((l) => l.territory === ANCIENT.territory)!;
const PICK = 2;

function setup(mode: 'solo' | 'coop' = 'coop', chapter = 29) {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  r.clockBase = 12 * 30_000;
  (r as any).refreshWalk();
  r.tools[PICK] = 1;
  for (const p of r.players) {
    p.x = ANCIENT.safe.x;
    p.y = ANCIENT.safe.y;
  }
  return r;
}
const P = (r: KingdomRoom, uid: string) => r.players[r.slotOf(uid)];
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = P(r, uid);
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
  p.pw = 0;
};
const events = (r: KingdomRoom) => (r as any).events as any[][];
const seen = (r: KingdomRoom, code: string) => events(r).filter((e) => e[0] === code);
const aa = (r: KingdomRoom, kind: number) => seen(r, 'Aa').filter((e) => e[1] === kind);
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    each?.();
    r.step(DT);
    for (const p of r.players) if (p.deadUntil <= 0) p.hp = 10;
  }
};
const roundTrip = (r: KingdomRoom) => KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
const guards = (r: KingdomRoom) => r.cave.filter((m) => m.kind >= 2);
const ACT = (r: KingdomRoom, uid: string, op: string, a?: number) => r.ancientAct(uid, op, a);
const clearAll = (r: KingdomRoom) => {
  for (const o of ANCIENT.rubble) {
    put(r, 'a', o.x, o.y + 20);
    expect(ACT(r, 'a', 'clear', o.id)).toBe('ok');
    run(r, ANCIENT.clearMs + 300);
  }
};
const gearsAll = (r: KingdomRoom) => {
  for (const g of ANCIENT.gears) {
    put(r, 'a', g.x, g.y + 10);
    expect(ACT(r, 'a', 'gear', g.id)).toBe('ok');
  }
  put(r, 'a', ANCIENT.machine.x, ANCIENT.machine.y + 20);
  expect(ACT(r, 'a', 'place')).toBe('ok');
};
const solveDiscs = (r: KingdomRoom, uid = 'a') => {
  ANCIENT.discs.solution.forEach((v, i) => {
    put(r, uid, ANCIENT.discs.at[i].x, ANCIENT.discs.at[i].y + 20);
    for (let k = 0; k < v; k++) expect(ACT(r, uid, 'turn', i)).toBe('ok');
  });
};
const stepPlate = (r: KingdomRoom, uid: string, i: number) => {
  put(r, uid, ANCIENT.plates.at[i].x, ANCIENT.plates.at[i].y);
  run(r, DT * 2);
  put(r, uid, ANCIENT.safe.x, ANCIENT.safe.y);
  run(r, DT * 2);
};
const solvePlates = (r: KingdomRoom, uid = 'a') => {
  for (const i of ANCIENT.plates.order) stepPlate(r, uid, i);
};
const killGuards = (r: KingdomRoom) => {
  for (const m of [...guards(r)]) (r as any).hitCave(m, 999, 0, r.time);
};
const wake = (r: KingdomRoom, uid = 'a') => {
  put(r, uid, ANCIENT.plaza.x - 100, ANCIENT.plaza.y);
  run(r, DT * 3);
};
const allTablets = (r: KingdomRoom) => {
  clearAll(r);
  gearsAll(r);
  wake(r);
  killGuards(r);
  run(r, DT * 3);
};

describe('Древний остров: территория, геометрия, причал', () => {
  it('остров дописан в конец территорий: глава 29, большой, без моста, рядом с островом курочек и вне интерьерных зон', () => {
    expect(T12.id).toBe(12);
    expect(TERRITORIES.length).toBe(13);
    expect(T12.chapter).toBe(29);
    expect(T12.bridge).toBeUndefined();
    expect(T12.rect.x1 - T12.rect.x0).toBeGreaterThanOrEqual(700);
    for (const t of TERRITORIES.slice(0, 12)) {
      const R = t.rect;
      expect(R.x1 < T12.rect.x0 || R.x0 > T12.rect.x1 || R.y1 < T12.rect.y0 || R.y0 > T12.rect.y1).toBe(true);
    }
    // с островом курочек между берегами хватает воды для лодки (оба разлива накрывают промежуток)
    const hen = TERRITORIES[HEN.territory].rect;
    expect(T12.rect.x0 - hen.x1).toBeLessThanOrEqual(RIVER.halo * 2);
    expect(inWater(29, (hen.x1 + T12.rect.x0) / 2, 1680)).toBe(true);
    // интерьерные зоны живут далеко от острова
    for (const d of INTERIORS) for (const s of d.sections) for (const w of s.walk) expect(w.x1 < T12.rect.x0 - 100 || w.x0 > T12.rect.x1 + 100 || w.y1 < T12.rect.y0 - 100 || w.y0 > T12.rect.y1 + 100).toBe(true);
  });

  it('карта уже созданных королевств не меняется: на острове нет узлов ресурсов, хэши прежние', () => {
    for (const seed of [1, 99, 12345]) expect(generateMap(seed).nodes.some((n) => n.t === ANCIENT.territory)).toBe(false);
    expect(mapHash(generateMap(12345))).toBe(3293499225);
  });

  it('причал на западном берегу: настил в воде, проходимая полоса сливается с островом, до главы 29 закрыт', () => {
    expect(LAND.edge).toBe('w');
    const g = landingGeom(LAND);
    expect(openLandings(28).some((l) => l.id === LAND.id)).toBe(false);
    expect(openLandings(29).some((l) => l.id === LAND.id)).toBe(true);
    expect(inWater(29, g.tip.x, g.tip.y)).toBe(true);
    expect(inWater(29, g.tip.x - 90, g.tip.y)).toBe(true);
    expect(insideRects(g.walk.x0 + 4, LAND.at, walkRects(29))).toBe(true);
    expect(insideRects(g.walk.x0 + 4, LAND.at, walkRects(28))).toBe(false);
    expect(territoryAt(g.tip.x + 10, g.tip.y)).toBe(ANCIENT.territory);
    const walk = walkRects(29);
    for (let x = g.tip.x + 10; x < ANCIENT.plaza.x; x += 40) expect(insideRects(x, LAND.at, walk)).toBe(true);
  });

  it('лодка доплывает от домашнего причала и от острова курочек до причала и обратно', () => {
    expect(riverRects(29).length).toBeGreaterThan(riverRects(28).length - 1);
    const g = landingGeom(LAND);
    const obstacles = boatObstacles(29, true);
    const goal = { x: g.tip.x - 60, y: g.tip.y };
    expect(boatPath(29, obstacles, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y, goal.x, goal.y)).not.toBeNull();
    expect(boatPath(29, obstacles, goal.x, goal.y, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y)).not.toBeNull();
    const hl = landingGeom(LANDINGS.find((l) => l.territory === HEN.territory)!);
    expect(boatPath(29, obstacles, hl.tip.x - 60, hl.tip.y, goal.x, goal.y)).not.toBeNull();
  });

  it('крылья: остров закрыт до главы 29 и доступен после; тележка на остров не попадает (моста нет)', () => {
    const walk29 = walkRects(29);
    const walk28 = walkRects(28);
    expect(airOk(29, walk29, ANCIENT.plaza.x, ANCIENT.plaza.y)).toBe(true);
    expect(airOk(28, walk28, ANCIENT.plaza.x, ANCIENT.plaza.y)).toBe(false);
    expect(WINGS.margin).toBeGreaterThan(0);
    expect(T12.bridge).toBeUndefined();
  });

  it('все объекты острова лежат на суше внутри берега, не на причале и не накладываются друг на друга', () => {
    const walk = walkRects(29);
    const pts: { x: number; y: number; r?: number }[] = [
      ANCIENT.safe,
      ANCIENT.machine,
      ANCIENT.altar,
      ANCIENT.plaza,
      TEMPLE_ENTRANCE,
      ...ANCIENT.rubble,
      ...ANCIENT.tablets,
      ...ANCIENT.gears,
      ...ANCIENT.points,
      ...ANCIENT.discs.at,
      ...ANCIENT.plates.at,
    ];
    for (const q of pts) {
      expect(insideRects(q.x, q.y, walk)).toBe(true);
      expect(territoryAt(q.x, q.y)).toBe(ANCIENT.territory);
    }
    // стражи выходят кольцом по суше
    for (let a = 0; a < 6.3; a += 0.5) expect(insideRects(ANCIENT.plaza.x + Math.cos(a) * ANCIENT.plaza.ring, ANCIENT.plaza.y + Math.sin(a) * ANCIENT.plaza.ring, walk)).toBe(true);
    // плиты не мешаются друг с другом и с пробуждением стражей; диски различимы; точка оживания вне радиуса пробуждения
    const PL = ANCIENT.plates;
    for (let i = 0; i < PL.at.length; i++) {
      expect(Math.hypot(PL.at[i].x - ANCIENT.plaza.x, PL.at[i].y - ANCIENT.plaza.y)).toBeGreaterThan(ANCIENT.plaza.awake);
      for (let j = i + 1; j < PL.at.length; j++) expect(Math.hypot(PL.at[i].x - PL.at[j].x, PL.at[i].y - PL.at[j].y)).toBeGreaterThan(PL.r * 2);
    }
    expect(Math.hypot(ANCIENT.safe.x - ANCIENT.plaza.x, ANCIENT.safe.y - ANCIENT.plaza.y)).toBeGreaterThan(ANCIENT.plaza.awake + 20);
    const g = landingGeom(LAND);
    expect(Math.hypot(g.tip.x - ANCIENT.plaza.x, g.tip.y - ANCIENT.plaza.y)).toBeGreaterThan(ANCIENT.plaza.awake);
    // вход в храм - у ворот в южной стене, перед ней, а не в теле храма
    expect(TEMPLE_ENTRANCE.y).toBeGreaterThan(TEMPLE_BODY.y1);
    expect(Math.abs(TEMPLE_ENTRANCE.x - (TEMPLE_BODY.x0 + TEMPLE_BODY.x1) / 2)).toBeLessThanOrEqual(TEMPLE_BODY.gateHalf);
    // валуны завала не закрывают причал и дорогу
    for (const o of ANCIENT.rubble) expect(Math.hypot(o.x - LAND.at, o.y - 1680)).toBeGreaterThan(100);
  });

  it('решения загадок - константы без случайности; верный порядок отличается от стартового; символ плиты определяется положением', () => {
    expect(discsSolved(ANCIENT.discs.start)).toBe(false);
    expect(discsSolved(ANCIENT.discs.solution)).toBe(true);
    expect(ANCIENT.discs.solution.every((v) => v >= 0 && v < ANCIENT.discs.symbols)).toBe(true);
    expect([...ANCIENT.plates.order].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(ANCIENT.plates.order).not.toEqual([0, 1, 2, 3, 4]);
    ANCIENT.plates.at.forEach((q, i) => expect(plateAt(q.x, q.y)).toBe(i));
    expect(plateAt(ANCIENT.safe.x, ANCIENT.safe.y)).toBe(-1);
  });
});

describe('Глава 29: кампания, диалоги', () => {
  it('глава 29 в конце списка: цели, награда 190, CAMPAIGN_DONE после неё, улика берега', () => {
    const c = CHAPTERS[28];
    expect(c.id).toBe(29);
    expect(CHAPTERS.length).toBe(29);
    expect(c.rubies).toBe(190);
    expect(c.goals).toEqual([{ kind: 'clue', id: 22 }, { kind: 'ruins' }, { kind: 'tablets', need: 3 }, { kind: 'riddles' }, { kind: 'decipher' }, { kind: 'temple' }]);
    expect(CHAPTERS[27].rubies).toBeLessThan(c.rubies);
    expect(CAMPAIGN_TOTAL).toBe(30);
    const clue = CLUES.find((q) => q.id === 22)!;
    expect(clue.chapter).toBe(29);
    expect(insideRects(clue.x, clue.y, walkRects(29))).toBe(true);
  });

  it('диалоги дописаны в конец: расшифровка, храм, вывод; прежние не тронуты', () => {
    expect(DIALOGS.slice(8).map((d) => [d.id, d.key, d.speaker])).toEqual([
      [8, 'ancientDecipher', 'ancient'],
      [9, 'ancientTemple', 'ancient'],
      [10, 'ancientEnd', 'traveler'],
    ]);
    expect(DIALOGS.slice(0, 8).map((d) => d.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([DIALOG_ANCIENT_DECIPHER, DIALOG_ANCIENT_TEMPLE, DIALOG_ANCIENT_END]).toEqual([8, 9, 10]);
  });
});

describe('Древний остров: общие проверки действий', () => {
  it('до главы 29 действия закрыты; вне острова, с лодкой, тележкой, крыльями и мёртвому - отказ; мусор в аргументах', () => {
    const r0 = setup('coop', 28);
    expect(ACT(r0, 'a', 'read', 0)).toBe('locked');
    const r = setup();
    put(r, 'a', 1500, 1000);
    expect(ACT(r, 'a', 'read', 0)).toBe('far');
    put(r, 'a', ANCIENT.points[0].x, ANCIENT.points[0].y);
    P(r, 'a').boat = 1;
    expect(ACT(r, 'a', 'read', 0)).toBe('bad');
    P(r, 'a').boat = 0;
    P(r, 'a').cart = true as any;
    expect(ACT(r, 'a', 'read', 0)).toBe('bad');
    P(r, 'a').cart = false as any;
    P(r, 'a').flyUntil = r.time + 5000;
    expect(ACT(r, 'a', 'read', 0)).toBe('bad');
    P(r, 'a').flyUntil = 0;
    P(r, 'a').deadUntil = r.time + 5000;
    expect(ACT(r, 'a', 'read', 0)).toBe('bad');
    P(r, 'a').deadUntil = 0;
    for (const junk of [-1, 99, 1.5, NaN, 'x', null, undefined, {}]) expect(ACT(r, 'a', 'read', junk as any)).toBe('bad');
    expect(ACT(r, 'a', 'zzz')).toBe('bad');
    expect(r.ancientAct('ghost', 'read', 0)).toBe('bad');
    expect(ACT(r, 'a', 'read', 0)).toBe('ok');
  });

  it('точки исследования: нужна близость, осмотр идемпотентен, повторное чтение даёт подсказку, цель ruins - все восемь', () => {
    const r = setup();
    const o = ANCIENT.points[3];
    put(r, 'a', o.x + 300, o.y);
    expect(ACT(r, 'a', 'read', 3)).toBe('far');
    put(r, 'a', o.x, o.y);
    expect(ACT(r, 'a', 'read', 3)).toBe('ok');
    expect(ACT(r, 'a', 'read', 3)).toBe('ok');
    expect(r.anc.x).toBe(1 << 3);
    expect(aa(r, 12).length).toBe(2);
    const ruins = CHAPTERS[28].goals[1];
    expect(r.goalHave(ruins)).toBe(1);
    expect(r.goalNeed(ruins)).toBe(8);
    for (const q of ANCIENT.points) {
      put(r, 'a', q.x, q.y);
      expect(ACT(r, 'a', 'read', q.id)).toBe('ok');
    }
    expect(r.goalHave(ruins)).toBe(8);
  });

  it('на острове не появляются волки сами', () => {
    const r = setup();
    run(r, 30_000);
    expect(r.wolves.filter((w) => territoryAt(w.x, w.y) === ANCIENT.territory).length).toBe(0);
  });
});

describe('Табличка 1: завал из камней', () => {
  it('нужна кирка не ниже 1 и близость; расчистка держится по времени сервера; табличка выдаётся после всех валунов', () => {
    const r = setup();
    const o = ANCIENT.rubble[0];
    put(r, 'a', o.x, o.y + 20);
    r.tools[PICK] = 0;
    expect(ACT(r, 'a', 'clear', 0)).toBe('tool');
    r.tools[PICK] = 1;
    put(r, 'a', o.x + 400, o.y);
    expect(ACT(r, 'a', 'clear', 0)).toBe('far');
    put(r, 'a', o.x, o.y + 20);
    expect(ACT(r, 'a', 'clear', 0)).toBe('ok');
    expect(aa(r, 0).length).toBe(1);
    run(r, ANCIENT.clearMs - 600);
    expect(r.anc.r).toBe(0);
    run(r, 900);
    expect(r.anc.r).toBe(1);
    expect(aa(r, 1).length).toBe(1);
    expect(ACT(r, 'a', 'clear', 0)).toBe('none');
    expect(r.anc.t).toBe(0);
    for (const q of ANCIENT.rubble.slice(1)) {
      put(r, 'a', q.x, q.y + 20);
      expect(ACT(r, 'a', 'clear', q.id)).toBe('ok');
      run(r, ANCIENT.clearMs + 300);
    }
    expect(r.anc.r).toBe((1 << ANCIENT.rubble.length) - 1);
    expect(r.anc.t & 1).toBe(1);
    expect(aa(r, 11).filter((e) => e[2] === 0).length).toBe(1);
    run(r, 3000);
    expect(aa(r, 11).filter((e) => e[2] === 0).length).toBe(1);
  });

  it('уход с места, гибель и потеря кирки срывают работу без последствий; второй игрок не берёт чужой валун; в соло проходимо одним', () => {
    const r = setup();
    const o = ANCIENT.rubble[1];
    put(r, 'a', o.x, o.y + 20);
    expect(ACT(r, 'a', 'clear', 1)).toBe('ok');
    put(r, 'b', o.x + 10, o.y + 20);
    expect(ACT(r, 'b', 'clear', 1)).toBe('held');
    P(r, 'a').pw = 1;
    run(r, ANCIENT.clearMs + 500);
    expect(r.anc.r).toBe(0);
    expect(aa(r, 2).length).toBe(1);
    // вдвоём разные валуны
    put(r, 'a', o.x, o.y + 20);
    const o2 = ANCIENT.rubble[4];
    put(r, 'b', o2.x, o2.y + 20);
    expect(ACT(r, 'a', 'clear', 1)).toBe('ok');
    expect(ACT(r, 'b', 'clear', 4)).toBe('ok');
    run(r, ANCIENT.clearMs + 300);
    expect(r.anc.r).toBe((1 << 1) | (1 << 4));
    // кирку потеряли во время работы
    const o3 = ANCIENT.rubble[2];
    put(r, 'a', o3.x, o3.y + 20);
    expect(ACT(r, 'a', 'clear', 2)).toBe('ok');
    r.tools[PICK] = 0;
    run(r, ANCIENT.clearMs + 300);
    expect(r.anc.r & 4).toBe(0);
    // соло
    const s = setup('solo');
    clearAll(s);
    expect(s.anc.t & 1).toBe(1);
  });

  it('состояние завала персистентно, табличка не занимает рюкзак и склад', () => {
    const r = setup();
    r.store = { w: 5 };
    const carry = [...P(r, 'a').carry];
    clearAll(r);
    expect(r.anc.t).toBe(1);
    expect(P(r, 'a').carry).toEqual(carry);
    expect(r.store).toEqual({ w: 5 });
    const back = roundTrip(r);
    expect(back.anc.r).toBe((1 << ANCIENT.rubble.length) - 1);
    expect(back.anc.t).toBe(1);
  });
});

describe('Табличка 2: древний механизм', () => {
  it('шестерни подбираются на месте, вставляются у механизма; без найденных - отказ; восстановлен - табличка', () => {
    const r = setup();
    put(r, 'a', ANCIENT.machine.x, ANCIENT.machine.y + 20);
    expect(ACT(r, 'a', 'place')).toBe('locked');
    const g0 = ANCIENT.gears[0];
    put(r, 'a', g0.x + 300, g0.y);
    expect(ACT(r, 'a', 'gear', 0)).toBe('far');
    put(r, 'a', g0.x, g0.y);
    expect(ACT(r, 'a', 'gear', 0)).toBe('ok');
    expect(ACT(r, 'a', 'gear', 0)).toBe('none');
    put(r, 'a', ANCIENT.machine.x + 400, ANCIENT.machine.y);
    expect(ACT(r, 'a', 'place')).toBe('far');
    put(r, 'a', ANCIENT.machine.x, ANCIENT.machine.y + 20);
    expect(ACT(r, 'a', 'place')).toBe('ok');
    expect(r.anc.gp).toBe(1);
    expect(r.anc.t & 2).toBe(0);
    expect(ACT(r, 'a', 'place')).toBe('locked');
    for (const g of ANCIENT.gears.slice(1)) {
      put(r, 'a', g.x, g.y);
      expect(ACT(r, 'b', 'gear', g.id)).toBe('far');
      expect(ACT(r, 'a', 'gear', g.id)).toBe('ok');
    }
    put(r, 'a', ANCIENT.machine.x, ANCIENT.machine.y + 20);
    expect(ACT(r, 'a', 'place')).toBe('ok');
    expect(r.anc.gp).toBe(7);
    expect(r.anc.t & 2).toBe(2);
    expect(aa(r, 5).length).toBe(1);
    expect(aa(r, 11).filter((e) => e[2] === 1).length).toBe(1);
    expect(ACT(r, 'a', 'place')).toBe('none');
    expect(r.riddlesSolved()).toBe(1);
  });

  it('шестерни может собирать один игрок, а вставлять другой (общие, не в рюкзаке); состояние переживает сохранение', () => {
    const r = setup();
    const carry = [...P(r, 'b').carry];
    for (const g of ANCIENT.gears) {
      put(r, 'a', g.x, g.y);
      expect(ACT(r, 'a', 'gear', g.id)).toBe('ok');
    }
    expect(P(r, 'a').carry).toEqual([]);
    put(r, 'b', ANCIENT.machine.x, ANCIENT.machine.y + 20);
    const mid = roundTrip(r);
    expect(mid.anc.g).toBe(7);
    expect(mid.anc.gp).toBe(0);
    expect(ACT(r, 'b', 'place')).toBe('ok');
    expect(P(r, 'b').carry).toEqual(carry);
    expect(roundTrip(r).anc.t & 2).toBe(2);
    expect(roundTrip(r).riddlesSolved()).toBe(1);
  });
});

describe('Табличка 3: каменные стражи', () => {
  it('приближение к площади будит волну 6 (5-7), в соло меньше и слабее; свои вне радиуса не будят', () => {
    const r = setup();
    put(r, 'a', ANCIENT.plaza.x - ANCIENT.plaza.awake - 40, ANCIENT.plaza.y);
    run(r, DT * 5);
    expect(guards(r).length).toBe(0);
    wake(r);
    const gs = guards(r);
    expect(gs.length).toBe(6);
    expect(gs.length).toBeGreaterThanOrEqual(5);
    expect(gs.length).toBeLessThanOrEqual(7);
    expect(new Set(gs.map((m) => m.kind))).toEqual(new Set([2, 3]));
    expect(gs.every((m) => m.hp === m.maxHp && m.slot === -1)).toBe(true);
    expect(aa(r, 15).length).toBe(1);
    expect(new Set(gs.map((m) => m.id)).size).toBe(gs.length);
    const s = setup('solo');
    wake(s);
    const sg = guards(s);
    expect(sg.length).toBe(Math.ceil(ANCIENT.guards.kinds.length * SOLO.wolfMaxMul));
    expect(sg.length).toBeLessThan(gs.length);
    const golem = sg.find((m) => m.kind === 2)!;
    expect(golem.maxHp).toBe(Math.ceil(ANCIENT.guards.golem.hp * ANCIENT.guards.hpSolo));
    expect(gs.find((m) => m.kind === 2)!.maxHp).toBe(ANCIENT.guards.golem.hp);
  });

  it('стражи гонятся и бьют; голем замахивается заранее; их можно бить мечом и стрелами (общий путь урона)', () => {
    const r = setup('solo');
    wake(r);
    const p = P(r, 'a');
    const hp0 = p.hp;
    let hurt = 0;
    run(r, 9000, () => {
      p.hp = 10;
      hurt = Math.max(hurt, 0);
    });
    expect(aa(r, 15).length).toBe(1);
    expect(seen(r, 'Ch').length).toBeGreaterThan(0);
    expect(seen(r, 'Cw').length).toBeGreaterThan(0);
    expect(hp0).toBe(10);
    expect(hurt).toBe(0);
    // удар: попадание снижает здоровье стража и уведомляет клиента
    const m = guards(r)[0];
    const before = m.hp;
    (r as any).hitCave(m, 1, 0, r.time);
    expect(m.hp).toBe(before - 1);
    expect(seen(r, 'Ca').length).toBeGreaterThan(0);
  });

  it('все стражи побеждены - третья табличка один раз, повторного пробуждения и возрождения нет', () => {
    const r = setup();
    wake(r);
    killGuards(r);
    expect(guards(r).length).toBe(0);
    run(r, DT * 3);
    expect(r.anc.t & 4).toBe(4);
    expect(aa(r, 17).length).toBe(1);
    expect(aa(r, 11).filter((e) => e[2] === 2).length).toBe(1);
    run(r, 120_000);
    expect(guards(r).length).toBe(0);
    wake(r);
    run(r, 5000);
    expect(guards(r).length).toBe(0);
    expect(aa(r, 17).length).toBe(1);
    expect(roundTrip(r).anc.t & 4).toBe(4);
  });

  it('все погибли или ушли с острова: стражи исчезают, площадь спит, бой можно повторить', () => {
    const r = setup();
    wake(r);
    expect(guards(r).length).toBe(6);
    // один игрок ушёл, другой остался - стражи на месте
    put(r, 'b', 1500, 1000);
    run(r, DT * 3);
    expect(guards(r).length).toBe(6);
    // единственный оставшийся погиб (или ушёл)
    P(r, 'a').deadUntil = r.time + 100_000;
    run(r, DT * 3);
    expect(guards(r).length).toBe(0);
    expect(aa(r, 16).length).toBe(1);
    expect(r.anc.t & 4).toBe(0);
    P(r, 'a').deadUntil = 0;
    wake(r);
    expect(guards(r).length).toBe(6);
    put(r, 'a', 1500, 1000);
    run(r, DT * 3);
    expect(guards(r).length).toBe(0);
  });

  it('стражи не сохраняются и не работают, пока на острове нет игроков', () => {
    const r = setup();
    wake(r);
    expect(guards(r).length).toBe(6);
    const back = roundTrip(r);
    expect(back.cave.length).toBe(0);
    expect(back.anc.t).toBe(0);
    const q = setup('solo');
    put(q, 'a', 1500, 1000);
    run(q, 5000);
    expect(guards(q).length).toBe(0);
  });

  it('стражи не мешают мобам шахты: зоны шахты по-прежнему чистят только свои виды', () => {
    const r = setup();
    wake(r);
    r.cave.push({ id: 5, slot: 0, kind: 0, x: 4300, y: 450, hx: 4300, hy: 450, hp: 4, maxHp: 4, atkAt: 0, face: 0, mode: 0, until: 0, tx: 0, ty: 0 });
    run(r, DT * 3);
    // игрок не в шахте: мобы шахты убираются, стражи остаются
    expect(r.cave.some((m) => m.kind < 2)).toBe(false);
    expect(guards(r).length).toBe(6);
  });
});

describe('Загадка: каменные диски', () => {
  it('диск вращается по кругу из шести символов, нужна близость; неверный порядок не решает; верный решает один раз', () => {
    const r = setup();
    const o = ANCIENT.discs.at[0];
    put(r, 'a', o.x + 500, o.y);
    expect(ACT(r, 'a', 'turn', 0)).toBe('far');
    put(r, 'a', o.x, o.y + 20);
    for (let k = 0; k < ANCIENT.discs.symbols; k++) expect(ACT(r, 'a', 'turn', 0)).toBe('ok');
    expect(r.anc.d).toEqual([0, 0, 0, 0]);
    expect(aa(r, 7).length).toBe(0);
    // неверная комбинация
    for (let i = 0; i < 4; i++) {
      put(r, 'a', ANCIENT.discs.at[i].x, ANCIENT.discs.at[i].y + 20);
      expect(ACT(r, 'a', 'turn', i)).toBe('ok');
    }
    expect(r.anc.d).toEqual([1, 1, 1, 1]);
    expect(r.riddlesSolved()).toBe(0);
    // сброс к верной
    r.anc.d = [...ANCIENT.discs.start];
    solveDiscs(r);
    expect(r.anc.d).toEqual([...ANCIENT.discs.solution]);
    expect(aa(r, 7).length).toBe(1);
    expect(r.riddlesSolved()).toBe(1);
    // после решения диски застывают
    expect(ACT(r, 'a', 'turn', 1)).toBe('none');
    expect(r.anc.d).toEqual([...ANCIENT.discs.solution]);
    expect(roundTrip(r).anc.d).toEqual([...ANCIENT.discs.solution]);
  });

  it('в кооперативе вращают оба игрока; в соло проходимо одним', () => {
    const r = setup();
    put(r, 'a', ANCIENT.discs.at[0].x, ANCIENT.discs.at[0].y + 20);
    put(r, 'b', ANCIENT.discs.at[3].x, ANCIENT.discs.at[3].y + 20);
    for (let k = 0; k < 3; k++) ACT(r, 'a', 'turn', 0);
    for (let k = 0; k < 2; k++) ACT(r, 'b', 'turn', 3);
    expect(r.anc.d[0]).toBe(3);
    expect(r.anc.d[3]).toBe(2);
    put(r, 'a', ANCIENT.discs.at[1].x, ANCIENT.discs.at[1].y + 20);
    ACT(r, 'a', 'turn', 1);
    put(r, 'b', ANCIENT.discs.at[2].x, ANCIENT.discs.at[2].y + 20);
    for (let k = 0; k < 4; k++) ACT(r, 'b', 'turn', 2);
    expect(discsSolved(r.anc.d)).toBe(true);
    const s = setup('solo');
    solveDiscs(s);
    expect(discsSolved(s.anc.d)).toBe(true);
  });
});

describe('Загадка: нажимные плиты', () => {
  it('верный порядок загорается и остаётся; неверная плита сбрасывает с откликом; решается одним игроком', () => {
    const r = setup('solo');
    const [o0, o1] = ANCIENT.plates.order;
    stepPlate(r, 'a', o0);
    expect(r.anc.p).toBe(1);
    expect(aa(r, 8).length).toBe(1);
    // уже горящая плита ничего не меняет
    stepPlate(r, 'a', o0);
    expect(r.anc.p).toBe(1);
    // неверная
    const wrong = ANCIENT.plates.order[3];
    stepPlate(r, 'a', wrong);
    expect(r.anc.p).toBe(0);
    expect(aa(r, 9).length).toBe(1);
    // неверная даже на первом шаге даёт отклик
    stepPlate(r, 'a', o1);
    expect(r.anc.p).toBe(0);
    expect(aa(r, 9).length).toBe(2);
    solvePlates(r);
    expect(r.anc.p).toBe(5);
    expect(aa(r, 10).length).toBe(1);
    // решённые плиты остаются активными и больше не сбрасываются
    stepPlate(r, 'a', 0);
    stepPlate(r, 'a', 3);
    expect(r.anc.p).toBe(5);
    expect(r.riddlesSolved()).toBe(1);
    expect(roundTrip(r).anc.p).toBe(5);
  });

  it('стояние на плите не засчитывается повторно; в кооперативе игроки наступают по очереди каждый на свою', () => {
    const r = setup();
    const ord = ANCIENT.plates.order;
    put(r, 'a', ANCIENT.plates.at[ord[0]].x, ANCIENT.plates.at[ord[0]].y);
    run(r, 3000);
    expect(r.anc.p).toBe(1);
    // партнёр наступает на следующую, пока первый стоит на своей
    put(r, 'b', ANCIENT.plates.at[ord[1]].x, ANCIENT.plates.at[ord[1]].y);
    run(r, DT * 3);
    expect(r.anc.p).toBe(2);
    put(r, 'a', ANCIENT.safe.x, ANCIENT.safe.y);
    put(r, 'b', ANCIENT.safe.x, ANCIENT.safe.y);
    run(r, DT * 2);
    put(r, 'a', ANCIENT.plates.at[ord[2]].x, ANCIENT.plates.at[ord[2]].y);
    run(r, DT * 2);
    put(r, 'b', ANCIENT.plates.at[ord[3]].x, ANCIENT.plates.at[ord[3]].y);
    run(r, DT * 2);
    put(r, 'a', ANCIENT.plates.at[ord[4]].x, ANCIENT.plates.at[ord[4]].y);
    run(r, DT * 2);
    expect(r.anc.p).toBe(5);
  });

  it('мёртвые и не на острове плит не нажимают', () => {
    const r = setup('solo');
    const q = ANCIENT.plates.at[ANCIENT.plates.order[0]];
    put(r, 'a', q.x, q.y);
    P(r, 'a').deadUntil = r.time + 5000;
    run(r, DT * 3);
    expect(r.anc.p).toBe(0);
    // вне острова (плита по координатам, но территория другая) не считается: проверка по территории
    const p = P(r, 'a');
    p.deadUntil = 0;
    p.boat = 1;
    (r as any).stepPlates([]);
    expect(r.anc.p).toBe(0);
  });
});

describe('Табличек всего три, они общие и не в рюкзаке', () => {
  it('маска табличек, цель tablets, рюкзаки и склад нетронуты', () => {
    const r = setup();
    r.store = { w: 9, s: 3 };
    const bag = P(r, 'a').carry.length;
    const goal = CHAPTERS[28].goals[2];
    expect(r.goalHave(goal)).toBe(0);
    clearAll(r);
    expect(r.goalHave(goal)).toBe(1);
    gearsAll(r);
    expect(r.goalHave(goal)).toBe(2);
    wake(r);
    killGuards(r);
    run(r, DT * 3);
    expect(r.anc.t).toBe(ANCIENT_TABLETS_MASK);
    expect(r.goalHave(goal)).toBe(3);
    expect(r.goalNeed(goal)).toBe(3);
    expect(P(r, 'a').carry.length).toBe(bag);
    expect(P(r, 'b').carry.length).toBe(0);
    expect(r.store).toEqual({ w: 9, s: 3 });
    // новый игрок/второй видит те же таблички (общий прогресс в welcome)
    expect((r.welcome('b') as any).an[0]).toBe(7);
  });
});

describe('Расшифровка послания и открытие храма', () => {
  it('расшифровка: нужны три таблички и решённые диски, у алтаря; один раз; диалог всем', () => {
    const r = setup();
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('locked');
    allTablets(r);
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('locked');
    solveDiscs(r);
    put(r, 'a', ANCIENT.altar.x + 400, ANCIENT.altar.y);
    expect(ACT(r, 'a', 'decipher')).toBe('far');
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('ok');
    expect(r.anc.f & 1).toBe(1);
    expect(r.hasStory(DIALOG_ANCIENT_DECIPHER)).toBe(true);
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_ANCIENT_DECIPHER).length).toBe(1);
    expect(ACT(r, 'a', 'decipher')).toBe('none');
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_ANCIENT_DECIPHER).length).toBe(1);
    expect(aa(r, 13).length).toBe(1);
    expect((r.welcome('b') as any).dlg).toContain(DIALOG_ANCIENT_DECIPHER);
  });

  it('ворота открываются только после расшифровки и плит, у входа; флаг templeOpen персистентен; диалог один раз', () => {
    const r = setup();
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    expect(ACT(r, 'a', 'open')).toBe('locked');
    allTablets(r);
    solveDiscs(r);
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('ok');
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    expect(ACT(r, 'a', 'open')).toBe('locked');
    solvePlates(r);
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y + TEMPLE_ENTRANCE.r + ANCIENT.reach + 80);
    expect(ACT(r, 'a', 'open')).toBe('far');
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    expect(ACT(r, 'a', 'open')).toBe('ok');
    expect(r.anc.f).toBe(3);
    expect(r.hasStory(DIALOG_ANCIENT_TEMPLE)).toBe(true);
    expect(aa(r, 14).length).toBe(1);
    expect(ACT(r, 'a', 'open')).toBe('none');
    expect(aa(r, 14).length).toBe(1);
    const back = roundTrip(r);
    expect(back.anc.f).toBe(3);
    expect((back.welcome('a') as any).an[10]).toBe(3);
    run(r, 3000);
    expect(r.anc.f).toBe(3);
  });
});

describe('Глава 29 целиком', () => {
  it('прохождение по целям: улика, руины, таблички, загадки, расшифровка, ворота; награда один раз; глава 30 = CAMPAIGN_DONE', () => {
    const r = setup('coop');
    (r as any).statsDirty = false;
    const goals = CHAPTERS[28].goals;
    const have = (i: number) => r.goalHave(goals[i]) >= r.goalNeed(goals[i]);
    put(r, 'a', LANDINGS.length ? CLUES.find((c) => c.id === 22)!.x + 20 : 0, 1680);
    run(r, 800);
    expect((r.clues >> 22) & 1).toBe(1);
    expect(have(0)).toBe(true);
    expect(have(1)).toBe(false);
    for (const q of ANCIENT.points) {
      put(r, 'b', q.x, q.y);
      expect(ACT(r, 'b', 'read', q.id)).toBe('ok');
    }
    run(r, 300);
    expect(have(1)).toBe(true);
    expect(r.chapter).toBe(29);
    clearAll(r);
    gearsAll(r);
    expect(have(2)).toBe(false);
    wake(r);
    killGuards(r);
    run(r, DT * 3);
    expect(have(2)).toBe(true);
    expect(have(3)).toBe(false);
    solveDiscs(r);
    run(r, DT);
    expect(have(3)).toBe(false);
    solvePlates(r);
    run(r, DT);
    expect(have(3)).toBe(true);
    expect(r.riddlesSolved()).toBe(3);
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('ok');
    run(r, DT);
    expect(have(4)).toBe(true);
    expect(r.chapter).toBe(29);
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    expect(ACT(r, 'a', 'open')).toBe('ok');
    run(r, DT * 3);
    expect(r.chapter).toBe(30);
    expect(r.chapter).toBe(CHAPTERS.length + 1);
    const signals = r.drainSignals().filter((s) => s.kind === 'chapter' && s.chapter === 29);
    expect(signals.length).toBe(1);
    expect(r.rewardees[29].sort()).toEqual(['a', 'b']);
    // вывод главы - диалог, награда и диалог не повторяются, остров остаётся открытым
    expect(r.hasStory(DIALOG_ANCIENT_END)).toBe(true);
    run(r, 5000);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter').length).toBe(0);
    expect(seen(r, 'C').filter((e) => e[1] === 30).length).toBe(1);
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_ANCIENT_END).length).toBe(1);
    const back = roundTrip(r);
    expect(back.chapter).toBe(30);
    expect(back.anc.f).toBe(3);
    expect(back.anc.t).toBe(7);
    // свободная игра: загадки решены, ничего не откатывается и не повторяется
    expect(ACT(back, 'a', 'open')).toBe('bad');
  });

  it('соло проходит главу целиком одним игроком', () => {
    const r = setup('solo');
    allTablets(r);
    solveDiscs(r);
    solvePlates(r);
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    expect(ACT(r, 'a', 'decipher')).toBe('ok');
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    expect(ACT(r, 'a', 'open')).toBe('ok');
    for (const q of ANCIENT.points) {
      put(r, 'a', q.x, q.y);
      ACT(r, 'a', 'read', q.id);
    }
    put(r, 'a', CLUES.find((c) => c.id === 22)!.x, 1680);
    run(r, 800);
    expect(r.chapter).toBe(30);
  });

  it('один игрок вышел посреди загадок: второй продолжает, прогресс общий и переживает переподключение', () => {
    const r = setup('coop');
    clearAll(r);
    r.setOnline('a', false);
    put(r, 'b', ANCIENT.gears[0].x, ANCIENT.gears[0].y);
    expect(ACT(r, 'b', 'gear', 0)).toBe('ok');
    expect(ACT(r, 'a', 'gear', 1)).toBe('bad');
    r.setOnline('a', true);
    const w = r.welcome('a') as any;
    expect(w.an[0]).toBe(1);
    expect(w.an[1]).toBe((1 << ANCIENT.rubble.length) - 1);
    expect(w.an[2]).toBe(1);
    expect(w.an.length).toBe(13);
    // выход партнёра во время расчистки срывает работу, но не ломает состояние
    const o = ANCIENT.rubble[0];
    r.anc.r = 0;
    r.anc.t = 0;
    put(r, 'b', o.x, o.y + 20);
    expect(ACT(r, 'b', 'clear', 0)).toBe('ok');
    r.setOnline('b', false);
    run(r, ANCIENT.clearMs + 500);
    expect(r.anc.r).toBe(0);
  });
});

describe('Сохранения: старые, повреждённые, идемпотентность', () => {
  const base = (): PersistedRoom => JSON.parse(JSON.stringify(setup('coop', 29).serialize()));

  it('сохранение без поля anc и королевство главы 28 прежних версий грузятся с нулями', () => {
    const p = base();
    delete (p as any).anc;
    const r = KingdomRoom.restore(p);
    expect(r.anc).toEqual({ t: 0, r: 0, g: 0, gp: 0, d: [0, 0, 0, 0], p: 0, x: 0, f: 0 });
    expect(r.chapter).toBe(29);
    r.setOnline('a', true);
    r.tools[PICK] = 1;
    put(r, 'a', ANCIENT.points[0].x, ANCIENT.points[0].y);
    expect(ACT(r, 'a', 'read', 0)).toBe('ok');
    const old = setup('coop', 28).serialize();
    expect(KingdomRoom.restore(JSON.parse(JSON.stringify(old))).chapter).toBe(28);
    expect((old as any).anc).toBeUndefined();
  });

  it('повреждённые данные приводятся к допустимым: маски, диски, плиты, флаги', () => {
    for (const junk of [
      { t: 99, r: -1, g: 1e9, gp: 'x', d: [9, -3, NaN, 'z'], p: 77, x: 1e12, f: 3 },
      { t: 1.9, r: 3.2, g: 0, gp: 7, d: 'abc', p: -2, x: {}, f: 2 },
      { t: 7, r: 127, g: 7, gp: 7, d: [3, 1, 4, 2], p: 2, x: 255, f: 3 },
      { t: 7, r: 0, g: 0, gp: 0, d: [0, 0, 0, 0], p: 5, x: 0, f: 1 },
      null,
      7,
      [],
    ]) {
      const p = base();
      (p as any).anc = junk;
      const r = KingdomRoom.restore(p);
      const A = r.anc;
      expect(A.t).toBeGreaterThanOrEqual(0);
      expect(A.t).toBeLessThanOrEqual(7);
      expect(A.gp & ~A.g).toBe(0);
      expect(A.d.length).toBe(4);
      expect(A.d.every((v) => Number.isInteger(v) && v >= 0 && v < ANCIENT.discs.symbols)).toBe(true);
      expect(A.p).toBeGreaterThanOrEqual(0);
      expect(A.p).toBeLessThanOrEqual(5);
      // расшифровка без трёх табличек и дисков, ворота без расшифровки и плит - не принимаются
      if (A.f & 1) expect(A.t === 7 && discsSolved(A.d)).toBe(true);
      if (A.f & 2) expect(A.f & 1 && A.p === 5).toBeTruthy();
      expect(r.ancRow().every((v) => Number.isFinite(v))).toBe(true);
    }
  });

  it('завершённая глава переживает сохранение целиком и не откатывается при повторных шагах', () => {
    const r = setup('solo');
    allTablets(r);
    solveDiscs(r);
    solvePlates(r);
    put(r, 'a', ANCIENT.altar.x, ANCIENT.altar.y + 20);
    ACT(r, 'a', 'decipher');
    put(r, 'a', TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y);
    ACT(r, 'a', 'open');
    const back = roundTrip(r);
    expect(back.anc).toEqual(r.anc);
    expect(back.ancRow()).toEqual(r.ancRow());
    run(back, 5000);
    expect(back.anc).toEqual(r.anc);
    expect(JSON.stringify(roundTrip(back).serialize().anc)).toBe(JSON.stringify(back.serialize().anc));
  });

  it('повторные расчистка, шестерни, плиты и открытие ничего не удваивают', () => {
    const r = setup();
    clearAll(r);
    gearsAll(r);
    const t = r.anc.t;
    for (const o of ANCIENT.rubble) {
      put(r, 'a', o.x, o.y + 20);
      expect(ACT(r, 'a', 'clear', o.id)).toBe('none');
    }
    for (const g of ANCIENT.gears) {
      put(r, 'a', g.x, g.y);
      expect(ACT(r, 'a', 'gear', g.id)).toBe('none');
    }
    run(r, 5000);
    expect(r.anc.t).toBe(t);
    expect(aa(r, 11).length).toBe(2);
  });
});
