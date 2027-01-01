import { KINGDOM } from './kingdom.config';
import { Prison, PRISON, type PrisonActor, type PrisonEvent, type PrisonOp } from './kingdom.prison';

const DT = 50;
const SPEED = KINGDOM.player.speed;

const still = (slot: number): PrisonActor => ({ slot, online: true, ang: 0, pw: 0 });

/** Лагерь без часовых: проверяются только механики. */
function quiet() {
  const p = new Prison();
  p.guards.length = 0;
  return p;
}

const hold = (p: Prison, slots: number[], slot: number, op: PrisonOp, ms = 4000) => {
  const online = slots;
  expect(p.command(slot, op, 0, online).r).toBe('ok');
  for (let t = 0; t < ms; t += DT) p.step(DT, t, slots.map(still), SPEED);
};

const at = (p: Prison, slot: number, [x, y]: readonly [number, number]) => Object.assign(p.inmate(slot), { x, y });

/** Можно ли дойти пешком от двери клетки. */
function reachable(p: Prison, [tx, ty]: readonly [number, number], reach: number = PRISON.reach): boolean {
  const STEP = 8;
  const seen = new Set<string>();
  const queue: [number, number][] = [[PRISON.cage.door[0] + 8, PRISON.cage.door[1]]];
  while (queue.length) {
    const [x, y] = queue.pop()!;
    if (Math.hypot(x - tx, y - ty) <= reach) return true;
    for (const [nx, ny] of [[x + STEP, y], [x - STEP, y], [x, y + STEP], [x, y - STEP]] as const) {
      const k = `${nx},${ny}`;
      if (seen.has(k) || !p.walkable(nx, ny)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return false;
}

describe('плен у енотов', () => {
  it('до всех предметов лагеря можно дойти, до бухты - только через открытые ворота', () => {
    const p = new Prison();
    for (const t of [PRISON.gear, PRISON.wedge, ...PRISON.levers]) expect(reachable(p, t)).toBe(true);
    expect(reachable(p, PRISON.winch)).toBe(false);
    p.progress.gate = true;
    for (const t of [...PRISON.ropes, PRISON.winch]) expect(reachable(p, t)).toBe(true);
    expect(reachable(p, PRISON.ship, PRISON.shipReach)).toBe(true);
  });

  it('в одиночку: ключ из клетки, клин на один рычаг, второй рукой, канаты, якорь, отплытие', () => {
    const p = quiet();
    hold(p, [0], 0, 'key');
    expect(p.inmate(0).caged).toBe(false);
    at(p, 0, PRISON.gear);
    hold(p, [0], 0, 'gear');
    at(p, 0, PRISON.wedge);
    expect(p.command(0, 'wedge', 0, [0]).r).toBe('ok');
    at(p, 0, PRISON.levers[0]);
    expect(p.command(0, 'lever', 0, [0]).r).toBe('ok');
    expect(p.progress.wedged).toBe(0);
    at(p, 0, PRISON.levers[1]);
    expect(p.command(0, 'lever', 0, [0]).r).toBe('ok');
    p.step(DT, 0, [still(0)], SPEED);
    expect(p.progress.gate).toBe(true);
    at(p, 0, PRISON.ropes[0]);
    hold(p, [0], 0, 'rope0');
    at(p, 0, PRISON.ropes[1]);
    hold(p, [0], 0, 'rope1');
    expect(p.command(0, 'sail', 0, [0]).r).toBe('locked');
    at(p, 0, PRISON.winch);
    hold(p, [0], 0, 'winch');
    at(p, 0, PRISON.ship);
    expect(p.command(0, 'sail', 0, [0]).events).toEqual([{ k: 'escaped' }]);
  });

  it('вдвоём: ворота открывают два рычага вместе, уплыть можно только всем отрядом', () => {
    const p = quiet();
    hold(p, [0, 1], 0, 'key');
    expect([p.inmate(0).caged, p.inmate(1).caged]).toEqual([false, false]);
    at(p, 0, PRISON.levers[0]);
    at(p, 1, PRISON.levers[1]);
    p.command(0, 'lever', 0, [0, 1]);
    p.step(DT, 0, [still(0), still(1)], SPEED);
    expect(p.progress.gate).toBe(false);
    p.command(1, 'lever', 0, [0, 1]);
    p.step(DT, 0, [still(0), still(1)], SPEED);
    expect(p.progress.gate).toBe(true);
    Object.assign(p.progress, { gear: true, anchor: true, ropes: 3 });
    at(p, 0, PRISON.ship);
    expect(p.canSail([0, 1])).toBe(false);
    at(p, 1, PRISON.ship);
    expect(p.canSail([0, 1])).toBe(true);
  });

  it('заметили - назад в клетку, сделанное остаётся; напарник открывает снаружи', () => {
    const p = new Prison();
    const guard = p.guards[0];
    p.guards.length = 1;
    for (const slot of [0, 1]) Object.assign(p.inmate(slot), { caged: false });
    p.progress.gear = true;
    Object.assign(guard, { x: 500, y: 330, ang: 0, mode: 3, target: [500, 330], until: -1e9 });
    at(p, 0, [600, 330]);
    at(p, 1, [262, 770]);
    const events: PrisonEvent[] = [];
    for (let t = 0; t < 2000; t += DT) events.push(...p.step(DT, t, [still(0), still(1)], SPEED));
    expect(events).toContainEqual({ k: 'caught', slot: 0 });
    expect(p.inmate(0).caged).toBe(true);
    expect(p.progress.gear).toBe(true);
    p.guards.length = 0;
    at(p, 1, PRISON.cage.door);
    hold(p, [0, 1], 1, 'free');
    expect(p.inmate(0).caged).toBe(false);
  });

  it('с живыми часовыми из клетки всё равно можно выбраться', () => {
    const p = new Prison();
    let t = 0;
    for (; t < 60000 && p.inmate(0).caged; t += DT) {
      if (!p.inmate(0).act) p.command(0, 'key', t, [0]);
      p.step(DT, t, [still(0)], SPEED);
    }
    expect(p.inmate(0).caged).toBe(false);
  });

  it('куст прячет, ящик закрывает обзор, камешек уводит часового, шум будит спящего', () => {
    const p = new Prison();
    const [bx, by] = PRISON.bushes[1];
    Object.assign(p.inmate(0), { caged: false });
    at(p, 0, [bx, by]);
    const g = p.guards[0];
    p.guards.length = 1;
    Object.assign(g, { x: bx - 120, y: by, ang: 0 });
    for (let t = 0; t < 900; t += DT) p.step(DT, t, [still(0)], SPEED);
    expect(p.inmate(0).caged).toBe(false);
    expect(p.sight(350, 465, 520, 465)).toBe(false);
    Object.assign(p.inmate(0), { ang: Math.PI });
    at(p, 0, [700, 300]);
    Object.assign(g, { x: 600, y: 300, ang: Math.PI });
    expect(p.command(0, 'pebble', 1000, [0]).r).toBe('ok');
    expect(g.mode).toBe(3);
    expect(p.command(0, 'pebble', 1500, [0]).r).toBe('cooldown');

    const s = new Prison();
    const sleeper = s.guards[s.guards.length - 2];
    Object.assign(s.inmate(0), { caged: false, x: sleeper.x - 80, y: sleeper.y });
    expect(s.step(DT, 0, [{ slot: 0, online: true, ang: -Math.PI / 2, pw: 1 }], SPEED)).toContainEqual({ k: 'wake', guard: s.guards.length - 2 });
  });
});
