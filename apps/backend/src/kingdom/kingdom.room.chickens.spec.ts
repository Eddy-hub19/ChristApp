import {
  BOAT_BERTHS,
  CHAPTERS,
  CLUES,
  DIALOGS,
  DOCK_SITE,
  PIER,
  SITES,
  DIALOG_HEN_LEGEND,
  DIALOG_HEN_MEET,
  DIALOG_HEN_PACT,
  DIALOG_HEN_PROBLEMS,
  HEN,
  HEN_RES,
  INTERIORS,
  KINGDOM,
  LANDINGS,
  RIVER,
  SOLO,
  SPAWN,
  TERRITORIES,
  WINGS,
  scaled,
} from './kingdom.config';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';
import { airOk, boatObstacles, boatPath, generateMap, inWater, insideRects, landingGeom, mapHash, moveCart, openLandings, riverRects, territoryAt, walkRects } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
const T11 = TERRITORIES[HEN.territory];
const LAND = LANDINGS.find((l) => l.territory === HEN.territory)!;

function setup(mode: 'solo' | 'coop' = 'coop', chapter = 28) {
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
  for (const p of r.players) {
    p.x = HEN.king.x;
    p.y = HEN.king.y + 30;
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
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    each?.();
    r.step(DT);
    for (const p of r.players) if (p.deadUntil <= 0) p.hp = 10;
  }
};
const roundTrip = (r: KingdomRoom) => KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
const fixAll = (r: KingdomRoom) => {
  r.hen.f = (1 << HEN.repairs.length) - 1;
};
const fullDelivery = (r: KingdomRoom) => {
  r.hen.d = HEN_RES.map((x) => r.henNeed(x));
};
const wolvesDef = (r: KingdomRoom) => r.wolves.filter((w) => w.def);
const killAll = (r: KingdomRoom) => {
  for (const w of [...wolvesDef(r)]) (r as any).killWolf(w);
};
const NEED = HEN.need;

