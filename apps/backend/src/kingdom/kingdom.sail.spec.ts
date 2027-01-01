import { BAY, SHIPYARD_SITE, SHIPSTORE_SITE, BIGPIER_SITE } from './kingdom.config';
import { SHIP } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { insideRects, shipDeckLocal, deckToWorld } from './kingdom.map';
import { ShipNav, BERTH_X, BERTH_Y, BERTH_H, angDiff, type NavHost } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';

const N = SHIP.nav;
const T0 = Date.parse('2030-01-01T00:00:00Z');

function navHost(over: Partial<NavHost> & { wall?: (x: number, y: number) => boolean } = {}) {
  const log = { touch: 0, bump: 0 };
  const host: NavHost = {
    clear: (x, y) => !(over.wall?.(x, y) ?? false),
    rampEmpty: over.rampEmpty ?? (() => true),
    touch: () => log.touch++,
    bump: () => log.bump++,
  };
  return { host, log };
}
const run = (n: ShipNav, ms: number, dt = 100) => {
  for (let t = 0; t < ms; t += dt) n.step(dt);
};
/** Корабль уже отошёл от причала: трап поднят, якорь поднят. */
function afloat(over: Parameters<typeof navHost>[0] = {}) {
  const { host, log } = navHost(over);
  const n = new ShipNav(host);
  expect(n.setGangway(false)).toBe('ok');
  run(n, N.gwMs + 200);
  expect(n.castOff()).toBe('ok');
  expect(n.sailWant).toBe(false);
  n.sailK = 0;
  return { n, log };
}

describe('ход корабля: швартовка и трап', () => {
  it('после спуска корабль у причала с опущенным трапом, отплыть с трапом нельзя', () => {
    const { host } = navHost();
    const n = new ShipNav(host);
    expect(n.moored && n.gwK === 1 && n.rampOpen()).toBe(true);
    expect(n.castOff()).toBe('ramp');
    expect(n.setAnchor(true)).toBe('bad');
  });

  it('трап поднимается только пустым и опускается только у причала', () => {
    let empty = false;
    const { host } = navHost({ rampEmpty: () => empty });
    const n = new ShipNav(host);
    expect(n.setGangway(false)).toBe('ramp');
    empty = true;
    expect(n.setGangway(false)).toBe('ok');
    run(n, N.gwMs / 2);
    expect(n.rampOpen()).toBe(false);
    expect(n.gwK).toBeGreaterThan(0);
    expect(n.castOff()).toBe('ramp');
    run(n, N.gwMs);
    expect(n.gwK).toBe(0);
    expect(n.castOff()).toBe('ok');
    expect(n.setGangway(true)).toBe('bad');
  });

  it('причаливание: далеко и с якорем - отказ; рядом - плавно до места по рассчитанной траектории, без скачков', () => {
    const { n } = afloat();
    n.x = BERTH_X + 900;
    expect(n.dock()).toBe('far');
    n.x = BERTH_X - 200;
    n.y = BERTH_Y - 40;
    n.h = BERTH_H + 0.9;
    n.v = 20;
    n.setSail(false);
    n.anchorWant = true;
    n.anchorK = 1;
    expect(n.dock()).toBe('anchor');
    n.anchorWant = false;
    n.anchorK = 0;
    expect(n.dock()).toBe('ok');
    expect(n.docking).toBe(true);
    let prev = { x: n.x, y: n.y };
    let maxStep = 0;
    for (let t = 0; t < 40000 && n.docking; t += 100) {
      n.step(100);
      maxStep = Math.max(maxStep, Math.hypot(n.x - prev.x, n.y - prev.y));
      prev = { x: n.x, y: n.y };
    }
    expect(n.moored && !n.docking).toBe(true);
    expect([n.x, n.y, n.h]).toEqual([BERTH_X, BERTH_Y, BERTH_H]);
    // подход идёт плавно: за тик корабль не прыгает (при скорости до 24 ед/с это не больше ~3 ед. за 0,1 с)
    expect(maxStep).toBeLessThan(4);
    expect(n.gwWant).toBe(true);
    run(n, N.gwMs + 100);
    expect(n.rampOpen()).toBe(true);
  });
});

