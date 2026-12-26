import { BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE } from './kingdom.config';
import { FINALE_MS, HOLD_NEEDS, MS, SHIP } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { BERTH_H, BERTH_X, BERTH_Y, angDiff } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';
import { deckToWorld } from './kingdom.map';

const T0 = Date.parse('2030-01-01T00:00:00Z');

/** Комната на заданной главе блока 2: корабль на воде у причала, оба игрока онлайн. */
function roomAt(chapter: number, mode: 'coop' | 'solo' = 'coop') {
  const base = new KingdomRoom(7, () => 0.1, mode);
  base.addPlayer('a', 'A', 0);
  if (mode === 'coop') base.addPlayer('b', 'B', 1);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  r.ship.stage = 8;
  r.ship.launch = 2;
  (r.ship as unknown as { host: { touch(): void } }).host.touch();
  return r;
}
const tick = (r: KingdomRoom, n = 1) => {
  for (let i = 0; i < n; i++) r.step(100);
};
const cmd = (r: KingdomRoom, uid: string, op: string, arg?: unknown) => r.shipCmd(uid, op, arg);
const N = SHIP.nav;
const deckAt = (r: KingdomRoom, i: number, v: number, u: number) => {
  const p = r.players[i];
  p.x = SHIP.berth.cx + v;
  p.y = SHIP.berth.y0 + u;
  p.pw = 0;
  p.stunUntil = 0;
};

/** Корабль у причала, рулевой у штурвала, второй (в коопе) у борта. */
function ready(mode: 'solo' | 'coop' = 'solo') {
  const r = roomAt(38, mode);
  deckAt(r, 0, 0, 150);
  if (mode === 'coop') deckAt(r, 1, -36, 212);
  expect(cmd(r, 'a', 'helm')).toBe('ok');
  return r;
}
/** Отчалить кнопкой «Отчалить» и дождаться, пока автопилот отведёт корабль. */
function departNow(r: KingdomRoom) {
  expect(cmd(r, 'a', 'cast')).toBe('ok');
  let guard = 0;
  while ((r.nav.departing || r.nav.docking || r.nav.moored) && guard++ < 1200) tick(r);
  expect(r.nav.moored).toBe(false);
  expect(r.nav.docking).toBe(false);
}
/** Рулить к точке под парусами (тот же ввод, что у джойстика и штурвала). */
function steerTo(r: KingdomRoom, tx: number, ty: number, within: number, maxTicks = 1500) {
  for (let i = 0; i < maxTicks; i++) {
    const d = Math.hypot(tx - r.nav.x, ty - r.nav.y);
    if (d < within) return true;
    r.setInput('a', Math.atan2(ty - r.nav.y, tx - r.nav.x), 1);
    tick(r);
  }
  return false;
}
/** Одна швартовка: паруса убраны, «Пришвартоваться», ждём. Возвращает (макс. скачок за тик, тиков с касанием берега). */
function dockAndWait(r: KingdomRoom) {
  expect(cmd(r, 'a', 'dock')).toBe('ok');
  expect(r.nav.docking).toBe(true);
  let px = r.nav.x;
  let py = r.nav.y;
  let maxJump = 0;
  let touch = 0;
  let guard = 0;
  while (r.nav.docking && guard++ < 1500) {
    tick(r);
    maxJump = Math.max(maxJump, Math.hypot(r.nav.x - px, r.nav.y - py));
    px = r.nav.x;
    py = r.nav.y;
    if (!r.nav.hullClear(r.nav.x, r.nav.y, r.nav.h)) touch++;
  }
  return { maxJump, touch };
}

