import { DEFAULT_PRICES } from './economy/economy';
import { BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE } from './kingdom.config';
import { FINALE_MS, HOLD_NEEDS, MS, SHIP } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { BERTH_X, BERTH_Y } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';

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
  r.ship.stage = 9;
  r.ship.launch = 2;
  (r.ship as unknown as { host: { touch(): void } }).host.touch();
  return r;
}
const tick = (r: KingdomRoom, n = 1) => {
  for (let i = 0; i < n; i++) r.step(100);
};
const cmd = (r: KingdomRoom, uid: string, op: string, arg?: unknown) => r.shipCmd(uid, op, arg);
const ex = (r: KingdomRoom, uid: string, op: string, arg?: unknown) => r.exAct(uid, op, arg);
const at = (r: KingdomRoom, i: number, v: number, u: number) => {
  const p = r.players[i];
  p.x = SHIP.berth.cx + v;
  p.y = SHIP.berth.y0 + u;
  p.pw = 0;
  p.stunUntil = 0;
};
const stock = (r: KingdomRoom, c: Record<string, number>) => {
  for (const [k, v] of Object.entries(c)) (r as unknown as { setStore(c: string, n: number): void }).setStore(k, v);
};
const FULL_STOCK = { f: 200, q: 100, Y: 10, w: 200, i: 50 };

/**
 * Маршруты рулевого: `-` руль влево, `+` вправо, `0` прямо; каждый знак - 0,8 с. Рассчитаны перебором по настоящей модели хода
 * (корпус 460 ед. в тесной бухте, руль работает только на ходу), поэтому доказывают, что буи, швартовка и ворота достижимы.
 */
const ROUTE = {
  /** Четыре буя по порядку TRIAL.buoys. */
  buoys: ['---0-0--0+++++++++-+-00000-', '0+00+-0', '++++-++', '+-++-0-'],
  /** От последнего буя к причалу: приходит в 100 ед. от места швартовки носом к югу. */
  dock: '0+--00000+++++++-++-00000000+++-++++++++',
  /** От причала к воротам горизонта. */
  gate: '-----00000+++++++-++-00000000000+-',
};
/** Идёт по маршруту, повторяя ввод рулевого каждый тик. */
function play(r: KingdomRoom, route: string) {
  r.nav.sailK = 1;
  for (const c of route) {
    for (let k = 0; k < 8; k++) {
      r.setInput('a', r.nav.h + (c === '-' ? -1.2 : c === '+' ? 1.2 : 0), c === '0' ? 0 : 1);
      tick(r);
    }
  }
}
/** Отплыть: оба на палубе, трап поднят, помощник у борта, рулевой у штурвала. */
function castOff(r: KingdomRoom) {
  at(r, 0, 0, 150);
  if (r.players[1]) at(r, 1, -36, 212);
  expect(cmd(r, 'a', 'helm')).toBe('ok');
  expect(cmd(r, 'a', 'gw', 0)).toBe('ok');
  tick(r, 20);
  // маршруты ниже рассчитаны от места швартовки: берём низкоуровневый отход без автопилота (автопилот проверяют kingdom.dock.spec и kingdom.sail.spec)
  expect(r.nav.castOff()).toBe('ok');
  expect(cmd(r, 'a', 'sail', 1)).toBe('ok');
}
/** После маршрута к причалу: паруса убраны, корабль гасит ход, швартовка. */
function dockBack(r: KingdomRoom) {
  expect(Math.hypot(r.nav.x - BERTH_X, r.nav.y - BERTH_Y)).toBeLessThan(260);
  // паруса убирают заранее (за 4 с до причала): здесь считаем их уже убранными
  cmd(r, 'a', 'sail', 0);
  r.nav.sailK = 0;
  for (let i = 0; i < 200 && r.nav.v > 30; i++) {
    r.setInput('a', r.nav.h, 0);
    tick(r);
  }
  expect(cmd(r, 'a', 'dock')).toBe('ok');
  // автопилот идёт сам; ждём, пока корабль встанет у причала
  for (let i = 0; i < 900 && !r.nav.moored; i++) tick(r);
}

