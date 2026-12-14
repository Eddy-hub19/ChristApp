import { JOBS, KINGDOM, NEEDS, SITES, WELL, WELL_SITE, jobSlots } from './kingdom.config';
import { KingdomRoom, RES_OK } from './kingdom.room';

/** 1.2, этап 2: здоровье только от еды, потребности жителей, профессии, колодец. */
const DT = 1000 / KINGDOM.tickHz;
const built = (r: KingdomRoom, id: number, level = 1) => {
  r.sites[id] = { have: {}, built: true, level, stock: 0 };
  (r as any).structInit(id);
  (r as any).syncHomes();
};
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 8, hour = 12) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  r.clockBase = hour * (720_000 / 24);
  (r as any).nextWolfAt = 1e12;
  (r as any).kidnapAt = 1e12;
  (r as any).curseAt = 1e12;
  (r as any).popAt = 1e12;
  built(r, 1);
  built(r, 0);
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const evs = (r: KingdomRoom) => r.snapshot()?.e ?? [];
const adults = (r: KingdomRoom) => r.residents.filter((x) => !x.kid);

describe('1.2: здоровье только от еды', () => {
  it('сердечки не восстанавливаются сами ни у игрока, ни у жителя, ни у стражника', () => {
    const r = setup();
    built(r, 13);
    r.store = {};
    r.players[0].hp = 3;
    const res = adults(r)[0];
    res.hp = 1;
    const g = { id: 1, x: 0, y: 0, hp: 2, st: 0, until: 0, atkAt: 0, ang: 0, mode: 0 };
    r.guards.push(g);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    run(r, 5 * 60_000);
    expect(r.players[0].hp).toBe(3);
    expect(res.hp).toBe(1);
    expect(g.hp).toBe(2);
  });

  it('игрок лечится едой из рюкзака: плод, еда, хлеб', () => {
    const r = setup();
    r.players[0].hp = 2;
    r.players[0].carry = ['f', 'r', 'a', 'b'];
    expect(r.eat('a', 'f')).toBe('ok');
    expect(r.players[0].hp).toBe(3);
    expect(r.eat('a', 'r')).toBe('ok');
    expect(r.players[0].hp).toBe(7);
    expect(r.eat('a', 'a')).toBe('ok');
    expect(r.eat('a', 'b')).toBe('ok');
    expect(r.players[0].hp).toBe(10);
    expect(r.eat('a', 'w')).toBe('bad');
  });

  it('отдых в доме лечит за еду со склада; без еды - poor', () => {
    const r = setup();
    put(r, 'a', SITES[0].x, SITES[0].y + 50);
    r.players[0].hp = 4;
    expect(r.use('a', 0, 'r')).toBe('poor');
    r.store = { r: 1, f: 5 };
    expect(r.use('a', 0, 'r')).toBe('ok'); // хлеб (+4) и еда (+1) не нужны все: 6 половинок
    expect(r.players[0].hp).toBe(10);
    expect(r.store).toEqual({ f: 3 }); // хлеб +4, затем еда +1 и ещё +1: 6 половинок
  });

  it('у игроков всегда есть возобновляемая еда: кусты и плодовые деревья восстанавливаются', () => {
    const r = setup();
    const kinds = new Set(r.map.nodes.filter((n) => !n.cleared).map((n) => n.kind));
    expect(kinds.has('bush')).toBe(true);
    const bushes = r.map.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.kind === 'bush' && !n.cleared);
    for (const { i } of bushes) r.res[i] = 0;
    for (const { i } of bushes) (r as any).regenAt[i] = r.time + 1000;
    run(r, 120_000);
    expect(bushes.every(({ i }) => r.res[i] > 0)).toBe(true);
  });
});