describe('Королевство курочек: территория, геометрия, причал', () => {
  it('остров дописан в конец территорий: глава 28, большой, без моста, без пересечений и с запасом воды между островами', () => {
    expect(T11.id).toBe(11);
    expect(TERRITORIES.length).toBeGreaterThanOrEqual(12);
    expect(T11.chapter).toBe(28);
    expect(T11.bridge).toBeUndefined();
    expect(T11.rect.x1 - T11.rect.x0).toBeGreaterThanOrEqual(700);
    for (const t of TERRITORIES.slice(0, 11)) {
      const R = t.rect;
      const gapX = Math.max(R.x0 - T11.rect.x1, T11.rect.x0 - R.x1);
      const gapY = Math.max(R.y0 - T11.rect.y1, T11.rect.y0 - R.y1);
      // прямоугольники не пересекаются и между ними хватает воды для лодки (две полосы разлива)
      expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(RIVER.halo + 100);
    }
    // интерьерные зоны (шахта, позже храм) живут далеко за картой и не задевают остров
    for (const d of INTERIORS) for (const s of d.sections) for (const w of s.walk) expect(w.x1 < T11.rect.x0 || w.x0 > T11.rect.x1 || w.y1 < T11.rect.y0 || w.y0 > T11.rect.y1).toBe(true);
  });

  it('карта уже созданных королевств не меняется: на острове нет узлов ресурсов, хэши прежние', () => {
    for (const seed of [1, 99, 12345]) {
      const m = generateMap(seed);
      expect(m.nodes.some((n) => n.t === HEN.territory)).toBe(false);
    }
    expect(mapHash(generateMap(12345))).toBe(3293499225);
  });

  it('причал на западном берегу: настил в воде, проходимая полоса сливается с островом, до главы 28 закрыт', () => {
    expect(LAND.edge).toBe('w');
    const g = landingGeom(LAND);
    expect(openLandings(27).some((l) => l.id === LAND.id)).toBe(false);
    expect(openLandings(28).some((l) => l.id === LAND.id)).toBe(true);
    expect(inWater(28, g.tip.x, g.tip.y)).toBe(true);
    expect(inWater(28, g.tip.x - 90, g.tip.y)).toBe(true);
    expect(insideRects(g.walk.x0 + 4, LAND.at, walkRects(28))).toBe(true);
    expect(insideRects(g.walk.x0 + 4, LAND.at, walkRects(27))).toBe(false);
    expect(territoryAt(g.tip.x + 10, g.tip.y)).toBe(HEN.territory);
    // от причала по суше идёт сплошная полоса к рынку и королю
    const walk = walkRects(28);
    for (let x = g.tip.x + 10; x < HEN.king.x; x += 40) expect(insideRects(x, LAND.at, walk)).toBe(true);
  });

  it('вода разлива окружает остров, лодка доплывает до причала от домашнего причала и обратно', () => {
    const rivers = riverRects(28);
    expect(rivers.length).toBeGreaterThan(riverRects(27).length - 1);
    const g = landingGeom(LAND);
    const obstacles = boatObstacles(28, true);
    const goal = { x: g.tip.x - 60, y: g.tip.y };
    const there = boatPath(28, obstacles, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y, goal.x, goal.y);
    expect(there).not.toBeNull();
    expect(boatPath(28, obstacles, goal.x, goal.y, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y)).not.toBeNull();
  });

  it('король, постройки, центр, точка оживания и спавны волков лежат на суше острова, не в воде и не на причале', () => {
    const walk = walkRects(28);
    const pts = [HEN.king, HEN.center, HEN.safe, ...HEN.repairs, ...HEN.spawns];
    for (const q of pts) {
      expect(insideRects(q.x, q.y, [{ ...T11.rect }])).toBe(true);
      expect(insideRects(q.x, q.y, walk)).toBe(true);
      expect(territoryAt(q.x, q.y)).toBe(HEN.territory);
    }
    // постройки не слиты друг с другом и с королём
    for (let i = 0; i < HEN.repairs.length; i++) {
      expect(Math.hypot(HEN.repairs[i].x - HEN.king.x, HEN.repairs[i].y - HEN.king.y)).toBeGreaterThan(HEN.king.r);
      for (let j = i + 1; j < HEN.repairs.length; j++) expect(Math.hypot(HEN.repairs[i].x - HEN.repairs[j].x, HEN.repairs[i].y - HEN.repairs[j].y)).toBeGreaterThan(HEN.repairs[i].r);
    }
    expect(HEN.repairs.map((x) => x.id)).toEqual([0, 1, 2]);
  });

  it('глава 28 в кампании: цели, награда, CAMPAIGN_DONE после неё; улика берега в конце списка', () => {
    const c = CHAPTERS[27];
    expect(c.id).toBe(28);
    expect(CHAPTERS.length).toBeGreaterThanOrEqual(28);
    expect(c.rubies).toBe(180);
    expect(c.goals).toEqual([
      { kind: 'clue', id: 21 },
      { kind: 'meet' },
      { kind: 'deliver', res: 'w', need: 200 },
      { kind: 'deliver', res: 's', need: 150 },
      { kind: 'deliver', res: 'f', need: 150 },
      { kind: 'deliver', res: 'i', need: 30 },
      { kind: 'repair', need: 3 },
      { kind: 'defend' },
      { kind: 'pact' },
    ]);
    expect(NEED).toEqual({ w: 200, s: 150, f: 150, i: 30 });
    const clue = CLUES.find((q) => q.id === 21)!;
    expect(clue.chapter).toBe(28);
    expect(insideRects(clue.x, clue.y, walkRects(28))).toBe(true);
    expect(CHAPTERS[26].rubies).toBeLessThan(c.rubies);
  });

  it('диалоги дописаны в конец: король курочек, всего 8, речь не пустая', () => {
    expect(DIALOGS.slice(4, 8).map((d) => [d.id, d.key, d.speaker])).toEqual([
      [4, 'henMeet', 'king-hen'],
      [5, 'henProblems', 'king-hen'],
      [6, 'henPact', 'king-hen'],
      [7, 'henLegend', 'king-hen'],
    ]);
    for (const d of DIALOGS.slice(4, 8)) expect(d.lines).toBeGreaterThanOrEqual(3);
  });
});

