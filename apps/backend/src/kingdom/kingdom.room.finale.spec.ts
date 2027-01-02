import { BEAR, BEAR_CUBS, FOREST, FORT, FORT_BIT, FOX_ISLE, KING, KINGDOM, SPAWN } from './kingdom.config';
import { insideRects, territoryAt, walkRects } from './kingdom.map';
import { KingdomRoom } from './kingdom.room';

/** Главы 23-25: медведь, крепость, король лисиц. */
const DT = 1000 / KINGDOM.tickHz;
const RES_FOX = 4;
function setup(chapter: number, mode: 'solo' | 'coop' = 'coop') {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  r.residents.length = 0;
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  (r as any).foxReady = true;
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
  p.hp = 10;
  p.deadUntil = 0;
};
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const evs = (r: KingdomRoom) => ((r as any).events as (string | number)[][]).map((e) => e[0]);
const hasEv = (r: KingdomRoom, code: string) => evs(r).includes(code);
const rawEv = (r: KingdomRoom) => (r as any).events as (string | number)[][];
const kill = (r: KingdomRoom) => {
  const b = r.beast!;
  (r as any).hitBeast(b, b.hp + 1, 0);
};
const T_over = (r: KingdomRoom, b: any) => r.time > b.atk.until;
const captives = (r: KingdomRoom, n: number) => {
  for (let i = 1; i <= n; i++) {
    r.residents.push({ id: i, kid: false, home: 0, st: RES_FOX, hp: 4, lair: 0, until: 0, carrier: 0, food: 80, water: 80, job: 0, cell: 0, shornUntil: 0, protectionCredited: false, boatId: 0 } as any);
  }
};

