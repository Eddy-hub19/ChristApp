import { KINGDOM, SHIELD } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const C = KINGDOM.player;

/** Двое на открытой поляне, волков сами не плодим. */
function setup() {
  const r = new KingdomRoom(4242, () => 0.99);
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  const [a, b] = r.players;
  a.x = b.x = 400;
  a.y = b.y = 700;
  a.auto = b.auto = false;
  a.hp = b.hp = C.maxHp;
  r.step(DT);
  const hit = (p: typeof a, dmg = 1, special = false) => (r as any).hurtPlayer(p, dmg, r.time, p.x - 20, p.y, special);
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += DT) {
      each?.();
      r.step(DT);
    }
  };
  return { r, a, b, hit, run };
}

describe('урон по игроку: неуязвимость и отталкивание', () => {
  it('оглушение короче паузы между укусами любого врага, неуязвимость 0,5–0,8 с', () => {
    expect(C.biteStunMs).toBeLessThanOrEqual(300);
    expect(C.invulnMs).toBeGreaterThanOrEqual(500);
    expect(C.invulnMs).toBeLessThanOrEqual(800);
    expect(C.invulnMs).toBeGreaterThan(C.biteStunMs);
  });

  it('удар во время неуязвимости не ранит, не продлевает оглушение и не отталкивает', () => {
    const { r, a, hit, run } = setup();
    hit(a);
    const { hp, x, stunUntil, invulnUntil } = a;
    run(300);
    hit(a, 2);
    hit(a, 2, true);
    expect([a.hp, a.x, a.stunUntil, a.invulnUntil]).toEqual([hp, x, stunUntil, invulnUntil]);
    run(C.invulnMs);
    expect(r.time).toBeGreaterThan(invulnUntil);
    hit(a);
    expect(a.hp).toBe(hp - 1);
  });

  it('неуязвимость у каждого игрока своя', () => {
    const { a, b, hit } = setup();
    hit(a);
    expect(b.invulnUntil).toBe(0);
    hit(b);
    expect(b.hp).toBe(C.maxHp - 1);
  });

  it('удерживаемый стик ведёт овечку сразу после оглушения, без повторного нажатия', () => {
    const { r, a, hit, run } = setup();
    r.setInput('a', 0, 1);
    hit(a);
    // клиент повторяет то же самое положение стика
    const held = () => r.setInput('a', 0, 1);
    run(C.biteStunMs, held);
    const x = a.x;
    run(DT * 2, held);
    expect(a.x).toBeGreaterThan(x);
    expect(a.pw).toBe(1);
  });

  it('толпа волков не держит в бесконечном оглушении: урон не чаще раза за окно, отойти можно', () => {
    const { r, a, run } = setup();
    for (let k = 0; k < 6; k++) (r as any).addWolf(a.x + 8, a.y + k, r.time, false, 'fast', { force: true, keep: true });
    let hurts = 0;
    let last = a.hurtAt;
    let free = 0;
    let ticks = 0;
    const start = a.x;
    run(3000, () => {
      for (const w of r.wolves) {
        w.x = a.x + 8;
        w.y = a.y;
        w.bitesAt = 0;
      }
      r.setInput('a', 0, 1);
      if (a.hurtAt !== last) {
        hurts++;
        last = a.hurtAt;
      }
      ticks++;
      if (r.time >= a.stunUntil) free++;
    });
    expect(hurts).toBeGreaterThan(1); // враги по-прежнему опасны
    expect(hurts).toBeLessThanOrEqual(Math.ceil(3000 / C.invulnMs) + 1);
    expect(free / ticks).toBeGreaterThan(0.5);
    expect(a.x - start).toBeGreaterThan(100);
  });

  it('щит, погасивший весь удар, неуязвимости не даёт', () => {
    const { r, a, hit } = setup();
    a.guard = true;
    a.ang = Math.PI; // лицом к бьющему (он слева)
    expect(SHIELD.block).toBeGreaterThan(0.5);
    hit(a);
    expect(a.hp).toBe(C.maxHp);
    expect(a.invulnUntil).toBeLessThanOrEqual(r.time);
  });

  it('клиент видит неуязвимость битом 32768, и он гаснет после окна', () => {
    const { r, a, hit, run } = setup();
    const bit = () => (r as any).stance(a) & 32768;
    hit(a);
    expect(bit()).toBe(32768);
    run(C.invulnMs + DT);
    expect(bit()).toBe(0);
  });

  it('смерть и оживание сбрасывают неуязвимость', () => {
    const { r, a, hit, run } = setup();
    a.hp = 1;
    hit(a);
    run(C.respawnMs + DT * 2);
    expect(a.hp).toBe(C.maxHp);
    expect(a.invulnUntil).toBeLessThanOrEqual(r.time);
  });
});
