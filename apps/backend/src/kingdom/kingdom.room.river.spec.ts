import { BOAT, BOAT_BERTHS, BOAT_DOCK, FOX_BERTHS, FOX_PIER, PIER, CLUES, DOCK_SITE, FISH, KINGDOM, NAV, RETIRED_LANDINGS, RIVER, SITES, TERRITORIES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { boatObstacles, boatPath, boatPositionClear, inWater, insideRects, landingGeom, moveBoat, nearestWalk, openLandings, territoryAt, walkRects } from './kingdom.map';

/** 1.2, этап 3Б: река, рыбалка, причал, лодка на двоих, сюжетные места. */
const DT = 1000 / KINGDOM.tickHz;
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 17, rand: () => number = () => 0.3) {
  const r = new KingdomRoom(4242, rand, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const id of [0, 1, 10, DOCK_SITE]) {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  }
  (r as any).refreshWalk();
  (r as any).syncHomes();
  r.residents.length = 0;
  r.clockBase = 12 * 30_000;
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
  p.hp = 10;
};
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    each?.();
  }
};
const evs = (r: KingdomRoom) => r.snapshot()?.e ?? [];
const dock = SITES[DOCK_SITE];
/** Точка на причале рядом с лодкой у первого места швартовки. */
const SHORE = { x: PIER.x, y: dock.y + 60 };
const withBoat = (r: KingdomRoom) => {
  r.rod = true;
  r.store.w = 100;
  r.store.s = 100;
  r.store.f = 100;
  put(r, 'a', SHORE.x, SHORE.y);
  expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
};
/** Ведёт пилота к точке: направление к цели, пока не доплывёт. */
const sail = (r: KingdomRoom, uid: string, x: number, y: number, maxMs = 90_000) => {
  const p = r.players[r.slotOf(uid)];
  let t = 0;
  for (; t < maxMs; t += DT) {
    const d = Math.hypot(x - r.boat.x, y - r.boat.y);
    if (d < 25) break;
    r.setInput(uid, Math.atan2(y - r.boat.y, x - r.boat.x), 1);
    r.step(DT);
    p.hp = 10;
  }
  r.setInput(uid, 0, 0);
  return t < maxMs;
};

describe('река: сюжетные места', () => {
  it('место находится один раз, по главе, и сохраняется', () => {
    const r = setup('solo', 16);
    const c0 = CLUES[0];
    put(r, 'a', c0.x, c0.y);
    run(r, 700);
    expect(evs(r).filter((e) => e[0] === 'Cl')).toEqual([['Cl', 0]]);
    run(r, 2000);
    expect(evs(r).some((e) => e[0] === 'Cl' && e[1] === 0)).toBe(false);
    // место главы 17 в главе 16 не находится
    put(r, 'a', CLUES[5].x, CLUES[5].y);
    run(r, 1000);
    expect((r.clues >> 5) & 1).toBe(0);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.clues & 1).toBe(1);
    expect(back.goalHave({ kind: 'clue', id: 0 })).toBe(1);
  });

  it('все места глав 16-18 лежат на суше (или в канале) и достижимы', () => {
    for (const c of CLUES) {
      const r = setup('solo', c.chapter);
      const ok = insideRects(c.x, c.y, (r as any).walk) || insideRects(c.x, c.y, NAV) || (r as any).nearestWalk(c.x, c.y)[2] <= c.r;
      expect(ok).toBe(true);
    }
  });
});

