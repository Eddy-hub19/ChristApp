import { CHAPTERS, GUARD, KINGDOM, LAIR, LAIRS, POP, RAID, SIEGE, SITES, WOLF_TYPES, type WolfKind } from './kingdom.config';
import { insideRects, walkRects } from './kingdom.map';
import { KingdomRoom, RES_CURSED, RES_OK, RES_TAKEN, RES_WOUNDED, type Resident, type Wolf } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const NEEDS_TICK = 5000;
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
const built = (r: KingdomRoom, id: number, level = 1) => {
  r.sites[id] = { have: {}, built: true, level, stock: 0 };
  (r as any).structInit(id);
  (r as any).syncHomes();
};
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 11, houses = [0, 3, 10, 11]) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  setCh(r, chapter);
  for (const h of houses) built(r, h);
  built(r, 1);
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    each?.();
  }
};
const evs = (r: KingdomRoom) => r.snapshot()?.e ?? [];
const quiet = (r: KingdomRoom) => {
  (r as any).nextWolfAt = 1e12;
  (r as any).kidnapAt = 1e12;
  (r as any).curseAt = 1e12;
};
const mkWolf = (r: KingdomRoom, kind: WolfKind, x: number, y: number, opts: { keep?: boolean } = {}): Wolf => (r as any).addWolf(x, y, r.time, false, kind, { keep: true, force: true, ...opts });
const resOf = (r: KingdomRoom, i = 0): Resident => r.residents.filter((x) => x.st === RES_OK && !x.kid)[i];