describe('Королевство курочек: берег, лодка, крылья, тележка', () => {
  it('игрок на лодке доплывает до причала, высаживается и идёт на восток по острову', () => {
    const r = setup('solo', 28);
    r.rod = true;
    r.store = { w: 200, s: 200, f: 200 };
    for (const id of [10, DOCK_SITE]) {
      r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
      (r as any).structInit(id);
    }
    (r as any).refreshWalk();
    put(r, 'a', PIER.x, SITES[DOCK_SITE].y + 60);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    expect(r.boardToggle('a')).toBe('ok');
    const g = landingGeom(LAND);
    const goal = { x: g.tip.x - 60, y: g.tip.y };
    const route = boatPath(28, boatObstacles(28, true), r.boat.x, r.boat.y, goal.x, goal.y)!;
    for (const q of route) {
      let t = 0;
      for (; t < 180_000 && Math.hypot(q.x - r.boat.x, q.y - r.boat.y) > 20; t += DT) {
        r.setInput('a', Math.atan2(q.y - r.boat.y, q.x - r.boat.x), 1);
        r.step(DT);
        r.players[0].hp = 10;
      }
      expect(t).toBeLessThan(180_000);
    }
    r.setInput('a', 0, 0);
    run(r, 200);
    expect(r.boardToggle('a')).toBe('ok');
    const p = r.players[0];
    expect(p.boat).toBe(0);
    expect(territoryAt(p.x, p.y)).toBe(HEN.territory);
    run(r, 4000, () => r.setInput('a', 0, 1));
    r.setInput('a', 0, 0);
    expect(p.x).toBeGreaterThan(g.tip.x + 120);
    expect(insideRects(p.x, p.y, walkRects(28))).toBe(true);
    // лодка осталась у причала, пока игрок на острове
    run(r, 30_000);
    expect(Math.hypot(goal.x - r.boat.x, goal.y - r.boat.y)).toBeLessThan(80);
  });

  it('крылья: над островом и берегом можно лететь, до главы 28 остров закрыт', () => {
    const c = { x: (T11.rect.x0 + T11.rect.x1) / 2, y: (T11.rect.y0 + T11.rect.y1) / 2 };
    expect(airOk(28, walkRects(28), c.x, c.y)).toBe(true);
    expect(airOk(28, walkRects(28), T11.rect.x0 - 100, c.y)).toBe(true);
    expect(airOk(27, walkRects(27), c.x, c.y)).toBe(false);
    const r = setup('solo', 28);
    r.setPerks('a', 0, 1, 0, true);
    r.setWings('a', true);
    put(r, 'a', c.x, c.y);
    expect(r.takeoff('a')).toBe('ok');
    run(r, WINGS.maxMs - 500, () => r.setInput('a', 0, 1));
    const p = r.players[0];
    expect(airOk(28, walkRects(28), p.x, p.y)).toBe(true);
    // в полёте король и помощь недоступны (нужно приземлиться)
    expect(r.henAct('a', 'start')).toBe('bad');
  });

  it('тележка на острове двигается только по суше (воду не пересекает)', () => {
    const walk = walkRects(28);
    const sites = r0().sites;
    const [x, y] = moveCart(walk, sites, T11.rect.x0 + 200, 1700, -400, 1700);
    expect(x).toBeGreaterThan(T11.rect.x0);
    expect(insideRects(x, y, walk)).toBe(true);
  });
});
function r0() {
  return new KingdomRoom(1, () => 0.3, 'solo');
}

describe('Королевство курочек: встреча с королём и диалоги', () => {
  it('встреча один раз при приближении, диалог о бедах - после закрытия первого', () => {
    const r = setup();
    put(r, 'a', HEN.king.x - 600, HEN.king.y);
    put(r, 'b', HEN.king.x - 600, HEN.king.y + 40);
    run(r, 500);
    expect(r.hasStory(DIALOG_HEN_MEET)).toBe(false);
    put(r, 'a', HEN.king.x, HEN.king.y + 60);
    run(r, 300);
    expect(r.hasStory(DIALOG_HEN_MEET)).toBe(true);
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_HEN_MEET).length).toBe(1);
    run(r, 3000);
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_HEN_MEET).length).toBe(1);
    expect(r.hasStory(DIALOG_HEN_PROBLEMS)).toBe(false);
    expect(r.pendingDialogs('b')).toEqual([3, DIALOG_HEN_MEET]);
    expect(r.dialogSeen('a', DIALOG_HEN_MEET)).toBe('ok');
    expect(r.hasStory(DIALOG_HEN_PROBLEMS)).toBe(true);
    expect(r.dialogSeen('b', DIALOG_HEN_MEET)).toBe('ok');
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_HEN_PROBLEMS).length).toBe(1);
    expect(r.pendingDialogs('a')).toEqual([3, DIALOG_HEN_PROBLEMS]);
    // чужая глава: до 28-й король не говорит
    const early = setup('coop', 27);
    run(early, 300);
    expect(early.hasStory(DIALOG_HEN_MEET)).toBe(false);
  });

  it('мёртвый игрок или игрок в лодке не запускает встречу', () => {
    const r = setup('solo');
    r.players[0].deadUntil = 1e9;
    run(r, 300);
    expect(r.hasStory(DIALOG_HEN_MEET)).toBe(false);
  });
});

