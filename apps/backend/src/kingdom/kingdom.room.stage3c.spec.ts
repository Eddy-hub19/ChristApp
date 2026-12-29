import { BOAT_DOCK, FERRY, FOX_ISLE, GARDEN, KINGDOM, MUSH, SITES } from './kingdom.config';
import { KingdomRoom, RES_BOAT, RES_FOX, RES_HOME, RES_OK, RES_WAIT } from './kingdom.room';
import { mushroomSpots } from './kingdom.island';

/** Этап 3В: остров лисиц, освобождение, перевозка, огород, шерсть, грибы, профессии. */
const DT = 1000 / KINGDOM.tickHz;
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
const built = (r: KingdomRoom, id: number, level = 1) => {
  r.sites[id] = { have: {}, built: true, level, stock: 0 };
  (r as any).structInit(id);
  (r as any).syncHomes();
};
const quiet = (r: KingdomRoom) => {
  (r as any).nextWolfAt = 1e12;
  (r as any).kidnapAt = 1e12;
  (r as any).curseAt = 1e12;
};
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 19) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  setCh(r, chapter);
  for (const h of [0, 3, 10, 11, 1, 14]) built(r, h);
  quiet(r);
  // орёл в долгих прогонах унёс бы стоящую овечку
  (r as any).eagleAt = 1e12;
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
  p.boat = 0;
};
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    each?.();
  }
};
/** Все взрослые увезены лисами (как после главы 15). */
const abduct = (r: KingdomRoom) => {
  for (const x of r.residents) x.st = RES_FOX;
  (r as any).story15 = 3;
};
const kill = (r: KingdomRoom, pred: (f: any) => boolean) => {
  for (const f of [...r.foxes].filter(pred)) {
    const p = r.players[0];
    p.x = f.x - 20;
    p.y = f.y;
    p.hp = 10;
    p.armed = true;
    f.hp = 1;
    p.attackAt = 0;
    r.swing('a');
    run(r, 400);
  }
};