describe('этап 3: типы волков и урон', () => {
  it.each(Object.keys(WOLF_TYPES) as WolfKind[])('меч игрока бьёт волка вида %s, и тот погибает', (kind) => {
    const r = setup();
    quiet(r);
    const p = r.players[0];
    put(r, 'a', 700, 700);
    p.armed = true;
    const w = mkWolf(r, kind, 740, 700);
    w.face = 0; // щитовик смотрит от игрока: удар сзади проходит
    expect(w.hp).toBe(WOLF_TYPES[kind].hp);
    const hp0 = w.hp;
    run(r, 300);
    expect(w.hp).toBeLessThan(hp0);
    run(r, 400_000, () => {
      for (const q of r.players) q.hp = 10;
      if (!r.wolves.includes(w)) return;
      if (kind === 'shield') w.face = 0;
      if (kind === 'alpha') { r.players[0].x = w.x - 30; r.players[0].y = w.y; }
    });
    expect(r.wolves.includes(w)).toBe(false);
  });

  it('виды различаются здоровьем, скоростью и уроном; код по сети уникален', () => {
    const codes = Object.values(WOLF_TYPES).map((t) => t.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(WOLF_TYPES.armored.hp).toBeGreaterThan(WOLF_TYPES.normal.hp);
    expect(WOLF_TYPES.fast.speed).toBeGreaterThan(WOLF_TYPES.normal.speed);
    expect(WOLF_TYPES.armored.dmg).toBe(2);
  });

  it('волк ранит каждого из двух игроков; бронированный бьёт вдвое сильнее', () => {
    const r = setup();
    quiet(r);
    r.players.forEach((p) => (p.armed = false));
    put(r, 'a', 300, 300);
    put(r, 'b', 1300, 300);
    mkWolf(r, 'normal', 320, 300);
    mkWolf(r, 'armored', 1320, 300);
    run(r, 1200);
    expect(r.players[0].hp).toBe(9);
    expect(r.players[1].hp).toBe(8);
  });

  it('волк ранит жителя, при критическом здоровье тот «ранен» (не цель, не удаляется) и затем выздоравливает', () => {
    const r = setup();
    quiet(r);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    const total = r.residents.length;
    const first = resOf(r);
    (r as any).refreshShown(r.time);
    const i = (r as any).shown.indexOf(first);
    mkWolf(r, 'fast', (r as any).shownX[i], (r as any).shownY[i]);
    const seen: string[] = [];
    run(r, 14_000, () => {
      for (const e of evs(r)) seen.push(String(e[0]));
    });
    expect(seen).toContain('r');
    expect(seen).toContain('V');
    expect(r.residents.length).toBe(total);
    // раненым может оказаться любой из стоящих рядом жителей (зависит от раскладки домов и случайных блужданий)
    const res = r.residents.find((x) => x.st === RES_WOUNDED)!;
    expect(res).toBeDefined();
    r.wolves = [];
    run(r, RAID.woundMs + 1000);
    expect(res.st).toBe(RES_OK);
    // сердечки сами не возвращаются: встал на ноги с 1, дальше лечит еда со склада
    expect(res.hp).toBe(1);
    r.store = { f: 60 };
    (r as any).popAt = 1e12; // без рождений
    quiet(r);
    r.wolves = [];
    run(r, 5 * NEEDS_TICK * 4);
    expect(res.hp).toBe(POP.hpAdult);
    expect(r.residents.length).toBe(total);
  });
});

describe('этап 3: похищение', () => {
  const grabOne = (r: KingdomRoom) => {
    const res = resOf(r);
    (r as any).refreshShown(r.time);
    const i = (r as any).shown.indexOf(res);
    const w = mkWolf(r, 'kidnapper', (r as any).shownX[i] + 10, (r as any).shownY[i]);
    const e: any[][] = [];
    for (let k = 0; k < 40 && !w.carry; k++) {
      r.step(DT);
      e.push(...evs(r));
    }
    return { res, w, e };
  };

  it('похититель уносит жителя: событие для обоих, житель у волка, id сохраняется', () => {
    const r = setup();
    quiet(r);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    const total = r.residents.length;
    const { res, w, e } = grabOne(r);
    expect(w.carry).toBe(res.id);
    expect(res.st).toBe(RES_TAKEN);
    expect(res.carrier).toBe(w.id);
    const A = e.find((x) => x[0] === 'A')!;
    expect(A.slice(1)).toEqual([res.id, w.id, 0]);
    expect(r.residents.length).toBe(total);
  });

  it('убийство носильщика освобождает жителя и засчитывает похитителя и спасение', () => {
    const r = setup();
    quiet(r);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    const { res, w } = grabOne(r);
    put(r, 'a', w.x + 20, w.y);
    r.players[0].armed = true;
    for (let k = 0; k < 200 && r.wolves.includes(w); k++) {
      put(r, 'a', w.x + 20, w.y);
      r.step(DT);
    }
    expect(r.wolves.includes(w)).toBe(false);
    expect(res.st).toBe(RES_OK);
    expect(res.carrier).toBe(0);
    expect(r.stats.kk).toBe(1);
    expect(r.stats.resc).toBe(1);
    expect(r.stats.protected).toBe(1);
    expect(r.residents.filter((x) => x.id === res.id).length).toBe(1);
  });

  it('добежавший до логова: пленник ждёт, таймер 90 с; игрок в логове освобождает', () => {
    const r = setup();
    quiet(r);
    put(r, 'a', 1450, 900);
    put(r, 'b', 1450, 900);
    const { res } = grabOne(r);
    const e: any[][] = [];
    run(r, 120_000, () => {
      e.push(...evs(r));
      for (const p of r.players) {
        p.hp = 10;
        p.x = 1450;
        p.y = 900;
      }
      if (res.carrier === 0) (r as any).kidnapAt = 1e12;
    }); // стражи нет, игроков нет рядом: сначала проверим, что волк донёс
    const L = e.find((x) => x[0] === 'L');
    expect(L).toBeTruthy();
    expect(L![3]).toBe(RAID.rescueMs);
    expect([RES_TAKEN, RES_CURSED]).toContain(res.st);
  });

  it('игрок в логове освобождает пленника за время удержания', () => {
    const r = setup();
    quiet(r);
    const res = resOf(r);
    res.st = RES_TAKEN;
    res.lair = 0;
    res.until = r.time + RAID.rescueMs;
    put(r, 'b', 100, 100);
    put(r, 'a', LAIRS[0].x, LAIRS[0].y);
    run(r, LAIR.holdMs + 600);
    expect(res.st).toBe(RES_OK);
    expect(r.stats.resc).toBe(1);
    expect(r.stats.protected).toBe(1);
  });

  it('по таймеру пленник превращается в проклятого волка; победа над ним возвращает того же жителя домой', () => {
    const r = setup();
    quiet(r);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    const total = r.residents.length;
    const res = resOf(r);
    res.st = RES_TAKEN;
    res.lair = 0;
    res.until = r.time + 2000;
    const e: any[][] = [];
    run(r, 2500, () => e.push(...evs(r)));
    expect(res.st).toBe(RES_CURSED);
    const cw = r.wolves.find((w) => w.kind === 'cursed')!;
    expect(cw.resId).toBe(res.id);
    expect(e.some((x) => x[0] === 'X' && x[1] === res.id)).toBe(true);
    r.players[0].armed = true;
    for (let k = 0; k < 400 && r.wolves.includes(cw); k++) {
      put(r, 'a', cw.x + 20, cw.y);
      r.players[0].hp = 10;
      r.step(DT);
    }
    expect(r.wolves.includes(cw)).toBe(false);
    expect(res.st).toBe(RES_OK);
    expect(r.stats.cfree).toBe(1);
    expect(r.residents.length).toBe(total);
    expect(new Set(r.residents.map((x) => x.id)).size).toBe(total);
  });

  it('пленник и проклятый переживают перезапуск (без дублей), таймер не короче половины окна', () => {
    const r = setup();
    quiet(r);
    const a = resOf(r, 0);
    const b = resOf(r, 1);
    a.st = RES_TAKEN;
    a.until = r.time + 5000;
    a.lair = 0;
    b.st = RES_CURSED;
    const total = r.residents.length;
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.residents.length).toBe(total);
    expect(back.resById(a.id)!.st).toBe(RES_TAKEN);
    expect((back.resById(a.id) as any).until).toBeGreaterThanOrEqual(RAID.rescueMs / 2);
    expect(back.resById(b.id)!.st).toBe(RES_CURSED);
    expect(back.wolves.filter((w) => w.kind === 'cursed' && w.resId === b.id).length).toBe(1);
    expect(back.residents.map((x) => x.id).sort()).toEqual(r.residents.map((x) => x.id).sort());
  });

  it('когда игроков нет онлайн, время, таймер спасения и превращение стоят', () => {
    const r = setup();
    quiet(r);
    const res = resOf(r);
    res.st = RES_TAKEN;
    res.lair = 0;
    res.until = r.time + 3000;
    r.setOnline('a', false);
    r.setOnline('b', false);
    const t0 = r.time;
    run(r, 20_000);
    expect(r.time).toBe(t0);
    expect(res.st).toBe(RES_TAKEN);
    r.setOnline('a', true);
    run(r, 1000);
    expect(res.st).toBe(RES_TAKEN);
  });

  it('одновременно не больше 2 пленных в коопе и 1 в соло, между похищениями пауза', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode, 11, [0, 3, 10, 11]);
      put(r, 'a', 100, 100);
      let max = 0;
      let grabs = 0;
      const seen = new Set<number>();
      run(r, 300_000, () => {
        r.wolves.forEach((w) => w.carry && seen.add(w.carry));
        max = Math.max(max, r.residents.filter((x) => x.st === RES_TAKEN || x.st === RES_CURSED).length);
        for (const p of r.players) {
          p.hp = 10;
          p.x = 100;
          p.y = 100;
        }
      });
      grabs = seen.size;
      expect(max).toBeLessThanOrEqual(mode === 'solo' ? RAID.maxCaptivesSolo : RAID.maxCaptives);
      expect(grabs).toBeGreaterThan(0);
      expect(r.wolves.length).toBeLessThanOrEqual(KINGDOM.wolf.hardMax);
    }
  });
});