describe('удочка и рыбалка', () => {
  it('удочка делается у причала за дерево; без дерева или повторно - отказ', () => {
    const r = setup('solo');
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.use('a', DOCK_SITE, 'R')).toBe('poor');
    r.store.w = 10;
    expect(r.use('a', DOCK_SITE, 'R')).toBe('ok');
    expect(r.rod).toBe(true);
    expect(r.use('a', DOCK_SITE, 'R')).toBe('bad');
    put(r, 'a', 300, 300);
    expect(r.use('a', DOCK_SITE, 'R')).toBe('far');
  });

  it('бросок: нужна удочка и вода рядом; поклёвка, подсечка, улов в рюкзак и счётчик', () => {
    const r = setup('solo');
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.fishAct('a')).toBe('locked');
    r.rod = true;
    put(r, 'a', 300, 300);
    expect(r.fishAct('a')).toBe('far');
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.fishAct('a')).toBe('ok');
    const all: unknown[][] = [];
    let hooked = false;
    for (let t = 0; t < FISH.biteMaxMs + 500 && !hooked; t += DT) {
      r.step(DT);
      const e = evs(r);
      all.push(...e);
      if (e.some((x) => x[0] === 'Fb')) {
        expect(r.fishAct('a')).toBe('ok');
        hooked = true;
        all.push(...evs(r));
      }
    }
    expect(hooked).toBe(true);
    expect(all.some((e) => e[0] === 'Fc')).toBe(true);
    expect(all.find((e) => e[0] === 'Fg')?.[2]).toMatch(/^[kog]$/);
    expect(r.players[0].carry.length).toBe(1);
    expect(r.stats.fish).toBe(1);
  });

  it('упустил поклёвку - рыба ушла; отошёл - удочка вытащена; полный рюкзак - улов теряется', () => {
    const r = setup('solo');
    r.rod = true;
    put(r, 'a', SHORE.x, SHORE.y);
    r.fishAct('a');
    run(r, FISH.biteMaxMs + FISH.windowMs + 400);
    expect(evs(r).some((e) => e[0] === 'Fm')).toBe(true);
    expect(r.players[0].fish).toBeNull();
    r.fishAct('a');
    r.players[0].x += FISH.moveCancel + 20;
    run(r, 300);
    expect(r.players[0].fish).toBeNull();
    // рюкзак полон
    r.players[0].carry = Array(r.capacity()).fill('w');
    put(r, 'a', SHORE.x, SHORE.y);
    r.fishAct('a');
    let code = 'ok';
    for (let t = 0; t < FISH.biteMaxMs + 500 && code === 'ok'; t += DT) {
      r.step(DT);
      if (evs(r).some((e) => e[0] === 'Fb')) code = r.fishAct('a');
    }
    expect(code).toBe('cap');
    expect(r.stats.fish).toBe(0);
  });

  it('виды улова по весам: карась чаще окуня, золотая редко', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const r = setup('solo', 17, rnd);
    r.rod = true;
    const counts: Record<string, number> = { k: 0, o: 0, g: 0 };
    for (let i = 0; i < 600; i++) {
      put(r, 'a', SHORE.x, SHORE.y);
      r.players[0].carry = [];
      r.players[0].fish = { st: 2, at: 0, until: 1e12, x: SHORE.x, y: SHORE.y };
      r.fishAct('a');
      counts[r.players[0].carry[0]]++;
    }
    expect(counts.k).toBeGreaterThan(counts.o);
    expect(counts.o).toBeGreaterThan(counts.g);
    expect(counts.g).toBeGreaterThan(5);
  });

  it('рыбу можно съесть, хранить на складе, а рыбак даёт улов в запасы причала', () => {
    const r = setup('solo');
    r.players[0].carry = ['o'];
    r.players[0].hp = 4;
    expect(r.eat('a', 'o')).toBe('ok');
    expect(r.players[0].hp).toBe(7);
    // рыбак: взрослый с профессией 4 работает днём на причале
    const res = (r as any).mkResident(false, 0, 0);
    res.job = 4;
    r.residents.push(res);
    expect(r.use('a', 0, 'j', res.id, 4)).toBeDefined();
    (r as any).recomputeCrew();
    expect((r as any).crew.dock).toBeGreaterThan(0);
    r.clockBase = 2 * 30_000;
    (r as any).recomputeCrew();
    expect((r as any).crew.dock).toBe(0);
  });
});

