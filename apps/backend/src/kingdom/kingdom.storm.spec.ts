import { CARGO, LEAK, Passage, SAIL, Storm, STORM } from './kingdom.storm';

const run = (s: Storm, ms: number, near = () => true, take = false) => {
  const seen: string[] = [];
  for (let t = 0; t < ms; t += 100) {
    if (take && s.tasks[0]) s.take(0, s.tasks[0].id);
    const r = s.step(100, near);
    if (r) seen.push(r);
    if (r === 'crash') break;
  }
  return seen;
};

describe('шторм главы 11', () => {
  it('всегда заканчивается ударом о риф и выбрасывает на берег', () => {
    const s = new Storm(false);
    expect(run(s, STORM.ms + STORM.crashMs + 1000)).toEqual(['crash']);
  });

  it('незаделанные течи приближают крушение, работа отодвигает', () => {
    const idle = new Storm(false);
    const busy = new Storm(false);
    run(idle, 60_000);
    const events = run(busy, 60_000, () => true, true);
    expect(busy.flood).toBeLessThan(idle.flood);
    expect(busy.fixed).toBeGreaterThan(4);
    expect(events).toContain('sail');
  });

  it('первой появляется течь, второй - парус, позже груз; ушедший от точки не работает', () => {
    const s = new Storm(true);
    run(s, 15_000, () => false);
    expect(s.tasks.map((x) => x.kind)).toEqual([LEAK, SAIL, CARGO]);
    s.take(0, s.tasks[0].id);
    s.step(100, () => false);
    expect(s.tasks[0].done).toBe(0);
  });
});

describe('переход перед штормом', () => {
  it('считает только путь под ходом за бухтой', () => {
    const p = new Passage();
    p.step(10_000, 60, true);
    p.step(10_000, 2, false);
    expect(p.pct).toBe(0);
    p.step(10_000, 60, false);
    expect(p.pct).toBe(30);
    expect(p.ready).toBe(false);
    p.step(30_000, -60, false);
    expect(p.ready).toBe(true);
    expect(p.pct).toBe(100);
  });
});