describe('ход корабля: якорь, паруса, повороты', () => {
  it('с опущенным якорем корабль не идёт, даже под парусами; поднял - разгоняется плавно до скорости парусов', () => {
    const { n } = afloat();
    n.anchorWant = true;
    n.anchorK = 1;
    n.setSail(true);
    run(n, N.sailMs + 1000);
    expect(n.v).toBe(0);
    expect([n.x, n.y]).toEqual([BERTH_X, BERTH_Y]);
    expect(n.setAnchor(false)).toBe('ok');
    let prev = 0;
    let maxJump = 0;
    for (let t = 0; t < 12000; t += 100) {
      n.step(100);
      maxJump = Math.max(maxJump, Math.abs(n.v - prev));
      prev = n.v;
    }
    expect(maxJump).toBeLessThanOrEqual(N.accel * 0.1 + 1e-9);
    expect(n.v).toBeCloseTo(N.vMax, 3);
    expect(n.y).toBeGreaterThan(BERTH_Y);
  });

  it('скорость зависит от паруса: наполовину поставлен - медленнее; убрал - сам останавливается без рывка', () => {
    const { n } = afloat();
    n.setSail(false);
    n.sailK = 0;
    n.setSail(true);
    run(n, N.sailMs / 2);
    run(n, 3000);
    expect(n.v).toBeGreaterThan(0);
    expect(n.v).toBeLessThan(N.vMax);
    run(n, N.sailMs);
    n.setSail(false);
    let prev = n.v;
    let worst = 0;
    for (let t = 0; t < 20000 && n.v > 0; t += 100) {
      n.step(100);
      worst = Math.max(worst, prev - n.v);
      prev = n.v;
    }
    expect(n.v).toBe(0);
    expect(worst).toBeLessThanOrEqual(N.brake * 0.1 + 1e-9);
  });

  it('повороты плавные: на месте корабль не вертится, на ходу курс меняется без скачков угловой скорости', () => {
    const { n } = afloat();
    n.setRudder(1);
    run(n, 3000);
    expect(n.h).toBe(BERTH_H);
    n.setRudder(0);
    n.setSail(true);
    run(n, 9000);
    expect(n.v).toBeGreaterThan(40);
    n.setRudder(1);
    let prevW = n.w;
    let worst = 0;
    const h0 = n.h;
    for (let t = 0; t < 6000; t += 100) {
      n.step(100);
      worst = Math.max(worst, Math.abs(n.w - prevW));
      prevW = n.w;
    }
    expect(worst).toBeLessThanOrEqual(N.turnAccel * 0.1 + 1e-9);
    expect(Math.abs(angDiff(n.h, h0))).toBeGreaterThan(1);
    expect(n.w).toBeLessThanOrEqual(N.turnMax + 1e-9);
  });

  it('берег и причал останавливают корпус: скорость гасится, корабль не заходит в стену, стук один', () => {
    const wall = (_x: number, y: number) => y > BERTH_Y + 300;
    const { n, log } = afloat({ wall });
    n.setSail(true);
    run(n, 40000);
    expect(log.bump).toBeGreaterThan(0);
    expect(n.v).toBe(0);
    expect(n.hullClear(n.x, n.y, n.h)).toBe(true);
    const y = n.y;
    run(n, 3000);
    expect(n.y).toBe(y);
  });

  it('упёршись носом в берег, корабль разворачивается и уходит вдоль него (раньше замирал навсегда: поворот зависел от скорости, а ход вперёд был заблокирован)', () => {
    const wallY = BERTH_Y + 360;
    const { n, log } = afloat({ wall: (_x, y) => y > wallY });
    n.sailWant = true;
    n.sailK = 1;
    run(n, 12_000);
    expect(log.bump).toBeGreaterThan(0);
    const stuckY = n.y;
    expect(n.v).toBe(0);
    // вправо от курса (на восток) на полной руле: корабль должен повернуть и тронуться
    for (let i = 0; i < 150; i++) {
      n.setRudder(Math.max(-1, Math.min(1, angDiff(0, n.h) / 0.5)));
      n.step(100);
    }
    expect(Math.abs(angDiff(n.h, 0))).toBeLessThan(0.2);
    expect(n.v).toBeGreaterThan(30);
    expect(n.x).toBeGreaterThan(BERTH_X + 200);
    expect(n.y).toBeLessThanOrEqual(stuckY + 90);
  });

  it('сохранение: у причала возвращается в точку швартовки, на ходу - с курсом и якорем; мусор отбрасывается', () => {
    const { n } = afloat();
    n.setSail(true);
    run(n, 12000);
    const s = n.serialize();
    const { host } = navHost();
    const r = ShipNav.restore(host, JSON.parse(JSON.stringify(s)));
    expect(r.moored).toBe(false);
    expect(Math.round(r.x)).toBe(Math.round(n.x));
    expect(r.v).toBe(0);
    expect(r.sailWant).toBe(true);
    const bad = ShipNav.restore(host, { x: NaN, y: 'x' as unknown as number, h: Infinity, m: 0 });
    expect(Number.isFinite(bad.x) && Number.isFinite(bad.y) && Number.isFinite(bad.h)).toBe(true);
    const wallHost = navHost({ wall: () => true }).host;
    const stuck = ShipNav.restore(wallHost, { x: 0, y: 0, h: 0, m: 0, a: 1 });
    expect(stuck.moored).toBe(true);
    expect([stuck.x, stuck.y]).toEqual([BERTH_X, BERTH_Y]);
    expect(ShipNav.restore(host, undefined).moored).toBe(true);
  });
});