describe('1.2: потребности жителей', () => {
  it('жители едят и пьют со склада, лишнего не тратят; колодец даёт воду бесплатно', () => {
    const r = setup();
    built(r, 3);
    r.store = { f: 30 };
    const res = adults(r);
    expect(res.length).toBeGreaterThan(1);
    run(r, 60_000);
    // за минуту никто не проголодался (80 -> меньше 50 нужно ~6 минут)
    expect(r.store.f).toBe(30);
    for (const x of res) x.food = 40;
    for (const x of res) x.water = 40;
    run(r, 6000);
    expect(r.store.f).toBe(30 - res.length);
    expect(res.every((x) => x.food >= 70)).toBe(true);
    // воды нет ни в колодце, ни на складе: пьют нечего
    expect(res.every((x) => x.water < 45)).toBe(true);
    built(r, WELL_SITE);
    run(r, 6000);
    expect(res.every((x) => x.water === 100)).toBe(true);
    // вода со склада, если колодца нет
    r.sites[WELL_SITE].built = false;
    for (const x of res) x.water = 40;
    r.store = { q: 10 };
    run(r, 6000);
    expect(res.every((x) => x.water >= 85)).toBe(true);
    expect(r.store.q).toBe(10 - res.length);
  });

  it('голод и жажда не убивают: малыши не растут, работа вдвое медленнее, жители не пропадают', () => {
    const r = setup();
    const total = r.residents.length;
    const kid = (r as any).mkResident(true, 0, r.time + 20_000);
    r.residents.push(kid);
    r.store = {};
    for (const x of r.residents) {
      x.food = 0;
      x.water = 0;
    }
    run(r, 10 * 60_000);
    expect(kid.kid).toBe(true); // растёт только сытый и напоенный
    expect(r.residents.length).toBe(total + 1);
    expect(r.residents.every((x) => x.st === RES_OK && x.hp >= 1)).toBe(true);
    // накормили и напоили: растёт
    built(r, WELL_SITE);
    r.store = { f: 40 };
    run(r, 60_000);
    expect(kid.kid).toBe(false);
  });

  it('сводка «Ns»: id, сытость, вода, здоровье; не чаще раза в digestMs, сразу после кормления', () => {
    const r = setup();
    r.snapshot();
    const seen: number[][] = [];
    for (let t = 0; t < 60_000; t += DT) {
      r.step(DT);
      for (const e of evs(r)) if (e[0] === 'Ns') seen.push(e.slice(1) as number[]);
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.length).toBeLessThanOrEqual(Math.ceil(60_000 / NEEDS.digestMs) + 1);
    expect(seen[0].length % 4).toBe(0);
    expect(seen[0][0]).toBe(r.residents[0].id);
  });
});

