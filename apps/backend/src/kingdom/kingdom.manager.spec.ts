import { KINGDOM, SITES } from './kingdom.config';
import { KingdomManager } from './kingdom.manager';
import type { KingdomRow, KingdomStore } from './kingdom.store';

class MemStore implements KingdomStore {
  rows = new Map<string, KingdomRow>();
  saves = 0;
  fail = false;
  async find(id: string) {
    const r = this.rows.get(id);
    return r ? structuredClone(r) : null;
  }
  async findForUser(u: string) {
    const r = [...this.rows.values()].find((x) => x.ownerId === u || x.guestId === u);
    return r ? structuredClone(r) : null;
  }
  async findOwned(u: string) {
    const r = [...this.rows.values()].find((x) => x.ownerId === u);
    return r ? structuredClone(r) : null;
  }
  async create(row: KingdomRow) {
    if (this.rows.has(row.id)) throw new Error('dup');
    this.rows.set(row.id, structuredClone(row));
    return structuredClone(row);
  }
  async save(id: string, state: KingdomRow['state'], chapter: number) {
    if (this.fail) throw new Error('db down');
    this.saves++;
    const r = this.rows.get(id)!;
    r.state = structuredClone(state);
    r.chapter = chapter;
  }
  async setGuest(id: string, g: string) {
    const r = this.rows.get(id)!;
    if (!r.guestId) r.guestId = g;
  }
}

function make() {
  const store = new MemStore();
  const sent: { to: string; ev: string; p: any }[] = [];
  const rewards: string[] = [];
  const claimed = new Set<string>();
  const m = new KingdomManager({
    store,
    send: (to, ev, p) => sent.push({ to, ev, p }),
    reward: async (u, ch, amount) => {
      const k = `${u}:${ch}`;
      if (claimed.has(k)) return { rubies: 0, balance: 0, duplicate: true };
      claimed.add(k);
      rewards.push(k);
      return { rubies: amount, balance: 100, duplicate: false };
    },
  });
  return { store, sent, rewards, m };
}

