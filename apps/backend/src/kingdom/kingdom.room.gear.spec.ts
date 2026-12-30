import { ARROW_CODE, BOAT_BERTHS, BOATS, BOW, DOCK_SITE, FOX_BERTHS, FOX_ISLE, KINGDOM, SHIELD, SITES, GEAR_BOW, GEAR_SHIELD } from './kingdom.config';
import { BIRDS, EAGLE, EAGLE_CARRY, EAGLE_LEAVE } from './kingdom.birds';
import { RES_OK, RES_TAKEN } from './kingdom.room';
import { boatObstacles, boatPositionClear } from './kingdom.map';
import { KingdomRoom } from './kingdom.room';

/** Лук, щит, автодобыча, несколько лодок и возврат брошенной лодки. */
const DT = 1000 / KINGDOM.tickHz;
const FORGE = SITES.findIndex((s) => s.type === 'forge');
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 22) {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const id of [0, 1, 10, DOCK_SITE, FORGE, 14]) {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  }
  (r as any).refreshWalk();
  (r as any).syncHomes();
  r.residents.length = 0;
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
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const forgePos = SITES[FORGE];
const rich = (r: KingdomRoom) => {
  Object.assign(r.store, { w: 90, s: 40, i: 40, f: 20, l: 20 });
};
const mkWolf = (r: KingdomRoom, x: number, y: number, kind: any = 'normal') => (r as any).addWolf(x, y, r.time, false, kind, { keep: true, force: true });

describe('автодобыча', () => {
  it('выключенная автодобыча не берёт ресурс, ручной удар работает; настройка сохраняется', () => {
    const r = setup('solo', 4);
    const n = r.map.nodes.findIndex((q, i) => q.kind === 'tree' && (r as any).activeNodes.includes(i));
    const node = r.map.nodes[n];
    put(r, 'a', node.x + 5, node.y);
    r.setAutoGather('a', false);
    run(r, 1500);
    expect(r.players[0].carry.length).toBe(0);
    expect(r.gatherNow('a')).toBe('ok');
    expect(r.players[0].carry.length).toBe(1);
    expect(r.gatherNow('a')).toBe('cooldown');
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.players[0].auto).toBe(false);
    r.setAutoGather('a', true);
    r.players[0].carry = [];
    run(r, 1500);
    expect(r.players[0].carry.length).toBeGreaterThan(0);
  });
});