describe('Королевство курочек: доставка запасов', () => {
  it('со склада, не из рюкзака и не автоматом: далеко, мало на складе, количество ограничено остатком', () => {
    const r = setup();
    r.store = { w: 120, s: 10, i: 5 };
    r.players[0].carry = ['w', 'w', 'w'];
    run(r, 500);
    expect(r.hen.d).toEqual([0, 0, 0, 0]);
    put(r, 'a', HEN.king.x - 500, HEN.king.y);
    expect(r.henAct('a', 'give', 'w', 10)).toBe('far');
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    expect(r.henAct('a', 'give', 'w', 100)).toBe('ok');
    expect(r.store.w).toBe(20);
    expect(r.hen.d[0]).toBe(100);
    expect(r.henAct('a', 'give', 's', 11)).toBe('poor');
    expect(r.store.s).toBe(10);
    expect(r.hen.d[1]).toBe(0);
    expect(r.henAct('a', 'give', 'i', 5)).toBe('ok');
    expect(r.store.i).toBeUndefined();
    // рюкзак не трогали
    expect(r.players[0].carry.length).toBe(3);
    const ev = seen(r, 'Hg');
    expect(ev[0]).toEqual(['Hg', 0, 0, 100]);
    const hn = seen(r, 'Hn').pop()!;
    expect(hn.slice(1, 5)).toEqual([100, 0, 0, 5]);
  });

  it('нельзя передать сверх потребности: излишек отсекается, потом none; запас не уходит в минус', () => {
    const r = setup();
    r.store = { w: 500, i: 40 };
    expect(r.henAct('a', 'give', 'w', 150)).toBe('ok');
    expect(r.henAct('a', 'give', 'w', 150)).toBe('ok');
    expect(r.hen.d[0]).toBe(NEED.w);
    expect(r.store.w).toBe(500 - NEED.w);
    expect(r.henAct('a', 'give', 'w', 1)).toBe('none');
    expect(r.henAct('a', 'give', 'i', 31)).toBe('ok');
    expect(r.hen.d[3]).toBe(NEED.i);
    expect(r.store.i).toBe(40 - NEED.i);
    for (const v of Object.values(r.store)) expect(v).toBeGreaterThanOrEqual(0);
  });

  it('мусорные запросы отклоняются, состояние не меняется', () => {
    const r = setup();
    r.store = { w: 100, f: 10, r: 10 };
    const before = JSON.stringify([r.store, r.hen]);
    for (const [res, n] of [['x', 1], ['w', 0], ['w', -5], ['w', 1.5], ['w', NaN], ['w', Infinity], ['w', '10'], [5, 1], [null, null], ['w', 10_000], ['q', 1]] as [any, any][]) {
      expect(r.henAct('a', 'give', res, n)).toBe('bad');
    }
    expect(r.henAct('a', 'dance')).toBe('bad');
    expect(r.henAct('nobody', 'give', 'w', 1)).toBe('bad');
    expect(JSON.stringify([r.store, r.hen])).toBe(before);
  });

  it('еда: любые съедобные коды склада, сначала самые скромные, вода и не-еда не считаются', () => {
    const r = setup();
    // r - хлеб (60), a - яблоко (35), k - карась (30), q - вода, w - дерево
    r.store = { r: 20, a: 30, k: 30, q: 200, w: 50 };
    expect(r.henAct('a', 'give', 'f', 100)).toBe('poor');
    expect(r.henAct('a', 'give', 'f', 70)).toBe('ok');
    expect(r.hen.d[2]).toBe(70);
    // карась (30) и яблоки (30 шт.) списаны первыми, оставлен хлеб; воды и дерева не коснулись
    expect(r.store.k).toBeUndefined();
    expect(r.store.a).toBeUndefined();
    expect(r.store.r).toBe(10);
    expect(r.store.q).toBe(200);
    expect(r.store.w).toBe(50);
    // поздний дубль у того же остатка: ровно столько, сколько осталось
    r.store.r = 100;
    expect(r.henAct('a', 'give', 'f', 100)).toBe('ok');
    expect(r.hen.d[2]).toBe(NEED.f);
    expect(r.store.r).toBe(100 - (NEED.f - 70));
  });

  it('гонка двух игроков: общая потребность не превышается, склад списывается ровно на доставленное', () => {
    const r = setup();
    r.store = { w: 400 };
    const a = r.henAct('a', 'give', 'w', 150);
    const b = r.henAct('b', 'give', 'w', 150);
    expect([a, b]).toEqual(['ok', 'ok']);
    expect(r.hen.d[0]).toBe(NEED.w);
    expect(r.store.w).toBe(400 - NEED.w);
    expect(r.henAct('a', 'give', 'w', 50)).toBe('none');
    expect(r.henAct('b', 'give', 'w', 50)).toBe('none');
    // склад на пределе: двое пытаются отдать последнее
    const r2 = setup();
    r2.store = { s: 100 };
    expect(r2.henAct('a', 'give', 's', 100)).toBe('ok');
    expect(r2.henAct('b', 'give', 's', 1)).toBe('poor');
    expect(r2.store.s).toBeUndefined();
    expect(r2.hen.d[1]).toBe(100);
  });

  it('в одиночной игре потребность меньше (scaled) и цель главы совпадает с ней', () => {
    const r = setup('solo');
    for (const res of HEN_RES) {
      expect(r.henNeed(res)).toBe(scaled(NEED[res], true));
      const g = CHAPTERS[27].goals.find((x) => x.kind === 'deliver' && x.res === res)!;
      expect(r.goalNeed(g)).toBe(r.henNeed(res));
    }
    expect(r.henNeed('w')).toBeLessThan(NEED.w);
    r.store = { w: 500 };
    expect(r.henAct('a', 'give', 'w', 500)).toBe('ok');
    expect(r.hen.d[0]).toBe(r.henNeed('w'));
    expect(r.store.w).toBe(500 - r.henNeed('w'));
  });

  it('прогресс общий и переживает переподключение и перезапуск комнаты', () => {
    const r = setup();
    r.store = { w: 300, s: 300 };
    r.henAct('a', 'give', 'w', 70);
    r.henAct('b', 'give', 's', 40);
    r.setOnline('a', false);
    r.setOnline('a', true);
    expect(r.hen.d.slice(0, 2)).toEqual([70, 40]);
    expect((r.welcome('a') as any).hn.slice(0, 4)).toEqual([70, 40, 0, 0]);
    const back = roundTrip(r);
    expect(back.hen.d.slice(0, 2)).toEqual([70, 40]);
    expect(back.store.w).toBe(230);
  });
});