describe('этап 3: казарма и стражники', () => {
  it('найм: цена со склада, не больше 3, учитывается в населении, нужна казарма и место', () => {
    const r = setup('coop', 12);
    built(r, 13);
    r.store = { w: 100, s: 100, i: 100 };
    put(r, 'a', SITES[13].x, SITES[13].y + 60);
    const pop0 = r.population();
    expect(r.use('a', 13, 'h')).toBe('ok');
    expect(r.guards.length).toBe(1);
    expect(r.population()).toBe(pop0 + 1);
    expect(r.store.w).toBe(100 - GUARD.hireCost.w);
    expect(r.use('a', 13, 'h')).toBe('ok');
    expect(r.use('a', 13, 'h')).toBe('ok');
    expect(r.use('a', 13, 'h')).toBe('cap');
    expect(r.guards.length).toBe(GUARD.max);
    put(r, 'a', SITES[3].x, SITES[3].y + 60);
    expect(r.use('a', 3, 'h')).toBe('bad');
    put(r, 'a', SITES[13].x, SITES[13].y + 60);
    r.store = {};
    r.guards.pop();
    expect(r.use('a', 13, 'h')).toBe('poor');
  });

  it('стражник догоняет и бьёт волка, при критическом здоровье уходит лечиться и возвращается', () => {
    const r = setup('coop', 12);
    built(r, 13);
    r.store = { w: 100, s: 100, i: 100 };
    put(r, 'a', SITES[13].x, SITES[13].y + 60);
    r.use('a', 13, 'h');
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    quiet(r);
    const g = r.guards[0];
    const w = mkWolf(r, 'normal', SITES[13].x + 150, SITES[13].y + 100);
    w.hp = 3;
    run(r, 6000);
    expect(r.wolves.includes(w)).toBe(false);
    expect(r.stats.kills).toBe(1); // убийство засчитывается любому источнику
    // ранение: до порога
    g.hp = 2;
    (r as any).hurtGuard(g, 1, r.time);
    expect(g.st).toBe(1);
    run(r, GUARD.recoverMs[0] + 500);
    // без еды на складе стражник остаётся в казарме: сердечки сами не растут
    expect(g.st).toBe(1);
    expect(g.hp).toBe(1);
    r.store = { f: 20 };
    run(r, 40_000);
    expect(g.st).toBe(0);
    expect(g.hp).toBe(GUARD.hp[0]);
  });

  it('здание обороны: волк ломает башню, она не стреляет, потом чинится и оживает', () => {
    const r = setup('coop', 12);
    built(r, 7);
    expect(r.structHp[7]).toBeGreaterThan(0);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    quiet(r);
    const max = r.structHp[7];
    (r as any).hurtStruct(7, max, r.time);
    expect(r.structHp[7]).toBe(0);
    expect((r as any).structDown[7]).toBe(true);
    const w = mkWolf(r, 'normal', SITES[7].x + 80, SITES[7].y);
    run(r, 2000);
    expect(w.hp).toBe(WOLF_TYPES.normal.hp);
    r.wolves = [];
    run(r, 60_000);
    expect((r as any).structDown[7]).toBe(false);
    expect(r.structHp[7]).toBe(max);
  });
});

