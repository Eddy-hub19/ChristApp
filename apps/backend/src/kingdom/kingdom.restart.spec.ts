import { BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE } from './kingdom.config';
import { FINALE_MS, HOLD_NEEDS, MS, SHIP } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { BERTH_X, BERTH_Y } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';

const T0 = Date.parse('2030-01-01T00:00:00Z');

/** Комната на заданной главе блока 2: корабль на воде у причала, оба игрока онлайн. */
function roomAt(chapter: number, mode: 'coop' | 'solo' = 'coop') {
  const base = new KingdomRoom(7, () => 0.1, mode);
  base.addPlayer('a', 'A', 0);
  if (mode === 'coop') base.addPlayer('b', 'B', 1);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  r.ship.stage = 8;
  r.ship.launch = 2;
  (r.ship as unknown as { host: { touch(): void } }).host.touch();
  return r;
}
const tick = (r: KingdomRoom, n = 1) => {
  for (let i = 0; i < n; i++) r.step(100);
};
type Priv = { captureCheckpoints(): void };
const snap = (r: KingdomRoom) => (r as unknown as Priv).captureCheckpoints();

describe('Начать заново (глава 10.8, корабль построен)', () => {
  it('соло: сбрасывает буи, веху штурвала и положение корабля; королевство, трюм и корабль целы', () => {
    const r = roomAt(38, 'solo');
    snap(r);
    const doneBefore = [...r.done];
    const rewardees = JSON.stringify(r.rewardees);
    r.ex.hold = r.ex.hold.map(() => 3);
    r.ex.set(MS.helm);
    r.ex.trial = 0b111;
    r.stats.fish = 5;
    r.nav.moored = false;
    r.nav.x = BERTH_X + 500;
    r.nav.y = BERTH_Y + 900;
    expect(r.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect(r.chapter).toBe(38);
    expect(r.ex.trial).toBe(0);
    expect(r.ex.has(MS.helm)).toBe(false);
    expect(r.stats.fish).toBe(0);
    expect(r.nav.moored).toBe(true);
    expect([r.nav.x, r.nav.y]).toEqual([BERTH_X, BERTH_Y]);
    expect(r.ex.hold.every((n) => n === 3)).toBe(true);
    expect(r.ship.stage).toBe(8);
    expect([...r.done]).toEqual(doneBefore);
    expect(JSON.stringify(r.rewardees)).toBe(rewardees);
    const sig = r.drainSignals();
    expect(sig).toContainEqual({ kind: 'restart' });
    expect(sig.some((x) => x.kind === 'chapter')).toBe(false);
    tick(r, 5);
    expect(r.chapter).toBe(38);
  });

  it('точка возврата возвращает и диалоги, и вехи, существовавшие на входе', () => {
    const r = roomAt(38, 'solo');
    r.ex.set(MS.plan);
    snap(r);
    r.ex.set(MS.helm);
    r.ex.trial = 0b1;
    r.fireStory(3);
    r.restartCmd('a', 'ask', 'c');
    expect(r.ex.has(MS.plan)).toBe(true);
    expect(r.ex.has(MS.helm)).toBe(false);
    expect(r.ex.trial).toBe(0);
    expect(r.hasStory(3)).toBe(false);
  });

  it('точка возврата переживает сохранение; старое сохранение без неё тоже перезапускается', () => {
    const r = roomAt(38, 'solo');
    snap(r);
    const saved = r.serialize();
    expect(saved.rp?.c?.n).toBe(38);
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(saved)), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    again.addPlayer('a', 'A', 0);
    again.setOnline('a', true);
    again.ex.set(MS.helm);
    expect(again.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect(again.ex.has(MS.helm)).toBe(false);
    const old = KingdomRoom.restore({ ...JSON.parse(JSON.stringify(saved)), rp: undefined }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    old.addPlayer('a', 'A', 0);
    old.setOnline('a', true);
    old.ex.set(MS.helm);
    old.ex.trial = 0b11;
    expect(old.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect(old.ex.has(MS.helm)).toBe(false);
    expect(old.ex.trial).toBe(0);
  });

  it('большая глава: возврат к первой подглаве блока, награды и done не меняются', () => {
    const r = roomAt(38, 'solo');
    const done = [...r.done];
    r.restartCmd('a', 'ask', 'b');
    expect(r.chapter).toBe(31);
    expect([...r.done]).toEqual(done);
    expect(r.ship.stage).toBe(8);
  });

  it('кооп: нужно согласие второго игрока; отказ и просроченный запрос ничего не меняют', () => {
    const r = roomAt(38, 'coop');
    snap(r);
    r.ex.set(MS.helm);
    r.restartCmd('a', 'ask', 'c');
    expect(r.ex.has(MS.helm)).toBe(true);
    expect(r.restartCmd('a', 'yes')).toBe('bad');
    expect(r.restartCmd('b', 'no')).toBe('ok');
    expect(r.ex.has(MS.helm)).toBe(true);
    r.restartCmd('a', 'ask', 'c');
    tick(r, 301);
    expect(r.restartCmd('b', 'yes')).toBe('bad');
    expect(r.ex.has(MS.helm)).toBe(true);
    r.restartCmd('a', 'ask', 'c');
    expect(r.restartCmd('b', 'yes')).toBe('ok');
    expect(r.ex.has(MS.helm)).toBe(false);
  });

  it('кооп: если партнёр не в сети, перезапуск сразу; чужие операции и пройденная кампания отвергаются', () => {
    const r = roomAt(38, 'coop');
    r.setOnline('b', false);
    r.ex.set(MS.helm);
    expect(r.restartCmd('a', 'ask', 'x')).toBe('bad');
    expect(r.restartCmd('zz', 'ask', 'c')).toBe('bad');
    expect(r.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect(r.ex.has(MS.helm)).toBe(false);
  });
});
