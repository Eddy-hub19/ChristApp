import { BIRDS, Flocks } from './kingdom.birds';

const DT = 100;
/** Прогоняет час игры и считает, сколько птиц в небе в среднем и как велики стайки. */
function watch(night: boolean) {
  const f = new Flocks();
  let sum = 0;
  let peak = 0;
  let ticks = 0;
  const groups: number[] = [];
  const gaps = new Set<number>();
  let last = 0;
  for (let T = 0; T < 3_600_000; T += DT) {
    const born = f.step(T, [{ x: 1000, y: 1000 }], night);
    if (born.length) {
      groups.push(born.length);
      if (last) gaps.add(T - last);
      last = T;
    }
    sum += f.list.length;
    peak = Math.max(peak, f.list.length);
    ticks++;
  }
  return { avg: sum / ticks, peak, groups, gaps };
}

describe('птицы', () => {
  // раньше: одна птица каждые 3,2 с, живёт 17 с, в небе около 5
  const BEFORE = 17_000 / 3_200;

  it('днём в небе на 50-70% меньше прежнего, стайками по 1-3 с разными паузами', () => {
    const d = watch(false);
    expect(d.avg).toBeGreaterThan(BEFORE * 0.3);
    expect(d.avg).toBeLessThan(BEFORE * 0.5);
    expect(d.peak).toBeLessThanOrEqual(BIRDS.max);
    expect(new Set(d.groups)).toEqual(new Set([1, 2, 3]));
    expect(d.gaps.size).toBeGreaterThan(20);
  });

  it('ночью заметно тише, но птицы есть', () => {
    const n = watch(true);
    expect(n.avg).toBeGreaterThan(0);
    expect(n.avg).toBeLessThan(watch(false).avg / 3);
    expect(Math.max(...n.groups)).toBe(1);
  });
});