describe('10.7 Запасы для путешествия: трюм', () => {
  it('загрузка берёт со склада еду, воду, лекарства, ремнабор; без запасов - отказ; цели главы выполняются и глава идёт дальше', () => {
    const r = roomAt(37);
    at(r, 0, 0, 150);
    expect(ex(r, 'a', 'load')).toBe('poor');
    expect(r.chapter).toBe(37);
    stock(r, { f: 30, q: 20 });
    expect(ex(r, 'a', 'load')).toBe('ok');
    expect(ex(r, 'a', 'load')).toBe('poor');
    expect(r.chapter).toBe(37);
    expect(r.ex.holdOf('f')).toBe(30);
    expect(r.ex.holdOf('q')).toBe(20);
    stock(r, { ...FULL_STOCK, f: 100 });
    expect(ex(r, 'a', 'load')).toBe('ok');
    expect([r.ex.holdOf('f'), r.ex.holdOf('q'), r.ex.holdOf('m'), r.ex.holdOf('k')]).toEqual([HOLD_NEEDS.f, HOLD_NEEDS.q, 6, HOLD_NEEDS.k]);
    tick(r, 3);
    expect(r.chapter).toBe(38);
    // со склада убавилось ровно взятое
    expect(r.store['q']).toBe(80);
    expect(r.store['w']).toBe(200 - HOLD_NEEDS.k * 4);
  });

  it('грузить можно только у корабля', () => {
    const r = roomAt(37);
    stock(r, FULL_STOCK);
    r.players[0].x = 1000;
    r.players[0].y = 500;
    expect(ex(r, 'a', 'load')).toBe('far');
    expect(roomAt(36).exAct('a', 'load')).toBe('locked');
  });

  it('одиночная игра: нужное количество уменьшается (scaled)', () => {
    const r = roomAt(37, 'solo');
    at(r, 0, 0, 150);
    stock(r, FULL_STOCK);
    expect(ex(r, 'a', 'load')).toBe('ok');
    expect(r.ex.holdOf('f')).toBeLessThan(HOLD_NEEDS.f);
    tick(r, 3);
    expect(r.chapter).toBe(38);
  });

  it('трюм переживает перезапуск сервера', () => {
    const r = roomAt(37);
    at(r, 0, 0, 150);
    stock(r, { f: 100, q: 10 });
    ex(r, 'a', 'load');
    const r2 = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(r2.ex.holdOf('f')).toBe(HOLD_NEEDS.f);
    expect(r2.ex.holdOf('q')).toBe(10);
  });
});

describe('10.8 Первое плавание', () => {
  it('штурвал, четыре буя, возвращение, два ремонта; затем глава 39', () => {
    const r = roomAt(38);
    r.ex.hold[3] = 4;
    castOff(r);
    expect(r.ex.has(MS.helm)).toBe(true);
    ROUTE.buoys.forEach((leg, i) => {
      play(r, leg);
      expect(r.ex.trial & (1 << i)).not.toBe(0);
    });
    expect(r.ex.has(MS.trial)).toBe(true);
    expect(r.chapter).toBe(38);
    // до швартовки ремонт недоступен
    expect(ex(r, 'a', 'fix')).toBe('locked');
    play(r, ROUTE.dock);
    dockBack(r);
    tick(r, 50);
    expect(r.nav.moored).toBe(true);
    expect(r.ex.has(MS.back)).toBe(true);
    expect(ex(r, 'a', 'fix')).toBe('ok');
    expect(r.ex.has(MS.fix1)).toBe(true);
    expect(r.ex.has(MS.fix2)).toBe(false);
    expect(ex(r, 'a', 'fix')).toBe('ok');
    tick(r, 3);
    expect(r.ex.holdOf('k')).toBe(2);
    expect(r.chapter).toBe(39);
  });

  it('без ремнабора ремонт отказывает и ничего не ломается', () => {
    const r = roomAt(38);
    r.ex.ms |= (1 << MS.helm) | (1 << MS.trial) | (1 << MS.back);
    at(r, 0, 0, 150);
    expect(ex(r, 'a', 'fix')).toBe('poor');
    expect(r.ex.has(MS.fix1)).toBe(false);
  });
});