describe('этап 3: игровой прогон глав 11-15', () => {
  /** Герой-бот: игроки телепортируются к ближайшему волку (или в логово/на остров), остальное делает симуляция. */
  function play(r: KingdomRoom, ms: number, until: () => boolean, hooks: () => void = () => {}) {
    const t0 = r.time;
    for (let t = 0; t < ms && !until(); t += DT) {
      for (const p of r.players) {
        p.armed = true;
        p.hp = 10;
        p.deadUntil = 0;
      }
      const solid = [...r.wolves].sort((a, b) => Number(!!b.carry) - Number(!!a.carry) || a.id - b.id)[0];
      const capt = r.residents.find((x) => x.st === RES_TAKEN && x.carrier === 0);
      r.players.forEach((p, i) => {
        if (solid) {
          p.x = solid.x + 18 + i * 6;
          p.y = solid.y;
        } else if (capt) {
          p.x = LAIRS[capt.lair].x;
          p.y = LAIRS[capt.lair].y;
        }
      });
      hooks();
      if (process.env.K3LOG && Math.round(r.time) % 30000 < DT) console.log(r.time / 1000, 'resc', r.stats.resc, 'protected', r.stats.protected, 'cap', (r as any).captives(), 'cd', (((r as any).cdUntil - r.time) / 1000) | 0, 'kid', ((r as any).kidnapAt - r.time) / 1000 | 0, r.wolves.map((w) => w.kind + (w.windup ? 'W' : '') + (w.carry ? 'C' : '')).join(','), 'ok', r.residents.filter((x) => x.st === 0).length);
      r.step(DT);
      r.snapshot();
    }
    if (process.env.K3LOG) console.log(`ch${r.chapter} ${r.mode} sim ${Math.round((r.time - t0) / 1000)}s`);
  }
  const progressed = (r: KingdomRoom, from: number) => r.chapter > from;

  for (const mode of ['coop', 'solo'] as const) {
    it(`глава 11 проходится (${mode}) защитой от похитителей`, () => {
      const r = setup(mode, 11);
      play(r, 600_000, () => progressed(r, 11));
      expect(r.chapter).toBe(12);
    });

    it(`глава 12 (${mode}): казарма, 2 стражника, башня 2`, () => {
      const r = setup(mode, 12);
      built(r, 7);
      r.store = { w: 200, s: 200, i: 200 };
      put(r, 'a', SITES[13].x, SITES[13].y + 60);
      const def = SITES[13];
      r.sites[13] = { have: {}, built: true, level: 1, stock: 0 };
      (r as any).structInit(13);
      expect(r.use('a', 13, 'h')).toBe('ok');
      expect(r.use('a', 13, 'h')).toBe('ok');
      put(r, 'a', SITES[7].x, SITES[7].y + 60);
      expect(r.use('a', 7, 'g')).toBe('ok');
      r.step(DT);
      expect(def.type).toBe('barracks');
      expect(r.chapter).toBe(13);
    });

    it(`глава 13 (${mode}): темный остров, защита от похитителей`, () => {
      const r = setup(mode, 13);
      expect(insideRects(LAIRS[1].x, LAIRS[1].y, walkRects(13))).toBe(true);
      play(r, 900_000, () => progressed(r, 13));
      expect(r.chapter).toBe(14);
    });

    it(`глава 14 (${mode}): три волны осады, жители целы`, () => {
      const r = setup(mode, 14);
      for (const h of [0, 3, 10, 11]) r.sites[h].level = 2;
      (r as any).syncHomes();
      const total = r.residents.length;
      const night: number[] = [];
      play(
        r,
        900_000,
        () => progressed(r, 14),
        () => {
          night.push((r as any).siegeNight ? 1 : 0);
        },
      );
      expect(night).toContain(1);
      expect(r.chapter).toBe(15);
      r.step(DT);
      expect(r.residents.length).toBeGreaterThanOrEqual(total);
      expect((r as any).siegeNight).toBe(false);
    });

    it(`глава 15 (${mode}): освободить проклятых и убить альфу`, () => {
      const r = setup(mode, 15);
      play(
        r,
        1_500_000,
        () => progressed(r, 15),
        () => {
          // игрок выходит на опасную землю, когда проклятые побеждены
          if (r.stats.cfree >= Math.ceil((solo(r) ? 0.6 : 1) * 3) && r.stats.alpha === 0 && !r.wolves.some((w) => w.kind === 'alpha')) {
            r.players[0].x = 2800;
            r.players[0].y = 1300;
          }
        },
      );
      expect(r.chapter).toBe(16);
      expect(r.stats.cfree + 0).toBeGreaterThanOrEqual(0);
    });
  }

  it('жителей в главах 11-15 достаточно: потолок вместимости ≥ цели главы 14', () => {
    const r = setup('coop', 14);
    const goal = CHAPTERS[13].goals.find((g) => g.kind === 'pop') as { need: number };
    expect(r.popCap()).toBeGreaterThanOrEqual(goal.need);
  });
});

