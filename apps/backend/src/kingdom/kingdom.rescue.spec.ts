import { BIGPIER_SITE, SHIPSTORE_SITE, SHIPYARD_SITE, SITES } from './kingdom.config';
import { ROUTE_ZONES, SHIP } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { DINGHY, DIVE_GEAR, MS, SHIP_CODES } from './kingdom.block2';
import { ROUTE, SQ } from './kingdom.expedition';
import { insideRects, shipLand } from './kingdom.map';
import { DIVE, Rescue, screenDir } from './kingdom.rescue';
import { KingdomRoom } from './kingdom.room';
import { SQUID, SquidFight } from './kingdom.squid';

const DT = 100;
const T0 = Date.parse('2030-01-01T00:00:00Z');
/** Мировой угол, при котором пловец идёт по экрану в (x, y). */
const angFor = (x: number, y: number) => Math.atan2(y / 0.4 - x / 0.8, y / 0.4 + x / 0.8);

describe('подводное спасение: правила', () => {
  it('подхватить, привязать у цепи, поднять; без привязи с тонущим на борт не выйти', () => {
    const r = new Rescue(-1);
    r.dive(0);
    const me = r.divers.get(0)!;
    expect(r.grab(0)).toBe('far');
    Object.assign(me, { x: r.vx, d: r.vd });
    expect(r.grab(0)).toBe('ok');
    expect(r.tie(0, 0)).toBe('far');
    me.x = 0;
    me.d = 0;
    expect(r.climb(0).res).toBe('busy');
    expect(r.tie(0, 0)).toBe('ok');
    r.step(DT, DIVE.tieMs, () => ({ ax: 0, ad: 0 }));
    expect(r.climb(0)).toEqual({ res: 'ok', saved: true });
  });

  it('воздух кончился - спасатель всплывает без потерь, тонущий снова внизу; тонущий ныряльщиком не становится', () => {
    const r = new Rescue(1);
    expect(r.dive(1)).toBe('bad');
    r.dive(0);
    Object.assign(r.divers.get(0)!, { x: r.vx, d: r.vd });
    r.grab(0);
    expect(r.step(DIVE.airMs, 0, () => ({ ax: 0, ad: 0 }))).toEqual([0]);
    expect([r.carrier, r.divers.size, r.vd]).toEqual([-1, 0, DIVE.restD]);
  });

  it('направление джойстика переводится в экранное', () => {
    for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const [sx, sy] = screenDir(angFor(x, y));
      expect(sx).toBeCloseTo(x);
      expect(sy).toBeCloseTo(y);
    }
  });
});