describe('10.9 Последний вечер дома', () => {
  it('без утверждённого курса вечер прощания недоступен', () => {
    const r = roomAt(39);
    r.ex.hold = [HOLD_NEEDS.f, HOLD_NEEDS.q, 6, 2];
    at(r, 0, 0, 150);
    expect(ex(r, 'a', 'ready')).toBe('locked');
  });

  function evening() {
    const r = roomAt(39);
    r.ex.hold = [HOLD_NEEDS.f, HOLD_NEEDS.q, 6, 2];
    for (const m of [MS.studied, MS.mentions, MS.site, MS.plan]) r.ex.set(m);
    at(r, 0, 0, 150);
    at(r, 1, -36, 212);
    return r;
  }

  it('вечер начинается, когда готовы все, кто в игре; один готовый ждёт второго', () => {
    const r = evening();
    expect(ex(r, 'a', 'ready')).toBe('ok');
    expect(r.ex.has(MS.farewell)).toBe(false);
    expect(r.hasStory(14)).toBe(false);
    expect(r.ex.view().r).toEqual([0]);
    expect(r.ex.view().rn).toBe(2);
    expect(ex(r, 'b', 'ready')).toBe('ok');
    expect(r.ex.has(MS.farewell)).toBe(true);
    expect(r.hasStory(14)).toBe(true);
    tick(r, 3);
    expect(r.chapter).toBe(40);
  });

  it('если второй вышел, первый начинает вечер один; вышедший не держит остальных', () => {
    const r = evening();
    ex(r, 'a', 'ready');
    r.setOnline('b', false);
    expect(ex(r, 'a', 'ready')).toBe('ok');
    expect(r.ex.has(MS.farewell)).toBe(true);
  });

  it('готовность снимается, когда игрок вышел; без припасов в трюме вечер недоступен', () => {
    const r = evening();
    ex(r, 'a', 'ready');
    r.setOnline('a', false);
    r.setOnline('a', true);
    expect(r.ex.view().r).toEqual([]);
    r.ex.hold[1] = 3;
    expect(ex(r, 'b', 'ready')).toBe('poor');
  });
});

describe('10.10 За горизонтом', () => {
  function toGate() {
    const r = roomAt(40);
    r.ex.ms |= (1 << MS.helm) | (1 << MS.trial) | (1 << MS.back) | (1 << MS.fix1) | (1 << MS.fix2) | (1 << MS.farewell);
    castOff(r);
    return r;
  }

  it('ворота горизонта запускают сцену: управление заблокировано, по окончании корабль у причала, веха, диалог, награда, глава 41', () => {
    const r = toGate();
    play(r, ROUTE.gate);
    tick(r, 2);
    expect(r.ex.finaleOn()).toBe(true);
    expect(r.ex.view().fn).toBeGreaterThanOrEqual(0);
    expect(r.nav.helm).toBe(-1);
    expect(cmd(r, 'a', 'helm')).toBe('locked');
    expect(cmd(r, 'a', 'sail', 0)).toBe('locked');
    while ((r.ex.view().fn ?? 0) < FINALE_MS - 300) tick(r);
    expect(r.ex.has(MS.voyage)).toBe(false);
    expect(r.chapter).toBe(40);
    tick(r, 5);
    expect(r.ex.finaleOn()).toBe(false);
    expect(r.ex.has(MS.voyage)).toBe(true);
    expect(r.nav.moored).toBe(true);
    expect([Math.round(r.nav.x), Math.round(r.nav.y)]).toEqual([Math.round(BERTH_X), Math.round(BERTH_Y)]);
    expect(r.hasStory(15)).toBe(true);
    expect(r.players.every((p) => !p.deck)).toBe(true);
    expect(r.chapter).toBe(41);
    expect(r.rewardees[40]).toEqual(['a', 'b']);
    // после финала корабль остаётся в игре: на палубе ходят, трап поднимается, можно отплыть
    at(r, 0, 0, 150);
    expect(cmd(r, 'a', 'helm')).toBe('ok');
    expect(cmd(r, 'a', 'gw', 0)).toBe('ok');
    tick(r, 20);
    expect(cmd(r, 'a', 'cast')).toBe('ok');
  });

  it('перезапуск во время сцены: сцена начинается заново, по её окончании всё завершается один раз', () => {
    const r = toGate();
    play(r, ROUTE.gate);
    tick(r, 40);
    expect(r.ex.finaleOn()).toBe(true);
    const r2 = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(r2.ex.finaleOn()).toBe(true);
    expect(r2.ex.view().fn).toBe(0);
    r2.addPlayer('a', 'A', 0);
    r2.setOnline('a', true);
    tick(r2, Math.ceil(FINALE_MS / 100) + 5);
    expect(r2.ex.has(MS.voyage)).toBe(true);
    expect(r2.chapter).toBe(41);
    expect(r2.nav.moored).toBe(true);
  });

  it('ворота без вечера прощания не срабатывают', () => {
    const r = roomAt(40);
    r.ex.ms &= ~(1 << MS.farewell);
    castOff(r);
    play(r, ROUTE.gate);
    expect(r.ex.finaleOn()).toBe(false);
  });

  it('блок 2 заканчивается главой 40, награда за неё - из экономики', () => {
    const b2 = PRODUCTION_CAMPAIGN.blocks[1];
    expect(b2.last).toBe(40);
    expect(DEFAULT_PRICES.get('reward:40')).toBe(40);
    expect(SHIP.nav.helm.u).toBeGreaterThan(0);
  });
});
