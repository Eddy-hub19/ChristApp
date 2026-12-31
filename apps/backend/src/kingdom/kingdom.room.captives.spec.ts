import { FORT, FORT_BIT, FOX_ISLE, KINGDOM, SITES, SPAWN } from './kingdom.config';
import { KingdomRoom, RES_FOX, RES_OK, RES_WAIT } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;

function setup(chapter: number) {
  const r = new KingdomRoom(777, () => 0.1, 'solo');
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  (r as any).setChapter(chapter);
  (r as any).nextWolfAt = 1e12;
  const house = SITES.findIndex((s) => s.type === 'house');
  r.sites[house].built = true;
  for (let i = 0; i < 6; i++) (r as any).residents.push((r as any).mkResident(false, house, 0));
  const p = r.players[0];
  p.x = SPAWN.x;
  p.y = SPAWN.y;
  return { r, p };
}

const captives = (r: KingdomRoom) => r.residents.filter((x) => x.st === RES_FOX);
/** Места, которые узнаёт клиент из событий `Rc`. */
function cellsSent(r: KingdomRoom): Map<number, number> {
  const out = new Map<number, number>();
  for (const e of (r as any).events as (string | number)[][]) {
    if (e[0] !== 'Rc') continue;
    for (let i = 1; i < e.length; i += 2) out.set(e[i] as number, e[i + 1] as number);
  }
  return out;
}

describe('пленницы лис', () => {
  it('увезённые во время игры получают место, и клиент о нём узнаёт', () => {
    const { r } = setup(20);
    for (const x of r.residents) x.st = RES_FOX;
    r.step(DT);
    expect(captives(r).every((x) => x.cell > 0)).toBe(true);
    expect(cellsSent(r).size).toBe(6);
  });

  it('внутренние клетки крепости переживают перезапуск сервера', () => {
    const { r } = setup(25);
    for (const x of r.residents) x.st = RES_FOX;
    r.fort = FORT_BIT.yard | FORT_BIT.gate | FORT_BIT.cages;
    r.step(DT);
    const restored = KingdomRoom.restore(r.serialize());
    expect(restored.residents.map((x) => x.cell)).toEqual(r.residents.map((x) => x.cell));
    expect(restored.residents.every((x) => x.cell === 4)).toBe(true);
  });

  it('сохранение с застрявшими внутренними пленницами: внешняя клетка открывается без повторного освобождения', () => {
    const { r, p } = setup(24);
    for (const x of r.residents) x.st = RES_FOX;
    r.fort = FORT_BIT.yard | FORT_BIT.gate;
    r.step(DT);
    p.x = FORT.cagesOuter.x;
    p.y = FORT.cagesOuter.y;
    expect(r.freeCells('a')).toBe('ok');
    expect(r.residents.filter((x) => x.st === RES_WAIT)).toHaveLength(3);
    expect(r.freeCells('a')).toBe('none');
  });

  it('уведённые после победы над королём сразу свободны, а не заперты навсегда', () => {
    const { r } = setup(26);
    r.beasts |= 2;
    r.residents[0].st = RES_FOX;
    r.step(DT);
    expect(r.residents[0].st).toBe(RES_WAIT);
    expect(r.residents.slice(1).every((x) => x.st === RES_OK)).toBe(true);
  });

  it('пленницы на острове лис освобождаются после охраны', () => {
    const { r, p } = setup(20);
    for (const x of r.residents) x.st = RES_FOX;
    r.foxCleared = 3;
    r.step(DT);
    p.x = FOX_ISLE.zones[0].x;
    p.y = FOX_ISLE.zones[0].y;
    expect(r.freeCells('a')).toBe('ok');
  });
});
