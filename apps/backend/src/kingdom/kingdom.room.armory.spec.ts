import { ARMORY, ARMORY_SITE, GEAR_BOW, GEAR_SHIELD, KINGDOM, SITES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { generateMap, nodeActive } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
const A = SITES[ARMORY_SITE];
function setup(chapter = 24, built = true) {
  const r = new KingdomRoom(31, () => 0.1, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  (r as any).setChapter(chapter);
  (r as any).nextWolfAt = 1e12;
  r.sites[ARMORY_SITE] = { have: {}, built, level: 1, stock: 0 };
  for (const p of r.players) {
    p.x = A.x + 20;
    p.y = A.y + 60;
  }
  return r;
}
const events = (r: KingdomRoom) => (r as any).events as any[][];

describe('Оружейная', () => {
  it('площадка на острове кузницы, открывается после главы 23, цена 20/10/5', () => {
    expect(A.type).toBe('armory');
    expect(A.chapter).toBe(24);
    expect(A.cost).toEqual({ wood: 20, stone: 10, iron: 5 });
    expect(A.territory).toBe(SITES[6].territory);
    expect(Math.hypot(A.x - SITES[6].x, A.y - SITES[6].y)).toBeGreaterThan(130);
  });

  it('оставить и забрать щит/лук: другой игрок получает, у первого пропадают возможности', () => {
    const r = setup();
    const [a, b] = r.players;
    a.gear = GEAR_BOW | GEAR_SHIELD;
    a.weapon = 1;
    expect(r.setGuard('a', true)).toBe('ok');
    expect(r.use('a', ARMORY_SITE, 'Y', 1)).toBe('ok');
    expect(a.gear & GEAR_SHIELD).toBe(0);
    expect(a.guard).toBe(false);
    expect(r.setGuard('a', true)).toBe('locked');
    expect(r.use('a', ARMORY_SITE, 'Y', 0)).toBe('ok');
    expect(a.gear & GEAR_BOW).toBe(0);
    expect(a.weapon).toBe(0);
    expect(r.setWeapon('a', 1)).toBe('locked');
    expect(r.armory).toMatchObject({ b: 1, s: 1 });
    expect(r.use('b', ARMORY_SITE, 'Z', 1)).toBe('ok');
    expect(b.gear & GEAR_SHIELD).toBe(GEAR_SHIELD);
    // второй щит не взять тем, у кого он уже есть; пустое - none
    expect(r.use('b', ARMORY_SITE, 'Z', 1)).toBe('bad');
    expect(r.use('a', ARMORY_SITE, 'Z', 1)).toBe('none');
    expect(events(r).some((e) => e[0] === 'Ay')).toBe(true);
  });

  it('гонка за один предмет: достаётся одному, не дублируется', () => {
    const r = setup();
    r.armory.s = 1;
    expect(r.use('a', ARMORY_SITE, 'Z', 1)).toBe('ok');
    expect(r.use('b', ARMORY_SITE, 'Z', 1)).toBe('none');
    expect((r.players[0].gear & GEAR_SHIELD) + (r.players[1].gear & GEAR_SHIELD)).toBe(GEAR_SHIELD);
    expect(r.armory.s).toBe(0);
  });

  it('стрелы: выбранное количество, нужен лук, лимиты, без дублирования', () => {
    const r = setup();
    const [a, b] = r.players;
    a.gear = GEAR_BOW;
    a.arrows = 20;
    expect(r.use('a', ARMORY_SITE, 'Y', 2, 8)).toBe('ok');
    expect(a.arrows).toBe(12);
    expect(r.armory.n).toBe(8);
    expect(r.use('a', ARMORY_SITE, 'Y', 2, 0)).toBe('bad');
    expect(r.use('a', ARMORY_SITE, 'Y', 2, 'x')).toBe('bad');
    expect(r.use('b', ARMORY_SITE, 'Z', 2, 5)).toBe('locked');
    b.gear = GEAR_BOW;
    expect(r.use('b', ARMORY_SITE, 'Z', 2, 5)).toBe('ok');
    expect(b.arrows).toBe(5);
    expect(r.armory.n).toBe(3);
    expect(r.use('b', ARMORY_SITE, 'Z', 2, 100)).toBe('ok');
    expect(b.arrows).toBe(8);
    expect(r.armory.n).toBe(0);
    expect(a.arrows + b.arrows + r.armory.n).toBe(20);
    r.armory.n = ARMORY.maxArrows;
    expect(r.use('a', ARMORY_SITE, 'Y', 2, 5)).toBe('cap');
  });

  it('нужна постройка и близость; крылья и инструменты не хранятся', () => {
    const r = setup(24, false);
    r.players[0].gear = GEAR_SHIELD;
    expect(r.use('a', ARMORY_SITE, 'Y', 1)).toBe('locked');
    r.sites[ARMORY_SITE].built = true;
    r.players[0].x = A.x + 600;
    expect(r.use('a', ARMORY_SITE, 'Y', 1)).toBe('far');
    r.players[0].x = A.x + 20;
    expect(r.use('a', ARMORY_SITE, 'Y', 3)).toBe('bad');
    expect(r.use('a', ARMORY_SITE, 'Y', 1)).toBe('ok');
  });

  it('сохранение: содержимое и стрелы без лука переживают перезапуск; старое сохранение без оружейной работает', () => {
    const r = setup();
    r.players[0].gear = GEAR_BOW;
    r.players[0].arrows = 15;
    r.use('a', ARMORY_SITE, 'Y', 0);
    r.use('a', ARMORY_SITE, 'Y', 2, 5);
    r.armory.s = 3;
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const again = KingdomRoom.restore(saved, () => 0.1);
    expect(again.armory).toEqual({ b: 1, s: 3, n: 5 });
    expect(again.players[0].arrows).toBe(10);
    expect(again.players[0].gear & GEAR_BOW).toBe(0);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    delete old.armory;
    old.sites = old.sites.slice(0, 17);
    const legacy = KingdomRoom.restore(old, () => 0.1);
    expect(legacy.armory).toEqual({ b: 0, s: 0, n: 0 });
    expect(legacy.sites.length).toBe(SITES.length);
    expect(legacy.welcome('a').armory).toEqual([0, 0, 0]);
  });

  it('карта уже созданных королевств не меняется: те же узлы, лишь под площадкой выключены', () => {
    const m = generateMap(4242);
    const near = m.nodes.filter((n) => n.t === A.territory && Math.hypot(n.x - A.x, n.y - A.y) < 105);
    expect(near.every((n) => n.cleared)).toBe(true);
    expect(near.every((n) => !nodeActive(n, 99))).toBe(true);
  });
});