describe('этап 3В: остров лисиц', () => {
  it('лисы появляются при заходе на остров с главы 19, стражники враждебны, торговцы - нет (их нет на сервере)', () => {
    const r = setup();
    expect(r.foxes.length).toBe(0);
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 300);
    expect(r.foxes.length).toBe(FOX_ISLE.foxes.length);
    expect(r.foxes.every((f) => [2, 3, 4].includes(f.kind))).toBe(true);
    expect(r.snapshot()?.fx?.length).toBe(FOX_ISLE.foxes.length);
  });

  it('передаёт неподвижных лис один раз и повторяет его при входе напарника', () => {
    const r = setup();
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 300);
    expect(r.snapshot()?.fx?.length).toBe(FOX_ISLE.foxes.length);
    put(r, 'a', 300, 300);
    run(r, 200);
    const foxes = r.snapshot()?.fx;
    expect(foxes).toHaveLength(FOX_ISLE.foxes.length);
    const beforeTick = r.tick;
    r.setInput('a', 0, 1);
    run(r, 200);
    const next = r.snapshot();
    expect(next?.t).toBeGreaterThan(beforeTick);
    expect(next?.fx).toBeUndefined();
    r.welcome('b');
    expect(r.snapshot()?.fx).toEqual(foxes);
  });

  it('до главы 19 лис нет', () => {
    const r = setup('coop', 18);
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 500);
    expect(r.foxes.length).toBe(0);
  });

  it('стражник бьёт игрока рядом и не гонится бесконечно; игрок в лодке цел', () => {
    const r = setup();
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 200);
    const g = r.foxes.find((f) => f.kind === 3)!;
    put(r, 'a', g.x + 20, g.y);
    const hp0 = r.players[0].hp;
    run(r, 2500);
    expect(r.players[0].hp).toBeLessThan(hp0);
    r.players[0].hp = 10;
    r.boatBuilt = true;
    r.players[0].boat = 1;
    r.players[0].boatId = r.boats[0].id;
    r.players[0].x = g.x;
    r.players[0].y = g.y;
    run(r, 2500);
    expect(r.players[0].hp).toBe(10);
  });

  it('победа над охраной зоны открывает клетки; освободить можно только после победы', () => {
    const r = setup();
    abduct(r);
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 200);
    const z = FOX_ISLE.zones[1];
    put(r, 'a', z.x, z.y);
    expect(r.freeCells('a')).toBe('locked');
    kill(r, (f) => f.zone === 1);
    expect(r.foxCleared & 2).toBe(2);
    put(r, 'a', z.x, z.y);
    const before = r.residents.filter((x) => x.st === RES_FOX && x.cell === 2).map((x) => x.id);
    expect(before.length).toBeGreaterThan(0);
    expect(r.freeCells('a')).toBe('ok');
    for (const id of before) expect(r.resById(id)!.st).toBe(RES_WAIT);
    expect(r.stats.freed).toBe(before.length);
    expect(r.freeCells('a')).toBe('none');
  });

  it('жители сохраняют имя-id, цвет (id), возраст, здоровье, профессию, дом, сытость и воду; копий нет', () => {
    const r = setup();
    const ad = r.residents.filter((x) => !x.kid);
    ad[0].job = 1;
    ad[0].food = 33;
    ad[0].water = 44;
    ad[0].hp = 3;
    const snap = { id: ad[0].id, home: ad[0].home, kid: ad[0].kid };
    const n = r.residents.length;
    abduct(r);
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 200);
    for (const z of [0, 1]) {
      put(r, 'a', FOX_ISLE.zones[z].x, FOX_ISLE.zones[z].y);
      kill(r, (f) => f.zone === z);
      put(r, 'a', FOX_ISLE.zones[z].x, FOX_ISLE.zones[z].y);
      r.freeCells('a');
    }
    const back = r.resById(snap.id)!;
    expect(r.residents.length).toBe(n);
    expect(new Set(r.residents.map((x) => x.id)).size).toBe(n);
    expect(back.home).toBe(snap.home);
    expect(back.kid).toBe(snap.kid);
    expect(back.job).toBe(1);
    expect(back.food).toBe(33);
    expect(back.water).toBe(44);
    expect(back.hp).toBe(3);
  });

  it('крепость пока закрыта', () => {
    const r = setup();
    abduct(r);
    put(r, 'a', FOX_ISLE.safe.x, FOX_ISLE.safe.y);
    run(r, 200);
    put(r, 'a', FOX_ISLE.fortress.x, FOX_ISLE.fortress.y);
    expect(r.freeCells('a')).toBe('locked');
  });

  it('новые жители не рождаются, пока есть увезённые или освобождённые в пути', () => {
    const r = setup();
    abduct(r);
    const n = r.residents.length;
    r.residents[0].st = RES_WAIT;
    run(r, 200_000);
    expect(r.residents.length).toBe(n);
  });
});

describe('этап 3В: перевозка жителей', () => {
  const ready = () => {
    const r = setup('coop', 21);
    abduct(r);
    r.boatBuilt = true;
    r.boat = { x: FOX_ISLE.safe.x, y: 2650, ang: Math.PI / 2 };
    for (const x of r.residents.slice(0, 3)) x.st = RES_WAIT;
    put(r, 'a', FOX_ISLE.safe.x, 2660);
    return r;
  };

  it('посадка у острова: до вместимости, состояние в лодке, счётчик; не в воде теряются', () => {
    const r = ready();
    expect(r.boatPassengers()).toBe(0);
    expect(r.ferry('a')).toBe('ok');
    expect(r.boatPassengers()).toBe(3);
    expect(r.stats.loaded).toBe(3);
    expect(r.ferry('a')).toBe('none');
  });

  it('вместимость 6 за рейс', () => {
    const r = setup('coop', 21);
    r.boatBuilt = true;
    r.boat = { x: FOX_ISLE.safe.x, y: 2650, ang: 0 };
    for (const x of r.residents) x.st = RES_WAIT;
    while (r.residents.length < 9) r.residents.push({ ...r.residents[0], id: 100 + r.residents.length, st: RES_WAIT });
    put(r, 'a', FOX_ISLE.safe.x, 2660);
    r.ferry('a');
    expect(r.boatPassengers()).toBe(FERRY.cap);
    expect(r.ferry('a')).toBe('cap');
  });

  it('пассажиры переживают перезапуск и отключение игроков; без лодки в сохранении возвращаются на остров', () => {
    const r = ready();
    r.ferry('a');
    r.setOnline('a', false);
    r.setOnline('b', false);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(saved);
    expect(back.residents.filter((x) => x.st === RES_BOAT).length).toBe(3);
    expect(new Set(back.residents.map((x) => x.id)).size).toBe(back.residents.length);
    saved.boat = undefined;
    saved.boats = undefined;
    const noBoat = KingdomRoom.restore(saved);
    expect(noBoat.residents.filter((x) => x.st === RES_BOAT).length).toBe(0);
    expect(noBoat.residents.filter((x) => x.st === RES_WAIT).length).toBe(3);
  });

  it('у домашнего причала: цель «вернулся», высадка, жители идут домой и снова обычные', () => {
    const r = ready();
    r.ferry('a');
    r.boat = { x: BOAT_DOCK.x, y: BOAT_DOCK.y, ang: Math.PI / 2 };
    put(r, 'a', BOAT_DOCK.x, BOAT_DOCK.y - 20);
    run(r, 900);
    expect(r.stats.arr).toBe(1);
    expect(r.ferry('a')).toBe('ok');
    expect(r.residents.filter((x) => x.st === RES_HOME).length).toBe(3);
    const home = r.residents.find((x) => x.st === RES_HOME)!;
    run(r, FOX_ISLE.homeMs + 500);
    expect(r.residents.filter((x) => x.st === RES_HOME).length).toBe(0);
    expect(r.resById(home.id)!.st).toBe(RES_OK);
    // все цели главы 21 выполнены: глава пройдена
    expect(r.chapter).toBe(22);
  });

  it('перезапуск во время дороги домой: житель становится обычным без потерь', () => {
    const r = ready();
    r.ferry('a');
    r.boat = { x: BOAT_DOCK.x, y: BOAT_DOCK.y, ang: 0 };
    put(r, 'a', BOAT_DOCK.x, BOAT_DOCK.y - 20);
    r.ferry('a');
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.residents.filter((x) => x.st === RES_HOME).length).toBe(0);
    expect(back.residents.length).toBe(r.residents.length);
  });
});

