import { CHAPTERS, KINGDOM, MARKET, POP, SITES, STORAGE_CAP, TERRITORIES, marketGet, scaled } from './kingdom.config';
import { generateMap } from './kingdom.map';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
const built = (r: KingdomRoom, id: number, level = 1) => {
  r.sites[id] = { have: {}, built: true, level, stock: 0 };
  (r as any).syncHomes();
};
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const nearSite = (r: KingdomRoom, uid: string, id: number) => put(r, uid, SITES[id].x, SITES[id].y + 60);
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 7) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.clockBase = 12 * 30_000; // полдень: рынок открыт
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  setCh(r, chapter);
  return r;
}
const run = (r: KingdomRoom, ms: number, calm = true) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    if (calm) r.wolves = [];
  }
};
const events = (r: KingdomRoom) => r.snapshot()?.e ?? [];
const fruitNode = (r: KingdomRoom, kind: 'apple' | 'pear' | 'berry') => r.map.nodes.findIndex((n) => n.kind === kind);

describe('глава 7: плоды', () => {
  it('на фруктовом острове есть яблони, груши и кусты, все в территории 4 и дописаны после старых узлов', () => {
    const m = generateMap(4242);
    for (const k of ['apple', 'pear', 'berry']) {
      const idx = m.nodes.map((n, i) => (n.kind === k ? i : -1)).filter((i) => i >= 0);
      expect(idx.length).toBeGreaterThan(5);
      expect(idx.every((i) => m.nodes[i].t === 4 && i >= 121)).toBe(true);
    }
    expect(TERRITORIES[4].chapter).toBe(7);
  });

  it('подход собирает плоды без инструментов, дерево не пропадает, урожай возвращается по метке времени', () => {
    const r = setup();
    const i = fruitNode(r, 'apple');
    const n = r.map.nodes[i];
    put(r, 'a', n.x, n.y + 30);
    run(r, 2000);
    const p = r.players[0];
    expect(p.carry.filter((c) => c === 'a').length).toBe(KINGDOM.node.appleRes);
    expect(r.res[i]).toBe(0);
    expect(r.regenAt[i]).toBeGreaterThan(0);
    expect(r.stats.a).toBe(KINGDOM.node.appleRes);
    // сохранили посреди ожидания: остаток таймера переживает restore
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.res[i]).toBe(0);
    expect(back.regenAt[i]).toBeGreaterThan(0);
    put(r, 'a', 100, 100);
    run(r, KINGDOM.node.appleRegenMs + 500);
    expect(r.res[i]).toBe(KINGDOM.node.appleRes);
  });

  it('ягоды и груши дают свои коды; рюкзак ограничивает сбор', () => {
    const r = setup();
    const p = r.players[0];
    const b = r.map.nodes[fruitNode(r, 'berry')];
    put(r, 'a', b.x, b.y + 30);
    p.carry = Array(r.capacity() - 1).fill('w');
    run(r, 3000);
    expect(p.carry).toHaveLength(r.capacity());
    expect(p.carry.filter((c) => c === 'b')).toHaveLength(1);
  });

  it('съесть плод: лечит, расходует плод; полное здоровье / нет плода - отказ', () => {
    const r = setup();
    const p = r.players[0];
    p.carry = ['a', 'b', 'w'];
    p.hp = 4;
    expect(r.eat('a', 'a')).toBe('ok');
    expect(p.hp).toBe(6);
    expect(p.carry).toEqual(['b', 'w']);
    expect(r.eat('a', 'b')).toBe('ok');
    expect(p.hp).toBe(7);
    expect(r.eat('a', 'p')).toBe('none');
    expect(r.eat('a', 'w')).toBe('bad');
    expect(r.eat('a', {})).toBe('bad');
    p.hp = KINGDOM.player.maxHp;
    p.carry = ['a'];
    expect(r.eat('a', 'a')).toBe('bad');
    expect(p.carry).toEqual(['a']);
    expect(events(r)).toContainEqual(['H', 0, 6]);
  });

  it('фрукты хранятся на складе, а счётчик главы «сложено» растёт только от плодов', () => {
    const r = setup();
    built(r, 1);
    nearSite(r, 'a', 1);
    r.players[0].carry = ['a', 'a', 'p', 'w'];
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.store).toEqual({ a: 2, p: 1, w: 1 });
    expect(r.stats.dep).toBe(3);
  });

  it('глава 7 проходится целиком (соло и коопер): плоды, склад, уровень склада -> глава 8, награда один раз', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode);
      const solo = mode === 'solo';
      built(r, 1);
      const sig: number[] = [];
      r.stats.a = scaled(8, solo);
      r.stats.p = scaled(6, solo);
      r.stats.b = scaled(6, solo);
      r.stats.dep = scaled(12, solo);
      r.store = { w: 40, s: 40 };
      nearSite(r, 'a', 1);
      expect(r.use('a', 1, 'g')).toBe('ok');
      run(r, 300);
      r.drainSignals().forEach((s) => s.kind === 'chapter' && sig.push(s.chapter));
      expect(r.chapter).toBe(8);
      expect(sig).toEqual([7]);
      expect(r.stats.a).toBe(0);
    }
  });
});

