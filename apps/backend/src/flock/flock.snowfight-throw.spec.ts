import { FlockManager } from './flock.manager';
import { decodeState } from './protocol';

/** Поддельные часы и ручной шаг арены, как в боевом цикле (боты думают до world.tick, затем broadcast). */
function setup(humans: number, lossy = false) {
  let clock = 1_000_000;
  const got: Record<string, { ev: string; payload: unknown }[]> = {};
  let drop = 0;
  const mgr = new FlockManager((key, ev, payload, reliable) => {
    // потеря кадров: как volatile под нагрузкой - теряется каждый третий необязательный кадр состояния
    if (lossy && ev === 's' && !reliable && ++drop % 3 === 0) return;
    (got[key] ??= []).push({ ev, payload: payload instanceof Uint8Array ? payload : JSON.parse(JSON.stringify(payload)) });
  }, mulberry(7), () => clock, {}, { loadProbe: () => ({ loopP99Ms: 0, cpuPct: 0 }) });
  const pids: number[] = [];
  for (let i = 0; i < humans; i++) {
    const r = mgr.join(`c${i}`, `u${i}`, `P${i}`, 71 + i, { mode: 'snow', team: (i % 2) + 1 });
    if (!r.ok) throw new Error(r.error);
    pids.push((r as { pid: number }).pid);
  }
  const arena = [...(mgr as unknown as { arenas: Map<number, { step(): void; castle: { phase: number } }> }).arenas.values()][0];
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      clock += 100;
      arena.step();
    }
  };
  const start = () => {
    for (let i = 0; i < 400 && arena.castle.phase !== 2; i++) tick(1);
    expect(arena.castle.phase).toBe(2);
  };
  return { mgr, got, tick, start, pids, arena };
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
type Shot = { id: number; pid: number; vx: number; vy: number; life: number };
const shotsOf = (got: ReturnType<typeof setup>['got'], key: string) => got[key].filter((e) => e.ev === 'sbs').flatMap((e) => e.payload as Shot[]);

describe('«Снежки»: бросок доходит до клиентов', () => {
  it('бросок человека: событие sbs уходит ВСЕМ (и самому бросающему), снежок в состоянии', () => {
    const { mgr, got, tick, start, pids } = setup(2);
    start();
    for (const k of Object.keys(got)) got[k].length = 0;
    tick(5); // кулдаун от стартовых бросков ботов не мешает: ждём
    const before = shotsOf(got, 'c0').filter((s) => s.pid === pids[0]).length;
    mgr.throwSnowball('c0');
    tick(1);
    const mine = shotsOf(got, 'c0').filter((s) => s.pid === pids[0]);
    expect(mine.length).toBe(before + 1);
    expect(shotsOf(got, 'c1').some((s) => s.pid === pids[0])).toBe(true);
    expect(mine[mine.length - 1].life).toBeGreaterThan(0);
    expect(Math.hypot(mine[mine.length - 1].vx, mine[mine.length - 1].vy)).toBeGreaterThan(500);
  });

  it('бросок ботов тоже виден клиентам (раньше событие стиралось в начале тика)', () => {
    const { got, tick, start } = setup(1);
    start();
    for (const k of Object.keys(got)) got[k].length = 0;
    tick(120);
    const fromBots = shotsOf(got, 'c0').filter((s) => s.pid !== undefined);
    expect(fromBots.length).toBeGreaterThan(3);
  });

  it('быстрые повторные нажатия: не чаще перезарядки, но каждый принятый бросок виден', () => {
    const { mgr, got, tick, start, pids } = setup(2);
    start();
    tick(10);
    for (const k of Object.keys(got)) got[k].length = 0;
    for (let i = 0; i < 20; i++) {
      mgr.throwSnowball('c0');
      tick(1);
    }
    const mine = shotsOf(got, 'c0').filter((s) => s.pid === pids[0]);
    expect(mine.length).toBeGreaterThanOrEqual(2);
    expect(mine.length).toBeLessThanOrEqual(5); // 2 с, перезарядка 600 мс
    expect(new Set(mine.map((s) => s.id)).size).toBe(mine.length);
  });

  it('до старта (отсчёт) бросок не принимается и ничего не отправляется', () => {
    const { mgr, got, tick, pids } = setup(2);
    tick(1);
    mgr.throwSnowball('c0');
    tick(1);
    expect(shotsOf(got, 'c0').filter((s) => s.pid === pids[0]).length).toBe(0);
  });
});

describe('«Снежки»: скины у всех клиентов', () => {
  /** Что клиент знает об игроках (из `players` кадров) и кого видел в клетках. */
  const view = (got: ReturnType<typeof setup>['got'], key: string) => {
    const meta = new Map<number, { skin: number; name: string; bot: boolean }>();
    const seen = new Set<number>();
    let self = -1;
    for (const e of got[key]) {
      if (e.ev !== 's') continue;
      const st = decodeState(e.payload as Uint8Array);
      self = st.selfPid;
      for (const p of st.players) meta.set(p.pid, { skin: p.skin, name: p.name, bot: p.bot });
      for (const c of st.cells) seen.add(c.pid);
    }
    seen.delete(self);
    return { meta, seen };
  };

  it.each([false, true])('у каждого клиента у всех увиденных овец есть скин, у людей он верный (потеря кадров: %s)', (lossy) => {
    const { got, tick, start, pids } = setup(4, lossy);
    start();
    tick(150);
    for (const key of ['c0', 'c1', 'c2', 'c3']) {
      const { meta, seen } = view(got, key);
      expect(seen.size).toBeGreaterThan(0);
      for (const pid of seen) {
        expect(meta.has(pid)).toBe(true); // овца без скина/имени = баг
        const i = pids.indexOf(pid);
        if (i >= 0) expect(meta.get(pid)!.skin).toBe(71 + i);
      }
    }
  });

  it('вход посреди матча: новый клиент сразу получает скины видимых, старые - скин новичка', () => {
    const { mgr, got, tick, start, pids } = setup(2);
    start();
    tick(20);
    const r = mgr.join('c9', 'u9', 'P9', 80, { mode: 'snow', team: 1 });
    expect(r.ok).toBe(true);
    const np = (r as { pid: number }).pid;
    tick(3);
    const fresh = view(got, 'c9');
    for (const pid of fresh.seen) expect(fresh.meta.has(pid)).toBe(true);
    expect(fresh.meta.get(pids[0])?.skin).toBe(71);
    expect(view(got, 'c0').meta.get(np)?.skin).toBe(80);
  });
});