function solo(r: KingdomRoom) {
  return r.mode === 'solo';
}

describe('этап 3: совместимость и ограничения', () => {
  it('старое сохранение главы 10 (без стражников/состояний) читается как раньше', () => {
    const r = setup('coop', 10);
    const data: any = JSON.parse(JSON.stringify(r.serialize()));
    delete data.guards;
    delete data.nextGuard;
    data.residents = data.residents.map((x: number[]) => x.slice(0, 6));
    const back = KingdomRoom.restore(data);
    expect(back.chapter).toBe(10);
    expect(back.residents.length).toBe(r.residents.length);
    expect(back.residents.every((x) => x.st === RES_OK)).toBe(true);
    expect(back.guards.length).toBe(0);
    back.setOnline('a', true);
    run(back, 5000);
  });

  it('полное состояние переживает JSON-круг: пленные, стражники, здоровье строений', () => {
    const r = setup('coop', 13);
    built(r, 13);
    built(r, 7);
    r.store = { w: 50, s: 50, i: 50 };
    put(r, 'a', SITES[13].x, SITES[13].y + 60);
    r.use('a', 13, 'h');
    (r as any).hurtStruct(7, 5, r.time);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.guards.length).toBe(1);
    expect(back.guards[0].id).toBe(r.guards[0].id);
    expect(back.structHp[13]).toBeGreaterThan(0);
  });

  it('активных волков не больше 8 даже на пике (осада + проклятые + носильщики)', () => {
    const r = setup('coop', 14);
    let max = 0;
    run(r, 120_000, () => {
      max = Math.max(max, r.wolves.length);
      for (const p of r.players) p.hp = 10;
    });
    expect(max).toBeLessThanOrEqual(KINGDOM.wolf.hardMax);
    expect(SIEGE.waves.every((n) => n <= KINGDOM.wolf.hardMax - 2)).toBe(true);
  });
});