describe('глава 8: население', () => {
  it('жители по правилам домов: 1+уровень взрослых на дом, замок 2; идемпотентно; вместимость 2+уровень', () => {
    const r = setup('coop', 8);
    built(r, 0);
    built(r, 3, 2);
    built(r, 9);
    expect(r.residents.filter((x) => x.home === 0)).toHaveLength(2);
    expect(r.residents.filter((x) => x.home === 3)).toHaveLength(3);
    expect(r.residents.filter((x) => x.home === 9)).toHaveLength(2);
    expect(r.residents.every((x) => !x.kid)).toBe(true);
    (r as any).syncHomes();
    expect(r.residents).toHaveLength(7);
    expect(r.popCap()).toBe(3 + 4 + 2);
    expect(new Set(r.residents.map((x) => x.id)).size).toBe(7);
  });

  it('старое сохранение без residents получает жителей по старой формуле, ничего не теряется', () => {
    const r = setup('coop', 7);
    built(r, 0);
    built(r, 3);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    delete old.residents;
    delete old.nextRes;
    delete old.popIn;
    const back = KingdomRoom.restore(old);
    expect(back.residents).toHaveLength(4);
    expect(back.villagers()).toBe(4);
  });

  it('рождение: пока нет еды на складе - никого; с едой - малыш за плату; растёт по метке времени; лимиты вместимости', () => {
    const r = setup('coop', 8);
    built(r, 1);
    built(r, 0);
    run(r, POP.birthMs + 6000);
    expect(r.residents.filter((x) => x.kid)).toHaveLength(0);
    r.store = { f: 4 };
    run(r, 6000);
    const kids = r.residents.filter((x) => x.kid);
    expect(kids).toHaveLength(1);
    expect(r.store.f).toBe(4 - POP.birthCost);
    expect(r.residents).toHaveLength(3);
    run(r, POP.growMs + 1000);
    expect(r.residents.filter((x) => x.kid).length).toBeLessThanOrEqual(1);
    expect(r.stats.grown).toBeGreaterThanOrEqual(1);
    // вместимость дома 3: больше нет мест, еда не тратится
    run(r, POP.birthMs * 3);
    expect(r.residents.length).toBeLessThanOrEqual(r.popCap());
    for (const x of r.residents) {
      x.food = 100;
      x.water = 100;
    }
    const left = r.store.f;
    run(r, POP.birthMs * 2);
    if (r.residents.length >= r.popCap()) expect(r.store.f).toBe(left);
  });

  it('плоды тоже кормят рождение, когда обычной еды нет', () => {
    const r = setup('coop', 8);
    built(r, 1);
    built(r, 0);
    r.store = { a: 1, p: 1 };
    run(r, 6000);
    expect(r.residents.filter((x) => x.kid)).toHaveLength(1);
    expect(r.store).toEqual({});
  });

  it('население (с малышами и их ростом) сохраняется и восстанавливается; id не повторяются', () => {
    const r = setup('coop', 8);
    built(r, 1);
    built(r, 0);
    r.store = { f: 10 };
    run(r, 6000);
    const before = r.residents.map((x) => ({ ...x }));
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.residents.map((x) => [x.id, x.kid, x.home])).toEqual(before.map((x) => [x.id, x.kid, x.home]));
    const kid = back.residents.find((x) => x.kid)!;
    expect(kid.growAt).toBeGreaterThan(0);
    built(back, 3);
    const ids = back.residents.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    // события для клиента: N с id, видом и домом
    expect(events(r).some((e) => e[0] === 'N' && e[2] === 1)).toBe(true);
    expect(r.welcome('a').residents.length).toBe(r.residents.length);
  });

  it('глава 8 проходится: дома, население 12, двое выросших, дом 2 уровня', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode, 8);
      const solo = mode === 'solo';
      built(r, 1);
      built(r, 0);
      built(r, 3);
      built(r, 9);
      r.store = { w: 99, s: 99, f: 60 };
      built(r, 10);
      built(r, 11);
      built(r, 14);
      nearSite(r, 'a', 0);
      expect(r.use('a', 0, 'g')).toBe('ok');
      let guard = 0;
      while (r.chapter === 8 && guard++ < 200) run(r, 10_000);
      expect(r.chapter).toBe(9);
      expect(r.residents.length).toBeGreaterThanOrEqual(scaled(12, solo));
      // до этого момента только 10 «активных» (показываемых) — сверху ограничение клиента, здесь жителей может быть больше
      expect(r.villagers()).toBeLessThanOrEqual(10);
    }
  });
});