describe('1.2: дом - кормить, поить, профессии', () => {
  it('покормить/напоить: сперва из рюкзака, потом со склада; чужой дом и малыша не трогаем', () => {
    const r = setup();
    built(r, 3);
    const res = adults(r).find((x) => x.home === 0)!;
    put(r, 'a', SITES[0].x, SITES[0].y + 50);
    res.food = 10;
    res.water = 10;
    res.hp = 2;
    r.players[0].carry = ['q', 'a'];
    expect(r.use('a', 0, 'F', res.id)).toBe('ok');
    expect(res.food).toBe(10 + NEEDS.foodGain.a);
    expect(res.hp).toBe(3);
    expect(r.players[0].carry).toEqual(['q']);
    expect(r.use('a', 0, 'W', res.id)).toBe('ok');
    expect(res.water).toBe(10 + NEEDS.waterGain);
    expect(r.players[0].carry).toEqual([]);
    expect(r.use('a', 0, 'F', res.id)).toBe('none'); // нечем кормить
    r.store = { f: 3 };
    expect(r.use('a', 0, 'F', res.id)).toBe('ok');
    expect(r.store.f).toBe(2);
    expect(r.use('a', 0, 'W', res.id)).toBe('none');
    built(r, WELL_SITE);
    expect(r.use('a', 0, 'W', res.id)).toBe('ok');
    expect(res.water).toBe(100);
    expect(r.use('a', 0, 'W', res.id)).toBe('bad'); // уже полон
    const other = adults(r).find((x) => x.home === 3)!;
    expect(r.use('a', 0, 'F', other.id)).toBe('bad'); // не из этого дома
    expect(r.use('a', 0, 'F', 'x')).toBe('bad');
  });

  it('профессии: нужно здание, места 1 + уровень, малышам нельзя, снимается, сохраняется', () => {
    const r = setup();
    built(r, 3);
    built(r, 10);
    built(r, 11);
    const a = adults(r).filter((x) => x.home === 0);
    put(r, 'a', SITES[0].x, SITES[0].y + 50);
    expect(r.use('a', 0, 'j', a[0].id, 1)).toBe('locked'); // лесопилки нет
    built(r, 2);
    expect(r.use('a', 0, 'j', a[0].id, 1)).toBe('ok');
    expect(a[0].job).toBe(1);
    expect(events(r).some((e) => e[0] === 'Jb' && e[1] === a[0].id && e[2] === 1)).toBe(true);
    expect(r.use('a', 0, 'j', a[1].id, 1)).toBe('ok'); // 1 + уровень = 2 места
    const third = adults(r).find((x) => x.job === 0)!;
    put(r, 'a', SITES[third.home].x, SITES[third.home].y + 50);
    expect(r.use('a', third.home, 'j', third.id, 1)).toBe('cap');
    expect(jobSlots(1)).toBe(2);
    expect(r.use('a', third.home, 'j', third.id, 99)).toBe('bad');
    const kid = (r as any).mkResident(true, 0, r.time + 1e6);
    r.residents.push(kid);
    put(r, 'a', SITES[0].x, SITES[0].y + 50);
    expect(r.use('a', 0, 'j', kid.id, 1)).toBe('bad');
    // сохранение и восстановление
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.residents.find((x) => x.id === a[0].id)!.job).toBe(1);
    expect(back.residents.find((x) => x.id === a[0].id)!.food).toBeCloseTo(a[0].food, 0);
    // снять
    expect(r.use('a', 0, 'j', a[0].id, 0)).toBe('ok');
    expect(a[0].job).toBe(0);
    expect(JOBS[1].building).toBe('sawmill');
  });

  it('старое сохранение без еды/воды/профессий: значения по умолчанию', () => {
    const r = setup();
    const ser = JSON.parse(JSON.stringify(r.serialize()));
    ser.residents = ser.residents.map((row: number[]) => row.slice(0, 8));
    const back = KingdomRoom.restore(ser);
    expect(back.residents.length).toBe(r.residents.length);
    expect(back.residents.every((x) => x.food === NEEDS.start && x.water === NEEDS.start && x.job === 0)).toBe(true);
  });

  it('профессионал ускоряет своё здание днём; ночью работы нет, производство идёт в базовом темпе', () => {
    const mk = (hour: number, withJob: boolean) => {
      const r = setup('coop', 8, hour);
      built(r, 2);
      r.store = { f: 50 };
      if (withJob) {
        put(r, 'a', SITES[0].x, SITES[0].y + 50);
        r.use('a', 0, 'j', adults(r)[0].id, 1);
      }
      put(r, 'a', 100, 100);
      put(r, 'b', 100, 100);
      run(r, 240_000 / 24 * 8);
      return r.sites[2].stock;
    };
    const dayNoJob = mk(9, false);
    const dayJob = mk(9, true);
    expect(dayJob).toBeGreaterThanOrEqual(dayNoJob);
    const night = mk(0, true);
    expect(night).toBeLessThanOrEqual(dayJob);
  });
});

describe('1.2: колодец', () => {
  it('набирает воду в рюкзак (до WELL.fill и до вместимости), нужен построенным и рядом', () => {
    const r = setup();
    put(r, 'a', SITES[WELL_SITE].x, SITES[WELL_SITE].y + 40);
    expect(r.use('a', WELL_SITE, 'w')).toBe('locked');
    built(r, WELL_SITE);
    expect(r.use('a', WELL_SITE, 'w')).toBe('ok');
    expect(r.players[0].carry.filter((c) => c === 'q')).toHaveLength(WELL.fill);
    r.players[0].carry = Array(r.capacity() - 3).fill('w');
    expect(r.use('a', WELL_SITE, 'w')).toBe('ok');
    expect(r.players[0].carry.length).toBe(r.capacity());
    expect(r.use('a', WELL_SITE, 'w')).toBe('cap');
    put(r, 'a', 100, 100);
    expect(r.use('a', WELL_SITE, 'w')).toBe('far');
    // вода кладётся на склад как обычный ресурс
    r.players[0].carry = ['q', 'q'];
    put(r, 'a', SITES[1].x, SITES[1].y + 40);
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.store.q).toBe(2);
  });
});

function events(r: KingdomRoom) {
  return evs(r);
}
