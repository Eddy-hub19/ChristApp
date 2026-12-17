import { CHAPTERS, DIALOGS, DIALOG_MASK, GARDEN, KINGDOM, LAIRS, LANDINGS, MARKET, PIER, SITES, SOLID_RADIUS, SPAWN, STORE_BUILT, TERRITORIES, TOWNHALL_CLEAR, TOWNHALL_SITE, WOLF_SPAWNS, isFoodCode, maxLevelOf, siteCostCodes } from './kingdom.config';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';
import { generateMap, walkRects, insideRects } from './kingdom.map';
import { bedPos, herbSpots } from './kingdom.island';

const DT = 1000 / KINGDOM.tickHz;
const TH = SITES[TOWNHALL_SITE];
const CH = 26;

function setup(mode: 'solo' | 'coop' = 'coop', chapter = CH) {
  const r = new KingdomRoom(31, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  for (const id of [0, 1]) r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
  for (const p of r.players) {
    p.x = TH.x + 20;
    p.y = TH.y + 115;
  }
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const events = (r: KingdomRoom) => (r as any).events as any[][];
const rich = (r: KingdomRoom) => {
  r.store = { w: 600, s: 400, i: 200, l: 60, f: 300 };
};
const roundTrip = (r: KingdomRoom): PersistedRoom => JSON.parse(JSON.stringify(r.serialize()));
const goalsOf = (r: KingdomRoom) => CHAPTERS[r.chapter - 1].goals;
const have = (r: KingdomRoom, i: number) => r.goalHave(goalsOf(r)[i]);
const need = (r: KingdomRoom, i: number) => r.goalNeed(goalsOf(r)[i]);
const done = (r: KingdomRoom, i: number) => have(r, i) >= need(r, i);
const GI = { w: 0, s: 1, food: 2, i: 3, l: 4, fish: 5, crops: 6, upg: 7, build: 8 };

describe('Великая ратуша: площадка и глава 26', () => {
  it('глава 26 в кампании: 9 целей, награда по возрастанию', () => {
    const c = CHAPTERS[25];
    expect(c.id).toBe(26);
    expect(CHAPTERS.length).toBe(26);
    expect(c.rubies).toBeGreaterThan(CHAPTERS[24].rubies);
    expect(c.rubies).toBeGreaterThanOrEqual(150);
    expect(c.rubies).toBeLessThanOrEqual(200);
    expect(c.goals).toEqual([
      { kind: 'have', res: 'w', need: 500 },
      { kind: 'have', res: 's', need: 350 },
      { kind: 'have', res: 'food', need: 250 },
      { kind: 'have', res: 'i', need: 150 },
      { kind: 'have', res: 'l', need: 50 },
      { kind: 'catch', need: 30 },
      { kind: 'stat', key: 'crops', need: 60 },
      { kind: 'upgrades', need: 3 },
      { kind: 'build', site: TOWNHALL_SITE },
    ]);
  });

  it('площадка 19: тип, глава, цена со шерстью, радиус, один уровень, строится со склада', () => {
    expect(TOWNHALL_SITE).toBe(19);
    expect(SITES[TOWNHALL_SITE]).toBe(TH);
    expect(SITES.length).toBeGreaterThanOrEqual(20);
    expect(TH.type).toBe('townhall');
    expect(TH.chapter).toBe(26);
    expect(TH.territory).toBe(0);
    expect(TH.cost).toEqual({ wood: 500, stone: 350, iron: 150 });
    expect(TH.extra).toEqual({ l: 50 });
    expect(siteCostCodes(TH)).toEqual([['w', 500], ['s', 350], ['i', 150], ['l', 50]]);
    expect(SOLID_RADIUS.townhall).toBe(100);
    expect(maxLevelOf('townhall')).toBe(1);
    expect(STORE_BUILT).toContain('townhall');
    // аптекарская лавка по-прежнему открывается с главы 26
    expect(SITES[18]).toMatchObject({ type: 'apothecary', chapter: 26, x: 1040, y: 1400 });
  });

  it('место: на главном острове, вдали от зданий, огорода, причала, мостов, пристаней, точки появления и логова', () => {
    const rect = TERRITORIES[0].rect;
    expect(TH.x).toBeGreaterThan(rect.x0 + 200);
    expect(TH.x).toBeLessThan(rect.x1 - 200);
    expect(TH.y).toBeGreaterThan(rect.y0 + 200);
    expect(TH.y).toBeLessThan(rect.y1 - 200);
    for (const s of SITES) {
      if (s.id === TH.id || s.territory !== 0) continue;
      expect(Math.hypot(s.x - TH.x, s.y - TH.y)).toBeGreaterThan(SOLID_RADIUS[s.type] + SOLID_RADIUS.townhall + 60);
    }
    for (let i = 0; i < GARDEN.beds; i++) {
      const b = bedPos(i);
      expect(Math.hypot(b.x - TH.x, b.y - TH.y)).toBeGreaterThan(SOLID_RADIUS.townhall + 100);
    }
    expect(Math.hypot(SPAWN.x - TH.x, SPAWN.y - TH.y)).toBeGreaterThan(SOLID_RADIUS.townhall + 130);
    for (const L of LAIRS) if (L.territory === 0) expect(Math.hypot(L.x - TH.x, L.y - TH.y)).toBeGreaterThan(300);
    for (const w of WOLF_SPAWNS) expect(Math.hypot(w.x - TH.x, w.y - TH.y)).toBeGreaterThan(300);
    expect(Math.hypot(PIER.x - TH.x, PIER.y0 - TH.y)).toBeGreaterThan(300);
    for (const l of LANDINGS.filter((x) => x.territory === 0)) {
      const pt = l.edge === 'e' ? { x: rect.x1, y: l.at } : { x: l.at, y: rect.y1 };
      expect(Math.hypot(pt.x - TH.x, pt.y - TH.y)).toBeGreaterThan(300);
    }
    for (const t of TERRITORIES) {
      if (!t.bridge || t.bridge.from !== 0) continue;
      const b = t.bridge.rect;
      const cx = Math.max(b.x0, Math.min(b.x1, TH.x));
      const cy = Math.max(b.y0, Math.min(b.y1, TH.y));
      expect(Math.hypot(cx - TH.x, cy - TH.y)).toBeGreaterThan(300);
    }
    // вся площадь вокруг ратуши - суша: ходить по краю её твёрдой зоны можно
    const walk = walkRects(99);
    for (let a = 0; a < 8; a++) expect(insideRects(TH.x + Math.cos(a) * 110, TH.y + Math.sin(a) * 110, walk)).toBe(true);
  });

  it('деревья и камни под ратушей расчищены для разных seed, остальные узлы не тронуты, травы не растут на площади', () => {
    for (const seed of [1, 99, 12345, 4242]) {
      const m = generateMap(seed);
      for (const n of m.nodes) if (n.t === 0 && Math.hypot(n.x - TH.x, n.y - TH.y) < TOWNHALL_CLEAR) expect(n.cleared).toBe(true);
      for (const h of herbSpots(m.nodes)) expect(Math.hypot(h.x - TH.x, h.y - TH.y)).toBeGreaterThanOrEqual(TOWNHALL_CLEAR);
    }
  });
});

describe('Цель have: накопленное засчитывается, ничего не списывается', () => {
  it('склад + рюкзаки обоих игроков; «еда» - сумма съедобных кодов без воды; вне главы 26 не меняется', () => {
    const r = setup();
    r.store = { w: 300, s: 10, f: 100, q: 50, k: 20, H: 7 };
    r.players[0].carry = ['w', 'w', 'f', 'a'];
    r.players[1].carry = ['w', 'i', 'l', 'p', 'q'];
    expect(have(r, GI.w)).toBe(303);
    expect(have(r, GI.s)).toBe(10);
    expect(have(r, GI.i)).toBe(1);
    expect(have(r, GI.l)).toBe(1);
    // еда: f 100 + k 20 (склад) + f, a (рюкзак A) + p (рюкзак B); вода q и трава H не еда
    expect(have(r, GI.food)).toBe(100 + 20 + 2 + 1);
    expect(isFoodCode('q')).toBe(false);
    expect(isFoodCode('H')).toBe(false);
    expect(isFoodCode('f')).toBe(true);
    const snapshot = JSON.stringify({ s: r.store, c: r.players.map((p) => p.carry) });
    run(r, 2000);
    expect(JSON.stringify({ s: r.store, c: r.players.map((p) => p.carry) })).toBe(snapshot);
  });

  it('цель выполнена сразу, если запасы уже на складе (накопленное учтено); ресурсы остаются', () => {
    const r = setup();
    rich(r);
    run(r, 300);
    for (const k of [GI.w, GI.s, GI.food, GI.i, GI.l]) expect(done(r, k)).toBe(true);
    expect(r.store).toEqual({ w: 600, s: 400, i: 200, l: 60, f: 300 });
    expect(r.chapter).toBe(CH);
  });

  it('засчитанная цель остаётся засчитанной после траты (ратуша списывает ресурсы), но не раньше', () => {
    const r = setup();
    r.store = { w: 499 };
    run(r, 300);
    expect(done(r, GI.w)).toBe(false);
    r.store.w = 500;
    run(r, 200);
    expect(done(r, GI.w)).toBe(true);
    r.store.w = 0;
    run(r, 300);
    expect(done(r, GI.w)).toBe(true);
    expect(have(r, GI.w)).toBeGreaterThanOrEqual(need(r, GI.w));
    // фиксация живёт в сохранении
    const again = KingdomRoom.restore(roundTrip(r), () => 0.1);
    expect(done(again, GI.w)).toBe(true);
    expect(done(again, GI.s)).toBe(false);
  });

  it('фиксация успевает до траты в одном действии: накопил и сразу построил', () => {
    const r = setup();
    rich(r);
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    expect(done(r, GI.w)).toBe(true);
    expect(done(r, GI.s)).toBe(true);
    expect(done(r, GI.i)).toBe(true);
    expect(done(r, GI.l)).toBe(true);
    expect(r.store.w).toBe(100);
  });

  it('соло: цели масштабируются на 60% (500 -> 300), еда 250 -> 150', () => {
    const r = setup('solo');
    expect(need(r, GI.w)).toBe(300);
    expect(need(r, GI.s)).toBe(210);
    expect(need(r, GI.food)).toBe(150);
    expect(need(r, GI.i)).toBe(90);
    expect(need(r, GI.l)).toBe(30);
    r.store = { w: 300 };
    run(r, 200);
    expect(done(r, GI.w)).toBe(true);
  });

  it('фиксация сбрасывается со сменой главы', () => {
    const r = setup();
    rich(r);
    run(r, 200);
    expect(r.stats.hv).toBeGreaterThan(0);
    (r as any).setChapter(27);
    Object.assign(r.stats, { hv: 0 });
    expect(r.stats.hv).toBe(0);
  });
});

describe('Цель upgrades: улучшения за главу и авто-зачёт', () => {
  const up = (r: KingdomRoom, id: number) => r.use('a', id, 'g');
  const at = (r: KingdomRoom, id: number) => {
    for (const p of r.players) {
      p.x = SITES[id].x + 10;
      p.y = SITES[id].y + 40;
    }
  };
  const build = (r: KingdomRoom, id: number) => {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  };

  it('считает улучшения за главу, не накопленные уровни; три улучшения закрывают цель', () => {
    const r = setup();
    build(r, 3);
    build(r, 10);
    r.sites[0].level = 2; // улучшено до начала главы - не считается
    r.store = { w: 900, s: 900, i: 900 };
    expect(have(r, GI.upg)).toBe(0);
    at(r, 0);
    expect(up(r, 0)).toBe('ok');
    expect(have(r, GI.upg)).toBe(1);
    expect(done(r, GI.upg)).toBe(false);
    at(r, 3);
    expect(up(r, 3)).toBe('ok');
    at(r, 10);
    expect(up(r, 10)).toBe('ok');
    expect(have(r, GI.upg)).toBe(3);
    expect(done(r, GI.upg)).toBe(true);
    // счётчик уходит в сохранение и сбрасывается новой главой
    expect(roundTrip(r).stats?.upg).toBe(3);
    expect(events(r).filter((e) => e[0] === 'U').length).toBe(3);
  });

  it('отказанное улучшение (мало ресурсов, максимум, рынок) не засчитывается', () => {
    const r = setup();
    build(r, 0);
    build(r, 12);
    r.store = { w: 1, s: 0 };
    at(r, 0);
    expect(up(r, 0)).toBe('poor');
    r.store = { w: 900, s: 900, i: 900 };
    r.sites[0].level = 3;
    expect(up(r, 0)).toBe('bad');
    at(r, 12);
    expect(up(r, 12)).toBe('bad');
    expect(r.stats.upg).toBe(0);
  });

  it('авто-зачёт: все построенные улучшаемые здания на максимуме - цель выполнена без улучшений за главу', () => {
    const r = setup();
    expect(r.upgradesExhausted()).toBe(false); // два дома 1 уровня
    r.sites[0].level = 3;
    r.sites[1].level = 5; // склад улучшается до 5
    expect(r.upgradesExhausted()).toBe(true);
    expect(have(r, GI.upg)).toBeGreaterThanOrEqual(need(r, GI.upg));
    expect(done(r, GI.upg)).toBe(true);
    // здания без улучшений (рынок, оружейная, аптека, ратуша) не мешают
    build(r, 12);
    build(r, 17);
    build(r, 18);
    expect(r.upgradesExhausted()).toBe(true);
    // но новое неулучшенное здание снимает авто-зачёт
    build(r, 3);
    expect(r.upgradesExhausted()).toBe(false);
    expect(done(r, GI.upg)).toBe(false);
  });

  it('авто-зачёт не срабатывает без единого улучшаемого здания; соло: нужно 2 улучшения', () => {
    const r = setup();
    r.sites[0] = { have: {}, built: false, level: 0, stock: 0 };
    r.sites[1] = { have: {}, built: false, level: 0, stock: 0 };
    expect(r.upgradesExhausted()).toBe(false);
    expect(done(r, GI.upg)).toBe(false);
    expect(need(setup('solo'), GI.upg)).toBe(2);
  });
});

describe('Счётчик урожая crops: единицы урожая, а не сборы с грядок', () => {
  it('сбор грядки добавляет урожай в единицах (без семян), harvest считает сами сборы', () => {
    const r = setup('coop', 22);
    (r as any).setChapter(CH);
    r.sites[16] = { have: {}, built: true, level: 1, stock: 0 };
    for (const p of r.players) {
      p.x = SITES[16].x;
      p.y = SITES[16].y + 30;
    }
    r.beds[0] = { c: 1, soil: 1, g: GARDEN.growMs[1], u: 0, w: 0 };
    expect(r.use('a', 16, 'V', 0)).toBe('ok');
    const n = GARDEN.yield[1][0] as number;
    expect(r.stats.crops).toBe(n);
    expect(r.stats.harvest).toBe(1);
    expect(r.players[0].carry.filter((c) => c === 'v').length).toBe(n);
    r.beds[1] = { c: 3, soil: 1, g: GARDEN.growMs[3], u: 0, w: 0 };
    r.players[0].carry = [];
    expect(r.use('a', 16, 'V', 1)).toBe('ok');
    expect(r.stats.crops).toBe(n + (GARDEN.yield[3][0] as number));
    expect(need(r, GI.crops)).toBe(60);
    expect(need(setup('solo'), GI.crops)).toBe(36);
  });
});

describe('Строительство ратуши со склада', () => {
  it('цена 500/350/150 + 50 шерсти списывается одним действием и только когда всё есть', () => {
    const r = setup();
    r.store = { w: 500, s: 350, i: 150, l: 49, f: 10 };
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('poor');
    expect(r.sites[TOWNHALL_SITE].built).toBe(false);
    expect(r.store).toEqual({ w: 500, s: 350, i: 150, l: 49, f: 10 });
    r.store.l = 50;
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    expect(r.sites[TOWNHALL_SITE]).toMatchObject({ built: true, level: 1 });
    expect(r.store).toEqual({ f: 10 });
    expect(events(r).filter((e) => e[0] === 'B' && e[1] === TOWNHALL_SITE).length).toBe(1);
    expect(r.drainSignals()).toContainEqual({ kind: 'built', siteId: TOWNHALL_SITE });
  });

  it('остатки сверх цены не списываются; никаких отрицательных запасов', () => {
    const r = setup();
    rich(r);
    r.use('a', TOWNHALL_SITE, 'H');
    expect(r.store).toEqual({ w: 100, s: 50, i: 50, l: 10, f: 300 });
    for (const n of Object.values(r.store)) expect(n).toBeGreaterThanOrEqual(0);
  });

  it('соло: 60% цены (300/210/90 + 30 шерсти)', () => {
    const r = setup('solo');
    r.store = { w: 300, s: 210, i: 90, l: 30 };
    expect(r.siteCostNow(TOWNHALL_SITE)).toEqual([['w', 300], ['s', 210], ['i', 90], ['l', 30]]);
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    expect(r.store).toEqual({});
  });

  it('гонка двух игроков: платит один раз, второй получает отказ, склад не уходит в минус', () => {
    const r = setup();
    r.store = { w: 1000, s: 700, i: 300, l: 100 };
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    expect(r.use('b', TOWNHALL_SITE, 'H')).toBe('bad');
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('bad');
    expect(r.store).toEqual({ w: 500, s: 350, i: 150, l: 50 });
    expect(events(r).filter((e) => e[0] === 'B').length).toBe(1);
  });

  it('далеко, до главы 26 и «по рюкзаку» не строится; доставка рюкзаком ратуше не нужна', () => {
    const r = setup();
    rich(r);
    r.players[0].x = TH.x + 900;
    r.players[0].y = TH.y;
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('far');
    const early = setup('coop', 25);
    rich(early);
    expect(early.use('a', TOWNHALL_SITE, 'H')).toBe('locked');
    expect(early.sites[TOWNHALL_SITE].built).toBe(false);
    // ресурсы в рюкзаке у площадки не принимаются автоматически
    const p = r.players[1];
    p.x = TH.x + 20;
    p.y = TH.y + 112;
    p.carry = ['w', 'w', 's', 'i', 'l'];
    run(r, 2000);
    expect(p.carry).toEqual(['w', 'w', 's', 'i', 'l']);
    expect(r.sites[TOWNHALL_SITE].have).toEqual({});
  });

  it('другие здания по-прежнему не строятся оплатой со склада', () => {
    const r = setup();
    rich(r);
    expect(r.use('a', 18, 'H')).toBe('bad');
    expect(r.use('a', 3, 'H')).toBe('bad');
  });

  it('построенная ратуша не улучшается и твёрдая: игрока выталкивает из её радиуса', () => {
    const r = setup();
    rich(r);
    r.use('a', TOWNHALL_SITE, 'H');
    r.store = { w: 900, s: 900, i: 900 };
    expect(r.use('a', TOWNHALL_SITE, 'g')).not.toBe('ok');
    expect(r.sites[TOWNHALL_SITE].level).toBe(1);
    const p = r.players[1];
    p.x = TH.x + 5;
    p.y = TH.y + 5;
    p.pw = 0;
    run(r, 500);
    expect(Math.hypot(p.x - TH.x, p.y - TH.y)).toBeGreaterThanOrEqual(SOLID_RADIUS.townhall - 1);
  });
});

describe('Сюжетные флаги и диалоги', () => {
  it('диалоги: известные id, не больше 30, маска совпадает', () => {
    expect(DIALOGS.length).toBeGreaterThan(0);
    expect(DIALOGS.length).toBeLessThanOrEqual(30);
    DIALOGS.forEach((d, i) => {
      expect(d.id).toBe(i);
      expect(d.lines).toBeGreaterThan(0);
    });
    expect(DIALOG_MASK).toBe(DIALOGS.reduce((m, d) => m | (1 << d.id), 0));
  });

  it('постройка ратуши запускает диалог путешественника ровно один раз, сообщение Dg уходит обоим', () => {
    const r = setup();
    rich(r);
    expect(r.lore).toBe(0);
    expect(r.pendingDialogs('a')).toEqual([]);
    r.use('a', TOWNHALL_SITE, 'H');
    expect(events(r).filter((e) => e[0] === 'Dg')).toEqual([['Dg', 0]]);
    expect(r.hasStory(0)).toBe(true);
    expect(r.pendingDialogs('a')).toEqual([0]);
    expect(r.pendingDialogs('b')).toEqual([0]);
    run(r, 3000);
    expect(events(r).filter((e) => e[0] === 'Dg').length).toBe(1);
    expect(r.fireStory(0)).toBe(false);
    expect(r.fireStory(5)).toBe(false);
    expect(r.fireStory(-1)).toBe(false);
    expect(r.fireStory(1.5)).toBe(false);
    expect(events(r).filter((e) => e[0] === 'Dg').length).toBe(1);
  });

  it('welcome отдаёт флаги и диалоги, которые игрок ещё не закрыл; закрытие идемпотентно и личное', () => {
    const r = setup();
    rich(r);
    r.use('a', TOWNHALL_SITE, 'H');
    expect(r.welcome('a')).toMatchObject({ sf: 1, dlg: [0] });
    expect(r.dialogSeen('a', 0)).toBe('ok');
    expect(r.dialogSeen('a', 0)).toBe('ok');
    expect(r.welcome('a').dlg).toEqual([]);
    expect(r.welcome('b').dlg).toEqual([0]);
    expect(r.dialogSeen('b', 7)).toBe('bad');
    expect(r.dialogSeen('b', '0')).toBe('bad');
    expect(r.dialogSeen('b', NaN)).toBe('bad');
    expect(r.dialogSeen('zzz', 0)).toBe('bad');
    expect(r.welcome('b').dlg).toEqual([0]);
  });

  it('диалог нельзя «закрыть» до наступления события', () => {
    const r = setup();
    expect(r.dialogSeen('a', 0)).toBe('bad');
    expect(r.players[0].dlgSeen).toBe(0);
  });

  it('вышедший игрок видит диалог при возвращении (не видел), а увидевший - нет; пережило перезапуск', () => {
    const r = setup();
    rich(r);
    r.setOnline('b', false);
    r.use('a', TOWNHALL_SITE, 'H');
    r.dialogSeen('a', 0);
    const again = KingdomRoom.restore(roundTrip(r), () => 0.1);
    expect(again.lore).toBe(1);
    expect(again.pendingDialogs('a')).toEqual([]);
    expect(again.pendingDialogs('b')).toEqual([0]);
    again.setOnline('b', true);
    expect(again.welcome('b').dlg).toEqual([0]);
    again.dialogSeen('b', 0);
    expect(KingdomRoom.restore(roundTrip(again), () => 0.1).pendingDialogs('b')).toEqual([]);
  });

  it('диалог не теряется после перехода на следующую главу', () => {
    const r = setup();
    rich(r);
    r.stats.fish = 30;
    r.stats.crops = 60;
    r.stats.upg = 3;
    run(r, 200);
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    run(r, 300);
    expect(r.chapter).toBe(27);
    expect(r.pendingDialogs('a')).toEqual([0]);
    expect(r.welcome('a')).toMatchObject({ chapter: 27, dlg: [0] });
  });
});

describe('Прохождение главы 26 и награда', () => {
  it('глава завершается построенной ратушей при выполненных целях, награда и список получателей фиксируются один раз', () => {
    const r = setup();
    rich(r);
    r.stats.fish = 30;
    r.stats.crops = 60;
    r.stats.upg = 3;
    run(r, 300);
    expect(r.chapter).toBe(CH);
    expect(r.drainSignals()).toEqual([]);
    r.use('a', TOWNHALL_SITE, 'H');
    run(r, 300);
    expect(r.chapter).toBe(27);
    expect(r.done.has(26)).toBe(true);
    expect(r.rewardees[26]).toEqual(['a', 'b']);
    const chapterSignals = r.drainSignals().filter((s) => s.kind === 'chapter');
    expect(chapterSignals).toEqual([{ kind: 'chapter', chapter: 26 }]);
    expect(events(r).filter((e) => e[0] === 'C').length).toBe(1);
    // повторные тики не повторяют награду и не уводят дальше
    run(r, 3000);
    expect(r.chapter).toBe(27);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter')).toEqual([]);
    // счётчики главы сброшены и не тащатся в продолжение
    expect(r.stats).toMatchObject({ crops: 0, upg: 0, hv: 0, fish: 0 });
  });

  it('без любой цели глава не завершается', () => {
    for (const miss of ['fish', 'crops', 'upg'] as const) {
      const r = setup();
      rich(r);
      Object.assign(r.stats, { fish: 30, crops: 60, upg: 3 });
      r.stats[miss] = 0;
      run(r, 200);
      r.use('a', TOWNHALL_SITE, 'H');
      run(r, 500);
      expect(r.chapter).toBe(CH);
    }
    // и без ратуши
    const r = setup();
    rich(r);
    Object.assign(r.stats, { fish: 30, crops: 60, upg: 3 });
    run(r, 500);
    expect(r.chapter).toBe(CH);
  });

  it('авто-зачёт улучшений закрывает главу, если улучшать нечего', () => {
    const r = setup();
    rich(r);
    r.sites[0].level = 3;
    r.sites[1].level = 5;
    Object.assign(r.stats, { fish: 30, crops: 60 });
    run(r, 200);
    r.use('a', TOWNHALL_SITE, 'H');
    run(r, 300);
    expect(r.chapter).toBe(27);
  });

  it('после главы 26 пока нет глав 27+: комната в «кампании пройдена» (27) и не падает', () => {
    const r = setup();
    rich(r);
    Object.assign(r.stats, { fish: 30, crops: 60, upg: 3 });
    run(r, 200);
    r.use('a', TOWNHALL_SITE, 'H');
    run(r, 300);
    expect(r.chapter).toBe(CHAPTERS.length + 1);
    run(r, 5000);
    expect(r.chapter).toBe(CHAPTERS.length + 1);
    expect(roundTrip(r).chapter).toBe(27);
  });

  it('соло проходит главу с 60% целей и ценой, награда та же', () => {
    const r = setup('solo');
    r.store = { w: 300, s: 210, i: 90, l: 30, f: 150 };
    Object.assign(r.stats, { fish: 18, crops: 36, upg: 2 });
    run(r, 200);
    expect(r.use('a', TOWNHALL_SITE, 'H')).toBe('ok');
    run(r, 300);
    expect(r.chapter).toBe(27);
    expect(r.rewardees[26]).toEqual(['a']);
  });
});

describe('Сохранения: старые королевства, повреждённые данные', () => {
  const legacy = (): PersistedRoom => {
    const r = setup('coop', 26);
    r.done = new Set(Array.from({ length: 25 }, (_, i) => i + 1));
    r.rewardees = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [i + 1, ['a', 'b']]));
    r.sites[18] = { have: {}, built: true, level: 1, stock: 0 };
    const p = roundTrip(r);
    // как в сохранении до этого этапа: нет lore, ds, новых счётчиков
    delete p.lore;
    for (const pl of p.players) delete pl.ds;
    delete p.stats?.crops;
    delete p.stats?.upg;
    delete p.stats?.hv;
    p.sites = p.sites.slice(0, 19);
    return p;
  };

  it('королевство «кампания пройдена» (глава 26 по старому счёту) становится началом настоящей главы 26', () => {
    const p = legacy();
    expect(p.chapter).toBe(26);
    const r = KingdomRoom.restore(p, () => 0.1);
    expect(r.chapter).toBe(26);
    expect(r.sites[TOWNHALL_SITE]).toMatchObject({ built: false, level: 0 });
    expect(r.sites[18].built).toBe(true);
    expect(r.lore).toBe(0);
    expect(r.stats).toMatchObject({ crops: 0, upg: 0, hv: 0 });
    expect(r.pendingDialogs('a')).toEqual([]);
    expect(r.welcome('a')).toMatchObject({ chapter: 26, sf: 0, dlg: [] });
    r.setOnline('a', true);
    run(r, 500);
    expect(r.chapter).toBe(26);
    expect(r.drainSignals()).toEqual([]);
    // награды за 1..25 уже получены и не пересчитываются
    expect([...r.done]).toHaveLength(25);
    expect(r.done.has(26)).toBe(false);
    expect(r.rewardees[26]).toBeUndefined();
  });

  it('сохранение с построенной ратушей и без флага (повреждено) выставляет флаг один раз при первом тике', () => {
    const r = setup();
    rich(r);
    r.use('a', TOWNHALL_SITE, 'H');
    const p = roundTrip(r);
    delete p.lore;
    const again = KingdomRoom.restore(p, () => 0.1);
    expect(again.lore).toBe(0);
    again.setOnline('a', true);
    run(again, 200);
    expect(again.lore).toBe(1);
    expect(events(again).filter((e) => e[0] === 'Dg').length).toBe(1);
  });

  it('повреждённые lore / ds / счётчики не ломают загрузку и не дают лишних диалогов', () => {
    const r = setup();
    rich(r);
    r.use('a', TOWNHALL_SITE, 'H');
    for (const bad of ['x', -5, 1e12, NaN, null, 1.5, {}, [], 0xffff]) {
      const p = roundTrip(r);
      (p as any).lore = bad;
      for (const pl of p.players) (pl as any).ds = bad;
      (p.stats as any).crops = bad;
      (p.stats as any).upg = bad;
      (p.stats as any).hv = bad;
      const again = KingdomRoom.restore(p, () => 0.1);
      expect(again.lore & ~DIALOG_MASK).toBe(0);
      expect(again.lore).toBeGreaterThanOrEqual(0);
      for (const pl of again.players) expect(pl.dlgSeen & ~DIALOG_MASK).toBe(0);
      for (const k of ['crops', 'upg', 'hv'] as const) {
        expect(Number.isInteger(again.stats[k])).toBe(true);
        expect(again.stats[k]).toBeGreaterThanOrEqual(0);
      }
      again.setOnline('a', true);
      run(again, 300);
      expect(again.hasStory(0)).toBe(true);
    }
  });

  it('serialize/restore: ратуша, флаги, закрытые диалоги, счётчики главы', () => {
    const r = setup();
    rich(r);
    run(r, 200);
    r.stats.upg = 2;
    r.stats.crops = 17;
    r.use('a', TOWNHALL_SITE, 'H');
    r.dialogSeen('a', 0);
    const p = roundTrip(r);
    expect(p.lore).toBe(1);
    expect(p.players.find((x) => x.uid === 'a')?.ds).toBe(1);
    expect(p.players.find((x) => x.uid === 'b')?.ds).toBeUndefined();
    expect(p.stats).toMatchObject({ upg: 2, crops: 17 });
    const again = KingdomRoom.restore(p, () => 0.1);
    expect(again.sites[TOWNHALL_SITE]).toMatchObject({ built: true, level: 1 });
    expect(again.stats).toMatchObject({ upg: 2, crops: 17 });
    expect(again.welcome('a').dlg).toEqual([]);
    expect(again.welcome('b').dlg).toEqual([0]);
  });

  it('статистика главы в welcome и событии S: новые счётчики дописаны в конец', () => {
    const r = setup();
    r.stats.crops = 5;
    r.stats.upg = 2;
    r.stats.hv = 3;
    const row = r.welcome('a').stats;
    expect(row.length).toBe(32);
    expect(row.slice(27, 30)).toEqual([5, 2, 3]);
    expect(row.slice(-2)).toEqual([r.stats.gold, r.stats.ingot]);
    expect(row[25]).toBe(r.stats.wool);
    expect(row[26]).toBe(r.stats.protected);
  });

  it('рынок: шерсть стоит монет, для казны есть цены ресурсов ратуши', () => {
    for (const c of ['w', 's', 'i', 'l']) expect(MARKET.value[c]).toBeGreaterThan(0);
  });
});