describe('глава 9: рынок', () => {
  const market = (mode: 'solo' | 'coop' = 'coop') => {
    const r = setup(mode, 9);
    built(r, 1);
    built(r, 12);
    nearSite(r, 'a', 12);
    return r;
  };

  it('курсы фиксированы, с комиссией, и круговой обмен не приносит прибыли', () => {
    const codes = Object.keys(MARKET.value);
    for (const a of codes) {
      for (const b of codes) {
        if (a === b) continue;
        const g = marketGet(a, b, 1);
        expect(g).toBeGreaterThanOrEqual(1);
        // стоимость полученного не больше отданного
        expect(g * MARKET.value[b]).toBeLessThanOrEqual(MARKET.lot * MARKET.value[a]);
        const back = marketGet(b, a, 1) > 0 ? g * MARKET.value[b] : 0;
        expect(back).toBeLessThanOrEqual(MARKET.lot * MARKET.value[a]);
      }
    }
    expect(marketGet('w', 'w', 1)).toBe(0);
    expect(marketGet('w', 'zz', 1)).toBe(0);
  });

  it('обмен идёт через склад: отдаём партию, получаем по курсу; события G; счётчик обменов', () => {
    const r = market();
    r.store = { w: 12 };
    r.snapshot();
    expect(r.use('a', 12, 'x', 'ws', 2)).toBe('ok');
    expect(r.store).toEqual({ w: 2, s: marketGet('w', 's', 2) });
    expect(events(r)).toContainEqual(['G', 'w', 2]);
    expect(r.stats.trade).toBe(1);
  });

  it('серверные проверки: не хватает, не рядом, мусор, не тот код, переполнение склада, рынок не построен', () => {
    const r = market();
    r.store = { w: 4 };
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('poor');
    r.store = { w: 5 };
    expect(r.use('a', 12, 'x', 'ws', 0)).toBe('bad');
    expect(r.use('a', 12, 'x', 'ws', 99)).toBe('bad');
    expect(r.use('a', 12, 'x', 'ws', 1.5)).toBe('bad');
    expect(r.use('a', 12, 'x', 'ww', 1)).toBe('bad');
    expect(r.use('a', 12, 'x', 'wc', 1)).toBe('bad');
    expect(r.use('a', 12, 'x', 'w', 1)).toBe('bad');
    expect(r.use('a', 12, 'x', { a: 1 }, 1)).toBe('bad');
    expect(r.use('a', 12, 'x', 'sw', NaN)).toBe('bad');
    expect(r.store).toEqual({ w: 5 });
    put(r, 'a', 100, 100);
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('far');
    nearSite(r, 'a', 12);
    // склад заполнен почти до предела + получаем больше, чем отдаём -> переполнение
    r.store = { w: 5, i: STORAGE_CAP[0] - 5 };
    expect(r.use('a', 12, 'x', 'iw', 1)).toBe('cap');
    expect(r.store).toEqual({ w: 5, i: STORAGE_CAP[0] - 5 });
    r.sites[12].built = false;
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('locked');
  });

  it('склад главы 1-2: не торгуем кодами, которые ещё закрыты главой', () => {
    const r = market();
    setCh(r, 9);
    expect(r.use('a', 12, 'x', 'wc', 1)).toBe('bad');
    r.store = { w: 10 };
    expect(r.use('a', 12, 'x', 'wi', 1)).toBe('ok');
  });

  it('два игрока одновременно: суммарно не больше, чем лежит на складе', () => {
    const r = market();
    r.store = { w: 5 };
    put(r, 'b', SITES[12].x, SITES[12].y + 60);
    const res = [r.use('a', 12, 'x', 'ws', 1), r.use('b', 12, 'x', 'ws', 1)];
    expect(res.sort()).toEqual(['ok', 'poor']);
    expect(r.store).toEqual({ s: marketGet('w', 's', 1) });
  });

  it('рынок не улучшается (курсы фиксированные); глава 9 проходится', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = market(mode);
      expect(CHAPTERS[8].goals.length).toBe(3);
      r.store = { w: 60 };
      expect(r.use('a', 12, 'g')).toBe('bad');
      for (let k = 0; k < scaled(4, mode === 'solo'); k++) {
        r.store.w = 10;
        expect(r.use('a', 12, 'x', 'ws', 1)).toBe('ok');
      }
      r.store = { w: 60 };
      run(r, 300);
      expect(r.chapter).toBe(10);
    }
  });
});