describe('корабль в комнате: штурвал, палуба, синхронность', () => {
  function roomAt() {
    const base = new KingdomRoom(7, () => 0.1, 'coop');
    base.addPlayer('a', 'A', 0);
    base.addPlayer('b', 'B', 1);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 36, mode: 'coop' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.addPlayer('a', 'A', 0);
    r.addPlayer('b', 'B', 1);
    r.setOnline('a', true);
    r.setOnline('b', true);
    r.ship.stage = 9;
    r.ship.launch = 2;
    (r.ship as unknown as { host: { touch(): void } }).host.touch();
    return r;
  }
  const at = (r: KingdomRoom, i: number, v: number, u: number) => {
    const p = r.players[i];
    p.x = SHIP.berth.cx + v;
    p.y = SHIP.berth.y0 + u;
    p.pw = 0;
    p.stunUntil = 0;
    return p;
  };
  const tick = (r: KingdomRoom, n = 1) => {
    for (let i = 0; i < n; i++) r.step(100);
  };
  const cmd = (r: KingdomRoom, uid: string, op: string, arg?: unknown) => r.shipCmd(uid, op, arg);
  /** Подготовка к отплытию: капитан у штурвала, трап поднят. */
  function readyToSail() {
    const r = roomAt();
    at(r, 0, 0, 150);
    at(r, 1, -36, 212);
    expect(cmd(r, 'a', 'helm')).toBe('ok');
    expect(cmd(r, 'a', 'gw', 0)).toBe('ok');
    tick(r, 20);
    return r;
  }

  it('штурвал: к нему подходят, один рулевой, второй свободно ходит; штурвал можно передать', () => {
    const r = roomAt();
    at(r, 0, 0, 150);
    at(r, 1, -36, 212);
    expect(cmd(r, 'b', 'helm')).toBe('far');
    expect(cmd(r, 'a', 'helm')).toBe('ok');
    at(r, 1, 0, 160);
    expect(cmd(r, 'b', 'helm')).toBe('busy');
    expect(cmd(r, 'b', 'anchor')).toBe('bad');
    expect(cmd(r, 'a', 'pass')).toBe('ok');
    expect(r.nav.helm).toBe(-1);
    at(r, 0, -36, 212);
    expect(cmd(r, 'a', 'helm')).toBe('far');
    at(r, 0, 0, 150);
    expect(cmd(r, 'a', 'helm')).toBe('busy');
    expect(cmd(r, 'b', 'helm')).toBe('ok');
    expect(r.nav.helm).toBe(1);
  });

  it('отход: игроки на палубе становятся частью корабля без скачка, корабль уходит и увозит их', () => {
    const r = readyToSail();
    const a = r.players[0];
    const b = r.players[1];
    const before = [a.x, a.y, b.x, b.y];
    expect(r.nav.castOff()).toBe('ok');
    expect(a.deck && b.deck).toBe(true);
    expect([a.x, a.y, b.x, b.y].map(Math.round)).toEqual(before.map(Math.round));
    expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
    const lb = [b.lv, b.lu];
    tick(r, 40);
    expect(r.nav.v).toBeGreaterThan(20);
    expect(Math.hypot(a.x - before[0], a.y - before[1])).toBeGreaterThan(100);
    // координаты в системе корабля не меняются, пока игрок стоит; мир считается от положения корабля
    expect([b.lv, b.lu]).toEqual(lb);
    const rows = r.deckRows();
    expect(rows.length).toBe(2);
  });

  it('второй игрок свободно ходит по палубе во время плавания, не проходит сквозь каюту и мачту и не падает за борт', () => {
    const r = readyToSail();
    r.nav.castOff();
    cmd(r, 'a', 'sail', 1);
    tick(r, 80);
    const b = r.players[1];
    const rects = shipDeckLocal();
    // идём во все стороны, в том числе упираясь в борта и препятствия
    for (const dir of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7, 2.4, -2.4, -0.7]) {
      b.ang = dir;
      b.pw = 1;
      b.inAt = r.time;
      for (let i = 0; i < 40; i++) {
        b.inAt = r.time;
        tick(r);
        expect(insideRects(b.lv, b.lu, rects)).toBe(true);
        const expected = r.players[1];
        expect(Number.isFinite(expected.x + expected.y)).toBe(true);
      }
    }
    b.pw = 0;
    // мир и корабль согласованы
    const [wx, wy] = deckToWorld(r.nav.x, r.nav.y, r.nav.h, b.lv, b.lu);
    expect(Math.hypot(b.x - wx, b.y - wy)).toBeLessThan(1);
  });

  it('швартовка: игроки возвращаются в мир на тех же местах, трап ставится только после остановки', () => {
    const r = readyToSail();
    r.nav.castOff();
    cmd(r, 'a', 'sail', 1);
    tick(r, 30);
    cmd(r, 'a', 'sail', 0);
    tick(r, 400);
    expect(r.nav.v).toBe(0);
    // подводим корабль к причалу вручную (внутри зоны подхода) и швартуемся
    r.nav.x = BERTH_X - 160;
    r.nav.y = BERTH_Y + 10;
    r.nav.h = BERTH_H + 0.1;
    expect(cmd(r, 'a', 'dock')).toBe('ok');
    expect(cmd(r, 'a', 'gw', 1)).toBe('bad');
    tick(r, 600);
    expect(r.nav.moored).toBe(true);
    const a = r.players[0];
    expect(a.deck).toBe(false);
    expect(Math.abs(a.x - (SHIP.berth.cx))).toBeLessThan(80);
    // трап опускается сам, как только корабль встал
    expect(r.nav.gwWant).toBe(true);
    tick(r, 20);
    expect(r.nav.rampOpen()).toBe(true);
  });

  it('трап нельзя поднять с игроком на нём; отплыть с опущенным трапом нельзя', () => {
    const r = roomAt();
    at(r, 0, 0, 150);
    at(r, 1, 0, 160);
    cmd(r, 'a', 'helm');
    const R = SHIP.deck.ramp;
    const b = r.players[1];
    b.x = (R.x0 + R.x1) / 2 - 10;
    b.y = SHIP.berth.y0 + R.u;
    expect(cmd(r, 'a', 'cast')).toBe('ramp');
    expect(cmd(r, 'a', 'gw', 0)).toBe('ramp');
    b.x = SHIP.berth.cx;
    b.y = SHIP.berth.y0 + 250;
    expect(cmd(r, 'a', 'gw', 0)).toBe('ok');
  });

  it('капитан отключился: штурвал свободен, корабль идёт прежним курсом пока кто-то на борту, без людей - убирает паруса', () => {
    const r = readyToSail();
    r.nav.castOff();
    cmd(r, 'a', 'sail', 1);
    tick(r, 50);
    r.setOnline('a', false);
    expect(r.nav.helm).toBe(-1);
    expect(r.nav.sailWant).toBe(true);
    r.setOnline('b', false);
    r.setOnline('b', true);
    r.players[0].online = false;
    r.players[1].online = true;
    tick(r, 5);
    expect(r.nav.sailWant).toBe(true);
    // на борту остался только офлайн-игрок: паруса убираются
    r.players[1].deck = false;
    r.players[1].x = -130;
    r.players[1].y = 2500;
    tick(r, 3);
    expect(r.nav.sailWant).toBe(false);
  });

  it('сохранение: корабль на ходу с игроками на борту переживает перезапуск, у причала - возвращается на место', () => {
    const r = readyToSail();
    r.nav.castOff();
    cmd(r, 'a', 'sail', 1);
    tick(r, 80);
    const b = r.players[1];
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const r2 = KingdomRoom.restore(saved, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(r2.nav.moored).toBe(false);
    expect(Math.round(r2.nav.x)).toBe(Math.round(r.nav.x));
    expect(r2.nav.v).toBe(0);
    const b2 = r2.players[1];
    expect(b2.deck).toBe(true);
    expect([b2.lv, b2.lu].map((x) => Math.round(x * 10))).toEqual([b.lv, b.lu].map((x) => Math.round(x * 10)));
    expect(Math.hypot(b2.x - r2.nav.x, b2.y - r2.nav.y)).toBeLessThan(SHIP.len / 2);
    // у причала
    const r3 = roomAt();
    const s3 = JSON.parse(JSON.stringify(r3.serialize()));
    const r4 = KingdomRoom.restore(s3, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(r4.nav.moored && r4.nav.rampOpen()).toBe(true);
  });

  it('перезапуск посреди поворота: курс и поза сохранены, штурвал свободен, комната живёт дальше; напарник при входе получает то же положение корабля и палубы', () => {
    const r = readyToSail();
    r.nav.castOff();
    cmd(r, 'a', 'sail', 1);
    tick(r, 22);
    for (let i = 0; i < 12; i++) {
      r.setInput('a', r.nav.h - 1.2, 1);
      tick(r);
    }
    expect(Math.abs(r.nav.w)).toBeGreaterThan(0.01);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const r2 = KingdomRoom.restore(saved, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(Math.abs(angDiff(r2.nav.h, r.nav.h))).toBeLessThan(0.01);
    expect(Math.hypot(r2.nav.x - r.nav.x, r2.nav.y - r.nav.y)).toBeLessThan(1);
    expect(r2.nav.helm).toBe(-1);
    r2.setOnline('a', false);
    r2.setOnline('b', true);
    tick(r2, 30);
    expect(Number.isFinite(r2.nav.x) && Number.isFinite(r2.nav.h)).toBe(true);
    const w = r2.welcome('b') as { ex: { sh: unknown[] }; dk: number[][] };
    const row = (w.ex.sh as number[]).slice(-10);
    expect(row.length).toBe(10);
    expect(Math.abs(row[0] - r2.nav.x)).toBeLessThan(1.01);
    // палубные игроки: в welcome те же локальные координаты, что у сервера
    for (const [slot, v10, u10] of w.dk) {
      const p = r2.players[slot];
      expect(p.deck).toBe(true);
      expect(Math.abs(v10 - Math.round(p.lv * 10))).toBeLessThanOrEqual(1);
      expect(Math.abs(u10 - Math.round(p.lu * 10))).toBeLessThanOrEqual(1);
    }
  });

  it('вёсла слушаются джойстика: тянешь вперёд - гребут, назад - задний ход, отпустил - стоп', () => {
    const base = new KingdomRoom(3, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 36, mode: 'solo' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    r.ship.stage = 9;
    r.ship.launch = 2;
    (r.ship as unknown as { host: { touch(): void } }).host.touch();
    const p = r.players[0];
    p.x = SHIP.berth.cx;
    p.y = SHIP.berth.y0 + 150;
    expect(r.shipCmd('a', 'helm')).toBe('ok');
    expect(r.shipCmd('a', 'gw', 0)).toBe('ok');
    tick(r, 20);
    expect(r.nav.castOff()).toBe('ok');
    r.nav.sailK = 0;
    const pull = (ang: number, pw: number, n: number) => {
      // клиент шлёт ввод постоянно, пока тянут (иначе сервер сочтёт его зависшим)
      for (let i = 0; i < n; i += 1) {
        r.setInput('a', ang, pw);
        tick(r, 1);
      }
    };
    pull(r.nav.h, 1, 20);
    expect(r.nav.thrust).toBe(1);
    expect(r.nav.v).toBeGreaterThan(0);
    pull(r.nav.h, 0, 1);
    expect(r.nav.thrust).toBe(0);
    pull(r.nav.h + Math.PI, 1, 80);
    expect(r.nav.thrust).toBe(-1);
    expect(r.nav.v).toBeLessThan(0);
  });

  it('одиночный режим: тот же корабль, один игрок у штурвала', () => {
    const base = new KingdomRoom(3, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 36, mode: 'solo' }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    r.ship.stage = 9;
    r.ship.launch = 2;
    (r.ship as unknown as { host: { touch(): void } }).host.touch();
    const p = r.players[0];
    p.x = SHIP.berth.cx;
    p.y = SHIP.berth.y0 + 150;
    expect(r.shipCmd('a', 'helm')).toBe('ok');
    expect(r.shipCmd('a', 'pass')).toBe('none');
    expect(r.shipCmd('a', 'gw', 0)).toBe('ok');
    tick(r, 20);
    expect(r.nav.castOff()).toBe('ok');
    expect(r.shipCmd('a', 'sail', 1)).toBe('ok');
    tick(r, 60);
    expect(r.nav.y).toBeGreaterThan(BERTH_Y + 20);
  });

  it('BAY: геометрия причала и корабля согласована с зоной швартовки', () => {
    expect(Math.abs(BERTH_X - SHIP.berth.cx)).toBe(0);
    expect(BERTH_Y).toBe(SHIP.berth.y0 + SHIP.len / 2);
    expect(BAY.pier.x - BAY.pier.half).toBeGreaterThan(SHIP.berth.cx + SHIP.beam / 2);
  });
});
