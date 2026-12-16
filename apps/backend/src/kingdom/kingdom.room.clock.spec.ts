import { CLOCK, CLOCK_START_MS, KINGDOM, SITES, dayOf, hourOf, isMarketOpen, isNightHour } from './kingdom.config';
import { RESIDENT_POS, outdoorK, residentPos } from './kingdom.map';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const HOUR = CLOCK.dayMs / 24;
function setup(mode: 'solo' | 'coop' = 'coop', hour = 12) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  r.clockBase = hour * HOUR;
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

describe('2: игровые часы', () => {
  it('сутки 12 реальных минут, час = 30 с, новый мир стартует в 07:00 первого дня', () => {
    expect(CLOCK.dayMs).toBe(12 * 60_000);
    expect(hourOf(CLOCK_START_MS)).toBeCloseTo(7, 6);
    expect(dayOf(CLOCK_START_MS)).toBe(1);
    const r = new KingdomRoom(1, () => 0.1, 'solo');
    expect(r.hour()).toBeCloseTo(7, 6);
    expect(r.day()).toBe(1);
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    run(r, 30_000);
    expect(r.hour()).toBeCloseTo(8, 1);
    run(r, 17 * 30_000);
    expect(r.day()).toBe(2); // 7:00 + 18 ч = 01:00 следующего дня
    expect(r.hour()).toBeCloseTo(1, 1);
  });

  it('время стоит, пока в комнате нет игроков', () => {
    const r = setup('coop', 10);
    run(r, 5000);
    const c = r.clock();
    r.setOnline('a', false);
    r.setOnline('b', false);
    run(r, 60_000);
    expect(r.clock()).toBe(c);
    r.setOnline('a', true);
    run(r, 1000);
    expect(r.clock()).toBeGreaterThan(c);
  });

  it('часы переживают сохранение; старое сохранение без часов начинается с 07:00', () => {
    const r = setup('coop', 15.5);
    run(r, 4000);
    const ser = r.serialize();
    const back = KingdomRoom.restore(ser);
    expect(back.clock()).toBeCloseTo(r.clock(), -1);
    expect(back.hour()).toBeCloseTo(r.hour(), 1);
    const old = { ...ser } as Record<string, unknown>;
    delete old.clock;
    const legacy = KingdomRoom.restore(old as unknown as typeof ser);
    expect(legacy.hour()).toBeCloseTo(7, 6);
  });

  it('рынок открыт с 08:00 до 23:00, вне часов сервер отвечает «closed»', () => {
    expect(isMarketOpen(7.99)).toBe(false);
    expect(isMarketOpen(8)).toBe(true);
    expect(isMarketOpen(17.99)).toBe(true);
    expect(isMarketOpen(18)).toBe(true);
    expect(isMarketOpen(22.99)).toBe(true);
    expect(isMarketOpen(23)).toBe(false);
    expect(isNightHour(22)).toBe(true);
    expect(isNightHour(5.99)).toBe(true);
    expect(isNightHour(6)).toBe(false);
    const r = setup('coop', 12);
    (r as any).setChapter(9);
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.sites[12] = { have: {}, built: true, level: 1, stock: 0 };
    r.players[0].x = SITES[12].x;
    r.players[0].y = SITES[12].y + 40;
    r.store = { w: 20 };
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('ok');
    r.clockBase = 19 * HOUR;
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('ok');
    r.clockBase = 22 * HOUR + HOUR * 0.99;
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('ok');
    r.clockBase = 23 * HOUR;
    expect(r.marketOpen()).toBe(false);
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('closed');
    r.clockBase = 7 * HOUR + HOUR * 0.99;
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('closed');
    r.clockBase = 8 * HOUR;
    expect(r.use('a', 12, 'x', 'ws', 1)).toBe('ok');
    // склад работает круглосуточно
    r.clockBase = 3 * HOUR;
    r.players[0].x = SITES[1].x;
    r.players[0].y = SITES[1].y + 40;
    r.players[0].carry = ['w'];
    expect(r.use('a', 1, 'D')).toBe('ok');
  });

  it('жители: днём на улице, около 21:30 уже дома, ночью спят, утром выходят', () => {
    const home = SITES[0];
    const at = (id: number, h: number) => {
      residentPos(id, false, home.x, home.y, home.territory, home.x + 200, home.y, home.territory, 0, h);
      return RESIDENT_POS.o;
    };
    for (let id = 1; id <= 40; id++) {
      expect(outdoorK(12, id)).toBe(1);
      expect(outdoorK(16, id)).toBe(1);
      expect(outdoorK(21.6, id)).toBe(0);
      expect(outdoorK(23, id)).toBe(0);
      expect(outdoorK(3, id)).toBe(0);
      expect(outdoorK(5.5, id)).toBe(0);
      expect(outdoorK(7, id)).toBe(1);
      expect(at(id, 2)).toBe(0);
      expect(at(id, 13)).toBe(1);
    }
  });

  it('ночью спящие жители не цель для волков; днём цель', () => {
    const night = setup('coop', 2);
    (night as any).setChapter(11);
    night.sites[0] = { have: {}, built: true, level: 1, stock: 0 };
    (night as any).syncHomes();
    (night as any).refreshShown(night.time);
    expect((night as any).shown.length).toBeGreaterThan(0);
    expect((night as any).shownIn.slice(0, (night as any).shown.length).every(Boolean)).toBe(true);
    const day = setup('coop', 12);
    (day as any).setChapter(11);
    day.sites[0] = { have: {}, built: true, level: 1, stock: 0 };
    (day as any).syncHomes();
    (day as any).refreshShown(day.time);
    expect((day as any).shownIn.slice(0, (day as any).shown.length).some((x: boolean) => !x)).toBe(true);
  });
});
