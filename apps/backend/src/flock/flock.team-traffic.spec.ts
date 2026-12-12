import { FlockManager } from './flock.manager';

/** Поддельные часы и ручной шаг арены: 100 мс на тик, без реальных таймеров. */
function setup(mode: 'snow' | 'castles', humans: number) {
  let clock = 1_000_000;
  const got: Record<string, { ev: string; payload: unknown; bytes: number }[]> = {};
  const mgr = new FlockManager(
    (key, ev, payload) => {
      const bytes = payload instanceof Uint8Array ? payload.length : JSON.stringify(payload ?? null).length;
      (got[key] ??= []).push({ ev, payload, bytes });
    },
    mulberry(5),
    () => clock,
    {},
    { loadProbe: () => ({ loopP99Ms: 0, cpuPct: 0 }) },
  );
  for (let i = 0; i < humans; i++) {
    const r = mgr.join(`c${i}`, `u${i}`, `P${i}`, 0, { mode, team: (i % 2) + 1 });
    if (!r.ok) throw new Error(r.error);
  }
  const arena = [...(mgr as unknown as { arenas: Map<number, { step(): void }> }).arenas.values()][0];
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      clock += 100;
      arena.step();
    }
  };
  return { mgr, got, tick, arena, clockNow: () => clock };
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Cm = { tm?: [number, number][]; sc: number[]; hp: number[] };
const cmOf = (got: ReturnType<typeof setup>['got'], key: string) => got[key].filter((e) => e.ev === 'cm').map((e) => e.payload as Cm);

describe.each(['snow', 'castles'] as const)('командный режим %s: трафик cm', (mode) => {
  it('состав команд tm: первый cm несёт его, дальше не повторяется, пока состав не изменился', () => {
    const { got, tick } = setup(mode, 2);
    expect(cmOf(got, 'c0').length).toBe(0);
    tick(1);
    tick(1);
    const first = cmOf(got, 'c0');
    expect(first.length).toBeGreaterThanOrEqual(1);
    expect(first[0].tm?.length).toBeGreaterThan(0);
    tick(80); // боты добираются до состава команд (состав меняется), потом стабилен
    const settled = cmOf(got, 'c0').length;
    tick(30); // 3 секунды без изменений (меньше TM_REFRESH_MS)
    const calm = cmOf(got, 'c0').slice(settled);
    expect(calm.length).toBeGreaterThan(5);
    // состав не менялся: tm допустим лишь как страховочное повторение (раз в 5 с), остальные сообщения его не несут
    expect(calm.filter((m) => m.tm).length).toBeLessThanOrEqual(1);
    expect(Array.isArray(calm[1].sc)).toBe(true);
    expect(Array.isArray(calm[1].hp)).toBe(true);
  });

  it('новый игрок меняет состав: tm приходит снова и содержит его', () => {
    const { mgr, got, tick } = setup(mode, 2);
    tick(30);
    const before = cmOf(got, 'c0').length;
    const r = mgr.join('c9', 'u9', 'P9', 0, { mode, team: 1 });
    expect(r.ok).toBe(true);
    tick(10);
    const after = cmOf(got, 'c0').slice(before);
    const withTm = after.filter((m) => m.tm);
    expect(withTm.length).toBeGreaterThanOrEqual(1);
    expect(withTm[0].tm!.some(([pid]) => pid === (r as { pid: number }).pid)).toBe(true);
  });

  it('страховочное повторение tm раз в 5 с', () => {
    const { got, tick } = setup(mode, 2);
    tick(120); // 12 секунд
    const withTm = cmOf(got, 'c0').filter((m) => m.tm).length;
    expect(withTm).toBeGreaterThanOrEqual(2);
    expect(withTm).toBeLessThanOrEqual(5);
  });
});

/** Нагрузочный порог (регресс виден в CI): p95 тика при максимальном составе не больше 30% периода тика (100 мс). */
describe.each([
  ['snow', 10],
  ['castles', 16],
] as const)('режим %s, %i человек: бюджет тика и пакета', (mode, humans) => {
  it('p95 тика < 30 мс, состояние на клиента < 600 Б', () => {
    const { mgr, got, tick, arena } = setup(mode, humans);
    tick(160); // отсчёт матча
    const times: number[] = [];
    const step = arena.step.bind(arena);
    (arena as { step(): void }).step = () => {
      const a = process.hrtime.bigint();
      step();
      times.push(Number(process.hrtime.bigint() - a) / 1e6);
    };
    for (let i = 0; i < humans; i++) mgr.input(`c${i}`, i, 1, false, true);
    tick(300);
    times.sort((x, y) => x - y);
    const p95 = times[Math.floor(times.length * 0.95)];
    expect(p95).toBeLessThan(30);
    const states = got['c0'].filter((e) => e.ev === 's');
    const maxState = Math.max(...states.map((e) => e.bytes));
    expect(maxState).toBeLessThan(600);
  });
});
