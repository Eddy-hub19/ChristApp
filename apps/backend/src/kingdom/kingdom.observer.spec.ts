import { KingdomManager } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';

function make() {
  const store = new MemStore();
  const sent: { to: string; ev: string; p: any }[] = [];
  const m = new KingdomManager({
    store,
    send: (to, ev, p) => sent.push({ to, ev, p }),
    claimed: async () => [],
    nameOf: async (u) => `N-${u}`,
    rewardOf: () => 0,
    reward: async () => ({ rubies: 0, balance: 0, duplicate: false }),
  });
  return { store, sent, m };
}

const watch = (m: KingdomManager, code: string) => m.enter('cz', 'ADMIN', 'Админ', 0, { action: 'join', code, admin: true });

describe('KingdomManager: администратор-наблюдатель', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('заходит в полное королевство без слота и записи, игроки его не видят', async () => {
    const { m, store, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    const code = a.welcome.code as string;
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code });
    sent.length = 0;

    const w: any = await watch(m, code);
    expect(w.ok).toBe(true);
    expect(w.welcome).toMatchObject({ spectator: 1, you: 2 });
    expect(store.rows.get(code)!.guestId).toBe('B');
    expect(sent.filter((x) => x.to !== 'cz')).toEqual([]);

    jest.advanceTimersByTime(1000);
    const snaps = sent.filter((x) => x.ev === 's');
    expect(snaps.some((s) => s.to === 'cz')).toBe(true);
    expect(snaps[snaps.length - 1].p.p).toHaveLength(2);
    await m.dispose();
  });

  it('не занимает гостевое место, а при входе гостя перезаходит', async () => {
    const { m, store, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    const code = a.welcome.code as string;
    await watch(m, code);
    expect(store.rows.get(code)!.guestId).toBeNull();
    sent.length = 0;

    const b: any = await m.enter('cb', 'B', 'B', 0, { action: 'join', code });
    expect(b.welcome.you).toBe(1);
    expect(sent.filter((x) => x.to === 'cz').map((x) => x.ev)).toContain('rs');
    expect(sent.some((x) => x.to === 'cz' && x.ev === 'pj')).toBe(false);
    await m.dispose();
  });

  it('уход наблюдателя не отправляет игрокам ничего', async () => {
    const { m, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await watch(m, a.welcome.code);
    sent.length = 0;
    m.leave('cz');
    expect(sent).toEqual([]);
    await m.dispose();
  });
});