describe('лодка', () => {
  const setup18 = (mode: 'solo' | 'coop' = 'coop') => setup(mode, 18);
  it('строится у причала один раз за ресурсы; без ресурсов - отказ', () => {
    const r17 = setup('coop', 17);
    r17.store.w = 100;
    r17.store.s = 100;
    r17.store.f = 100;
    put(r17, 'a', SHORE.x, SHORE.y);
    expect(r17.use('a', DOCK_SITE, 'B')).toBe('locked');
    const r = setup18('coop');
    r.rod = true;
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('poor');
    r.store.w = 100;
    r.store.s = 100;
    r.store.f = 100;
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    expect(r.boatBuilt).toBe(true);
    // лодок может быть несколько (до BOATS.max), дальше - отказ
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    expect(r.boats.length).toBe(2);
    expect(r.store.w).toBe(100 - 2 * BOAT.cost.w);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.boatBuilt).toBe(true);
  });

  it('посадка: первый - пилот, второй - пассажир; третьему места нет; издалека сесть нельзя', () => {
    const r = setup18('coop');
    withBoat(r);
    put(r, 'b', 300, 300);
    expect(r.boardToggle('b')).toBe('far');
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.boardToggle('a')).toBe('ok');
    expect(r.players[0].boat).toBe(1);
    put(r, 'b', SHORE.x + 40, SHORE.y);
    expect(r.boardToggle('b')).toBe('ok');
    expect(r.players[1].boat).toBe(2);
    expect(r.boarded).toBe(true);
  });

  it('движение: плавный поворот, пассажир позади, лодка не выходит за воду, волки не трогают', () => {
    const r = setup18('coop');
    withBoat(r);
    r.boardToggle('a');
    put(r, 'b', SHORE.x + 40, SHORE.y);
    r.boardToggle('b');
    const a0 = r.boat.ang;
    r.setInput('a', 0, 1); // восток
    run(r, 200);
    const turned = Math.abs(r.boat.ang - a0);
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThan(Math.PI / 2); // за 0.2 с корпус не развернулся резко
    run(r, 8000);
    for (let i = 0; i < 400; i++) {
      r.setInput('a', Math.PI / 2, 1);
      r.step(DT);
      expect(inWater(r.chapter, r.boat.x, r.boat.y)).toBe(true);
    }
    const [pa, pb] = r.players;
    expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeCloseTo(BOAT.passOffset, 0);
    // волки: рядом с лодкой ничего не кусает, и новые не появляются, пока все на воде
    (r as any).addWolf(pa.x + 20, pa.y, r.time, false, 'normal', { keep: true, force: true });
    (r as any).nextWolfAt = 0;
    run(r, 3000);
    expect(pa.hp).toBe(10);
    expect(r.wolves.length).toBe(1);
  });

  it('пассажир ловит рыбу и показывает эмоции на ходу; пилот сбивает свою удочку', () => {
    const r = setup18('coop');
    withBoat(r);
    r.boardToggle('a');
    put(r, 'b', SHORE.x + 40, SHORE.y);
    r.boardToggle('b');
    expect(r.fishAct('b')).toBe('ok');
    r.setInput('a', 0, 1);
    run(r, 500);
    expect(r.players[1].fish).not.toBeNull();
    expect(r.emote('b', 3)).toBe('ok');
    expect(evs(r).some((e) => e[0] === 'Em' && e[2] === 3)).toBe(true);
    expect(r.fishAct('a')).toBe('ok');
    r.setInput('a', 0, 1);
    run(r, 300);
    expect(r.players[0].fish).toBeNull();
  });

  it('высадка: в открытой воде нельзя, у берега - игрок оказывается на суше', () => {
    const r = setup18('solo');
    withBoat(r);
    r.boardToggle('a');
    expect(sail(r, 'a', 1400, 2100)).toBe(true);
    expect(r.boardToggle('a')).toBe('far');
    expect(r.players[0].boat).toBe(1);
    expect(sail(r, 'a', BOAT_DOCK.x, BOAT_DOCK.y)).toBe(true);
    expect(r.boardToggle('a')).toBe('ok');
    const p = r.players[0];
    expect(p.boat).toBe(0);
    expect(insideRects(p.x, p.y, (r as any).walk)).toBe(true);
  });

  it('пилот вышел - пассажир становится пилотом; пилот отключился - то же; оба вышли - лодка стоит на месте', () => {
    const r = setup18('coop');
    withBoat(r);
    r.boardToggle('a');
    put(r, 'b', SHORE.x + 40, SHORE.y);
    r.boardToggle('b');
    r.setOnline('a', false);
    expect(r.players[0].boat).toBe(0);
    expect(r.players[1].boat).toBe(1);
    r.setInput('b', 0, 1);
    run(r, 1500);
    expect(r.boat.x).toBeGreaterThan(BOAT_DOCK.x + 50);
    const bx = r.boat.x;
    const by = r.boat.y;
    r.setOnline('b', false);
    run(r, 1000);
    expect(r.boat.x).toBe(bx);
    expect(r.boat.y).toBe(by);
    expect(r.players.filter((p) => p.boat).length).toBe(0);
    // вернулся рядом с лодкой - садится обратно, а не застревает в воде
    put(r, 'a', 300, 300);
    r.setOnline('a', true);
    expect(r.players[0].boat).toBe(0);
    r.players[0].x = bx;
    r.players[0].y = by;
    r.setOnline('a', false);
    r.setOnline('a', true);
    expect(r.players[0].boat).toBe(1);
    expect(insideRects(r.players[0].x, r.players[0].y, NAV)).toBe(true);
  });

  it('рестарт сервера: лодка на месте, одна, игроки не в воде', () => {
    const r = setup18('coop');
    withBoat(r);
    r.boardToggle('a');
    put(r, 'b', SHORE.x + 40, SHORE.y);
    r.boardToggle('b');
    expect(sail(r, 'a', 1450, 2000)).toBe(true);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.boat[0]).toBe(Math.round(r.boat.x));
    const r2 = KingdomRoom.restore(saved, () => 0.3);
    expect(r2.boatBuilt).toBe(true);
    expect(Math.round(r2.boat.x)).toBe(saved.boat[0]);
    expect(Math.round(r2.boat.y)).toBe(saved.boat[1]);
    for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r2 as any)[k] = 1e12;
    // оба игрока возвращаются: садятся в лодку рядом (первый пилот), либо вытягиваются на сушу
    r2.setOnline('a', true);
    r2.setOnline('b', true);
    run(r2, 500);
    for (const p of r2.players) {
      const ok = p.boat > 0 || insideRects(p.x, p.y, (r2 as any).walk);
      expect(ok).toBe(true);
    }
    expect(r2.players.filter((p) => p.boat === 1).length).toBeLessThanOrEqual(1);
    // лодка вне воды в сохранении возвращается к причалу
    saved.boat = [5, 5, 0];
    const r3 = KingdomRoom.restore(saved);
    expect(insideRects(r3.boat.x, r3.boat.y, NAV)).toBe(true);
  });

  it('совмещает проходы по настилам с боковыми местами стоянки и блокирует заход лодки под настил', () => {
    const walk = walkRects(18, true);
    const obstacles = boatObstacles(18, true);
    expect(insideRects(PIER.x, PIER.shore + 20, walkRects(18, false))).toBe(false);
    expect(insideRects(FOX_PIER.x, FOX_PIER.shore - 20, walkRects(17, true))).toBe(false);
    for (const [pier, berths] of [[PIER, BOAT_BERTHS], [FOX_PIER, FOX_BERTHS]] as const) {
      expect(insideRects(pier.x, pier.shore, walk)).toBe(true);
      for (const berth of berths) {
        expect(insideRects(pier.x, berth.y, walk)).toBe(true);
        expect(insideRects(berth.x, berth.y, walk)).toBe(false);
        expect(boatPositionClear(berth.x, berth.y, obstacles)).toBe(true);
        const nx = berth.x + Math.sign(pier.x - berth.x) * 5;
        expect(moveBoat(obstacles, berth.x, berth.y, nx, berth.y)).toEqual([berth.x, berth.y]);
      }
    }
  });

  it('старые лодки под настилами сдвигаются в воду, лодка в русле остаётся на месте', () => {
    const r = setup18('solo');
    withBoat(r);
    const saved = r.serialize();
    saved.boats = [[4, 1330, 1766, 90], [6, 1500, 2650, 90], [9, 1450, 2100, 137]];
    const back = KingdomRoom.restore(saved);
    const obstacles = boatObstacles(18, true);
    expect(back.boats.map((b) => b.id)).toEqual([4, 6, 9]);
    expect(back.boats.every((b) => boatPositionClear(b.x, b.y, obstacles))).toBe(true);
    expect(back.boats[0]).toMatchObject(BOAT_BERTHS[2]);
    expect(back.boats[1]).toMatchObject(FOX_BERTHS[0]);
    expect(back.boats[2]).toMatchObject({ x: 1450, y: 2100 });
    expect(back.boats[2].ang).toBeCloseTo(137 * Math.PI / 180);
  });

  it('возвращает лодки у снятого настила в зону посадки, сохраняя их номера и раздельные стоянки', () => {
    const saved = setup18('solo').serialize();
    saved.boats = [[4, 1740, 1290, 90], [6, 1730, 1355, 90], [9, 1660, 1190, 137]];
    saved.players[0].x = 1684;
    saved.players[0].y = 1290;
    const room = KingdomRoom.restore(saved);
    const walk = walkRects(18, true);
    const obstacles = boatObstacles(18, true);
    expect(room.boats.map((b) => b.id)).toEqual([4, 6, 9]);
    expect(room.boats[2]).toMatchObject({ x: 1660, y: 1190 });
    expect(room.boats.every((b) => boatPositionClear(b.x, b.y, obstacles, 18))).toBe(true);
    const [a, b] = room.boats;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(60);
    expect(a.x).toBeGreaterThan(1600);
    expect(a.y).toBe(1290);
    expect(nearestWalk(walk, b.x, b.y)[2]).toBeLessThanOrEqual(BOAT.boardRange);
    expect(territoryAt(room.players[0].x, room.players[0].y)).toBe(0);

    room.setOnline('a', true);
    expect(room.boardToggle('a')).toBe('ok');
    expect(room.players[0].boatId).toBe(4);
    expect(room.boardToggle('a')).toBe('ok');
    expect(territoryAt(room.players[0].x, room.players[0].y)).toBe(0);
    const migrated = room.serialize();
    expect(KingdomRoom.restore(migrated).serialize().boats).toEqual(migrated.boats);

    put(room, 'a', 300, 300);
    expect(room.callBoats('a')).toBe('ok');
    run(room, 40_000, () => {
      for (const boat of room.boats) expect(boatPositionClear(boat.x, boat.y, obstacles, 18)).toBe(true);
    });
    expect(room.boats.map(({ x, y }) => [x, y]).sort()).toEqual(BOAT_BERTHS.map(({ x, y }) => [x, y]).sort());
  });

  it('убирает старые настилы из проходов и коллизий, сохраняя путь к действующим причалам', () => {
    const chapter = 30;
    const obstacles = boatObstacles(chapter, true);
    const walk = walkRects(chapter, true);
    expect(openLandings(chapter).map((l) => l.id)).toEqual([0, 2, 3, 10, 11, 12]);
    for (const old of RETIRED_LANDINGS) {
      const { tip } = landingGeom(old);
      expect(insideRects(tip.x, tip.y, walk)).toBe(false);
      expect(boatPositionClear(tip.x, tip.y, obstacles, chapter)).toBe(true);
    }
    for (const landing of openLandings(chapter)) {
      const { tip, dir } = landingGeom(landing);
      const x = tip.x + dir[0] * (RIVER.landingClear + 2);
      const y = tip.y + dir[1] * (RIVER.landingClear + 2);
      expect(insideRects(tip.x, tip.y, walk)).toBe(true);
      expect(boatPositionClear(tip.x, tip.y, obstacles, chapter)).toBe(false);
      expect(boatPath(chapter, obstacles, BOAT_DOCK.x, BOAT_DOCK.y, x, y)).not.toBeNull();
    }
  });

  it('старые сохранения без лодки читаются, удочки и лодки нет', () => {
    const r = setup('solo', 16);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    delete old.rod;
    delete old.boat;
    delete old.clues;
    delete old.boarded;
    const back = KingdomRoom.restore(old);
    expect(back.rod).toBe(false);
    expect(back.boatBuilt).toBe(false);
    expect(back.clues).toBe(0);
  });
});

