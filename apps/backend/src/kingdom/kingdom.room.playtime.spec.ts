import { KINGDOM } from './kingdom.config';
import { KingdomRoom, playInfoOf } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const mk = (coop = true) => {
  const r = new KingdomRoom(77, () => 0.3, coop ? 'coop' : 'solo');
  r.addPlayer('a', 'A', 0);
  if (coop) r.addPlayer('b', 'B', 1);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  return r;
};

describe('kingdom playtime', () => {
  it('считает только пока кто-то онлайн', () => {
    const r = mk();
    run(r, 5000);
    expect(r.play).toBe(0);
    r.setOnline('a', true);
    run(r, 10_000);
    expect(r.play).toBeGreaterThan(9_900);
    expect(r.play).toBeLessThan(10_100);
    r.setOnline('a', false);
    const t = r.play;
    run(r, 5000);
    expect(r.play).toBe(t);
  });

  it('двое онлайн не удваивают время', () => {
    const r = mk();
    r.setOnline('a', true);
    r.setOnline('b', true);
    run(r, 10_000);
    expect(r.play).toBeLessThan(10_100);
  });

  it('сохраняется и продолжается после восстановления; помечает комнату к сохранению раз в минуту', () => {
    const r = mk();
    r.setOnline('a', true);
    r.dirty = false;
    run(r, 61_000);
    expect(r.dirty).toBe(true);
    const s = r.serialize();
    expect(s.play).toBeGreaterThan(60_000);
    const r2 = KingdomRoom.restore(s);
    expect(r2.play).toBe(s.play);
    expect(r2.playLegacy).toBe(false);
    r2.setOnline('a', true);
    run(r2, 5000);
    expect(r2.play).toBeGreaterThan(s.play! + 4900);
  });

  it('фиксирует время прохождения и дальше не меняет его', () => {
    const r = mk(false);
    r.setOnline('a', true);
    run(r, 20_000);
    const at = r.play;
    (r as any).setChapter(9999);
    expect(r.playDone).toBe(Math.round(at));
    run(r, 20_000);
    expect(r.playDone).toBe(Math.round(at));
    const s = r.serialize();
    expect(s.playDone).toBe(Math.round(at));
    const r2 = KingdomRoom.restore(s);
    expect(r2.playDone).toBe(Math.round(at));
    expect(r2.playInfo()).toEqual({ ms: Math.round(at), done: true, partial: false });
  });

  it('старое сохранение: счёт с обновления, время до него не выдумывается', () => {
    const r = mk();
    const s = r.serialize();
    delete s.play;
    delete s.playDone;
    const old = KingdomRoom.restore(s);
    expect(old.playLegacy).toBe(true);
    expect(old.playInfo()).toEqual({ ms: 0, done: false, partial: true });
    expect(playInfoOf({ play: 0, chapter: 99, legacy: true })).toEqual({ ms: null, done: true, partial: true });
  });
});
