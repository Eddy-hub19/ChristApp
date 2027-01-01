import { mapSummary } from './kingdom.summary';
import type { PersistedRoom } from './kingdom.room';

const base = (over: Partial<PersistedRoom> = {}): PersistedRoom => ({ v: 1, seed: 4242, chapter: 3, done: [1, 2], nodes: [], sites: [], players: [], ...over });

describe('mapSummary (сводка сохранения для карты глав)', () => {
  it('берёт сид, построенные здания с уровнями, жителей и звери', () => {
    const s = mapSummary(
      base({
        sites: [
          { id: 0, have: {}, built: true, level: 2 },
          { id: 1, have: {}, built: false },
          { id: 2, have: {}, built: true },
        ],
        residents: [[7, 0, 0, 0, 4, 0], [8, 1, 3, 1000, 2, 0]],
        beasts: 3,
        fort: 31,
        foxCleared: 3,
      }),
      'A',
    )!;
    expect(s.seed).toBe(4242);
    expect(s.sites).toEqual([[0, 2], [2, 1]]);
    expect(s.res).toEqual([[7, 0, 0, 0], [8, 1, 3, 0]]);
    expect(s).toMatchObject({ beasts: 3, fort: 31, fox: 3 });
  });

  it('старое сохранение без новых полей даёт пустые значения, а не падает', () => {
    const s = mapSummary({ v: 1, seed: 1, chapter: 1, done: [], nodes: [], sites: [], players: [] } as PersistedRoom, 'A')!;
    expect(s).toEqual({ seed: 1, sites: [], res: [], beasts: 0, fort: 0, fox: 0, rewarded: [] });
  });

  it('награда считается полученной, если игрок был в комнате при завершении главы', () => {
    const s = mapSummary(base({ done: [1, 2, 3], rewardees: { 1: ['A', 'B'], 2: ['B'] } }), 'A')!;
    expect(s.rewarded).toEqual([1, 3]);
  });

  it('корабли: разбитого на карте нет, купленный стоит у норы, трофей отдельно', () => {
    const ship = (extra: object) => ({ v: 2 as const, s: 9, l: 2, ...extra });
    expect(mapSummary(base({ ship: ship({}) }), 'A')!.ships).toEqual([1, 0]);
    expect(mapSummary(base({ ship: ship({ w: 1, r: [0, 0, 0] }) }), 'A')!.ships).toEqual([0, 1]);
    const bought = { st: 3, inv: {}, ready: [], g: [], coins: 0, served: 0, bought: 1 as const, id: 1 };
    expect(mapSummary(base({ cafe: bought, ship: ship({ n: { x: -300, y: 4700 } }) }), 'A')!.ships).toEqual([2, 0]);
    expect(mapSummary(base({ cafe: bought, ship: ship({ n: { x: 0, y: 0 } }) }), 'A')!.ships).toEqual([1, 0]);
  });

  it('курочки и древний остров: строки как в welcome', () => {
    const s = mapSummary(base({ hen: { d: [200, 150, 150, 30], f: 7, w: 3, k: 1, p: 1 }, anc: { t: 7, r: 127, g: 7, gp: 0, d: [0, 1], p: 3, x: 1, f: 3 } }), 'A')!;
    expect(s.hn).toEqual([200, 150, 150, 30, 7, 3, 3, 1, 0, 3]);
    expect(s.an).toEqual([7, 127, 7, 0, 0, 1, 3, 1, 3, 0, 0]);
  });

  it('нет состояния - нет сводки', () => {
    expect(mapSummary(undefined, 'A')).toBeUndefined();
  });
});