describe('Королевство курочек: ремонт построек', () => {
  const O = HEN.repairs;
  it('условия: рядом, материалы на складе, постройка ещё сломана; работа 3 с, списание в конце один раз', () => {
    const r = setup();
    r.store = { w: 50, s: 20 };
    put(r, 'a', O[1].x + 400, O[1].y);
    expect(r.henAct('a', 'fix', 1)).toBe('far');
    put(r, 'a', O[1].x + 30, O[1].y);
    r.store = { w: 9, s: 5 };
    expect(r.henAct('a', 'fix', 1)).toBe('poor');
    r.store = { w: 50, s: 20 };
    expect(r.henAct('a', 'fix', 9)).toBe('bad');
    expect(r.henAct('a', 'fix', 1.5)).toBe('bad');
    expect(r.henAct('a', 'fix', 1)).toBe('ok');
    expect(seen(r, 'Hr')[0]).toEqual(['Hr', 1, 0, 0]);
    // идёт работа: материалы ещё на складе, второй игрок не может запустить ту же
    run(r, 1500);
    expect(r.store).toEqual({ w: 50, s: 20 });
    expect(r.hen.f).toBe(0);
    put(r, 'b', O[1].x - 20, O[1].y);
    expect(r.henAct('b', 'fix', 1)).toBe('held');
    run(r, 1800);
    expect(r.hen.f).toBe(2);
    expect(r.store).toEqual({ w: 40, s: 15 });
    expect(seen(r, 'Hr').pop()).toEqual(['Hr', 1, 1, 0]);
    expect(r.henFixed()).toBe(1);
    expect(r.henAct('a', 'fix', 1)).toBe('none');
    run(r, 3000);
    expect(r.store).toEqual({ w: 40, s: 15 });
  });

  it('отошёл, погиб, ушёл с сети или склад опустел - работа сорвана и ничего не списано', () => {
    const r = setup();
    r.store = { w: 50, s: 20 };
    put(r, 'a', O[0].x, O[0].y + 20);
    expect(r.henAct('a', 'fix', 0)).toBe('ok');
    run(r, 800, () => put(r, 'a', O[0].x + 500, O[0].y));
    run(r, 3500);
    expect(r.hen.f).toBe(0);
    expect(r.store).toEqual({ w: 50, s: 20 });
    expect(seen(r, 'Hr').some((e) => e[2] === 2)).toBe(true);
    // ходьба во время работы срывает её
    put(r, 'a', O[0].x, O[0].y + 20);
    expect(r.henAct('a', 'fix', 0)).toBe('ok');
    r.setInput('a', 0, 1);
    run(r, 500);
    r.setInput('a', 0, 0);
    run(r, 3500);
    expect(r.hen.f).toBe(0);
    // выход из игры
    put(r, 'a', O[0].x, O[0].y + 20);
    expect(r.henAct('a', 'fix', 0)).toBe('ok');
    r.setOnline('a', false);
    run(r, 3500);
    expect(r.hen.f).toBe(0);
    r.setOnline('a', true);
    // другой игрок отдал материалы: в конце не хватает
    put(r, 'a', O[0].x, O[0].y + 20);
    expect(r.henAct('a', 'fix', 0)).toBe('ok');
    run(r, 1000);
    r.store = { w: 1 };
    run(r, 3000);
    expect(r.hen.f).toBe(0);
    expect(r.store).toEqual({ w: 1 });
    expect(r.henAct('a', 'fix', 0)).toBe('poor');
  });

  it('все три объекта: состояние в маске, цель repair, переживает перезапуск', () => {
    const r = setup('coop');
    r.store = { w: 100, s: 100 };
    for (const o of O) {
      put(r, 'a', o.x, o.y + 20);
      expect(r.henAct('a', 'fix', o.id)).toBe('ok');
      run(r, 3300);
    }
    expect(r.hen.f).toBe(7);
    expect(r.goalHave({ kind: 'repair', need: 3 })).toBe(3);
    expect(r.store).toEqual({ w: 70, s: 85 });
    const back = roundTrip(r);
    expect(back.hen.f).toBe(7);
    expect(back.henFixed()).toBe(3);
    expect((back.welcome('a') as any).hn[4]).toBe(7);
  });

  it('в одиночной игре ремонт дешевле', () => {
    const r = setup('solo');
    r.store = { w: 50, s: 20 };
    put(r, 'a', O[2].x, O[2].y + 20);
    expect(r.henAct('a', 'fix', 2)).toBe('ok');
    run(r, 3300);
    expect(r.store.w).toBe(50 - scaled(10, true));
    expect(r.store.s).toBe(20 - scaled(5, true));
  });

  it('до главы 28 ремонт и передача закрыты', () => {
    const r = setup('solo', 27);
    r.store = { w: 50, s: 20 };
    expect(r.henAct('a', 'fix', 0)).toBe('locked');
    expect(r.henAct('a', 'give', 'w', 5)).toBe('locked');
    expect(r.henAct('a', 'start')).toBe('locked');
  });
});

