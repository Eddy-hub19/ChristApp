import { KINGDOM } from './kingdom.config';
import { carryPlay } from './kingdom.playtime';
import { KingdomRoom } from './kingdom.room';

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
    expect(r2.playPartial).toBe(false);
    expect(r2.totalMs).toBe(s.tt);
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
    // в лобби - общее время: после конца кампании прогулка по миру тоже считается
    expect(r2.playInfo()).toEqual({ ms: s.tt, done: true, partial: false });
    expect(s.tt).toBeGreaterThan(39_900);
  });

  it('старое сохранение: счёт с обновления, время до него не выдумывается', () => {
    const s = mk().serialize();
    delete s.tt;
    delete s.play;
    const old = KingdomRoom.restore(s);
    expect(old.playInfo()).toEqual({ ms: null, done: false, partial: true });
    old.setOnline('a', true);
    run(old, 3000);
    expect(KingdomRoom.restore(old.serialize()).playInfo()).toMatchObject({ partial: true, ms: old.playInfo().ms });
  });

  it('общее время восстанавливается из прежних счётчиков всех блоков', () => {
    const s = { ...mk().serialize(), chapter: 42, play: 5_000, playDone: 5_000, pb: { 2: 7_000 }, pc: 900, cm: { 1: 100 } };
    delete s.tt;
    const r = KingdomRoom.restore(s);
    expect(r.playInfo()).toEqual({ ms: 12_900, done: false, partial: false });
    // начало идущей главы неизвестно и не придумывается
    expect(r.chapterStats()[42]).toBeUndefined();
    r.setOnline('a', true);
    run(r, 1000);
    expect(r.chapterStats()[42].f[1]).toBe(0);
  });

  it('переход между главами не сбрасывает общее время; у главы есть время и даты', () => {
    let now = 1_000_000;
    const r = new KingdomRoom(77, () => 0.3, 'solo', { now: () => now });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    run(r, 2000);
    now = 2_000_000;
    (r as any).latchHaves = () => {};
    let calls = 0;
    (r as any).goalHave = () => (calls++ < 1 ? 1e9 : -1);
    (r as any).goalNeed = () => 0;
    const done = r.chapter;
    (r as any).checkChapters();
    run(r, 1000);
    expect(r.chapter).toBeGreaterThan(done);
    expect(r.totalMs).toBeGreaterThan(2900);
    const st = r.chapterStats();
    expect(st[done].f[0]).toBeGreaterThan(1900);
    expect(st[done].f.slice(1)).toEqual([1_000_000, 2_000_000]);
    expect(st[r.chapter].f[1]).toBe(2_000_000);
  });

  it('перезапуск главы и новый старт королевства не обнуляют время; повтор хранится отдельно', () => {
    const r = mk(false);
    r.setOnline('a', true);
    run(r, 2000);
    (r as any).restartNow('c');
    expect(r.totalMs).toBeGreaterThan(1900);
    expect(r.chapterStats()[1].f[0]).toBeGreaterThan(1900);

    const old = { ...r.serialize(), chapter: 2, done: [1], cm: { 1: 500, 2: 300 }, cd: { 1: [10, 20], 2: [20, 0] } as Record<number, [number, number]> };
    const next = KingdomRoom.restore(carryPlay(old, new KingdomRoom(77, () => 0.3, 'solo').serialize()));
    expect(next.totalMs).toBe(old.tt);
    expect(next.chapterStats()).toEqual({ 1: { f: [500, 10, 20] }, 2: { f: [300, 20, 0] } });
    next.addPlayer('a', 'A', 0);
    next.setOnline('a', true);
    run(next, 1000);
    expect(next.chapterStats()[1].f).toEqual([500, 10, 20]);
    expect(next.chapterStats()[1].a![0]).toBeGreaterThan(900);
  });
});