describe('главы 16-18: сюжет доступен в соло и в коопе, без жителей', () => {
  it.each(['solo', 'coop'] as const)('%s: полное прохождение 16 -> 17 -> 18 -> 19', (mode) => {
    const r = setup(mode, 16);
    (r as any).story15 = 3;
    r.residents.length = 0;
    const visit = (id: number) => {
      const c = CLUES[id];
      put(r, 'a', c.x, c.y);
      run(r, 700);
    };
    for (let i = 0; i <= 4; i++) visit(i);
    expect(r.chapter).toBe(16);
    r.stats.w = 30;
    r.stats.s = 20;
    r.stats.f = 15;
    run(r, 600);
    expect(r.chapter).toBe(17);
    // глава 17
    put(r, 'a', 300, 300);
    visit(5);
    r.store.w = 200;
    r.store.s = 200;
    r.store.f = 200;
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.use('a', DOCK_SITE, 'R')).toBe('ok');
    for (let i = 0; i < 3; i++) {
      put(r, 'a', SHORE.x, SHORE.y);
      r.players[0].fish = { st: 2, at: 0, until: 1e12, x: SHORE.x, y: SHORE.y };
      r.fishAct('a');
    }
    r.players[0].carry = [];
    run(r, 600);
    expect(r.chapter).toBe(18);
    // глава 18: лодка, посадка, переход, остров, высадка
    put(r, 'a', SHORE.x, SHORE.y);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    expect(r.boardToggle('a')).toBe('ok');
    expect(sail(r, 'a', CLUES[6].x, CLUES[6].y)).toBe(true);
    expect(sail(r, 'a', CLUES[7].x, CLUES[7].y)).toBe(true);
    const berth = FOX_BERTHS[0];
    expect(sail(r, 'a', berth.x + 10, 2540)).toBe(true);
    expect(sail(r, 'a', berth.x, berth.y)).toBe(true);
    expect(r.boardToggle('a')).toBe('ok');
    const p = r.players[0];
    expect(territoryAt(p.x, p.y)).toBe(7);
    expect(r.boat).toMatchObject(berth);
    expect(p.y).toBeLessThan(FOX_PIER.shore);
    expect(Math.abs(p.x - FOX_PIER.x)).toBeLessThanOrEqual(FOX_PIER.walkHalf);
    run(r, 1300, () => r.setInput('a', Math.PI / 2, 1));
    expect(p.y).toBeGreaterThan(FOX_PIER.shore);
    r.setInput('a', 0, 0);
    run(r, 200);
    expect(r.chapter).toBe(19);
    // следы на воде убраны из главы 18: место больше не находится
    expect(r.goalHave({ kind: 'clue', id: 8 })).toBe(0);
  });

  it('территория острова лисиц закрыта до главы 18 и не пересекается с каналом', () => {
    const t = TERRITORIES[7];
    expect(t.chapter).toBe(18);
    for (const n of NAV) expect(n.y1).toBeLessThan(t.rect.y0);
  });
});

describe('опустевшие дома', () => {
  it('новые жители не рождаются, пока свои увезены лисицами', () => {
    const r = setup('coop', 16);
    (r as any).story15 = 3;
    const res = (r as any).mkResident(false, 0, 0);
    res.st = 4;
    r.residents.push(res);
    r.store.f = 100;
    for (let i = 0; i < 5; i++) {
      (r as any).popAt = 0;
      run(r, 6000);
    }
    expect(r.residents.length).toBe(1);
    expect(r.residents[0].st).toBe(4);
  });
});