describe('Королевство курочек: оборона от волков', () => {
  const ready = (mode: 'solo' | 'coop' = 'coop') => {
    const r = setup(mode);
    fullDelivery(r);
    fixAll(r);
    return r;
  };

  it('запуск: нужны все доставки и ремонт, игрок рядом; повторно - none', () => {
    const r = setup();
    expect(r.henAct('a', 'start')).toBe('locked');
    fullDelivery(r);
    expect(r.henAct('a', 'start')).toBe('locked');
    fixAll(r);
    put(r, 'a', HEN.king.x - 600, HEN.king.y);
    expect(r.henAct('a', 'start')).toBe('far');
    put(r, 'a', HEN.king.x, HEN.king.y + 20);
    expect(r.henAct('a', 'start')).toBe('ok');
    expect(r.henAct('a', 'start')).toBe('none');
    expect(r.henRow()[6]).toBe(1);
  });

  it('три волны подряд: 3, 4, 5 волков (кооператив), идут к игрокам по острову, после последней - защищено один раз', () => {
    const r = ready();
    expect(r.henAct('a', 'start')).toBe('ok');
    run(r, HEN.defense.prepMs + 200);
    expect(wolvesDef(r).length).toBe(3);
    expect(r.henRow()[6]).toBe(2);
    for (const w of wolvesDef(r)) expect(territoryAt(w.x, w.y)).toBe(HEN.territory);
    // волки сразу идут к центру, а заметив игрока - к нему
    const w0 = wolvesDef(r)[0];
    const d0 = Math.hypot(w0.x - HEN.center.x, w0.y - HEN.center.y);
    run(r, 3000);
    expect(Math.hypot(w0.x - HEN.center.x, w0.y - HEN.center.y) < d0 || Math.hypot(w0.x - P(r, 'a').x, w0.y - P(r, 'a').y) < d0).toBe(true);
    killAll(r);
    run(r, 200);
    expect(r.hen.w).toBe(1);
    expect(r.henRow()[6]).toBe(1);
    run(r, HEN.defense.gapMs + 200);
    expect(wolvesDef(r).length).toBe(4);
    killAll(r);
    run(r, HEN.defense.gapMs + 200);
    expect(wolvesDef(r).length).toBe(5);
    expect(r.hen.k).toBe(0);
    killAll(r);
    run(r, 200);
    expect(r.hen.w).toBe(3);
    expect(r.hen.k).toBe(1);
    expect(r.henRow()[6]).toBe(3);
    expect(r.goalHave({ kind: 'defend' })).toBe(1);
    expect(wolvesDef(r).length).toBe(0);
    // выполнено однократно: повторного запуска нет, волки не появляются
    expect(r.henAct('a', 'start')).toBe('none');
    run(r, 30_000);
    expect(wolvesDef(r).length).toBe(0);
  });

  it('в одиночной игре волн столько же, волков меньше (SOLO.wolfMaxMul)', () => {
    const r = ready('solo');
    expect(r.henAct('a', 'start')).toBe('ok');
    run(r, HEN.defense.prepMs + 200);
    expect(wolvesDef(r).length).toBe(Math.ceil(HEN.defense.waves[0] * SOLO.wolfMaxMul));
    expect(wolvesDef(r).length).toBeLessThan(HEN.defense.waves[0]);
    expect(r.henRow()[9]).toBe(3);
  });

  it('если все защитники погибли или ушли с острова, волна сбрасывается и её можно запустить заново; пройденные волны остаются', () => {
    const r = ready();
    r.henAct('a', 'start');
    run(r, HEN.defense.prepMs + 200);
    killAll(r);
    run(r, 200);
    expect(r.hen.w).toBe(1);
    run(r, HEN.defense.gapMs + 200);
    expect(wolvesDef(r).length).toBe(4);
    // оба погибают
    for (const p of r.players) {
      p.hp = 0;
      p.deadUntil = r.time + 3000;
    }
    r.step(DT);
    expect(wolvesDef(r).length).toBe(0);
    expect(r.henRow()[6]).toBe(0);
    expect(r.hen.w).toBe(1);
    expect(seen(r, 'k').length).toBeGreaterThan(0);
    // оживают у трона короля, не дома
    run(r, 3500, () => {
      for (const p of r.players) if (p.deadUntil > 0 && r.time >= p.deadUntil - DT) p.hp = 0;
    });
    for (const p of r.players) expect(territoryAt(p.x, p.y)).toBe(HEN.territory);
    expect(r.henAct('a', 'start')).toBe('ok');
    run(r, HEN.defense.prepMs + 200);
    expect(wolvesDef(r).length).toBe(4);
    // игроки уходят на лодке/домой
    put(r, 'a', SPAWN.x, SPAWN.y);
    put(r, 'b', SPAWN.x, SPAWN.y);
    r.step(DT);
    expect(wolvesDef(r).length).toBe(0);
    expect(r.henRow()[6]).toBe(0);
  });

  it('один игрок вышел из игры: второй защищает, оборона продолжается', () => {
    const r = ready();
    r.henAct('a', 'start');
    run(r, HEN.defense.prepMs + 200);
    expect(wolvesDef(r).length).toBe(3);
    r.setOnline('a', false);
    run(r, 300);
    // второй остаётся на острове: волна идёт
    expect(wolvesDef(r).length).toBe(3);
    expect(r.henRow()[6]).toBe(2);
    killAll(r);
    run(r, HEN.defense.gapMs + 200);
    expect(wolvesDef(r).length).toBe(4);
    // вышел и второй: ничего не идёт, пока комната пуста; вернулся на остров - волна продолжается, не сбрасывается без причины
    r.setOnline('b', false);
    run(r, 3000);
    r.setOnline('a', true);
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    run(r, 300);
    expect(r.henRow()[6]).toBe(2);
    expect(wolvesDef(r).length).toBe(4);
    expect(r.hen.w).toBe(1);
    // а если вернувшийся не на острове - волна сбрасывается, пройденное остаётся
    put(r, 'a', SPAWN.x, SPAWN.y);
    run(r, 200);
    expect(r.henRow()[6]).toBe(0);
    expect(wolvesDef(r).length).toBe(0);
    expect(r.hen.w).toBe(1);
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    expect(r.henAct('a', 'start')).toBe('ok');
  });

  it('волки обороны не сохраняются, волны и завершение - да; перезапуск комнаты не пропускает оборону', () => {
    const r = ready();
    r.henAct('a', 'start');
    run(r, HEN.defense.prepMs + 200);
    killAll(r);
    run(r, 200);
    const back = roundTrip(r);
    expect(back.hen.w).toBe(1);
    expect(back.wolves.length).toBe(0);
    expect(back.hen.k).toBe(0);
    const done = ready();
    done.hen.w = 3;
    done.hen.k = 1;
    const back2 = roundTrip(done);
    expect(back2.hen.k).toBe(1);
    expect(back2.goalHave({ kind: 'defend' })).toBe(1);
  });

  it('обычные волки на острове сами не появляются; нападение только событие обороны', () => {
    const r = setup('coop');
    (r as any).nextWolfAt = 0;
    run(r, 20_000);
    expect(r.wolves.every((w) => territoryAt(w.x, w.y) !== HEN.territory)).toBe(true);
  });
});