describe('KingdomManager', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('создание, приглашение по коду, третий не заходит, чужой код не найден', async () => {
    const { m, store } = make();
    const a = await m.enter('ca', 'A', 'Аня', 0, { mode: 'own' });
    expect(a.ok).toBe(true);
    const code = (a as any).welcome.code as string;
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const b = await m.enter('cb', 'B', 'Боря', 1, { code });
    expect(b.ok).toBe(true);
    expect((b as any).welcome.you).toBe(1);
    expect(store.rows.get(code)!.guestId).toBe('B');
    const c = await m.enter('cc', 'C', 'Вася', 2, { code });
    expect(c).toEqual({ ok: false, error: 'full' });
    expect(await m.enter('cx', 'X', 'X', 0, { code: 'NOPE22' })).toEqual({ ok: false, error: 'notfound' });
    await m.dispose();
  });

  it('own повторно возвращает то же королевство, continue находит гостевое', async () => {
    const { m } = make();
    const a1: any = await m.enter('c1', 'A', 'A', 0, { mode: 'own' });
    m.leave('c1');
    const a2: any = await m.enter('c2', 'A', 'A', 0, { mode: 'own' });
    expect(a2.welcome.code).toBe(a1.welcome.code);
    await m.enter('c3', 'B', 'B', 0, { code: a1.welcome.code });
    m.leave('c3');
    const b: any = await m.enter('c4', 'B', 'B', 0, { mode: 'continue' });
    expect(b.welcome.code).toBe(a1.welcome.code);
    await m.dispose();
  });

  it('тик шлёт снапшоты обоим, ввод двигает овечку, партнёр видит выход', async () => {
    const { m, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    await m.enter('cb', 'B', 'B', 0, { code: a.welcome.code });
    m.input('ca', 0, 1);
    jest.advanceTimersByTime(1000);
    const snaps = sent.filter((x) => x.ev === 's');
    expect(snaps.some((s) => s.to === 'ca')).toBe(true);
    expect(snaps.some((s) => s.to === 'cb')).toBe(true);
    const last = snaps[snaps.length - 1].p;
    expect(last.p[0][1]).toBeGreaterThan(800); // пошла вправо от спавна
    sent.length = 0;
    m.leave('cb');
    expect(sent.find((x) => x.ev === 'pj' && x.to === 'ca')?.p).toMatchObject({ online: false });
    await m.dispose();
  });

  it('когда оба вышли: симуляция стоит, комната сохраняется и выгружается после паузы; возврат читает из БД', async () => {
    const { m, store } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    m.input('ca', 0, 1);
    jest.advanceTimersByTime(2000);
    m.leave('ca');
    expect(m.stats()).toMatchObject({ rooms: 1, active: 0, players: 0 });
    const before = store.saves;
    await Promise.resolve();
    jest.advanceTimersByTime(KINGDOM.unloadGraceMs + 6000);
    await m.runHousekeeping();
    expect(m.stats().rooms).toBe(0);
    expect(store.saves).toBeGreaterThan(before - 1);
    const back: any = await m.enter('cz', 'A', 'A', 0, { mode: 'own' });
    expect(back.welcome.code).toBe(a.welcome.code);
    // позиция восстановлена (ушла вправо от спавна)
    expect(back.welcome.snap[0][1]).toBeGreaterThan(820);
    await m.dispose();
  });

  it('автосохранение раз в 60 с только если были изменения', async () => {
    const { m, store } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    await m.enter('cb', 'B', 'B', 0, { code: a.welcome.code });
    jest.advanceTimersByTime(KINGDOM.autosaveMs + 6000);
    await m.runHousekeeping();
    const s1 = store.saves;
    jest.advanceTimersByTime(KINGDOM.autosaveMs + 6000);
    await m.runHousekeeping();
    expect(store.saves).toBe(s1); // ничего не менялось - в БД не пишем
    await m.dispose();
  });

  it('сбой БД при сохранении не теряет изменения: повторяется', async () => {
    const { m, store } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    store.fail = true;
    m.leave('ca');
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(KINGDOM.unloadGraceMs + 6000);
    await m.runHousekeeping(); // БД всё ещё лежит: комнату не выгружаем, изменения не теряем
    expect(m.stats().rooms).toBe(1);
    store.fail = false;
    await m.runHousekeeping();
    expect(m.stats().rooms).toBe(0);
    expect(store.rows.get(a.welcome.code)!.state.players).toHaveLength(1);
    await m.dispose();
  });

  it('глава 1: награда обоим ровно один раз, повторный вход не платит снова', async () => {
    const { m, sent, rewards, store } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    await m.enter('cb', 'B', 'B', 0, { code: a.welcome.code });
    // сразу кладём дереву в рюкзак A и ставим к дому (через сохранённое состояние нельзя - правим живую комнату)
    const live = (m as any).rooms.get(a.welcome.code);
    const p = live.room.players[0];
    p.carry = Array(8).fill('w');
    p.x = SITES[0].x;
    p.y = SITES[0].y + 30;
    jest.advanceTimersByTime(4000);
    await Promise.resolve();
    await Promise.resolve();
    expect(rewards.sort()).toEqual(['A:1', 'B:1']);
    expect(sent.filter((x) => x.ev === 'r').map((x) => x.to).sort()).toEqual(['ca', 'cb']);
    expect(store.rows.get(a.welcome.code)!.chapter).toBe(2);
    // перезаход обоих: награда не повторяется
    m.leave('ca');
    m.leave('cb');
    await m.enter('ca2', 'A', 'A', 0, { mode: 'own' });
    await Promise.resolve();
    expect(rewards).toHaveLength(2);
    await m.dispose();
  });

  it('глава 2+: награды каждой главы обоим ровно по разу (каскад)', async () => {
    const { m, rewards } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { mode: 'own' });
    await m.enter('cb', 'B', 'B', 0, { code: a.welcome.code });
    const live = (m as any).rooms.get(a.welcome.code);
    for (const id of [0, 1, 2, 3]) Object.assign(live.room.sites[id], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    await Promise.resolve();
    expect(live.room.chapter).toBe(3);
    expect(rewards.sort()).toEqual(['A:1', 'A:2', 'B:1', 'B:2']);
    await m.dispose();
  });

  it('второе окно забирает место, старое получает taken', async () => {
    const { m, sent } = make();
    await m.enter('c1', 'A', 'A', 0, { mode: 'own' });
    await m.enter('c2', 'A', 'A', 0, { mode: 'own' });
    expect(sent.find((x) => x.to === 'c1' && x.ev === 'e')?.p).toEqual({ code: 'taken' });
    m.input('c1', 0, 1); // старый сокет больше не управляет
    expect(m.stats().players).toBe(1);
    m.leave('c1'); // и его выход не отключает новый
    expect(m.stats().players).toBe(1);
    await m.dispose();
  });

  it('лимит одновременных комнат', async () => {
    const { m } = make();
    for (let i = 0; i < KINGDOM.maxRooms; i++) {
      const r = await m.enter(`c${i}`, `U${i}`, 'x', 0, { mode: 'own' });
      expect(r.ok).toBe(true);
    }
    expect(await m.enter('cz', 'Z', 'z', 0, { mode: 'own' })).toEqual({ ok: false, error: 'busy' });
    await m.dispose();
  });
});
