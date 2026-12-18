import { KINGDOM, SPAWN, TERRITORIES, WINGS } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { airOk, walkRects } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
function setup(vip = true, chapter = 1) {
  const r = new KingdomRoom(777, () => 0.1, 'solo');
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  (r as any).setChapter(chapter);
  r.setPerks('a', 0, 1, 0, vip);
  (r as any).nextWolfAt = 1e12;
  const p = r.players[0];
  p.x = SPAWN.x;
  p.y = SPAWN.y;
  return { r, p };
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

describe('VIP-крылья', () => {
  it('не-VIP не может надеть крылья и взлететь', () => {
    const { r, p } = setup(false);
    expect(r.setWings('a', true)).toBe('locked');
    expect(r.takeoff('a')).toBe('locked');
    expect(p.flyUntil).toBe(0);
  });

  it('VIP: надел, взлетел, скорость ×1,7, 15 с максимум, затем перезарядка 40 с', () => {
    const { r, p } = setup();
    expect(r.takeoff('a')).toBe('locked');
    expect(r.setWings('a', true)).toBe('ok');
    const x0 = p.x;
    expect(r.takeoff('a')).toBe('ok');
    expect(r.wingsOf('a').fly).toBe(15000);
    r.setInput('a', 0, 1);
    run(r, 1000);
    const flown = p.x - x0;
    expect(flown).toBeCloseTo(KINGDOM.player.speed * 1.7);
    run(r, WINGS.maxMs);
    expect(p.flyUntil).toBe(0);
    expect(r.takeoff('a')).toBe('cooldown');
    run(r, WINGS.cooldownMs + 200);
    expect(r.takeoff('a')).toBe('ok');
  });

  it('ранняя посадка включает перезарядку; во время полёта нельзя собирать/бить/строить', () => {
    const { r, p } = setup();
    r.setWings('a', true);
    r.takeoff('a');
    expect(r.gatherNow('a')).toBe('bad');
    expect(r.swing('a')).toBe('bad');
    expect(r.use('a', 0, 'x')).toBe('bad');
    expect(r.boardToggle('a')).toBe('bad');
    expect(r.cartAct('a', 'take')).toBe('bad');
    r.land('a');
    expect(p.flyUntil).toBe(0);
    expect(r.wingsOf('a').cd).toBe(40000);
    expect(r.takeoff('a')).toBe('cooldown');
  });

  it('нельзя взлететь с лодки и тележки', () => {
    const { r, p } = setup();
    r.setWings('a', true);
    p.boat = 1;
    expect(r.takeoff('a')).toBe('bad');
    p.boat = 0;
    p.cart = 1;
    expect(r.takeoff('a')).toBe('bad');
  });

  it('закрытые территории недоступны, воздух над водой открытых - доступен', () => {
    const { r, p } = setup(true, 1);
    const closed = TERRITORIES.find((t) => t.chapter > 1)!;
    const cx = (closed.rect.x0 + closed.rect.x1) / 2;
    const cy = (closed.rect.y0 + closed.rect.y1) / 2;
    const walk = walkRects(1);
    expect(airOk(1, walk, cx, cy)).toBe(false);
    // летим прямо на закрытую территорию: упираемся в границу
    r.setWings('a', true);
    r.takeoff('a');
    r.setInput('a', Math.atan2(cy - p.y, cx - p.x), 1);
    for (let i = 0; i < 140; i++) {
      r.setInput('a', Math.atan2(cy - p.y, cx - p.x), 1);
      r.step(DT);
      expect(airOk(1, walk, p.x, p.y)).toBe(true);
    }
  });

  it('конец полёта над водой возвращает на ближайшую открытую сушу', () => {
    const { r, p } = setup();
    r.setWings('a', true);
    r.takeoff('a');
    p.x = 1400;
    p.y = 2300;
    r.land('a');
    expect(p.flyUntil).toBe(0);
    const walk = walkRects(1);
    expect(walk.some((w) => p.x >= w.x0 && p.x <= w.x1 && p.y >= w.y0 && p.y <= w.y1)).toBe(true);
  });

  it('потеря VIP снимает крылья и прекращает полёт; перезарядка переживает переподключение и сохранение', () => {
    const { r, p } = setup();
    r.setWings('a', true);
    r.takeoff('a');
    r.setOnline('a', false);
    expect(p.flyUntil).toBe(0);
    r.setOnline('a', true);
    expect(r.takeoff('a')).toBe('cooldown');
    const saved = r.serialize();
    const again = KingdomRoom.restore(saved, () => 0.1);
    again.setOnline('a', true);
    again.setPerks('a', 0, 1, 0, true);
    expect(again.players[0].wings).toBe(true);
    expect(again.takeoff('a')).toBe('cooldown');
    // VIP снят
    r.setPerks('a', 0, 1, 0, false);
    expect(p.wings).toBe(false);
    expect(r.takeoff('a')).toBe('locked');
  });

  it('стойка передаёт партнёру крылья (64) и полёт (128)', () => {
    const { r } = setup();
    r.setWings('a', true);
    r.takeoff('a');
    const stance = (r as any).stance(r.players[0]);
    expect(stance & 64).toBe(64);
    expect(stance & 128).toBe(128);
  });
});