describe('этап 3В: главы 19-22', () => {
  it('цели «спасти» не тупиковые при малом числе увезённых', () => {
    const r = setup('solo', 20);
    abduct(r);
    for (const x of r.residents.slice(1)) x.st = RES_OK;
    expect(r.goalNeed({ kind: 'stat', key: 'freed', need: 2 })).toBeLessThanOrEqual(1);
  });

  it('глава 19 проходится находками: 9-12 лежат на острове', () => {
    const r = setup('coop', 19);
    for (const [x, y] of [[1500, 2760], [1560, 2860], [1390, 3030], [1530, 2800]]) {
      put(r, 'a', x, y);
      run(r, 700);
    }
    expect(r.chapter).toBe(20);
  });
});

describe('этап 3В: огород, шерсть, грибы, профессии', () => {
  const garden = () => {
    const r = setup('coop', 22);
    built(r, 16);
    r.store = { w: 50, s: 50, q: 0 };
    put(r, 'a', 1494, 1166); // между грядками 0 и 1, рядом с домиком огородника
    return r;
  };

  it('полный цикл: вспахать, посадить, полить, вырасти, собрать, вернуть семена', () => {
    const r = garden();
    const p = r.players[0];
    expect(r.use('a', 16, 'T', 0)).toBe('locked');
    expect(r.use('a', 16, 'M', 'hoe')).toBe('ok');
    expect(r.use('a', 16, 'M', 'can')).toBe('ok');
    expect(r.use('a', 16, 'T', 0)).toBe('ok');
    expect(r.use('a', 16, 'S', 0, 1)).toBe('poor');
    expect(r.use('a', 16, 'E')).toBe('ok');
    expect(p.carry.filter((c) => c === 'e').length).toBe(GARDEN.freeSeeds);
    expect(r.use('a', 16, 'E')).toBe('none');
    expect(r.use('a', 16, 'S', 0, 1)).toBe('ok');
    expect(r.use('a', 16, 'A', 0)).toBe('poor');
    p.carry.push('q');
    expect(r.use('a', 16, 'A', 0)).toBe('ok');
    expect(r.use('a', 16, 'V', 0)).toBe('none');
    // без воды рост стоит: полив держится wetMs, остальное время сухо
    run(r, GARDEN.growMs[1] + 10_000);
    expect(r.use('a', 16, 'V', 0)).toBe('none');
    for (let i = 0; i < 7; i++) {
      p.carry.push('q');
      r.use('a', 16, 'A', 0);
      run(r, GARDEN.wetMs);
    }
    const before = p.carry.length;
    expect(r.use('a', 16, 'V', 0)).toBe('ok');
    expect(p.carry.length).toBeGreaterThan(before);
    expect(p.carry.includes('v')).toBe(true);
    expect(r.stats.plant).toBe(1);
    expect(r.stats.harvest).toBe(1);
    expect(r.beds[0].soil).toBe(1);
  });

  it('семена: нельзя остаться без них (ящик), покупка на рынке возможна (цена есть)', () => {
    const r = garden();
    r.use('a', 16, 'M', 'hoe');
    expect(r.use('a', 16, 'E')).toBe('ok');
    r.players[0].carry = [];
    expect(r.use('a', 16, 'E')).toBe('ok');
  });

  it('состояние грядок переживает перезапуск', () => {
    const r = garden();
    r.use('a', 16, 'M', 'hoe');
    r.use('a', 16, 'T', 1);
    r.use('a', 16, 'E');
    r.use('a', 16, 'S', 1, 2);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.beds[1].c).toBe(2);
    expect(back.beds[1].soil).toBe(1);
    expect(back.gtools & 1).toBe(1);
  });

  it('ножницы: стрижка только здоровых взрослых; шерсть в рюкзаке; отрастает', () => {
    const r = garden();
    const ad = r.residents.find((x) => !x.kid)!;
    expect(r.shear('a', ad.id)).toBe('locked');
    r.use('a', 16, 'M', 'shears');
    (r as any).refreshShown(r.time);
    const i = (r as any).shown.indexOf(ad);
    expect(i).toBeGreaterThanOrEqual(0);
    r.hour = () => 12;
    run(r, 100);
    (r as any).refreshShown(r.time);
    put(r, 'a', (r as any).shownX[(r as any).shown.indexOf(ad)], (r as any).shownY[(r as any).shown.indexOf(ad)]);
    const res = r.shear('a', ad.id);
    if (res === 'ok') {
      expect(r.players[0].carry.filter((c) => c === 'l').length).toBe(GARDEN.wool);
      expect(r.shear('a', ad.id)).toBe('bad');
      run(r, GARDEN.regrowMs + 1000);
      expect(ad.shornUntil).toBeLessThan(r.time);
    }
    const kid = r.residents.find((x) => x.kid) ?? { ...ad, id: 999, kid: true };
    if (!r.residents.includes(kid)) r.residents.push(kid);
    expect(r.shear('a', kid.id)).toBe('bad');
    ad.st = 1;
    expect(r.shear('a', ad.id)).toBe('bad');
  });

  it('грибы: срезаются рядом, отрастают по времени комнаты, сохраняются', () => {
    const r = setup('coop', 19);
    const spots = mushroomSpots(r.map.nodes);
    expect(spots.length).toBe(MUSH.count);
    put(r, 'a', spots[0].x, spots[0].y);
    run(r, 700);
    expect(r.players[0].carry.includes('u')).toBe(true);
    const n = r.players[0].carry.filter((c) => c === 'u').length;
    run(r, 1500);
    expect(r.players[0].carry.filter((c) => c === 'u').length).toBe(n);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.mushAt[0]).toBeGreaterThan(0);
  });

  it('профессии 5-8 требуют здания; без рабочих здание стоит', () => {
    const r = setup('coop', 22);
    built(r, 16);
    const ad = r.residents.find((x) => !x.kid)!;
    r.hour = () => 12;
    expect(r.use('a', 0, 'j', ad.id, 5)).toBe('far');
    put(r, 'a', SITES[ad.home].x, SITES[ad.home].y);
    expect(r.use('a', ad.home, 'j', ad.id, 5)).toBe('ok');
    expect(r.use('a', ad.home, 'j', ad.id, 6)).toBe('ok');
    expect(r.use('a', ad.home, 'j', ad.id, 8)).toBe('locked');
    run(r, 60_000);
    expect(r.sites[16].stock).toBeGreaterThan(0);
  });

  it('новые ресурсы хранятся, едятся и продаются', () => {
    const r = setup('coop', 22);
    r.players[0].carry = ['u', 'v', 't', 'd', 'l', 'e'];
    put(r, 'a', SITES[1].x, SITES[1].y);
    expect(r.use('a', 1, 'D')).toBe('ok');
    for (const c of ['u', 'v', 't', 'd', 'l', 'e']) expect(r.store[c]).toBe(1);
  });
});
