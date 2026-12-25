import { BAY, KINGDOM, SITES, TERRITORIES, STORE_RES, JOBS, BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE, SOLID_RADIUS, type Rect } from './kingdom.config';
import { BLOCK2_CHAPTERS, SHIP_CODES, SHIP_NEEDS, SHIPWRIGHT_JOB, YARD, YARD_RECIPES, BLOCK2_REWARDS } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { insideRects, inWater, riverRects, walkRects, boatObstacles, territoryAt } from './kingdom.map';
import { Shipyard, type YardHost } from './kingdom.yard';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const T0 = Date.parse('2030-01-01T00:00:00Z');
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    r.wolves = r.wolves.filter((w) => w.boss);
  }
};
function roomAt(chapter: number, mode: 'solo' | 'coop' = 'coop') {
  const base = new KingdomRoom(7, () => 0.1, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  return r;
}
const put = (r: KingdomRoom, x: number, y: number) => {
  const p = r.players[0];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const bay = TERRITORIES[BAY.territory];

describe('бухта: геометрия', () => {
  it('новая территория дописана в конец, старые острова не тронуты', () => {
    expect(bay.id).toBe(13);
    expect(TERRITORIES).toHaveLength(14);
    expect(bay.chapter).toBe(33);
    expect(bay.spawns).toHaveLength(0);
    // снимок прямоугольников и мостов старых островов
    const fp = TERRITORIES.slice(0, 13).map((t) => [t.id, t.chapter, t.rect.x0, t.rect.y0, t.rect.x1, t.rect.y1, t.bridge ? [t.bridge.rect.x0, t.bridge.rect.y0, t.bridge.rect.x1, t.bridge.rect.y1, t.bridge.axis, t.bridge.from] : 0]);
    expect(JSON.stringify(fp)).toMatchSnapshot();
  });

  it('бухта не пересекается ни с одним островом, ни с водной полосой NAV, и стоит у южного берега домашнего острова', () => {
    for (const t of TERRITORIES.slice(0, 13)) expect(overlap(bay.rect, t.rect)).toBe(false);
    expect(bay.rect.y0).toBeGreaterThan(TERRITORIES[0].rect.y1);
    expect(bay.bridge!.from).toBe(0);
    // мост упирается в оба берега и в сушу ходьбы с обеих сторон
    const b = bay.bridge!.rect;
    expect(b.y0).toBe(TERRITORIES[0].rect.y1);
    expect(b.y1).toBe(bay.rect.y0);
  });

  it('область ходьбы бухты связана с домашним островом через мост и просторна', () => {
    const walk = walkRects(33, false, false, [], true);
    const bx = (b: { x0: number; x1: number }) => (b.x0 + b.x1) / 2;
    const br = bay.bridge!.rect;
    for (const y of [1560, 1650, 1700, 1760, 1800, 1860, 1900]) expect(insideRects(bx(br), y, walk)).toBe(true);
    const w = walk.find((r) => r.x0 === bay.rect.x0 + (bay.inset ?? 0))!;
    expect(w).toBeDefined();
    expect(w.x1 - w.x0).toBeGreaterThanOrEqual(750);
    expect(w.y1 - w.y0).toBeGreaterThanOrEqual(550);
    // до главы 33 бухты нет
    expect(insideRects(-100, 2100, walkRects(32, false, false, [], true))).toBe(false);
  });

  it('все три площадки, площадка посадки и рабочие места лежат на суше и не мешают друг другу', () => {
    const walk = walkRects(33, false, false, [], true).filter((r) => overlap(r, bay.rect));
    const sites = [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE].map((i) => SITES[i]);
    for (const s of sites) {
      expect(s.territory).toBe(13);
      expect(s.chapter).toBe(33);
      expect(territoryAt(s.x, s.y)).toBe(13);
      expect(insideRects(s.x, s.y, walk)).toBe(true);
    }
    for (let i = 0; i < sites.length; i++) {
      for (let j = i + 1; j < sites.length; j++) {
        const d = Math.hypot(sites[i].x - sites[j].x, sites[i].y - sites[j].y);
        expect(d).toBeGreaterThan(SOLID_RADIUS[sites[i].type] + SOLID_RADIUS[sites[j].type] + 40);
      }
    }
    const m = BAY.muster;
    for (const s of sites.filter((x) => x.type !== 'bigpier')) expect(Math.hypot(m.x - s.x, m.y - s.y)).toBeGreaterThan(m.r + SOLID_RADIUS[s.type] - 40);
    expect(insideRects(m.x, m.y, walk)).toBe(true);
    for (const st of BAY.stations) {
      expect(insideRects(st.x, st.y, walk)).toBe(true);
      for (const s of sites) expect(Math.hypot(st.x - s.x, st.y - s.y)).toBeGreaterThan(SOLID_RADIUS[s.type] + 10);
    }
    expect(insideRects(BAY.bunk.x, BAY.bunk.y, walk)).toBe(true);
    // площадка посадки свободна от зданий по всей окружности
    for (const s of sites.filter((x) => x.type !== 'bigpier')) expect(Math.hypot(m.x - s.x, m.y - s.y) - SOLID_RADIUS[s.type]).toBeGreaterThan(m.r * 0.5);
  });

  it('причал: настил от суши в воду, корабль помещается в бассейн', () => {
    const p = BAY.pier;
    const walkWith = walkRects(33, false, false, [], true);
    const walkWithout = walkRects(33, false, false, [], false);
    expect(insideRects(p.x, p.y1 - 10, walkWith)).toBe(true);
    expect(insideRects(p.x, p.y1 - 10, walkWithout)).toBe(false);
    // корень причала в области ходьбы суши
    expect(insideRects(p.x, p.y0 + 5, walkWithout)).toBe(true);
    const bs = BAY.basin;
    expect(bs.x1 - bs.x0).toBeGreaterThanOrEqual(1200);
    expect(bs.y1 - bs.y0).toBeGreaterThanOrEqual(700);
    // бассейн - вода, не пересекается с землёй
    expect(inWater(33, (bs.x0 + bs.x1) / 2, (bs.y0 + bs.y1) / 2)).toBe(true);
    expect(inWater(32, (bs.x0 + bs.x1) / 2, (bs.y0 + bs.y1) / 2)).toBe(false);
    for (const t of TERRITORIES) expect(overlap(bs, t.rect)).toBe(false);
    // лодки обходят большой причал
    expect(boatObstacles(33, false).some((r) => insideRects(p.x, p.y1 - 10, [r]))).toBe(true);
    // разлив не залил сушу бухты
    expect(insideRects(-100, 2100, riverRects(33))).toBe(false);
  });
});

describe('верфь: коды, рецепты, профессия', () => {
  it('коды корабельных материалов уникальны и не пересекаются с другими кодами склада', () => {
    const others = Object.keys(STORE_RES).filter((c) => !(SHIP_CODES as readonly string[]).includes(c));
    for (const c of SHIP_CODES) {
      expect(others).not.toContain(c);
      expect(STORE_RES[c].unlockChapter).toBe(34);
    }
    expect(new Set(Object.keys(STORE_RES)).size).toBe(Object.keys(STORE_RES).length);
    expect(YARD_RECIPES.map((r) => r.code)).toEqual([...SHIP_CODES]);
  });

  it('профессия корабела привязана к верфи', () => {
    expect(JOBS[SHIPWRIGHT_JOB].building).toBe('shipyard');
  });

  it('цели глав 33-34: постройки со склада и материалы на складе верфи', () => {
    const c33 = BLOCK2_CHAPTERS.find((c) => c.id === 33)!;
    const c34 = BLOCK2_CHAPTERS.find((c) => c.id === 34)!;
    expect(c33.goals).toEqual([{ kind: 'build', site: BIGPIER_SITE }, { kind: 'build', site: SHIPYARD_SITE }, { kind: 'build', site: SHIPSTORE_SITE }]);
    expect(c34.goals[0]).toEqual({ kind: 'job', job: SHIPWRIGHT_JOB, need: 2 });
    expect(c34.goals.slice(1)).toEqual(SHIP_CODES.map((code) => ({ kind: 'depot', code, need: SHIP_NEEDS[code] })));
  });
});

/** Верфь без комнаты: хост с общим складом и бригадой. */
function host(over: Partial<YardHost & { store: Record<string, number>; crewW: number; yard: boolean; depot: boolean }> = {}) {
  const h = {
    store: { w: 500, i: 100, l: 100 } as Record<string, number>,
    crewW: 0,
    yard: true,
    depot: true,
    touched: 0,
    ...over,
  };
  const y: YardHost = {
    yardBuilt: () => h.yard,
    depotBuilt: () => h.depot,
    stock: (c) => h.store[c] ?? 0,
    setStock: (c, n) => void (h.store[c] = n),
    crew: () => h.crewW,
    touch: () => void h.touched++,
  };
  return { h, y };
}

describe('верфь: очередь', () => {
  it('заказ списывает сырьё сразу и всё или ничего', () => {
    const { h, y } = host();
    const s = new Shipyard(y);
    expect(s.order(0, 10)).toBe('ok');
    expect(h.store.w).toBe(480);
    expect(s.order(2, 60)).toBe('bad'); // больше партии
    h.store.l = 3;
    expect(s.order(2, 2)).toBe('poor');
    expect(h.store.l).toBe(3);
    expect(s.order(9, 1)).toBe('bad');
    expect(s.order(0, 0)).toBe('bad');
    expect(s.order(0, 1.5)).toBe('bad');
    expect(s.order(0, YARD.maxBatch)).toBe('ok');
    expect(s.order(0, YARD.maxBatch)).toBe('cap');
    expect(s.queued()).toBe(30);
  });

  it('не работает, пока верфь не построена', () => {
    const { y } = host({ yard: false });
    const s = new Shipyard(y);
    expect(s.order(0, 1)).toBe('bad');
    s.queue.push({ r: 0, n: 1 });
    s.step(60_000, 0);
    expect(s.readyTotal()).toBe(0);
  });

  it('партия за время рецепта; бригада ускоряет; готовое переносят корабели на склад', () => {
    const solo = host();
    const a = new Shipyard(solo.y);
    a.order(0, 4); // 4 доски по 3 с
    a.step(2900, 0);
    expect(a.readyTotal()).toBe(0);
    a.step(200, 0);
    expect(a.ready[0]).toBe(1);
    const crew = host({ crewW: 5 }); // два корабеля = вес 5 => x3
    const b = new Shipyard(crew.y);
    expect(b.rate()).toBeCloseTo(3);
    b.order(0, 4);
    b.step(1000, 0);
    expect(b.ready[0] + b.depot[0]).toBe(1); // 3000 мс базы за секунду при x3
    // за минуту всё готово и перенесено на склад
    for (let t = 0; t < 60_000; t += 100) b.step(100, t);
    expect(b.queued()).toBe(0);
    expect(b.depot[0]).toBe(4);
    expect(b.ready[0]).toBe(0);
    // без бригады никто не носит
    for (let t = 0; t < 60_000; t += 100) a.step(100, t);
    expect(a.ready[0]).toBe(4);
    expect(a.depot[0]).toBe(0);
  });

  it('крепления: одна партия даёт четыре', () => {
    const { h, y } = host();
    const s = new Shipyard(y);
    s.order(1, 3);
    expect(h.store.i).toBe(97);
    for (let t = 0; t < 12_100; t += 100) s.step(100, t);
    expect(s.ready[1]).toBe(12);
  });

  it('очередь ждёт, если у верфи нет места', () => {
    const { y } = host({ crewW: 0 });
    const s = new Shipyard(y);
    s.ready[0] = YARD.readyMax;
    s.queue.push({ r: 0, n: 2 });
    s.step(10_000, 0);
    expect(s.p).toBe(0);
    expect(s.queued()).toBe(2);
  });

  it('склад: только корабельные коды, лимит, вывод и расход', () => {
    const { y } = host();
    const s = new Shipyard(y);
    expect(s.store(['w', 'P', 'F'])).toEqual({ res: 'ok', taken: 2 });
    expect(s.store(['w'])).toEqual({ res: 'none', taken: 0 });
    s.depot = [YARD.depotCap - 2, 0, 0, 0];
    expect(s.store(['P', 'P', 'P'])).toMatchObject({ res: 'ok', taken: 2 });
    expect(s.store(['P'])).toEqual({ res: 'cap', taken: 0 });
    expect(s.withdraw('P', 5, 3).items).toHaveLength(3);
    expect(s.withdraw('Z', 1, 3).res).toBe('bad');
    expect(s.spend({ P: 10_000 })).toBe(false);
    s.depot[1] = 1;
    expect(s.spend({ F: 1 })).toBe(true);
    expect(s.depotOf('F')).toBe(0);
    const nb = host({ depot: false });
    expect(new Shipyard(nb.y).store(['P'])).toEqual({ res: 'bad', taken: 0 });
  });

  it('сохранение и мусор в сохранении', () => {
    const { y } = host();
    const s = new Shipyard(y);
    s.order(2, 3);
    s.step(2000, 0);
    s.ready[3] = 2;
    s.depot[1] = 7;
    const saved = JSON.parse(JSON.stringify(s.serialize()));
    const r = Shipyard.restore(y, saved);
    expect(r.queue).toEqual(s.queue);
    expect(r.ready).toEqual(s.ready);
    expect(r.depot).toEqual(s.depot);
    expect(r.p).toBe(2000);
    expect(new Shipyard(y).serialize()).toBeUndefined();
    const junk = Shipyard.restore(y, { q: [99, 5, 0, -4, 'x' as unknown as number], y: [1e9, NaN, -3], d: 'no' as unknown as number[], p: 1e12 });
    expect(junk.queued()).toBe(0);
    expect(junk.ready[0]).toBe(YARD.readyMax);
    expect(junk.ready[1]).toBe(0);
    expect(junk.p).toBe(0);
  });
});

describe('верфь в комнате', () => {
  const give = (r: KingdomRoom, over: Record<string, number>) => Object.assign(r.store, over);

  it('глава 33: бухта открывается, постройки со склада, цена в соло меньше', () => {
    const r = roomAt(33);
    expect((r as unknown as { walk: Rect[] }).walk.some((w) => overlap(w, bay.rect))).toBe(true);
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) {
      const s = SITES[id];
      put(r, s.x, s.y + 30);
      expect(r.use('a', id, 'H')).toBe('poor');
    }
    const cost = (id: number) => r.siteCostNow(id);
    expect(cost(SHIPYARD_SITE)).toEqual([['w', 160], ['s', 100], ['i', 30]]);
    expect(roomAt(33, 'solo').siteCostNow(SHIPYARD_SITE)).toEqual([['w', 96], ['s', 60], ['i', 18]]);
    give(r, { w: 400, s: 300, i: 100 });
    put(r, SITES[BIGPIER_SITE].x, SITES[BIGPIER_SITE].y + 30);
    expect(r.use('a', BIGPIER_SITE, 'H')).toBe('ok');
    // настил причала открыт для ходьбы только после постройки
    expect(insideRects(BAY.pier.x, BAY.pier.y1 - 10, (r as unknown as { walk: Rect[] }).walk)).toBe(true);
    put(r, SITES[SHIPYARD_SITE].x + 100, SITES[SHIPYARD_SITE].y);
    expect(r.use('a', SHIPYARD_SITE, 'H')).toBe('ok');
    put(r, SITES[SHIPSTORE_SITE].x, SITES[SHIPSTORE_SITE].y + 40);
    expect(r.use('a', SHIPSTORE_SITE, 'H')).toBe('ok');
    r.drainSignals();
    run(r, 300);
    expect(r.chapter).toBe(34);
  });

  it('до постройки причала настила нет', () => {
    const r = roomAt(33);
    expect(insideRects(BAY.pier.x, BAY.pier.y1 - 10, (r as unknown as { walk: Rect[] }).walk)).toBe(false);
  });

  it('глава 34: корабелы, заказ у верфи, носка в рюкзаке и склад', () => {
    const r = roomAt(34);
    for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    give(r, { w: 600, i: 100, l: 100 });
    const yard = SITES[SHIPYARD_SITE];
    const depot = SITES[SHIPSTORE_SITE];
    put(r, yard.x + 100, yard.y);
    expect(r.use('a', SHIPYARD_SITE, 'Yo', 0, 5)).toBe('ok');
    expect(r.store.w).toBe(590);
    expect(r.use('a', SHIPYARD_SITE, 'Yo', 0, 7)).toBe('ok');
    put(r, depot.x, depot.y + 100);
    expect(r.use('a', SHIPYARD_SITE, 'Yo', 0, 1)).toBe('far');
    put(r, yard.x + 100, yard.y);
    run(r, 3000 * 12 + 500);
    expect(r.yard.ready[0]).toBe(12);
    expect(r.use('a', SHIPYARD_SITE, 'Yt', 'P', 100)).toBe('ok');
    const carried = r.players[0].carry.filter((c) => c === 'P').length;
    expect(carried).toBe(12);
    // общий склад корабельное не принимает
    (r as unknown as { finishBuild(i: number): void }).finishBuild(1);
    put(r, SITES[1].x, SITES[1].y + 40);
    expect(r.use('a', 1, 'D')).toBe('cap'); // ничего не принято
    expect(r.players[0].carry.filter((c) => c === 'P').length).toBeGreaterThan(0);
    // на складе верфи - принимает
    put(r, depot.x, depot.y + 100);
    expect(r.use('a', SHIPSTORE_SITE, 'Ys')).toBe('ok');
    expect(r.yard.depotOf('P')).toBe(12);
    expect(r.use('a', SHIPSTORE_SITE, 'Yw', 'P', 3)).toBe('ok');
    expect(r.yard.depotOf('P')).toBe(9);
    expect(r.use('a', SHIPSTORE_SITE, 'Yo', 0, 1)).toBe('bad');
    put(r, yard.x + 100, yard.y);
    expect(r.use('a', SHIPYARD_SITE, 'Ys')).toBe('bad');
  });

  it('профессия корабела: места по уровню, нужна построенная верфь, цель главы', () => {
    const r = roomAt(34);
    const build = (id: number) => (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    build(0);
    build(3);
    const adults = (home: number) => r.residents.filter((x) => !x.kid && x.home === home);
    const h0 = SITES[0];
    put(r, h0.x, h0.y + 40);
    expect(r.use('a', 0, 'j', adults(0)[0].id, SHIPWRIGHT_JOB)).toBe('locked'); // верфи нет
    build(SHIPYARD_SITE);
    for (const a of adults(0).slice(0, 2)) expect(r.use('a', 0, 'j', a.id, SHIPWRIGHT_JOB)).toBe('ok');
    put(r, SITES[3].x, SITES[3].y + 40);
    expect(r.use('a', 3, 'j', adults(3)[0].id, SHIPWRIGHT_JOB)).toBe('cap'); // 1 + уровень = 2 места
    expect(r.goalHave({ kind: 'job', job: SHIPWRIGHT_JOB, need: 2 })).toBe(2);
    expect(r.goalNeed({ kind: 'job', job: SHIPWRIGHT_JOB, need: 2 })).toBe(2);
  });

  it('глава 34 завершается сама, когда есть два корабела и материалы; награда объявляется один раз', () => {
    const r = roomAt(34);
    const build = (id: number) => (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
    for (const id of [0, SHIPYARD_SITE, SHIPSTORE_SITE]) build(id);
    put(r, SITES[0].x, SITES[0].y + 40);
    for (const a of r.residents.filter((x) => !x.kid && x.home === 0).slice(0, 2)) expect(r.use('a', 0, 'j', a.id, SHIPWRIGHT_JOB)).toBe('ok');
    SHIP_CODES.forEach((c, i) => (r.yard.depot[i] = SHIP_NEEDS[c]));
    r.yard.depot[3]--;
    r.drainSignals();
    run(r, 300);
    expect(r.chapter).toBe(34);
    // последнюю парусину добавляет сама верфь, без действий игрока
    r.yard.depot[3]++;
    run(r, 300);
    expect(r.chapter).toBe(35);
    run(r, 300);
    expect(r.drainSignals().filter((x) => x.kind === 'chapter')).toEqual([{ kind: 'chapter', chapter: 34 }]);
    expect(BLOCK2_REWARDS[34]).toBe(230);
  });

  it('сохранение комнаты хранит верфь; обычная комната её не пишет', () => {
    const plain = new KingdomRoom(7, () => 0.1, 'coop');
    expect(plain.serialize().yard).toBeUndefined();
    const r = roomAt(34);
    (r as unknown as { finishBuild(i: number): void }).finishBuild(SHIPYARD_SITE);
    give(r, { w: 100 });
    put(r, SITES[SHIPYARD_SITE].x + 100, SITES[SHIPYARD_SITE].y);
    r.use('a', SHIPYARD_SITE, 'Yo', 0, 3);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.yard.q).toEqual([0, 3]);
    const again = KingdomRoom.restore(saved, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(again.yard.queued()).toBe(3);
  });

  it('exView несёт строку верфи с главы 33', () => {
    expect(roomAt(33).exView()?.y).toBeDefined();
    expect(roomAt(31).exView()?.y).toBeUndefined();
  });
});