describe('глава 10: эпоха мастеров', () => {
  it('цели: кузница 2, меч 2, топор 1, кирка 1, рюкзак 2; всё покупается со склада и ведёт к главе 11', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode, 10);
      built(r, 1);
      built(r, 6);
      r.store = { w: 90, s: 99, i: 40, f: 40 };
      put(r, 'a', SITES[6].x, SITES[6].y + 60);
      expect(r.use('a', 6, 'g')).toBe('ok');
      for (const [t, n] of [[0, 2], [1, 1], [2, 1], [3, 2]]) for (let k = 0; k < n; k++) expect(r.use('a', 6, 'k', t)).toBe('ok');
      expect(r.tools).toEqual([2, 1, 1, 2]);
      run(r, 300);
      expect(r.chapter).toBe(11);
      // кампания «пройдена» на этом этапе: цели больше нет, награды за 7-10 выданы сигналами
      expect(r.drainSignals().filter((s) => s.kind === 'chapter').map((s: any) => s.chapter)).toEqual([10]);
    }
  });

  it('урон от уровня меча и ёмкость рюкзака растут', () => {
    const r = setup('coop', 10);
    built(r, 6);
    r.tools = [2, 0, 0, 2];
    expect(r.damage()).toBe(KINGDOM.player.attackDamage + 2);
    expect(r.capacity()).toBe(KINGDOM.player.capacity + 8);
  });
});

describe('совместимость: старые королевства', () => {
  it('сохранение «кампания пройдена» (глава 7 по старому счёту) продолжается как глава 7, нового ресурса/жителей нет и всё читается', () => {
    const r = setup('coop', 6);
    built(r, 0);
    built(r, 1);
    built(r, 9);
    r.done = new Set([1, 2, 3, 4, 5, 6]);
    setCh(r, 7);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    for (const k of ['residents', 'nextRes', 'popIn']) delete old[k];
    delete old.stats.a;
    delete old.stats.dep;
    const back = KingdomRoom.restore(old);
    expect(back.chapter).toBe(7);
    expect([...back.done]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(back.sites[9].built).toBe(true);
    expect(back.stats.a).toBe(0);
    expect(back.residents.length).toBe(back.villagers());
    // главу 7 не пропускаем «задним числом»: цели нужны
    run(back, 2000);
    expect(back.chapter).toBe(7);
    // вожак больше не вызывается заново на главе 7
    run(back, 120_000, false);
    expect(back.wolves.some((w) => w.boss)).toBe(false);
  });

  it('полное состояние: store, tools, residents, stats сохраняются и читаются JSON-кругом', () => {
    const r = setup('coop', 8);
    built(r, 0);
    built(r, 1);
    r.store = { a: 3, f: 5 };
    r.tools = [1, 0, 2, 0];
    r.stats.dep = 4;
    r.stats.trade = 2;
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.store).toEqual({ a: 3, f: 5 });
    expect(back.tools).toEqual([1, 0, 2, 0]);
    expect(back.stats.dep).toBe(4);
    expect(back.stats.trade).toBe(2);
    expect(back.residents).toHaveLength(r.residents.length);
  });
});