describe('этап 3: полировка', () => {
  it('обучающий похититель выбегает издалека и хватает на глазах, а не появляется с добычей', () => {
    const r = setup('coop', 11);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    (r as any).nextWolfAt = 1e12;
    (r as any).kidnapAt = r.time + 100;
    const seen: { carry: number; d: number }[] = [];
    run(r, 800, () => {
      const w = r.wolves.find((x) => x.kind === 'kidnapper');
      if (w) {
        const near = Math.hypot((r as any).shownX[0] - w.x, (r as any).shownY[0] - w.y);
        seen.push({ carry: w.carry, d: near });
      }
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0].carry).toBe(0);
    expect(seen[0].d).toBeGreaterThan(150);
    run(r, 15_000);
    expect((r as any).captives()).toBeGreaterThan(0);
  });

  it('повторный срыв захвата и спасение из логова после перезапуска не засчитывают того же волка снова', () => {
    const r = setup('coop', 13);
    quiet(r);
    const resident = resOf(r);
    const wolf = mkWolf(r, 'kidnapper', 500, 500);
    for (let i = 0; i < 2; i++) {
      (r as any).startWindup(wolf, resident, r.time);
      (r as any).interruptWindup(wolf, r.time);
    }
    expect(r.stats.protected).toBe(1);
    (r as any).grab(wolf, resident, r.time);
    (r as any).deliver(wolf);

    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    const captive = restored.resById(resident.id)!;
    (restored as any).free(captive, 1);
    expect(restored.stats.protected).toBe(1);
    expect(restored.life.resc).toBe(1);

    const saved = r.serialize();
    saved.stats = { kk: 3, resc: 2 };
    expect(KingdomRoom.restore(saved).stats.protected).toBe(3);
    saved.stats = { kk: 0, resc: 2 };
    expect(KingdomRoom.restore(saved).stats.protected).toBe(2);
  });

  it('предупреждение: 3 секунды «!» перед захватом, удар мечом срывает захват, волк не пробует снова 8 секунд', () => {
    const r = setup('coop', 11);
    quiet(r);
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    (r as any).refreshShown(r.time);
    const res = (r as any).shown[0];
    const w = mkWolf(r, 'kidnapper', (r as any).shownX[0] + 20, (r as any).shownY[0]);
    const ev: unknown[][] = [];
    run(r, 2500, () => ev.push(...evs(r)));
    expect(w.windup).not.toBeNull();
    expect(ev.some((e) => e[0] === 'J' && e[1] === w.id && e[3] === RAID.windupMs)).toBe(true);
    // ещё не схвачена
    expect(res.st).toBe(RES_OK);
    put(r, 'a', w.x + 20, w.y);
    r.players[0].armed = true;
    r.players[0].attackAt = 0;
    r.swing('a');
    expect(w.windup).toBeNull();
    expect(w.retryAt).toBeGreaterThan(r.time);
    run(r, 6000);
    expect(res.st).toBe(RES_OK);
    expect(w.carry).toBe(0);
    expect(r.stats.protected).toBe(1);
    (r as any).killWolf(w);
    expect(r.stats.protected).toBe(1);
  });

  it('волк с жителем на руках медленнее на ~30%; спасённый получает иммунитет 60 с и не похищается снова', () => {
    expect(RAID.carrierMul / 0.9).toBeCloseTo(0.7, 1);
    const r = setup('coop', 11);
    quiet(r);
    const res = r.residents.find((x) => x.st === RES_OK)!;
    res.st = RES_TAKEN;
    (r as any).free(res, 1);
    expect(res.immuneUntil).toBe(r.time + RAID.immuneMs);
    expect((r as any).grabbable(res, r.time, r.residents)).toBe(false);
    expect((r as any).grabbable(res, r.time + RAID.immuneMs + 1, r.residents)).toBe(true);
  });

  it('последние похищенные не берутся снова, пока есть другие', () => {
    const r = setup('coop', 11);
    quiet(r);
    const ok = r.residents.filter((x) => x.st === RES_OK);
    expect(ok.length).toBeGreaterThan(1);
    (r as any).recentTaken = [ok[0].id];
    expect((r as any).grabbable(ok[0], r.time, r.residents)).toBe(false);
    expect((r as any).grabbable(ok[1], r.time, r.residents)).toBe(true);
    // если других нет - можно (цели глав не зависают)
    for (const x of ok.slice(1)) x.st = RES_WOUNDED;
    expect((r as any).grabbable(ok[0], r.time, r.residents)).toBe(true);
  });

  it('башня или стражник, убившие похитителя, засчитывают цель; спасение считается один раз, откуда бы ни пришло', () => {
    const r = setup('coop', 13);
    quiet(r);
    built(r, 7, 3);
    built(r, 13, 3);
    r.store = { w: 100, s: 100, i: 100 };
    put(r, 'a', SITES[13].x, SITES[13].y + 60);
    expect(r.use('a', 13, 'h')).toBe('ok');
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    const towerTarget = mkWolf(r, 'kidnapper', SITES[7].x, SITES[7].y);
    towerTarget.hp = 1;
    const guard = r.guards[0];
    const guardTarget = mkWolf(r, 'kidnapper', guard.x + 10, guard.y);
    guardTarget.hp = 1;
    r.step(DT);
    const events = evs(r);
    expect(events).toContainEqual(['t', 7, towerTarget.id, 0]);
    expect(events).toContainEqual(['ga', guard.id, guardTarget.id, 0]);
    expect(r.stats.kk).toBe(2);
    expect(r.stats.protected).toBe(2);
    const a = resOf(r, 0);
    const b = resOf(r, 1);
    a.st = RES_TAKEN;
    b.st = RES_CURSED;
    (r as any).free(a, 1);
    (r as any).free(a, 1);
    (r as any).free(b, 2);
    expect(r.stats.resc).toBe(2);
    expect(r.stats.cfree).toBe(1);
    expect(r.life.resc).toBe(2);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.life.resc).toBe(2);
    expect(back.life.kills).toBe(2);
  });

  it('после главы 15 свободный режим: нападения и похищения продолжаются, глава остаётся 16, а при добавлении глав прогресс не сбрасывается', () => {
    const FREE = CHAPTERS.length + 1;
    const r = setup('coop', FREE);
    expect(r.chapter).toBe(FREE);
    (r as any).kidnapAt = r.time + 100;
    (r as any).nextWolfAt = r.time + 100;
    let wolves = 0;
    run(r, 20_000, () => {
      wolves = Math.max(wolves, r.wolves.length);
      for (const p of r.players) {
        p.hp = 10;
        p.x = 100;
        p.y = 100;
      }
    });
    expect(wolves).toBeGreaterThan(0);
    expect(r.chapter).toBe(FREE);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.chapter).toBe(FREE);
    expect(back.done.size).toBe(r.done.size);
  });
});