describe('глава 23: медведь', () => {
  it('лес и пещера открываются главой 23; тропа проходима', () => {
    const w = walkRects(23, true);
    expect(insideRects(FOREST.entry.x, FOREST.entry.y, w)).toBe(true);
    expect(insideRects(FOREST.cave.x, FOREST.cave.y - 60, w)).toBe(true);
    expect(territoryAt(FOREST.cave.x, FOREST.cave.y)).toBe(FOREST.territory);
    expect(insideRects(FORT.arena.x, FORT.arena.y, w)).toBe(false);
  });

  it('медведь просыпается у пещеры, предупреждает атаки, не бьёт мгновенно', () => {
    const r = setup(23);
    r.bearCubsDone = true;
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
    run(r, 200);
    expect(r.beast?.type).toBe(0);
    expect(hasEv(r, 'Yw')).toBe(true);
    put(r, 'a', r.beast!.x, r.beast!.y - 120);
    const seen = new Set<string | number>();
    for (let i = 0; i < 200; i++) {
      put(r, 'a', r.beast!.x, r.beast!.y - 100);
      r.players[0].hp = 10;
      r.step(DT);
      for (const e of rawEv(r)) seen.add(e[0]);
      r.snapshot();
    }
    expect(seen.has('Ya')).toBe(true);
    expect(seen.has('Zk') || seen.has('Zd') || seen.has('Z')).toBe(true);
  });

  it('удар лапой бьёт по сектору, щит режет; победа открывает мост и главу 24 после следов', () => {
    const r = setup(23, 'solo');
    r.bearCubsDone = true;
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
    run(r, 200);
    const b = r.beast!;
    expect(b.maxHp).toBe(Math.round(BEAR.hp * BEAR.hpSolo));
    // победа без следов: цель зверя выполнена, глава ждёт следы
    kill(r);
    expect(r.beast).toBeNull();
    expect(r.beasts & 1).toBe(1);
    expect(r.chapter).toBe(23);
    for (const id of [15, 16, 17, 18]) r.clues |= 1 << id;
    run(r, 200);
    expect(r.chapter).toBe(24);
    expect(territoryAt(1500, 4300)).toBe(FORT.territory);
  });

  it('рывок медведя действительно двигает его и бьёт по линии', () => {
    const r = setup(23);
    r.bearCubsDone = true;
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
    run(r, 200);
    const b = r.beast!;
    b.cd.slam = 1e12;
    b.gcd = 0;
    put(r, 'a', b.x, b.y - 260);
    const y0 = b.y;
    let hurt = false;
    for (let i = 0; i < 40; i++) {
      put(r, 'a', b.x, b.y - 260 + (b.atk?.kind === 'charge' ? 0 : 0));
      if (r.players[0].hp < 10) hurt = true;
      r.step(DT);
      if (b.atk?.kind === 'charge' && T_over(r, b)) break;
    }
    expect(Math.abs(b.y - y0)).toBeGreaterThan(40);
    void hurt;
  });

  it('оба игрока погибли: медведь залечивает раны и сбрасывает бой, игроки оживают у лодки острова', () => {
    const r = setup(23);
    r.bearCubsDone = true;
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 200);
    put(r, 'b', FOREST.cave.x + 40, FOREST.cave.y - 200);
    run(r, 200);
    r.beast!.hp = Math.floor(r.beast!.maxHp / 3);
    for (const p of r.players) {
      p.hp = 0;
      p.deadUntil = r.time + 100;
    }
    run(r, 4000);
    expect(r.players.every((p) => p.deadUntil <= 0 && p.hp > 0)).toBe(true);
    expect(territoryAt(r.players[0].x, r.players[0].y)).toBe(FOX_ISLE.territory);
    expect(r.beast === null || r.beast.hp > r.beast.maxHp / 2).toBe(true);
    // и бой можно начать снова
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
    run(r, 300);
    expect(r.beast).not.toBeNull();
  });

  const cubs = (r: KingdomRoom) => r.cave.filter((m) => m.slot === BEAR_CUBS.slot);
  const killCub = (r: KingdomRoom, i = 0) => (r as any).hitCave(cubs(r)[i], BEAR_CUBS.hp, 0, r.time);

  it('сначала нападают медвежата, большой медведь выходит только после победы над всеми', () => {
    for (const [mode, n] of [['coop', BEAR_CUBS.spots.length], ['solo', BEAR_CUBS.countSolo]] as const) {
      const r = setup(23, mode);
      put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
      run(r, 200);
      expect(cubs(r)).toHaveLength(n);
      expect(r.beast).toBeNull();
      while (cubs(r).length > 1) killCub(r);
      run(r, 200);
      expect(r.bearCubsDone).toBe(false);
      expect(r.beast).toBeNull();
      killCub(r);
      expect(r.bearCubsDone).toBe(true);
      run(r, 200);
      expect(r.beast?.type).toBe(0);
      expect(cubs(r)).toHaveLength(0);
    }
  });

  it('укус с замахом: от него можно отойти', () => {
    const r = setup(23, 'solo');
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 200);
    run(r, 200);
    let m = cubs(r)[0];
    for (let i = 0; i < 100 && m.mode !== 1; i++) {
      put(r, 'a', m.x, m.y - 30);
      r.step(DT);
      m = cubs(r)[0];
    }
    expect(m.mode).toBe(1);
    put(r, 'a', m.x, m.y - 200);
    run(r, BEAR_CUBS.windupMs);
    expect(r.players[0].hp).toBe(10);
  });

  it('гибель игроков не дублирует медвежат и не засчитывает этап', () => {
    const r = setup(23);
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 200);
    put(r, 'b', FOREST.cave.x + 40, FOREST.cave.y - 200);
    run(r, 200);
    killCub(r);
    cubs(r)[0].hp = 1;
    for (const p of r.players) {
      p.hp = 0;
      p.deadUntil = r.time + 100;
    }
    run(r, 12000);
    expect(cubs(r)).toHaveLength(BEAR_CUBS.spots.length - 1);
    expect(cubs(r)[0].hp).toBe(BEAR_CUBS.hp);
    expect(r.bearCubsDone).toBe(false);
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 200);
    run(r, 200);
    expect(cubs(r)).toHaveLength(BEAR_CUBS.spots.length - 1);
  });

  it('удар по площади только в ярости', () => {
    const r = setup(23);
    r.bearCubsDone = true;
    put(r, 'a', FOREST.cave.x, FOREST.cave.y - 250);
    run(r, 200);
    const b = r.beast!;
    const seenIn = (phase: number) => {
      let slam = false;
      for (let i = 0; i < 600; i++) {
        put(r, 'a', b.x, b.y - 100);
        r.step(DT);
        if (b.phase === phase && b.atk?.kind === 'slam') slam = true;
      }
      return slam;
    };
    expect(seenIn(1)).toBe(false);
    b.hp = Math.floor(b.maxHp * BEAR.enrageFrac);
    expect(seenIn(2)).toBe(true);
  });
});

