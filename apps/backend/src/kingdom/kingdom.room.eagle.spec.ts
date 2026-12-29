import { KINGDOM, GEAR_BOW, GEAR_SHIELD, SITES } from './kingdom.config';
import { EAGLE, EAGLE_CARRY, EAGLE_LEAVE } from './kingdom.birds';
import { KingdomRoom } from './kingdom.room';

/** Орёл поднимает овечку игрока и роняет её. */
const DT = 1000 / KINGDOM.tickHz;
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

function setup(mode: 'solo' | 'coop' = 'solo') {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(22);
  r.residents.length = 0;
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  const p = r.players[0];
  Object.assign(p, { x: 700, y: 1200, stunUntil: 0, hp: 10, auto: false, carry: ['w', 's'] });
  (r as any).eagleAt = 1;
  return { r, p };
}

/** Мотаем до нужного момента и собираем события. */
function until(r: KingdomRoom, done: () => boolean) {
  const events: (string | number)[][] = [];
  for (let i = 0; i < 600 && !done(); i++) {
    r.step(DT);
    events.push(...(r.snapshot()?.e ?? []));
  }
  expect(done()).toBe(true);
  return events;
}

describe('орёл и овечка игрока', () => {
  it('поднимает и роняет: минус половина здоровья, половина груза на земле', () => {
    const { r, p } = setup();
    p.carry = ['w', 'w', 's', 's'];
    until(r, () => !!p.held);
    until(r, () => !p.held && !p.fallAt);
    expect(p.deadUntil).toBe(0);
    expect(p.hp).toBe(KINGDOM.player.maxHp / 2);
    expect(p.carry).toHaveLength(2);
    const loot = (r as any).loot as { x: number; y: number; code: string }[];
    expect(loot).toHaveLength(2);
    // подойти и подобрать
    for (const d of [...loot]) {
      p.x = d.x;
      p.y = d.y;
      r.step(DT);
    }
    expect([...p.carry].sort()).toEqual(['s', 's', 'w', 'w']);
  });

  it('после нападения ту же овечку какое-то время не трогает', () => {
    const { r, p } = setup();
    until(r, () => !!p.held);
    until(r, () => !r.eagle);
    (r as any).eagleAt = 1;
    run(r, 500);
    expect(r.eagle).toBeNull();
    p.eagleSafeAt = 0;
    (r as any).eagleAt = 1;
    run(r, 500);
    expect(r.eagle?.target).toBe(-1);
  });

  it('возле построенного замка не нападает', () => {
    const { r, p } = setup();
    r.sites[9].built = true;
    Object.assign(p, { x: SITES[9].x, y: SITES[9].y + 150 });
    run(r, 500);
    expect(r.eagle).toBeNull();
  });

  it('раненая овечка от удара погибает и оживает без груза', () => {
    const { r, p } = setup();
    p.hp = 4;
    until(r, () => !!p.held);
    expect(r.eagle?.st).toBe(EAGLE_CARRY);
    const from = { x: p.x, y: p.y };
    r.setInput('a', 0, 1);
    run(r, 1000);
    expect(r.gatherNow('a')).toBe('bad');
    expect(Math.hypot(p.x - from.x, p.y - from.y)).toBeGreaterThan(30);
    expect({ x: p.x, y: p.y }).toEqual({ x: r.eagle!.x, y: r.eagle!.y });
    const events = until(r, () => p.deadUntil > 0);
    expect(events).toContainEqual(['Ep', 0, 2, EAGLE.fallMs]);
    expect(events).toContainEqual(['D', 0]);
    expect(p.hp).toBe(0);
    expect(p.carry).toEqual([]);
    run(r, KINGDOM.player.respawnMs + 200);
    expect(p.deadUntil).toBe(0);
    expect(p.hp).toBe(KINGDOM.player.maxHp);
  });

  it('напарник попал по орлу: овечка падает целой и с грузом', () => {
    const { r, p } = setup('coop');
    const q = r.players[1];
    q.gear = GEAR_BOW;
    q.arrows = 3;
    Object.assign(q, { x: 300, y: 300, auto: false });
    until(r, () => !!p.held);
    (r as any).hitEagle(1, r.time);
    expect(r.eagle?.st).toBe(EAGLE_LEAVE);
    run(r, EAGLE.fallMs + 200);
    expect(p.held).toBeFalsy();
    expect(p.fallAt).toBeFalsy();
    expect(p.deadUntil).toBe(0);
    expect(p.hp).toBe(10);
    expect(p.carry).toEqual(['w', 's']);
  });

  it('поднятый щит лицом к орлу не даёт себя схватить', () => {
    const { r, p } = setup();
    p.gear = GEAR_SHIELD;
    until(r, () => !!r.eagle);
    const e = r.eagle!;
    for (let i = 0; i < 600 && r.eagle?.st !== EAGLE_LEAVE; i++) {
      p.guard = true;
      p.ang = Math.atan2(e.y - p.y, e.x - p.x);
      r.step(DT);
    }
    expect(p.held).toBeFalsy();
    expect(p.deadUntil).toBe(0);
  });

  it('вышел из игры в воздухе: остаётся жив и на земле', () => {
    const { r, p } = setup('coop');
    until(r, () => !!p.held);
    r.setOnline('a', false);
    expect(p.held).toBeFalsy();
    run(r, EAGLE.liftMs + EAGLE.fallMs + 500);
    expect(p.deadUntil).toBe(0);
  });
});