describe('кузница: лук, стрелы, щит', () => {
  it('цены, повторная ковка, стрелы на склад и в колчан', () => {
    const r = setup('coop');
    rich(r);
    put(r, 'a', forgePos.x, forgePos.y + 70);
    expect(r.use('a', FORGE, 'm', 0)).toBe('ok');
    expect(r.store.w).toBe(90 - BOW.cost.w);
    expect(r.store.l).toBe(20 - BOW.cost.l);
    expect(r.use('a', FORGE, 'm', 0)).toBe('bad');
    expect(r.use('a', FORGE, 'm', 1)).toBe('ok');
    expect(r.store.i).toBe(40 - SHIELD.cost.i);
    expect(r.use('a', FORGE, 'm', 2)).toBe('ok');
    expect(r.store[ARROW_CODE]).toBe(BOW.arrowBatch);
    expect(r.players[0].gear).toBe(GEAR_BOW | GEAR_SHIELD);
    expect(r.players[1].gear).toBe(0);
    // склад -> колчан и обратно: ничего не теряется и не дублируется
    put(r, 'a', SITES[1].x, SITES[1].y + 80);
    expect(r.use('a', 1, 't', ARROW_CODE, 4)).toBe('ok');
    expect(r.players[0].arrows).toBe(4);
    expect(r.store[ARROW_CODE]).toBe(6);
    expect(r.use('a', 1, 'd', ARROW_CODE)).toBe('ok');
    expect(r.players[0].arrows).toBe(0);
    expect(r.store[ARROW_CODE]).toBe(10);
    // без лука стрелы брать нельзя
    expect(r.use('b', 1, 't', ARROW_CODE, 4)).not.toBe('ok');
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.players[0].gear).toBe(GEAR_BOW | GEAR_SHIELD);
  });

  it('выстрел: 3 урона, интервал 1,2 с, счётчик стрел, отказ без стрел', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_BOW;
    p.arrows = 2;
    put(r, 'a', 700, 1200);
    p.ang = 0;
    expect(r.setWeapon('a', 1)).toBe('ok');
    const w = mkWolf(r, 860, 1200);
    w.hp = w.maxHp = 9;
    expect(r.swing('a')).toBe('ok');
    expect(p.arrows).toBe(1);
    expect(r.swing('a')).toBe('bad'); // перезарядка
    run(r, 400);
    expect(w.hp).toBe(6);
    run(r, 900);
    expect(r.swing('a')).toBe('ok');
    run(r, 500);
    expect(w.hp).toBeLessThanOrEqual(6);
    run(r, 1300);
    expect(r.swing('a')).toBe('noammo');
  });

  it('птицы летят мимо игрока, сбитая из лука роняет перья, их подбирают', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_BOW;
    p.arrows = 3;
    put(r, 'a', 700, 1200);
    r.setWeapon('a', 1);
    run(r, BIRDS.firstMs + 500);
    expect(r.birds.list.length).toBeGreaterThan(0);
    r.birds.list = [{ id: 99, x: 860, y: 1200, vx: 0, vy: 60, born: (r as any).time }];
    p.ang = 0;
    expect(r.swing('a')).toBe('ok');
    run(r, 500);
    expect(r.birds.list.some((b) => b.id === 99)).toBe(false);
    expect(p.arrows).toBe(2);
    const [drop] = r.birds.drops;
    run(r, BIRDS.fallMs);
    expect(r.birds.drops).toHaveLength(1);
    put(r, 'a', drop.x, drop.y);
    run(r, 200);
    expect(r.birds.drops).toHaveLength(0);
    expect(p.arrows).toBe(2 + BIRDS.arrows);
  });

  it('орёл уносит малыша; стрела заставляет отпустить', () => {
    const r = setup('solo', 22);
    const room = r as any;
    const p = r.players[0];
    p.gear = GEAR_BOW;
    p.arrows = 3;
    put(r, 'a', 700, 1200);
    r.setWeapon('a', 1);
    for (let i = 0; i < 4; i++) r.residents.push(room.mkResident(i === 0, 0, 1e12));
    room.syncHomes();
    const kid = r.residents[0];
    room.eagleAt = 1;
    let seen = false;
    for (let i = 0; i < 200 && !seen; i++) {
      run(r, 100);
      seen = r.eagle?.st === EAGLE_CARRY;
    }
    expect(seen).toBe(true);
    expect(kid.st).toBe(RES_TAKEN);
    const e = r.eagle!;
    put(r, 'a', e.x - 150, e.y);
    p.ang = 0;
    p.hp = 10;
    expect(r.swing('a')).toBe('ok');
    run(r, 500);
    expect(kid.st).toBe(RES_OK);
    expect(r.eagle?.st).toBe(EAGLE_LEAVE);
    run(r, EAGLE.leaveMs);
    expect(r.eagle).toBeNull();
  });

  it('стрела не проходит сквозь здание', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_BOW;
    p.arrows = 3;
    const h = SITES[0];
    put(r, 'a', h.x - 140, h.y);
    p.ang = 0;
    r.setWeapon('a', 1);
    const w = mkWolf(r, h.x + 110, h.y);
    const hp = w.hp;
    expect(r.swing('a')).toBe('ok');
    run(r, 1500);
    expect(w.hp).toBe(hp);
  });

  it('с щитом нельзя стрелять и бить; без выбранного лука меч работает', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_BOW | GEAR_SHIELD;
    p.arrows = 5;
    put(r, 'a', 700, 1200);
    expect(r.setGuard('a', true)).toBe('ok');
    expect(r.swing('a')).toBe('guard');
    r.setWeapon('a', 1);
    expect(r.swing('a')).toBe('guard');
    r.setGuard('a', false);
    expect(r.swing('a')).toBe('ok');
  });
});