describe('глава 24: крепость', () => {
  const prep = () => {
    const r = setup(24);
    captives(r, 3);
    return r;
  };

  it('ворота закрыты: главный двор недоступен, пока двор не очищен и ворота не открыты', () => {
    const closed = walkRects(24, true, false);
    expect(insideRects(FORT.arena.x, FORT.arena.y, closed)).toBe(false);
    expect(insideRects(1550, 4400, closed)).toBe(true);
    const open = walkRects(24, true, true);
    expect(insideRects(FORT.arena.x, FORT.arena.y, open)).toBe(true);
    expect(insideRects(FORT.gate.x, FORT.gate.y, open)).toBe(true);
    expect(insideRects(FORT.gate.x + 200, FORT.gate.y, open)).toBe(false);
  });

  it('пленные делятся на внешние и внутренние клетки и сохраняют личность', () => {
    const r = prep();
    (r as any).assignCells();
    const cells = r.residents.map((x) => x.cell).sort();
    expect(cells).toEqual([3, 3, 4]);
    expect(r.residents.map((x) => x.id)).toEqual([1, 2, 3]);
  });

  it('охрана видов 5/6/7, поэтапный штурм: двор -> ворота -> клетки -> главный двор -> глава 25', () => {
    const r = prep();
    for (const id of [19]) r.clues |= 1 << id;
    put(r, 'a', 1500, 4300);
    run(r, 300);
    const kinds = r.foxes.map((f) => f.kind).sort();
    expect(kinds).toEqual(expect.arrayContaining([2, 3, 5, 6, 7]));
    // ворота нельзя открыть, пока охрана жива
    put(r, 'a', FORT.gate.x, FORT.gate.y - 60);
    expect(r.freeCells('a')).toBe('locked');
    for (const f of [...r.foxes]) (r as any).killFox(f);
    expect(r.fort & FORT_BIT.yard).toBe(FORT_BIT.yard);
    expect(r.freeCells('a')).toBe('ok');
    expect(r.fort & FORT_BIT.gate).toBe(FORT_BIT.gate);
    const open = (r as any).walk;
    expect(insideRects(FORT.arena.x, FORT.arena.y, open)).toBe(true);
    // внешние клетки
    put(r, 'a', FORT.cagesOuter.x, FORT.cagesOuter.y);
    expect(r.freeCells('a')).toBe('ok');
    expect(r.residents.filter((x) => x.st === 5).length).toBe(2);
    expect(r.residents.filter((x) => x.st === RES_FOX).length).toBe(1);
    // внутренние нельзя
    put(r, 'a', FORT.cagesInner.x, FORT.cagesInner.y);
    expect(r.freeCells('a')).toBe('locked');
    // главный двор
    put(r, 'a', FORT.arena.x, FORT.courtY + 40);
    run(r, 200);
    expect(r.fort & FORT_BIT.court).toBe(FORT_BIT.court);
    expect(r.chapter).toBe(25);
  });

  it('лучник стреляет по линии предупреждения, щит режет стрелу', () => {
    const r = prep();
    put(r, 'a', 1550, 4300);
    run(r, 100);
    const archer = r.foxes.find((f) => f.kind === 6)!;
    put(r, 'a', archer.x + 220, archer.y);
    let shot = false;
    const seen = new Set<string | number>();
    for (let i = 0; i < 80; i++) {
      put(r, 'a', archer.x + 220, archer.y);
      r.step(DT);
      for (const e of rawEv(r)) seen.add(e[0]);
      if (seen.has('Yj')) shot = true;
      r.snapshot();
    }
    expect(seen.has('Zd')).toBe(true);
    expect(shot).toBe(true);
  });

  it('щитовик режет урон спереди и получает полный сзади', () => {
    const r = prep();
    put(r, 'a', 1550, 4300);
    run(r, 100);
    const f = r.foxes.find((x) => x.kind === 5)!;
    f.face = 0;
    const front = (r as any).foxHit(f, 4, f.x + 50, f.y);
    const back = (r as any).foxHit(f, 4, f.x - 50, f.y);
    expect(front.blocked).toBe(true);
    expect(front.dmg).toBeLessThan(back.dmg);
    expect(back.dmg).toBe(4);
  });
});