describe('маршрут «Затонувший корабль» в комнате', () => {
  type Any = { nav: Record<string, unknown> & { x: number; y: number; v: number; anchorK: number; moored: boolean }; deckSync(): void; deckMode: boolean };
  function atZone(mode: 'solo' | 'coop') {
    const base = new KingdomRoom(7, () => 0.1, mode);
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 40, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    const uids = mode === 'coop' ? ['a', 'b'] : ['a'];
    uids.forEach((u, i) => {
      r.addPlayer(u, u, i);
      r.setOnline(u, true);
    });
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.ship.stage = 9;
    r.ship.launch = 2;
    r.ex.ms |= 1 << MS.plan;
    (r.ex as unknown as { rt: number }).rt = ROUTE.wreck;
    const x = r as unknown as Any;
    Object.assign(x.nav, { moored: false, x: ROUTE_ZONES.wreck.x, y: ROUTE_ZONES.wreck.y, h: 0, v: 20 });
    x.deckSync();
    r.players.forEach((p, i) => {
      p.deck = true;
      p.lv = 20 * i;
      p.lu = SHIP.nav.helm.u;
    });
    return r;
  }
  const run = (r: KingdomRoom, ms: number) => {
    for (let t = 0; t < ms; t += DT) r.step(DT);
  };
  /** Вести пловца к точке разреза. */
  const swim = (r: KingdomRoom, slot: number, x: number, d: number) => {
    const p = r.players[slot];
    for (let i = 0; i < 400; i++) {
      const s = r.rescue!.divers.get(slot)!;
      const dx = x - s.x;
      const dd = d - s.d;
      if (Math.hypot(dx, dd) < 8) break;
      r.setInput(p.uid, angFor(dx / Math.hypot(dx, dd), dd / Math.hypot(dx, dd)), Math.min(1, Math.hypot(dx, dd) / 12));
      r.step(DT);
    }
    r.setInput(p.uid, 0, 0);
  };
  const anchor = (r: KingdomRoom) => {
    (r as unknown as Any).nav.anchorWant = true;
    (r as unknown as Any).nav.anchorK = 1;
    r.step(DT);
  };

  it('зоны событий лежат в открытой воде', () => {
    for (const Z of [ROUTE_ZONES.wreck, ROUTE_ZONES.pirates, ROUTE_ZONES.rocks]) {
      for (const [dx, dy] of [[0, 0], [Z.r, 0], [-Z.r, 0], [0, Z.r], [0, -Z.r]]) expect(insideRects(Z.x + dx, Z.y + dy, shipLand(40, true))).toBe(false);
    }
  });

  it.each(['solo', 'coop'] as const)('столкновение, якорь, спасение и возврат домой: %s', (mode) => {
    const r = atZone(mode);
    r.step(DT);
    expect(r.ex.sq()).toBe(SQ.collision);
    // в паре тонет не управляющий кораблём игрок, в одиночку - юнга
    const victim = r.rescue!.victim;
    expect(victim >= 0).toBe(mode === 'coop');
    const me = victim === 0 ? 1 : 0;
    const uid = r.players[me].uid;
    expect(r.shipCmd(uid, 'dive')).toBe('anchor');
    anchor(r);
    expect(r.ex.sq()).toBe(SQ.anchored);
    expect(r.shipCmd(uid, 'anchor', false)).toBe('busy');
    if (victim >= 0) expect(r.shipCmd(r.players[victim].uid, 'dive')).toBe('bad');
    expect(r.shipCmd(uid, 'dive')).toBe('ok');
    swim(r, me, r.rescue!.vx, DIVE.restD);
    run(r, 2000);
    swim(r, me, r.rescue!.vx, r.rescue!.vd);
    expect(r.shipCmd(uid, 'grab')).toBe('ok');
    swim(r, me, 0, 300);
    expect(r.shipCmd(uid, 'tie')).toBe('ok');
    run(r, DIVE.tieMs + DT);
    swim(r, me, 0, 0);
    expect(r.shipCmd(uid, 'climb')).toBe('ok');
    expect(r.ex.sq()).toBe(SQ.rescued);
    expect(r.rescue).toBeNull();
    if (victim >= 0) expect(r.players[victim].deck).toBe(true);
    // сам привёл корабль в бухту - открывается шлюпка
    (r as unknown as Any).nav.moored = true;
    r.step(DT);
    expect(r.ex.sq()).toBe(SQ.home);
    expect(r.ship.dinghy.open).toBe(true);
  });

  it('перезапуск после якоря повторяет спасение; отключение тонущего заменяет его юнгой', () => {
    const r = atZone('coop');
    r.step(DT);
    anchor(r);
    const victim = r.rescue!.victim;
    r.setOnline(r.players[victim].uid, false);
    expect(r.rescue!.victim).toBe(-1);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    back.addPlayer('a', 'A', 0);
    back.setOnline('a', true);
    back.step(DT);
    expect(back.ex.sq()).toBe(SQ.anchored);
    expect(back.rescue).not.toBeNull();
  });
});

describe('кальмар: правила', () => {
  const still = () => ({ ax: 0, ad: 0 });
  const fight = (solo: boolean, hp?: number) => {
    const f = new SquidFight(solo);
    if (hp !== undefined) f.hp = hp;
    return f;
  };
  /** Поставить ныряльщика под кальмаром лицом к нему и выстрелить один раз. */
  const hit = (f: SquidFight, slot: number, at: { t: number }, x = 0, d = SQUID.d - 150) => {
    const me = f.divers.get(slot)!;
    Object.assign(me, { x, d, dx: 0, dy: 1 });
    at.t += SQUID.spear.reloadMs;
    f.step(DT, at.t, still, () => 0);
    expect(f.shoot(slot, 1)).toBe(true);
    const events: (string | number)[][] = [];
    for (let i = 0; i < 6; i++) events.push(...f.step(DT, (at.t += DT), still, () => 0).events);
    return events;
  };

  it('три фазы по здоровью; в ярости урон только в окно после серии', () => {
    const f = fight(false);
    expect([f.maxHp, f.phase()]).toEqual([60, 1]);
    f.join(0, 0);
    const at = { t: 0 };
    hit(f, 0, at);
    expect(f.hp).toBe(59);
    f.hp = 40;
    expect(f.phase()).toBe(2);
    f.hp = 20;
    expect(f.phase()).toBe(3);
    const t = { t: 100 };
    const g = fight(false, 20);
    g.join(0, 0);
    hit(g, 0, t);
    expect(g.hp).toBe(20);
    let open = false;
    for (let i = 0; i < 100 && !open; i++) {
      g.divers.get(0)!.air = SQUID.airMs;
      g.divers.get(0)!.d = 200;
      g.step(DT, (t.t += DT), still, () => 0);
      open = g.row()[5] === 1;
    }
    expect(open).toBe(true);
    hit(g, 0, t);
    expect(g.hp).toBe(19);
  });

  it('захват: напарник освобождает гарпуном по щупальцу, одна овечка вырывается сама', () => {
    const grabbed = (solo: boolean) => {
      const f = fight(solo, solo ? 20 : 35);
      f.join(0, 0);
      const s = f.divers.get(0)!;
      let t = 0;
      for (let i = 0; i < 200 && f.grabbed < 0; i++) {
        s.d = 200;
        s.x = 120;
        f.step(DT, (t += DT), still, () => 0);
      }
      expect(f.grabbed).toBe(0);
      return { f, t };
    };
    const solo = grabbed(true).f;
    for (let i = 1; i < SQUID.grab.struggles; i++) expect(solo.struggle(0)).toBe('ok');
    expect(solo.struggle(0)).toBe('free');
    const { f, t } = grabbed(false);
    f.join(1, t);
    expect(f.struggle(0)).toBe('partner');
    expect(f.shoot(0, 5)).toBe(false);
    const at = { t };
    for (let i = 0; i < SQUID.grab.tentacleHp; i++) hit(f, 1, at, f.tentacle.x, f.tentacle.d - 90);
    expect(f.grabbed).toBe(-1);
  });

  it('все всплыли - кальмар восстанавливается до начала фазы; победа окончательна', () => {
    const f = fight(false, 25);
    f.join(0, 0);
    f.leave(0);
    expect([f.hp, f.phase()]).toEqual([40, 2]);
    f.hp = 0;
    f.join(0, 0);
    f.leave(0);
    expect(f.hp).toBe(0);
  });
});