describe('Королевство курочек: соглашение, легенда, глава 28 целиком', () => {
  it('прохождение главы: цели по порядку, соглашение после обороны, легенда, награда один раз, глава 29 = CAMPAIGN_DONE', () => {
    const r = setup('coop');
    r.store = { w: 400, s: 300, r: 200, i: 60 };
    (r as any).statsDirty = false;
    // берег и король
    put(r, 'a', CLUES.find((c) => c.id === 21)!.x, 1680);
    run(r, 800);
    expect((r.clues >> 21) & 1).toBe(1);
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    run(r, 300);
    expect(r.hasStory(DIALOG_HEN_MEET)).toBe(true);
    r.dialogSeen('a', DIALOG_HEN_MEET);
    // поставки
    for (const [res, n] of [['w', 200], ['s', 150], ['f', 150], ['i', 30]] as const) expect(r.henAct(r.slotOf('a') === 0 ? 'a' : 'b', 'give', res, n)).toBe('ok');
    expect(r.hen.d).toEqual([200, 150, 150, 30]);
    expect(r.chapter).toBe(28);
    // ремонт
    for (const o of HEN.repairs) {
      put(r, 'a', o.x, o.y + 20);
      expect(r.henAct('a', 'fix', o.id)).toBe('ok');
      run(r, 3300);
    }
    expect(r.hen.f).toBe(7);
    expect(r.chapter).toBe(28);
    // оборона
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    expect(r.henAct('a', 'start')).toBe('ok');
    for (let w = 0; w < 3; w++) {
      run(r, w === 0 ? HEN.defense.prepMs + 200 : HEN.defense.gapMs + 200);
      expect(wolvesDef(r).length).toBeGreaterThan(0);
      killAll(r);
      run(r, 200);
    }
    // соглашение выставлено сервером, глава ждёт легенду
    expect(r.hen.p).toBe(1);
    expect(r.hasStory(DIALOG_HEN_PACT)).toBe(true);
    expect(r.hasStory(DIALOG_HEN_LEGEND)).toBe(false);
    expect(r.chapter).toBe(28);
    expect(r.dialogSeen('a', DIALOG_HEN_PACT)).toBe('ok');
    expect(r.hasStory(DIALOG_HEN_LEGEND)).toBe(true);
    run(r, 300);
    expect(r.chapter).toBe(29);
    expect(r.chapter).toBe(CHAPTERS[28].id);
    const signals = r.drainSignals().filter((s) => s.kind === 'chapter' && s.chapter === 28);
    expect(signals.length).toBe(1);
    expect(r.rewardees[28].sort()).toEqual(['a', 'b']);
    // флаг соглашения остался (его читает торговля ратуши), награды и диалоги не повторяются
    run(r, 5000);
    expect(r.hen.p).toBe(1);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter').length).toBe(0);
    expect(seen(r, 'C').filter((e) => e[1] === 29).length).toBe(1);
    expect(roundTrip(r).hen.p).toBe(1);
    expect(roundTrip(r).chapter).toBe(29);
  });

  it('соглашение не выставляется без доставки, ремонта и обороны; идемпотентно', () => {
    const r = setup();
    run(r, 2000);
    expect(r.hen.p).toBe(0);
    fullDelivery(r);
    fixAll(r);
    run(r, 2000);
    expect(r.hen.p).toBe(0);
    r.hen.k = 1;
    r.hen.w = 3;
    run(r, 300);
    expect(r.hen.p).toBe(1);
    const n = seen(r, 'Dg').filter((e) => e[1] === DIALOG_HEN_PACT).length;
    run(r, 3000);
    expect(seen(r, 'Dg').filter((e) => e[1] === DIALOG_HEN_PACT).length).toBe(n);
  });

  it('при переподключении диалоги короля приходят в welcome, пока игрок их не закрыл', () => {
    const r = setup();
    run(r, 300);
    expect((r.welcome('a') as any).dlg).toContain(DIALOG_HEN_MEET);
    r.dialogSeen('a', DIALOG_HEN_MEET);
    const w = r.welcome('a') as any;
    expect(w.dlg).toEqual([3, DIALOG_HEN_PROBLEMS]);
    expect((r.welcome('b') as any).dlg).toEqual([3, DIALOG_HEN_MEET, DIALOG_HEN_PROBLEMS]);
    expect(w.hn).toEqual(r.henRow());
  });
});