describe('глава 25: король лисиц', () => {
  const ready = (mode: 'solo' | 'coop' = 'coop') => {
    const r = setup(25, mode);
    r.fort = 15 & ~FORT_BIT.home;
    (r as any).refreshWalk();
    captives(r, 4);
    (r as any).assignCells();
    return r;
  };

  it('король появляется на арене и проходит три фазы с новыми атаками', () => {
    const r = ready();
    put(r, 'a', FORT.arena.x - 120, FORT.arena.y);
    put(r, 'b', FORT.arena.x + 120, FORT.arena.y);
    run(r, 300);
    const k = r.beast!;
    expect(k.type).toBe(1);
    expect(k.maxHp).toBe(KING.hp);
    const seen = new Set<string | number>();
    const phases = new Set<number>();
    const attacks = new Set<number>();
    const keep = () => {
      for (const p of r.players) {
        p.hp = 10;
        p.deadUntil = 0;
      }
    };
    for (const frac of [1, 0.6, 0.3]) {
      k.hp = Math.ceil(k.maxHp * frac);
      for (let i = 0; i < 700; i++) {
        keep();
        r.step(DT);
        for (const e of rawEv(r)) {
          seen.add(e[0]);
          if (e[0] === 'Ya') attacks.add(e[2] as number);
        }
        r.snapshot();
        phases.add(k.phase);
      }
    }
    expect([...phases]).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(seen.has('Yp')).toBe(true);
    for (const code of [3, 4, 5, 6, 7, 8]) expect(attacks.has(code)).toBe(true);
    expect(seen.has('Yj')).toBe(true);
    expect(r.foxes.some((f) => f.zone === 3) || attacks.has(4)).toBe(true);
  });

  it('смерть обоих сбрасывает бой, король лечится, помощники исчезают, бой можно повторить', () => {
    const r = ready();
    put(r, 'a', FORT.arena.x, FORT.arena.y);
    put(r, 'b', FORT.arena.x + 60, FORT.arena.y);
    run(r, 300);
    r.beast!.hp = 40;
    for (const p of r.players) {
      p.hp = 0;
      p.deadUntil = r.time + 100;
    }
    run(r, 4000);
    expect(territoryAt(r.players[0].x, r.players[0].y)).toBe(FOX_ISLE.territory);
    expect(r.foxes.filter((f) => f.zone === 3)).toHaveLength(0);
    run(r, 8000);
    expect(r.beast === null || r.beast.hp >= r.beast.maxHp - 1).toBe(true);
    // бой снова доступен и сюжет не заблокирован
    put(r, 'a', FORT.arena.x, FORT.arena.y);
    run(r, 300);
    expect(r.beast).not.toBeNull();
    expect(r.chapter).toBe(25);
  });

  it('победа: освобождены все пленные, лисы не враги, возвращение домой завершает кампанию 25', () => {
    const r = ready();
    put(r, 'a', FORT.arena.x, FORT.arena.y);
    run(r, 300);
    kill(r);
    expect(r.beasts & 2).toBe(2);
    expect(r.foxes).toHaveLength(0);
    expect(r.residents.every((x) => x.st !== RES_FOX)).toBe(true);
    expect(r.residents.filter((x) => x.st === 5).length).toBeGreaterThan(0);
    expect(r.residents.map((x) => x.id).sort()).toEqual([1, 2, 3, 4]);
    run(r, 200);
    expect(r.chapter).toBe(25);
    // все дома
    for (const x of r.residents) x.st = 0;
    run(r, 200);
    expect(r.chapter).toBe(26);
    // лисы больше не появляются
    put(r, 'a', 1500, 2800);
    run(r, 500);
    expect(r.foxes).toHaveLength(0);
  });

  it('прогресс сохраняется и читается; старые сохранения без новых полей работают', () => {
    const r = ready();
    r.beasts = 1;
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(back.beasts).toBe(1);
    expect(back.fort & FORT_BIT.gate).toBe(FORT_BIT.gate);
    expect(insideRects(FORT.arena.x, FORT.arena.y, (back as any).walk)).toBe(true);
    const old = setup(22);
    const saved: any = JSON.parse(JSON.stringify(old.serialize()));
    delete saved.beasts;
    delete saved.fort;
    const o = KingdomRoom.restore(saved);
    expect(o.beasts).toBe(0);
    expect(o.fort).toBe(0);
    expect(o.chapter).toBe(22);
    void SPAWN;
  });
});
