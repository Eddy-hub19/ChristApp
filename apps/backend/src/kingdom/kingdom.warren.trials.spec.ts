import { ACCUSE, MIRRORS, RACE, raceCell, raceTile, TORCHES, traceBeam, Trials, VENT } from './kingdom.warren.trials';

const seenSet = () => {
  const s = new Set<number>();
  return { s, seen: (id: number) => s.has(id) };
};

const run = (t: Trials, seen: Set<number>, op: string, at: readonly number[], T = 0) => {
  const res = t.command(0, op, at[0], at[1], (id) => seen.has(id), T);
  for (const e of res.events) if (e.k === 'point') seen.add(e.id);
  return res.r;
};

describe('головоломки Варрена 54-58', () => {
  it('кладовые: без выноса гнили и схемы труб вентилятор не гонит воздух', () => {
    const t = new Trials();
    const { s } = seenSet();
    expect(run(t, s, 'fan', VENT.fan)).toBe('locked');
    for (const r of VENT.rot) {
      expect(run(t, s, 'rot', r)).toBe('ok');
      expect(run(t, s, 'compost', VENT.compost)).toBe('ok');
    }
    VENT.answer.forEach((n, i) => {
      for (let k = 0; k < n; k++) run(t, s, `valve:${i}`, VENT.valves[i]);
    });
    expect(run(t, s, 'fan', VENT.fan)).toBe('ok');
    expect([...s].sort((a, b) => a - b)).toEqual([9, 10, 11]);
    expect(Trials.restore(t.serialize()).valves).toEqual([...VENT.answer]);
  });

  it('лунные грядки: каждая грядка достижима, точки идут по порядку 16, 15, 17', () => {
    for (const bed of MIRRORS.beds) {
      const ok = [0, 1, 2].some((moon) => [0, 1, 2, 3, 4, 5, 6, 7].some((m) => {
        const b = traceBeam(moon, m);
        return b.out === bed.out && b.at === bed.at;
      }));
      expect([bed.point, ok]).toEqual([bed.point, true]);
    }
    const t = new Trials();
    const { s } = seenSet();
    const order: number[] = [];
    // перебор зеркал по одному повороту: как игрок, без одновременных действий
    for (let moonTurn = 0; moonTurn < 9; moonTurn++) {
      for (const m of [0, 1, 0, 2, 0, 1, 0, 2]) {
        run(t, s, `mirror:${m}`, MIRRORS.spots[m]);
        for (const id of s) if (!order.includes(id)) order.push(id);
      }
      run(t, s, 'moon', MIRRORS.dial);
    }
    expect(order).toEqual([16, 15, 17]);
  });

  it('факелы и обвинение: по одному игроку хватает, неверное обвинение без штрафа кроме паузы', () => {
    const t = new Trials();
    const { s } = seenSet();
    for (const h of TORCHES.holders) {
      expect(run(t, s, 'torch', TORCHES.stand)).toBe('ok');
      expect(run(t, s, 'mount', h)).toBe('ok');
    }
    expect(s.has(18)).toBe(true);
    expect(run(t, s, `accuse:${ACCUSE.answer}`, [0, 0])).toBe('locked');
    s.add(21).add(22);
    expect(run(t, s, 'accuse:baker:seeds', [0, 0], 1000)).toBe('bad');
    expect(run(t, s, `accuse:${ACCUSE.answer}`, [0, 0], 2000)).toBe('cooldown');
    expect(run(t, s, `accuse:${ACCUSE.answer}`, [0, 0], 1000 + ACCUSE.cooldownMs)).toBe('ok');
  });

  /** Кратчайший путь по клеткам, где вода непроходима, а мостики и плоты считаются твёрдыми. */
  const path = (from: string, to: string, closed = ''): [number, number][] | null => {
    const start = raceCell(from).map((v) => Math.floor(v / RACE.cell)) as [number, number];
    const prev = new Map<string, [number, number] | null>([[start.join(), null]]);
    const q = [start];
    for (const c of q) {
      if (RACE.map[c[1]][c[0]] === to) {
        const out = [c];
        while (prev.get(out[0].join())) out.unshift(prev.get(out[0].join())!);
        return out;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n: [number, number] = [c[0] + dx, c[1] + dy];
        const tile = RACE.map[n[1]]?.[n[0]] ?? '#';
        if (tile === '#' || tile === '~' || closed.includes(tile) || prev.has(n.join())) continue;
        prev.set(n.join(), c);
        q.push(n);
      }
    }
    return null;
  };

  it('трасса: к каждому флагу есть путь, упавший возвращается к своему флагу, в одиночку мостик успевается', () => {
    expect(path('S', '1')).not.toBeNull();
    expect(path('1', '2')).not.toBeNull();
    expect(path('2', '3')).not.toBeNull();
    const t = new Trials();
    const { s } = seenSet();
    expect(run(t, s, 'race', RACE.enter)).toBe('ok');
    const c = t.race.get(0)!;
    // мостик поднят - падаем и начинаем со старта
    const bridge = raceCell('b');
    Object.assign(c, { x: bridge[0], y: bridge[1] });
    expect(t.step(0, 0, 0, 0)).toEqual([{ k: 'fall', slot: 0 }]);
    expect([c.x, c.y]).toEqual(raceCell('S'));
    const lever = raceCell('L');
    Object.assign(c, { x: lever[0], y: lever[1] });
    t.step(0, 0, 0, 0);
    expect(t.bridgeDown(RACE.bridgeMs - 1)).toBe(true);
    // от рычага до мостика бежать меньше, чем он опущен
    const [bx, by] = bridge;
    expect(Math.hypot(bx - lever[0], by - lever[1]) / 150).toBeLessThan(RACE.bridgeMs / 1000 / 2);
    for (const f of ['1', '2', '3']) {
      const [x, y] = raceCell(f);
      expect(raceTile(x, y)).toBe(f);
      if (!t.race.has(0)) break;
      Object.assign(t.race.get(0)!, { x, y });
      for (const e of t.step(0, 0, 0, 0)) if (e.k === 'point') s.add(e.id);
    }
    expect([...s].sort((a, b) => a - b)).toEqual([12, 13, 14]);
    expect(t.race.size).toBe(0);
  });

  it('«Быстрее зайцев»: финиш раньше кролика - первое место, позже - нет, но гонку можно повторить', () => {
    const finish = (t: Trials, slot: number, T: number) => {
      const out = [] as unknown[];
      for (const f of ['1', '2', '3']) {
        const [x, y] = raceCell(f);
        Object.assign(t.race.get(slot)!, { x, y });
        out.push(...t.step(slot, 0, 0, T));
      }
      return out;
    };
    const t = new Trials();
    const done = () => true;
    const start = (slot: number, T: number) => t.command(slot, 'race', RACE.enter[0], RACE.enter[1], done, T);
    expect(start(0, 1000).events).toContainEqual({ k: 'rabbit', ms: RACE.rabbitMs });
    const slow = finish(t, 0, 1001 + RACE.rabbitMs);
    expect(slow).toContainEqual({ k: 'finish', first: false });
    expect(slow).not.toContainEqual({ k: 'ach', id: 'hareRacer' });
    expect(start(0, 100_000).r).toBe('ok');
    // напарник присоединился позже - время кролика общее
    expect(start(1, 105_000).events).toContainEqual({ k: 'rabbit', ms: RACE.rabbitMs - 5000 });
    expect(finish(t, 1, 100_000 + RACE.rabbitMs)).toContainEqual({ k: 'ach', id: 'hareRacer' });
    expect(t.race.size).toBe(0);
  });
});
