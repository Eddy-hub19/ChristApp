import { BOSS, CHAPTERS, KINGDOM, SITES, SOLO, scaled, type ResType } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const CODE: Record<ResType, string> = { wood: 'w', stone: 's', food: 'f', iron: 'i' };
const solo = () => {
  const r = new KingdomRoom(4242, () => 0.1, 'solo');
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  return r;
};
const coop = () => {
  const r = new KingdomRoom(4242, () => 0.1, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  return r;
};
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
/** Максимум одновременных вовков за 6 минут, когда игроки оглушены и не отбиваются. */
function peakWolves(r: KingdomRoom) {
  let peak = 0;
  for (let t = 0; t < 6 * 60_000; t += DT) {
    for (const p of r.players) p.stunUntil = 1e12;
    r.step(DT);
    peak = Math.max(peak, r.wolves.length);
  }
  return peak;
}

describe('соло-режим', () => {
  it('scaled: 60% с округлением вверх, не меньше 1; в кооперативе без изменений', () => {
    expect(scaled(8, true)).toBe(5);
    expect(scaled(1, true)).toBe(1);
    expect(scaled(10, true)).toBe(6);
    expect(scaled(8, false)).toBe(8);
    expect(SOLO.costMul).toBe(0.6);
  });

  it('второй игрок не помещается, режим в welcome и в serialize', () => {
    const r = solo();
    expect(r.addPlayer('b', 'B', 1)).toBe(-1);
    expect(r.mode).toBe('solo');
    expect((r.welcome('a') as { mode: string }).mode).toBe('solo');
    expect(r.serialize().mode).toBe('solo');
    expect(KingdomRoom.restore(r.serialize()).mode).toBe('solo');
    expect(coop().addPlayer('c', 'C', 2)).toBe(-1);
  });

  it('все шесть глав проходятся одним игроком по удешевлённым ценам; награды рубинов не меняются', () => {
    const r = solo();
    const chapters: number[] = [];
    const p = r.players[0];
    const give = (id: number, total = 1) => {
      const cost = Object.entries(SITES[id].cost) as [ResType, number][];
      p.carry = cost.flatMap(([t, n]) => Array(scaled(n, true) * total).fill(CODE[t]));
      p.x = SITES[id].x;
      p.y = SITES[id].y + 40;
      p.stunUntil = 0;
    };
    for (let ch = 1; ch <= 6; ch++) {
      setCh(r, ch);
      for (const g of CHAPTERS[ch - 1].goals) {
        if (g.kind === 'build') {
          give(g.site);
          for (let t = 0; t < 20_000 && !r.sites[g.site].built; t += DT) {
            r.wolves = [];
            r.step(DT);
          }
          expect(r.sites[g.site].built).toBe(true);
        } else if (g.kind === 'gather') r.stats[g.res] = scaled(g.need, true);
        else if (g.kind === 'kills') r.stats.kills = scaled(g.need, true);
        else r.stats.boss = 1;
      }
      r.step(DT);
      r.drainSignals().forEach((s) => s.kind === 'chapter' && chapters.push(s.chapter));
      expect(r.chapter).toBe(ch + 1);
    }
    expect(chapters).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.rewardees[6]).toEqual(['a']);
    expect(CHAPTERS[0].rubies).toBe(5);
  });

  it('цель «убей N» и «собери N» дешевле в соло', () => {
    const r = solo();
    setCh(r, 5);
    Object.assign(r.sites[7], { built: true, level: 1 });
    Object.assign(r.sites[8], { built: true, level: 1 });
    r.stats.kills = scaled(6, true) - 1;
    r.step(DT);
    expect(r.chapter).toBe(5);
    r.stats.kills = scaled(6, true);
    r.step(DT);
    expect(r.chapter).toBe(6);
    const k = coop();
    setCh(k, 5);
    Object.assign(k.sites[7], { built: true, level: 1 });
    Object.assign(k.sites[8], { built: true, level: 1 });
    k.stats.kills = scaled(6, true);
    k.step(DT);
    expect(k.chapter).toBe(5);
  });

  it('меньше вовков одновременно (главы 5-6), слабее вожак и один охранник', () => {
    const s = solo();
    setCh(s, 5);
    const c = coop();
    setCh(c, 5);
    const ps = peakWolves(s);
    const pc = peakWolves(c);
    expect(ps).toBeLessThan(pc);
    expect(ps).toBeLessThanOrEqual(Math.ceil(6 * SOLO.wolfMaxMul));
    expect(pc).toBeLessThanOrEqual(KINGDOM.wolf.hardMax);
    for (const [room, hp, escorts] of [[solo(), Math.ceil(BOSS.hp * SOLO.bossHpMul), SOLO.bossEscorts], [coop(), BOSS.hp, BOSS.escorts]] as const) {
      setCh(room, 6);
      Object.assign(room.sites[9], { built: true, level: 1 });
      for (const p of room.players) p.stunUntil = 1e12;
      room.step(DT);
      const boss = room.wolves.find((w) => w.boss)!;
      expect(boss.hp).toBe(hp);
      expect(room.wolves.filter((w) => !w.boss).length).toBe(escorts);
    }
  });

  it('старое состояние без mode восстанавливается как кооператив с двумя игроками', () => {
    const r = coop();
    const st = r.serialize();
    delete (st as { mode?: string }).mode;
    const back = KingdomRoom.restore(st);
    expect(back.mode).toBe('coop');
    expect(back.players).toHaveLength(2);
  });
});