describe('щит', () => {
  it('режет 70% спереди, сзади не блокирует, скорость -40%', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_SHIELD;
    put(r, 'a', 700, 1200);
    p.ang = 0;
    r.setGuard('a', true);
    const w = mkWolf(r, 730, 1200);
    // 10 укусов спереди: проходит 30% (3 половинки)
    for (let i = 0; i < 10; i++) {
      p.invulnUntil = 0; // каждый укус - отдельный, не в окне неуязвимости
      (r as any).bite(w, p, r.time);
    }
    expect(p.hp).toBe(10 - 3);
    // сзади - без блокировки
    p.hp = 10;
    p.invulnUntil = 0;
    w.x = 670;
    (r as any).bite(w, p, r.time);
    expect(p.hp).toBe(9);
    // скорость
    r.setGuard('a', true);
    put(r, 'a', 700, 1200);
    p.ang = 0;
    r.setInput('a', 0, 1);
    run(r, 1000);
    const moved = p.x - 700;
    expect(moved).toBeGreaterThan(KINGDOM.player.speed * 0.6 * 0.9);
    expect(moved).toBeLessThan(KINGDOM.player.speed * 0.6 * 1.1);
  });

  it('особая атака босса не нейтрализуется полностью', () => {
    const r = setup('solo', 5);
    const p = r.players[0];
    p.gear = GEAR_SHIELD;
    put(r, 'a', 700, 1200);
    p.ang = 0;
    r.setGuard('a', true);
    const w = mkWolf(r, 730, 1200, 'alpha');
    for (let i = 0; i < 4; i++) {
      const before = p.hp;
      p.invulnUntil = 0;
      (r as any).bite(w, p, r.time, 2);
      expect(before - p.hp).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('несколько лодок', () => {
  const buildN = (r: KingdomRoom, n: number) => {
    Object.assign(r.store, { w: 500, s: 500, f: 500 });
    put(r, 'a', SITES[DOCK_SITE].x, SITES[DOCK_SITE].y + 60);
    for (let i = 0; i < n; i++) expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
  };

  it('до трёх лодок с разными id и местами; четвёртая - отказ; сохранение и старый формат', () => {
    const r = setup('coop', 18);
    buildN(r, BOATS.max);
    expect(new Set(r.boats.map((b) => b.id)).size).toBe(3);
    expect(new Set(r.boats.map((b) => `${b.x},${b.y}`)).size).toBe(3);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('cap');
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(saved);
    expect(back.boats.map((b) => b.id)).toEqual(r.boats.map((b) => b.id));
    delete saved.boats;
    const old = KingdomRoom.restore(saved);
    expect(old.boats.length).toBe(1);
    expect(old.boatBuilt).toBe(true);
  });

  it('две лодки: игроки садятся в разные, пассажиры не путаются', () => {
    const r = setup('coop', 18);
    buildN(r, 2);
    const [b1, b2] = r.boats;
    put(r, 'a', b1.x, b1.y);
    put(r, 'b', b2.x, b2.y);
    expect(r.boardToggle('a')).toBe('ok');
    expect(r.boardToggle('b')).toBe('ok');
    expect(r.players[0].boatId).toBe(b1.id);
    expect(r.players[1].boatId).toBe(b2.id);
    expect(r.players[0].boat).toBe(1);
    expect(r.players[1].boat).toBe(1);
  });

  it('брошенная пустая лодка не возвращается сама, только по кнопке у причала', () => {
    const r = setup('coop', 19);
    buildN(r, 1);
    const b = r.boats[0];
    b.x = FOX_BERTHS[0].x;
    b.y = FOX_BERTHS[0].y;
    // игрок A жив на острове лисиц - лодку не трогаем
    (r as any).foxReady = true;
    r.foxes = [];
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    put(r, 'b', 800, 800);
    run(r, 25_000);
    expect(b.y).toBe(2650);
    // оба вернулись домой (погибли и возродились)
    put(r, 'a', 800, 800);
    run(r, 60_000);
    expect(b.y).toBe(2650);
    expect(b.back).toBeNull();
    expect(r.callBoats('a')).toBe('ok');
    expect(b.back).not.toBeNull();
    const obstacles = boatObstacles(19, true);
    for (let t = 0; t < 15_000 && b.back; t += DT) {
      r.step(DT);
      expect(boatPositionClear(b.x, b.y, obstacles)).toBe(true);
    }
    expect(b.back).toBeNull();
    expect(Math.hypot(b.x - BOAT_BERTHS[0].x, b.y - BOAT_BERTHS[0].y)).toBeLessThan(2);
    expect(r.boats.length).toBe(1);
  });

  it('лодка с живым игроком не возвращается; кнопка возвращает бесплатно даже при лимите и не трогает занятую', () => {
    const r = setup('coop', 19);
    buildN(r, 3);
    const [b1, b2, b3] = r.boats;
    b1.x = 1500;
    b1.y = 2400;
    for (const b of [b2, b3]) {
      b.x = 1600 + r.boats.indexOf(b) * 40;
      b.y = 1700;
    }
    put(r, 'a', b1.x, b1.y);
    r.boardToggle('a');
    put(r, 'b', 800, 800);
    const w0 = r.store.w;
    run(r, 20_000);
    expect(r.players[0].boatId).toBe(b1.id);
    expect(b1.y).toBeGreaterThan(2300);
    // брошенные b2, b3 сами не уплывают; занятая b1 осталась на месте
    expect(BOAT_BERTHS.some((br) => Math.hypot(b2.x - br.x, b2.y - br.y) < 2)).toBe(false);
    expect(b2.back).toBeNull();
    run(r, 20_000);
    expect(r.boats.length).toBe(3);
    // у причала нет «потерянных» лодок кроме занятой
    b2.x = 1600;
    b2.y = 1700;
    b2.back = null;
    put(r, 'b', SITES[DOCK_SITE].x, SITES[DOCK_SITE].y + 60);
    put(r, 'a', b1.x, b1.y);
    expect(r.use('b', DOCK_SITE, 'Q')).toBe('ok');
    expect(b2.back).not.toBeNull();
    expect(b1.back).toBeNull();
    expect(r.store.w).toBe(w0);
    run(r, 15_000);
    expect(Math.hypot(b2.x - 1600, b2.y - 1700)).toBeGreaterThan(100);
    expect(r.use('b', DOCK_SITE, 'Q')).not.toBe('ok');
  });
});