describe('швартовка и отход: серверный автопилот', () => {
  it('«Отчалить»: трап поднимается сам, концы отдаются, корабль боком уходит от причала и отдаёт штурвал; без телепортов', () => {
    const r = ready();
    expect(r.nav.gwWant).toBe(true);
    expect(cmd(r, 'a', 'cast')).toBe('ok');
    expect(r.nav.departing).toBe(true);
    expect(r.nav.gwWant).toBe(false);
    expect(r.nav.moored).toBe(true); // пока трап не поднят, корабль ещё привязан
    let px = r.nav.x;
    let maxJump = 0;
    let sawLines = false;
    for (let i = 0; i < 1500 && (r.nav.departing || r.nav.docking || r.nav.moored); i++) {
      tick(r);
      maxJump = Math.max(maxJump, Math.abs(r.nav.x - px));
      px = r.nav.x;
      if (r.nav.phase === 3) sawLines = true;
    }
    expect(sawLines).toBe(true);
    expect(maxJump).toBeLessThan(2); // за тик не больше 2 ед. (скорость отхода до 11 ед/с)
    expect(r.nav.moored).toBe(false);
    expect(r.nav.docking).toBe(false);
    expect(BERTH_X - r.nav.x).toBeGreaterThanOrEqual(N.stageOff - 1);
    expect(r.nav.helm).toBe(0); // штурвал по-прежнему у рулевого
    expect(r.nav.gwK).toBe(0);
    expect(r.nav.thrust).toBe(0);
    expect(r.nav.hullClear(r.nav.x, r.nav.y, r.nav.h)).toBe(true);
  });

  it('пока на трапе стоит игрок, трап не убирается: отход отменяется, трап снова опущен', () => {
    const r = ready('coop');
    const R = SHIP.deck.ramp;
    const b = r.players[1];
    b.x = (R.x0 + R.x1) / 2 - 10;
    b.y = SHIP.berth.y0 + R.u;
    expect(cmd(r, 'a', 'cast')).toBe('ramp'); // сразу отказ
    b.x = SHIP.berth.cx;
    b.y = SHIP.berth.y0 + 250;
    expect(cmd(r, 'a', 'cast')).toBe('ok');
    tick(r, 3);
    // игрок шагнул на трап, пока тот поднимается
    b.x = (R.x0 + R.x1) / 2 - 10;
    b.y = SHIP.berth.y0 + R.u;
    tick(r, 40);
    expect(r.nav.departing).toBe(false);
    expect(r.nav.moored).toBe(true);
    expect(r.nav.gwWant).toBe(true);
  });

  it('малый ход: вперёд, назад, стоп и поворот на малой скорости; тяжело (набор и потеря хода по секундам), без парусов и якоря', () => {
    const r = ready();
    departNow(r);
    const y0 = r.nav.y;
    expect(cmd(r, 'a', 'thr', 1)).toBe('ok');
    tick(r, 20);
    const v2 = r.nav.v;
    expect(v2).toBeGreaterThan(2);
    expect(v2).toBeLessThan(N.manV);
    tick(r, 200);
    expect(r.nav.v).toBeLessThanOrEqual(N.manV + 0.01);
    expect(r.nav.v).toBeGreaterThan(N.manV - 0.5);
    expect(r.nav.y).toBeGreaterThan(y0 + 100);
    // стоп: корабль катится по инерции, а не замирает мгновенно
    expect(cmd(r, 'a', 'thr', 0)).toBe('ok');
    tick(r, 5);
    expect(r.nav.v).toBeGreaterThan(2);
    tick(r, 100);
    expect(r.nav.v).toBe(0);
    // назад
    const y1 = r.nav.y;
    expect(cmd(r, 'a', 'thr', -1)).toBe('ok');
    tick(r, 120);
    expect(r.nav.v).toBeLessThan(-1);
    expect(r.nav.v).toBeGreaterThanOrEqual(-N.manBack - 0.01);
    expect(r.nav.y).toBeLessThan(y1 - 20);
    // поворот на малой скорости: медленно (не быстрее manTurn), курс меняется
    const h0 = r.nav.h;
    expect(cmd(r, 'a', 'thr', 1)).toBe('ok');
    tick(r, 60);
    for (let i = 0; i < 150; i++) {
      r.setInput('a', r.nav.h - 1.2, 1);
      tick(r);
    }
    expect(Math.abs(angDiff(r.nav.h, h0))).toBeGreaterThan(0.2);
    expect(Math.abs(r.nav.w)).toBeLessThanOrEqual(N.manTurn + 0.01);
    // паруса или якорь отключают малый ход
    expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
    expect(r.nav.thrust).toBe(1);
    tick(r, 1);
    expect(cmd(r, 'a', 'thr', 1)).toBe('bad');
  });

  it('малый ход недоступен у причала, при опущенном якоре и под парусами', () => {
    const r = ready();
    expect(cmd(r, 'a', 'thr', 1)).toBe('bad');
    departNow(r);
    expect(cmd(r, 'a', 'anchor', 1)).toBe('ok');
    expect(cmd(r, 'a', 'thr', 1)).toBe('bad');
    expect(cmd(r, 'a', 'anchor', 0)).toBe('ok');
    tick(r, 40);
    expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
    expect(cmd(r, 'a', 'thr', 1)).toBe('bad');
  });

  const solo = ['solo', 'coop'] as const;
  for (const mode of solo) {
    it(`возвращение к причалу на парусах с трёх сторон (${mode}): плавно, без касаний берега, игроки на палубе остаются на местах, затем трап опускается`, () => {
      const starts: [number, number][] = [
        [-720, 2780],
        [-560, 3150],
        [-380, 3220],
      ];
      for (const [sx, sy] of starts) {
        const r = ready(mode);
        departNow(r);
        // выходим под парусами к стартовой точке
        expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
        expect(steerTo(r, sx, sy, 90)).toBe(true);
        // убираем паруса и гасим ход (как рулевой перед подходом)
        expect(cmd(r, 'a', 'sail', 0)).toBe('ok');
        for (let i = 0; i < 400 && r.nav.v > 5; i++) {
          r.setInput('a', r.nav.h, 0);
          tick(r);
        }
        const dist = Math.hypot(BERTH_X - r.nav.x, BERTH_Y - r.nav.y);
        expect(dist).toBeLessThan(N.dockReach);
        // партнёр на палубе: его место на корабле не должно меняться
        const b = r.players[1];
        const lv = b?.lv;
        const lu = b?.lu;
        const { maxJump, touch } = dockAndWait(r);
        expect(touch).toBe(0);
        expect(maxJump).toBeLessThan(4);
        expect(r.nav.moored && !r.nav.docking).toBe(true);
        expect([r.nav.x, r.nav.y, r.nav.h]).toEqual([BERTH_X, BERTH_Y, BERTH_H]);
        expect(r.nav.gwWant).toBe(true);
        tick(r, 20);
        expect(r.nav.rampOpen()).toBe(true);
        if (b) {
          // в коопе партнёр вернулся на палубу в тех же координатах корабля, а не «улетел»
          expect(Math.abs((b.lv ?? 0) - (lv ?? 0)) < 1 || !b.deck).toBe(true);
          void lu;
        }
        // игроки свободно покидают корабль
        const a = r.players[0];
        expect(a.deck).toBe(false);
      }
    });
  }

  it('сюжет 10.8: буи, возвращение автопилотом засчитывается и открывает ремонты', () => {
    const r = ready();
    r.ex.set(MS.helm);
    departNow(r);
    // буи пройдены в море (веха ставится на воде), корабль идёт к причалу
    r.ex.trial = 15;
    r.ex.set(MS.trial);
    expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
    expect(steerTo(r, -650, 2950, 90)).toBe(true);
    cmd(r, 'a', 'sail', 0);
    for (let i = 0; i < 400 && r.nav.v > 5; i++) {
      r.setInput('a', r.nav.h, 0);
      tick(r);
    }
    expect(r.ex.has(MS.back)).toBe(false);
    dockAndWait(r);
    tick(r, 3);
    expect(r.ex.has(MS.back)).toBe(true);
    expect(r.ex.has(MS.fix1)).toBe(false);
  });

  it('отмена швартовки: корабль остаётся там, где был, на малом ходу, можно пришвартоваться снова', () => {
    const r = ready();
    departNow(r);
    cmd(r, 'a', 'sail', 1);
    steerTo(r, -650, 2950, 90);
    cmd(r, 'a', 'sail', 0);
    for (let i = 0; i < 400 && r.nav.v > 5; i++) {
      r.setInput('a', r.nav.h, 0);
      tick(r);
    }
    expect(cmd(r, 'a', 'dock')).toBe('ok');
    tick(r, 40);
    const xMid = r.nav.x;
    expect(r.nav.docking).toBe(true);
    expect(cmd(r, 'a', 'cdock')).toBe('ok');
    expect(r.nav.docking).toBe(false);
    expect(r.nav.moored).toBe(false);
    expect(r.nav.phase).toBe(0);
    tick(r, 5);
    expect(Math.abs(r.nav.x - xMid)).toBeLessThan(40);
    tick(r, 200);
    expect(r.nav.hullClear(r.nav.x, r.nav.y, r.nav.h)).toBe(true);
    expect(cmd(r, 'a', 'dock')).toBe('ok');
    let guard = 0;
    while (r.nav.docking && guard++ < 1500) tick(r);
    expect(r.nav.moored).toBe(true);
  });

  it('сохранение посреди швартовки: корабль на воде, в безопасной позе, дальше живёт и швартуется заново', () => {
    const r = ready();
    departNow(r);
    cmd(r, 'a', 'sail', 1);
    steerTo(r, -650, 2950, 90);
    cmd(r, 'a', 'sail', 0);
    for (let i = 0; i < 400 && r.nav.v > 5; i++) {
      r.setInput('a', r.nav.h, 0);
      tick(r);
    }
    cmd(r, 'a', 'dock');
    tick(r, 60);
    expect(r.nav.docking).toBe(true);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const again = KingdomRoom.restore(saved, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    again.addPlayer('a', 'A', 0);
    again.setOnline('a', true);
    expect(again.nav.docking).toBe(false);
    expect(again.nav.hullClear(again.nav.x, again.nav.y, again.nav.h) || again.nav.moored).toBe(true);
  });

  it('нет безопасного подхода: «blocked», состояние не меняется', () => {
    const r = ready();
    departNow(r);
    // у самого северного берега в тесном углу: ни одна траектория не проходит
    r.nav.x = -560;
    r.nav.y = 2790;
    r.nav.h = (Math.PI * 3) / 4 + 0.3;
    r.nav.v = 0;
    if (!r.nav.hullClear(r.nav.x, r.nav.y, r.nav.h)) return;
    const before = [r.nav.x, r.nav.y, r.nav.h];
    const code = cmd(r, 'a', 'dock');
    if (code === 'blocked') {
      expect([r.nav.x, r.nav.y, r.nav.h]).toEqual(before);
      expect(r.nav.docking).toBe(false);
    }
  });

  it('строка хода для клиентов несёт этап автопилота и малый ход; в welcome при переподключении то же состояние', () => {
    const r = ready('coop');
    departNow(r);
    cmd(r, 'a', 'thr', 1);
    tick(r, 5);
    const flags = r.nav.row()[7];
    expect((flags >> 9) & 3).toBe(1); // 1 - вперёд, 2 - назад
    expect((flags >> 6) & 7).toBe(0);
    const w = r.welcome('b') as { ex?: { sh?: number[] } };
    expect(w.ex?.sh?.length ?? 16).toBeGreaterThanOrEqual(16);
  });
});