describe('маршрут: снаряжение, кальмар и лебёдка в комнате', () => {
  it('из бухты к кладу: костюм и гарпуны из склада, нырок из шлюпки, победа, канат, лебёдка', () => {
    const base = new KingdomRoom(7, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 40, mode: 'solo' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.ship.stage = 9;
    r.ship.launch = 2;
    r.ex.ms |= 1 << MS.plan;
    Object.assign(r.ex as unknown as { rt: number; seq: number }, { rt: ROUTE.wreck, seq: SQ.home });
    r.openDinghy();
    for (const need of DINGHY.stages) for (const c of SHIP_CODES) for (let i = 0; i < (need[c] ?? 0); i++) r.ship.dinghy.add(c);
    const p = r.players[0];
    p.x = SITES[SHIPYARD_SITE].x + 100;
    p.y = SITES[SHIPYARD_SITE].y;
    expect(r.use('a', SHIPYARD_SITE, 'Kg')).toBe('poor');
    r.store = { l: 20, i: 30, w: 20 };
    expect(r.use('a', SHIPYARD_SITE, 'Kg')).toBe('ok');
    expect(r.use('a', SHIPYARD_SITE, 'Kh')).toBe('ok');
    expect(r.ex.sq()).toBe(SQ.equipped);
    expect(r.ship.gear.spears).toBe(DIVE_GEAR.spearsBatch);

    const nav = (r as unknown as { nav: Record<string, unknown>; deckSync(): void }).nav;
    Object.assign(nav, { moored: false, x: ROUTE_ZONES.wreck.x, y: ROUTE_ZONES.wreck.y, h: 0, v: 0, anchorWant: true, anchorK: 1 });
    (r as unknown as { deckSync(): void }).deckSync();
    p.deck = true;
    p.lv = DINGHY.ladder.v;
    p.lu = DINGHY.ladder.u;
    expect(r.shipCmd('a', 'plunge')).toBe('far');
    expect(r.shipCmd('a', 'dinghy', 'lower')).toBe('ok');
    for (let t = 0; t <= DINGHY.lowerMs; t += DT) r.step(DT);
    expect(r.shipCmd('a', 'dinghy', 'board')).toBe('ok');
    expect(r.shipCmd('a', 'plunge')).toBe('ok');
    expect(r.shipCmd('a', 'dinghy', 'ladder')).toBe('busy');

    r.squid!.hp = 1;
    // в ярости ждать окно не нужно: проверяется связка с комнатой
    Object.defineProperty(r.squid!, 'phase', { value: () => 1 });
    Object.assign(r.squid!.divers.get(0)!, { x: 0, d: SQUID.d - 150, dx: 0, dy: 1 });
    r.step(DT);
    expect(r.shipCmd('a', 'shoot')).toBe('ok');
    for (let t = 0; t < 1000; t += DT) r.step(DT);
    expect(r.ex.sq()).toBe(SQ.squid);
    expect(r.ship.gear.spears).toBe(DIVE_GEAR.spearsBatch - 1);
    expect(r.shipCmd('a', 'hook')).toBe('far');
    Object.assign(r.squid!.divers.get(0)!, { x: SQUID.treasure.x, d: SQUID.treasure.d });
    expect(r.shipCmd('a', 'hook')).toBe('ok');
    r.squid!.divers.get(0)!.d = 0;
    expect(r.shipCmd('a', 'surface')).toBe('ok');
    expect(r.shipCmd('a', 'dinghy', 'ladder')).toBe('ok');
    for (let i = 0; i < 20; i++) {
      expect(r.shipCmd('a', 'winch')).toBe('ok');
      for (let t = 0; t <= DIVE_GEAR.winchMs; t += DT) r.step(DT);
    }
    expect(r.ex.sq()).toBe(SQ.treasure);
  });
});
