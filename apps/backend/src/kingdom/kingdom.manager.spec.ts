import { KINGDOM, SITES } from './kingdom.config';
import { KingdomManager } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';

function make() {
  const store = new MemStore();
  const sent: { to: string; ev: string; p: any }[] = [];
  const rewards: string[] = [];
  const claimed = new Set<string>();
  const m = new KingdomManager({
    store,
    send: (to, ev, p) => sent.push({ to, ev, p }),
    claimed: async (u) => [...claimed].filter((k) => k.startsWith(`${u}:`)).map((k) => Number(k.split(':')[1])),
    nameOf: async (u) => `N-${u}`,
    rewardOf: (ch) => [0, 5, 8, 10, 12, 15, 25][ch] ?? 0,
    reward: async (u, ch, amount) => {
      const k = `${u}:${ch}`;
      if (claimed.has(k)) return { rubies: 0, balance: 0, duplicate: true };
      claimed.add(k);
      rewards.push(k);
      return { rubies: amount, balance: 100, duplicate: false };
    },
  });
  return { store, sent, rewards, m, claimed };
}

describe('KingdomManager', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('создание, приглашение по коду, третий не заходит, чужой код не найден', async () => {
    const { m, store } = make();
    const a = await m.enter('ca', 'A', 'Аня', 0, { action: 'create', mode: 'coop' });
    expect(a.ok).toBe(true);
    const code = (a as any).welcome.code as string;
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const b = await m.enter('cb', 'B', 'Боря', 1, { action: 'join', code });
    expect(b.ok).toBe(true);
    expect((b as any).welcome.you).toBe(1);
    expect(store.rows.get(code)!.guestId).toBe('B');
    const c = await m.enter('cc', 'C', 'Вася', 2, { action: 'join', code });
    expect(c).toEqual({ ok: false, error: 'full' });
    expect(await m.enter('cx', 'X', 'X', 0, { action: 'join', code: 'NOPE22' })).toEqual({ ok: false, error: 'notfound' });
    await m.dispose();
  });

  it('open возвращает то же королевство, latest находит гостевое', async () => {
    const { m } = make();
    const a1: any = await m.enter('c1', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    m.leave('c1');
    const a2: any = await m.enter('c2', 'A', 'A', 0, { action: 'open', code: a1.welcome.code });
    expect(a2.welcome.code).toBe(a1.welcome.code);
    await m.enter('c3', 'B', 'B', 0, { action: 'join', code: a1.welcome.code });
    m.leave('c3');
    const b: any = await m.enter('c4', 'B', 'B', 0, { action: 'latest' });
    expect(b.welcome.code).toBe(a1.welcome.code);
    await m.dispose();
  });

  it('тик шлёт снапшоты обоим, ввод двигает овечку, партнёр видит выход', async () => {
    const { m, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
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
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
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
    const back: any = await m.enter('cz', 'A', 'A', 0, { action: 'open', code: a.welcome.code });
    expect(back.welcome.code).toBe(a.welcome.code);
    // позиция восстановлена (ушла вправо от спавна)
    expect(back.welcome.snap[0][1]).toBeGreaterThan(820);
    await m.dispose();
  });

  it('автосохранение раз в 60 с только если были изменения', async () => {
    const { m, store } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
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
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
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
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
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
    await m.enter('ca2', 'A', 'A', 0, { action: 'open', code: a.welcome.code });
    await Promise.resolve();
    expect(rewards).toHaveLength(2);
    await m.dispose();
  });

  it('глава 2+: награды каждой главы обоим ровно по разу (каскад)', async () => {
    const { m, rewards } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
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
    const first: any = await m.enter('c1', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('c2', 'A', 'A', 0, { action: 'open', code: first.welcome.code });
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
      const r = await m.enter(`c${i}`, `U${i}`, 'x', 0, { action: 'create', mode: 'coop' });
      expect(r.ok).toBe(true);
    }
    expect(await m.enter('cz', 'Z', 'z', 0, { action: 'create', mode: 'coop' })).toEqual({ ok: false, error: 'busy' });
    await m.dispose();
  });

  // ---------- режимы, несколько королевств, удаление/сброс ----------
  const open = (m: KingdomManager, conn: string, uid: string, code: string) => m.enter(conn, uid, uid, 0, { action: 'open', code });
  const create = (m: KingdomManager, conn: string, uid: string, mode: 'solo' | 'coop' = 'coop', name?: string) =>
    m.enter(conn, uid, uid, 0, { action: 'create', mode, name }) as Promise<any>;

  it('несколько независимых королевств у одного пользователя: свой seed, режим, название и прогресс', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'c1', 'A', 'solo', '  Мой   мир  ');
    m.leave('c1');
    const b: any = await create(m, 'c2', 'A', 'coop', 'Общий');
    expect(a.welcome.code).not.toBe(b.welcome.code);
    expect(a.welcome.mode).toBe('solo');
    expect(b.welcome.mode).toBe('coop');
    expect(a.welcome.name).toBe('Мой мир');
    expect(store.rows.get(a.welcome.code)!.seed).not.toBe(store.rows.get(b.welcome.code)!.seed);
    // прогресс в одном не трогает другое
    const live = (m as any).rooms.get(b.welcome.code);
    Object.assign(live.room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(store.rows.get(b.welcome.code)!.chapter).toBe(2);
    expect(store.rows.get(a.welcome.code)!.chapter).toBe(1);
    const list = await m.list('A');
    expect(list.limit).toBe(KINGDOM.maxKingdomsPerUser);
    expect(list.rooms.map((r) => r.code).sort()).toEqual([a.welcome.code, b.welcome.code].sort());
    expect(list.rooms.find((r) => r.code === a.welcome.code)).toMatchObject({ name: 'Мой мир', mode: 'solo', owner: true, chapter: 1, partner: null, pending: null });
    await m.dispose();
  });

  it('лимит сохранённых королевств: на 11-е limit, после удаления снова можно; чужие не считаются', async () => {
    const { m } = make();
    expect(KINGDOM.maxKingdomsPerUser).toBe(10);
    const codes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r: any = await create(m, 'c', 'A', 'solo');
      expect(r.ok).toBe(true);
      codes.push(r.welcome.code);
      m.leave('c');
    }
    expect(await create(m, 'c', 'A', 'solo')).toEqual({ ok: false, error: 'limit' });
    expect((await create(m, 'cb', 'B', 'solo')).ok).toBe(true);
    expect(await m.requestRemove('A', codes[0], 'delete')).toEqual({ ok: true, status: 'done' });
    expect((await create(m, 'c', 'A', 'solo')).ok).toBe(true);
    await m.dispose();
  });

  it('лимит действует и на гостя по приглашению', async () => {
    const { m } = make();
    for (let i = 0; i < 10; i++) {
      await create(m, 'c', 'G', 'solo');
      m.leave('c');
    }
    const host: any = await create(m, 'ch', 'H', 'coop');
    expect(await m.enter('cg', 'G', 'G', 0, { action: 'join', code: host.welcome.code })).toEqual({ ok: false, error: 'limit' });
    await m.dispose();
  });

  it('соло: один игрок, приглашение не работает, чужой не открывает', async () => {
    const { m } = make();
    const a: any = await create(m, 'ca', 'A', 'solo');
    expect(a.welcome.mode).toBe('solo');
    expect(await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code })).toEqual({ ok: false, error: 'notfound' });
    expect(await open(m, 'cb', 'B', a.welcome.code)).toEqual({ ok: false, error: 'notfound' });
    await m.dispose();
  });

  it('соло: глава 1 проходится за удешевлённую цену (5 вместо 8), награда приходит', async () => {
    const { m, sent, rewards } = make();
    const a: any = await create(m, 'ca', 'A', 'solo');
    const live = (m as any).rooms.get(a.welcome.code);
    const p = live.room.players[0];
    p.carry = Array(5).fill('w');
    p.x = SITES[0].x;
    p.y = SITES[0].y + 30;
    jest.advanceTimersByTime(3000);
    await Promise.resolve();
    await Promise.resolve();
    expect(live.room.chapter).toBe(2);
    expect(rewards).toEqual(['A:1']);
    expect(sent.find((x) => x.ev === 'r')?.p).toMatchObject({ chapter: 1, rubies: 5 });
    await m.dispose();
  });

  it('кооператив: игра идёт, когда напарник офлайн; он возвращается в то же королевство', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
    m.leave('cb');
    m.input('ca', 0, 1);
    jest.advanceTimersByTime(1000);
    expect((m as any).rooms.get(a.welcome.code).room.players[0].x).toBeGreaterThan(820);
    const b: any = await open(m, 'cb2', 'B', a.welcome.code);
    expect(b.ok).toBe(true);
    expect(b.welcome.you).toBe(1);
    expect(store.rows.get(a.welcome.code)!.guestId).toBe('B');
    await m.dispose();
  });

  it('переподключение: тот же участник открывает королевство повторно и забирает место', async () => {
    const { m, sent } = make();
    const a: any = await create(m, 'c1', 'A', 'solo');
    const again: any = await open(m, 'c2', 'A', a.welcome.code);
    expect(again.ok).toBe(true);
    expect(sent.find((x) => x.to === 'c1' && x.ev === 'e')?.p).toEqual({ code: 'taken' });
    expect(m.stats().players).toBe(1);
    await m.dispose();
  });

  it('один сокет переходит из королевства в королевство: в прежнем не остаётся призрака', async () => {
    const { m } = make();
    const a: any = await create(m, 'c1', 'A', 'solo');
    const b: any = await create(m, 'c1', 'A', 'solo');
    expect(m.stats().players).toBe(1);
    expect((m as any).rooms.get(a.welcome.code).room.onlineCount).toBe(0);
    expect((m as any).rooms.get(b.welcome.code).room.onlineCount).toBe(1);
    await m.dispose();
  });

  it('удаление соло: владелец сразу, комната останавливается, клиент получает closed; чужой - forbidden', async () => {
    const { m, store, sent } = make();
    const a: any = await create(m, 'ca', 'A', 'solo');
    expect(await m.requestRemove('X', a.welcome.code, 'delete')).toEqual({ ok: false, error: 'forbidden' });
    expect(await m.requestRemove('A', 'ZZZZZZ', 'delete')).toEqual({ ok: false, error: 'notfound' });
    expect(await m.requestRemove('A', a.welcome.code, 'delete')).toEqual({ ok: true, status: 'done' });
    expect(store.rows.has(a.welcome.code)).toBe(false);
    expect(sent.find((x) => x.to === 'ca' && x.ev === 'e')?.p).toEqual({ code: 'closed', reason: 'deleted' });
    expect(m.stats()).toMatchObject({ rooms: 0, players: 0 });
    // отложенное сохранение после удаления не воскрешает королевство
    await m.runHousekeeping();
    jest.advanceTimersByTime(5000);
    expect(store.rows.has(a.welcome.code)).toBe(false);
    m.input('ca', 0, 1); // сокет уже отвязан
    await m.dispose();
  });

  it('удаление в кооперативе требует согласия обоих; отмена снимает запрос; гость не может удалить в одиночку', async () => {
    const { m, store, sent } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
    const code = a.welcome.code;
    expect(await m.requestRemove('A', code, 'delete')).toEqual({ ok: true, status: 'pending' });
    expect(await m.requestRemove('A', code, 'delete')).toEqual({ ok: true, status: 'pending' }); // идемпотентно
    expect(store.rows.has(code)).toBe(true);
    expect((await m.list('B')).rooms[0].pending).toEqual({ action: 'delete', by: 'partner' });
    expect((await m.list('A')).rooms[0].pending).toEqual({ action: 'delete', by: 'me' });
    expect(await m.cancelPending('B', code)).toEqual({ ok: true, status: 'done' });
    expect((await m.list('A')).rooms[0].pending).toBeNull();
    // другое действие вторым участником не подтверждает первое
    await m.requestRemove('A', code, 'delete');
    expect(await m.requestRemove('B', code, 'reset')).toEqual({ ok: true, status: 'pending' });
    expect(store.rows.has(code)).toBe(true);
    await m.requestRemove('A', code, 'delete');
    expect(await m.requestRemove('B', code, 'delete')).toEqual({ ok: true, status: 'done' });
    expect(store.rows.has(code)).toBe(false);
    expect(sent.filter((x) => x.ev === 'e' && x.p.code === 'closed').map((x) => x.to).sort()).toEqual(['ca', 'cb']);
    await m.dispose();
  });

  it('кооператив без напарника: владелец удаляет сам; посторонний - forbidden', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    expect(await m.requestRemove('B', a.welcome.code, 'delete')).toEqual({ ok: false, error: 'forbidden' });
    expect(await m.requestRemove('A', a.welcome.code, 'delete')).toEqual({ ok: true, status: 'done' });
    expect(store.rows.size).toBe(0);
    await m.dispose();
  });

  it('сброс: глава 1, seed/режим/название сохранены, другие королевства целы, живая комната вытеснена', async () => {
    const { m, store, sent } = make();
    const other: any = await create(m, 'c0', 'A', 'solo', 'Другое');
    Object.assign((m as any).rooms.get(other.welcome.code).room.sites[0], { built: true, level: 1 });
    m.leave('c0');
    const a: any = await create(m, 'ca', 'A', 'solo', 'Мир');
    const code = a.welcome.code;
    const seed = store.rows.get(code)!.seed;
    Object.assign((m as any).rooms.get(code).room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(store.rows.get(code)!.chapter).toBe(2);
    expect(await m.requestRemove('A', code, 'reset')).toEqual({ ok: true, status: 'done' });
    const row = store.rows.get(code)!;
    expect(row).toMatchObject({ chapter: 1, seed, mode: 'solo', name: 'Мир', pendingAction: null });
    expect(row.state.sites.some((s) => s.built)).toBe(false);
    expect(sent.find((x) => x.to === 'ca' && x.ev === 'e')?.p).toEqual({ code: 'closed', reason: 'reset' });
    expect((m as any).rooms.has(code)).toBe(false);
    expect(store.rows.get(other.welcome.code)!.state.sites[0].built).toBe(true);
    const back: any = await open(m, 'ca2', 'A', code);
    expect(back.welcome.chapter).toBe(1);
    expect(back.welcome.sites[0].built).toBe(false);
    await m.dispose();
  });

  it('сброс в кооперативе - только с согласием обоих', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
    Object.assign((m as any).rooms.get(a.welcome.code).room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(await m.requestRemove('B', a.welcome.code, 'reset')).toEqual({ ok: true, status: 'pending' });
    expect(store.rows.get(a.welcome.code)!.chapter).toBe(2);
    expect(await m.requestRemove('A', a.welcome.code, 'reset')).toEqual({ ok: true, status: 'done' });
    expect(store.rows.get(a.welcome.code)!.chapter).toBe(1);
    await m.dispose();
  });

  it('выход гостя не уничтожает прогресс партнёра; владелец при выходе передаёт королевство гостю', async () => {
    const { m, store, sent } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    const code = a.welcome.code;
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code });
    Object.assign((m as any).rooms.get(code).room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(await m.leaveKingdom('B', code)).toEqual({ ok: true, status: 'done' });
    expect(store.rows.get(code)).toMatchObject({ ownerId: 'A', guestId: null, chapter: 2 });
    expect(store.rows.get(code)!.state.players.map((p) => p.uid)).toEqual(['A']);
    expect((await m.list('B')).rooms).toHaveLength(0);
    expect(sent.some((x) => x.ev === 'e' && x.p.reason === 'left')).toBe(true);
    // B снова по приглашению, затем владелец уходит
    await m.enter('cb2', 'B', 'B', 0, { action: 'join', code });
    m.leave('cb2');
    expect(await m.leaveKingdom('A', code)).toEqual({ ok: true, status: 'done' });
    expect(store.rows.get(code)).toMatchObject({ ownerId: 'B', guestId: null, chapter: 2 });
    expect(store.rows.get(code)!.state.sites[0].built).toBe(true);
    expect((await open(m, 'cb3', 'B', code)).ok).toBe(true);
    expect(await open(m, 'ca3', 'A', code)).toEqual({ ok: false, error: 'notfound' });
    await m.dispose();
  });

  it('выйти нельзя из соло и из кооператива без напарника (их удаляют)', async () => {
    const { m } = make();
    const s: any = await create(m, 'c1', 'A', 'solo');
    const c: any = await create(m, 'c2', 'A', 'coop');
    expect(await m.leaveKingdom('A', s.welcome.code)).toEqual({ ok: false, error: 'forbidden' });
    expect(await m.leaveKingdom('A', c.welcome.code)).toEqual({ ok: false, error: 'forbidden' });
    expect(await m.leaveKingdom('Z', c.welcome.code)).toEqual({ ok: false, error: 'forbidden' });
    await m.dispose();
  });

  it('переименование: любой участник, чужой нельзя, название чистится и обрезается', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    await m.enter('cb', 'B', 'B', 0, { action: 'join', code: a.welcome.code });
    expect(await m.rename('B', a.welcome.code, 'x'.repeat(100))).toEqual({ ok: true, status: 'done' });
    expect(store.rows.get(a.welcome.code)!.name).toHaveLength(KINGDOM.nameMax);
    expect(await m.rename('Z', a.welcome.code, 'q')).toEqual({ ok: false, error: 'forbidden' });
    await m.rename('A', a.welcome.code, 'a\u0000b\n  c');
    expect(store.rows.get(a.welcome.code)!.name).toBe('a b c');
    await m.dispose();
  });

  it('награды: сброс и пересоздание не дают рубины повторно, клиент получает r с rubies=0, claimed в welcome', async () => {
    const { m, sent, rewards } = make();
    const finish = async (code: string) => {
      const live = (m as any).rooms.get(code);
      Object.assign(live.room.sites[0], { built: true, level: 1 });
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
      await Promise.resolve();
    };
    const a: any = await create(m, 'ca', 'A', 'solo');
    expect(a.welcome.claimed).toEqual([]);
    await finish(a.welcome.code);
    expect(rewards).toEqual(['A:1']);
    expect(sent.filter((x) => x.ev === 'r').map((x) => x.p.rubies)).toEqual([5]);
    // сброс и повторное прохождение той же главы
    await m.requestRemove('A', a.welcome.code, 'reset');
    const back: any = await open(m, 'ca2', 'A', a.welcome.code);
    expect(back.welcome.claimed).toEqual([1]);
    sent.length = 0;
    await finish(a.welcome.code);
    expect(rewards).toEqual(['A:1']);
    expect(sent.filter((x) => x.ev === 'r').map((x) => x.p)).toEqual([{ chapter: 1, rubies: 0, balance: 0 }]);
    // удаление и новое королевство
    await m.requestRemove('A', a.welcome.code, 'delete');
    const b: any = await create(m, 'cb', 'A', 'solo');
    expect(b.welcome.claimed).toEqual([1]);
    sent.length = 0;
    await finish(b.welcome.code);
    expect(rewards).toEqual(['A:1']);
    expect(sent.find((x) => x.ev === 'r')?.p.rubies).toBe(0);
    await m.dispose();
  });

  it('повторный вход в королевство с уже выданной главой не шлёт лишних r', async () => {
    const { m, sent } = make();
    const a: any = await create(m, 'ca', 'A', 'solo');
    const live = (m as any).rooms.get(a.welcome.code);
    Object.assign(live.room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    await Promise.resolve();
    m.leave('ca');
    sent.length = 0;
    await open(m, 'ca2', 'A', a.welcome.code);
    await Promise.resolve();
    await Promise.resolve();
    expect(sent.filter((x) => x.ev === 'r')).toHaveLength(0);
    await m.dispose();
  });

  it('MVP-состояние без mode читается как кооператив (прогресс сохранён)', async () => {
    const { m, store } = make();
    const a: any = await create(m, 'ca', 'A', 'coop');
    Object.assign((m as any).rooms.get(a.welcome.code).room.sites[0], { built: true, level: 1 });
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    m.leave('ca');
    await m.dispose();
    const row = store.rows.get(a.welcome.code)!;
    delete (row.state as any).mode;
    Object.assign(row, { name: '', mode: 'coop' });
    const { m: m2 } = (() => ({ m: new KingdomManager({ store, send: () => undefined, reward: async () => ({ rubies: 0, balance: 0, duplicate: true }), claimed: async () => [], nameOf: async () => null }) }))();
    const w: any = await open(m2, 'cx', 'A', a.welcome.code);
    expect(w.welcome.mode).toBe('coop');
    expect(w.welcome.sites[0].built).toBe(true);
    expect(w.welcome.chapter).toBe(2);
    await m2.dispose();
  });
});