describe('Королевство курочек: сохранения и повреждённые данные', () => {
  const base = (): PersistedRoom => {
    const r = setup('coop', 28);
    return JSON.parse(JSON.stringify(r.serialize()));
  };

  it('старое сохранение без поля hen и сохранение главы 28 прежних версий загружаются с нулями', () => {
    const p = base();
    delete (p as any).hen;
    const r = KingdomRoom.restore(p);
    expect(r.hen).toEqual({ d: [0, 0, 0, 0], f: 0, w: 0, k: 0, p: 0 });
    expect(r.chapter).toBe(28);
    r.setOnline('a', true);
    put(r, 'a', HEN.king.x, HEN.king.y + 30);
    r.store = { w: 10 };
    expect(r.henAct('a', 'give', 'w', 5)).toBe('ok');
    // королевство главы 27 не затронуто
    const old = setup('coop', 27).serialize();
    expect(KingdomRoom.restore(JSON.parse(JSON.stringify(old))).chapter).toBe(27);
    expect((old as any).hen).toBeUndefined();
  });

  it('повреждённые данные: нечисла, отрицательные, больше потребности, неверные типы - всё приводится к допустимому', () => {
    for (const junk of [
      { d: [-5, 1e9, NaN, 'x'], f: 99, w: 77, k: 1, p: 1 },
      { d: 'abc', f: -1, w: -3, k: 'yes', p: {} },
      { d: [1, 2], f: 1.9, w: 2.6, k: 0, p: 1 },
      null,
      7,
      [],
    ]) {
      const p = base();
      (p as any).hen = junk;
      const r = KingdomRoom.restore(p);
      HEN_RES.forEach((res, i) => {
        expect(r.hen.d[i]).toBeGreaterThanOrEqual(0);
        expect(r.hen.d[i]).toBeLessThanOrEqual(NEED[res]);
        expect(Number.isInteger(r.hen.d[i])).toBe(true);
      });
      expect(r.hen.f).toBeGreaterThanOrEqual(0);
      expect(r.hen.f).toBeLessThanOrEqual(7);
      expect(r.hen.w).toBeLessThanOrEqual(3);
      // соглашение без выполненной помощи не принимается
      if (!(r.hen.k && r.hen.f === 7)) expect(r.hen.p).toBe(0);
      expect(r.henRow().every((v) => Number.isFinite(v))).toBe(true);
    }
  });

  it('завершённая помощь переживает сохранение целиком', () => {
    const r = setup('coop', 28);
    fullDelivery(r);
    fixAll(r);
    r.hen.w = 3;
    r.hen.k = 1;
    r.hen.p = 1;
    const back = roundTrip(r);
    expect(back.hen).toEqual({ d: [200, 150, 150, 30], f: 7, w: 3, k: 1, p: 1 });
    expect(back.henRow()).toEqual([200, 150, 150, 30, 7, 3, 3, 1, 0, 3]);
  });
});
