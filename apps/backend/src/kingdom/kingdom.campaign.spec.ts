import { CHAPTERS, KINGDOM, type ChapterDef } from './kingdom.config';
import { CAMPAIGN_BLOCKS, PRODUCTION_CAMPAIGN, availableEnd, campaignTotal, campaignView, chapterDefOf, createCampaign, isPublished, type CampaignBlock } from './kingdom.campaign';
import { KingdomManager } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';

// ---------- тестовые фикстуры: фиктивные блоки живут только здесь, в боевой реестр не попадают ----------
const quick = (id: number): ChapterDef => ({ id, rubies: 20, goals: [{ kind: 'gather', res: 'w', need: 1 }] });
/** Блок 1 как в игре, но последняя глава проходится за одну единицу дерева (чтобы проверять переход 30 -> 31 вживую). */
const block1: CampaignBlock = { id: 1, first: 1, last: 30, chapters: CHAPTERS.map((c) => (c.id === 30 ? quick(30) : c)), contentReady: true };
const block = (id: number, first: number, n: number, over: Partial<CampaignBlock> = {}): CampaignBlock => ({
  id,
  first,
  last: first + n - 1,
  chapters: Array.from({ length: n }, (_, i) => quick(first + i)),
  contentReady: true,
  ...over,
});
const reg = (...b: CampaignBlock[]) => createCampaign([block1, ...b]);
const T0 = Date.parse('2030-01-01T00:00:00Z');
const DT = 1000 / KINGDOM.tickHz;
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    r.wolves = r.wolves.filter((w) => w.boss);
  }
};
function roomAt(chapter: number, registry = reg(block(2, 31, 3)), now = () => T0, extra: Partial<PersistedRoom> = {}) {
  const base = new KingdomRoom(7, () => 0.1);
  base.addPlayer('a', 'A', 0);
  const state = { ...base.serialize(), chapter, ...extra };
  return KingdomRoom.restore(state, () => 0.1, { registry, now });
}
const online = (r: KingdomRoom) => {
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  return r;
};

describe('реестр блоков кампании', () => {
  it('боевой реестр - только блок 1 (главы 1-30), будущих глав нет', () => {
    expect(CAMPAIGN_BLOCKS).toHaveLength(1);
    expect(campaignTotal(PRODUCTION_CAMPAIGN)).toBe(CHAPTERS.length);
    expect(chapterDefOf(PRODUCTION_CAMPAIGN, 31)).toBeUndefined();
    expect(chapterDefOf(PRODUCTION_CAMPAIGN, 17)).toBe(CHAPTERS[16]);
  });

  it('проверка реестра: сквозная нумерация без пропусков', () => {
    expect(() => createCampaign([block1, block(2, 32, 2)])).toThrow(/start at chapter 31/);
    expect(() => createCampaign([block1, block(3, 31, 2)])).toThrow(/id 3/);
    expect(() => createCampaign([block1, { ...block(2, 31, 2), chapters: [quick(31)] }])).toThrow(/chapters count/);
    expect(() => createCampaign([block1, block(2, 31, 2, { publishAt: 'не дата' })])).toThrow(/publishAt/);
  });

  it('публикация: контент готов и наступила дата', () => {
    const b = block(2, 31, 3, { publishAt: '2030-06-01T00:00:00Z' });
    expect(isPublished(b, Date.parse('2030-05-31T23:59:59Z'))).toBe(false);
    expect(isPublished(b, Date.parse('2030-06-01T00:00:00Z'))).toBe(true);
    expect(isPublished({ ...b, contentReady: false }, Date.parse('2031-01-01T00:00:00Z'))).toBe(false);
  });

  it('доступность: следующий блок только после завершения предыдущего и публикации', () => {
    const r = reg(block(2, 31, 3));
    expect(availableEnd(r, 1, 1, T0)).toBe(30);
    expect(availableEnd(r, 30, 30, T0)).toBe(30); // последняя глава блока 1 ещё идёт
    expect(availableEnd(r, 31, 30, T0)).toBe(33); // блок 1 пройден, блок 2 опубликован
    const off = reg(block(2, 31, 3, { contentReady: false }));
    expect(availableEnd(off, 31, 30, T0)).toBe(30);
  });

  it('масштаб: 100+ глав, блоки открываются строго по порядку, поиск главы быстрый', () => {
    const blocks = [block1];
    for (let i = 2; i <= 11; i++) blocks.push(block(i, 31 + (i - 2) * 10, 10));
    const r = createCampaign(blocks);
    expect(campaignTotal(r)).toBe(130);
    expect(chapterDefOf(r, 100)?.id).toBe(100);
    expect(chapterDefOf(r, 130)?.id).toBe(130);
    expect(chapterDefOf(r, 131)).toBeUndefined();
    // блоки открываются по одному: после блока 1 доступен только блок 2, хотя все опубликованы
    expect(availableEnd(r, 31, 30, T0)).toBe(40);
    // игрок на 45-й главе (блок 3): блоки 1-3
    expect(campaignView(r, availableEnd(r, 45, 45, T0), 0).blocks.map((x) => x.id)).toEqual([1, 2, 3]);
    // блок 4 не готов: дальше него ничего не открывается, даже если блок 5 готов
    const gap = createCampaign(blocks.map((x) => (x.id === 4 ? { ...x, contentReady: false } : x)));
    expect(availableEnd(gap, 120, 30, T0)).toBe(50);
  });
});

describe('сценарии комнаты', () => {
  it('1. игрок начал первую кампанию: доступны только главы 1-30, будущих блоков в виде нет', () => {
    const r = new KingdomRoom(1, () => 0.1, 'solo', { registry: reg(block(2, 31, 3)), now: () => T0 });
    expect(r.chapter).toBe(1);
    expect(r.campaignInfo()).toEqual({ end: 30, blocks: [{ id: 1, first: 1, last: 30 }], notice: null });
  });

  it('2. прошёл часть кампании: блок 2 опубликован, но недоступен', () => {
    const r = roomAt(12);
    expect(r.chapter).toBe(12);
    expect(r.campaignInfo().end).toBe(30);
    expect(r.campaignInfo().blocks.map((b) => b.id)).toEqual([1]);
    expect(r.welcome('a').campaign.notice).toBeNull();
  });

  it('3. 30/30, обновления ещё нет: свободная игра, ничего не продвигается и не награждается', () => {
    const r = online(roomAt(31, reg(block(2, 31, 3, { contentReady: false }))));
    expect(r.chapter).toBe(31);
    expect(r.campaignInfo()).toMatchObject({ end: 30, notice: null });
    run(r, 3000);
    expect(r.chapter).toBe(31);
    expect(r.drainSignals()).toEqual([]);
    expect(r.serialize().chapter).toBe(31);
  });

  it('4. обновление опубликовано, а игрок на 29-й: блок 2 не открывается и не показывается', () => {
    const r = online(roomAt(29));
    run(r, 1000);
    expect(r.campaignInfo().end).toBe(30);
    expect(r.campaignInfo().blocks).toHaveLength(1);
  });

  it('5. игрок проходит 30-ю главу после публикации: блок 2 открывается сразу, награда 30-й ровно одна', () => {
    const r = online(roomAt(30));
    r.stats.w = 1;
    run(r, 300);
    const done = r.drainSignals().filter((s) => s.kind === 'chapter');
    expect(done).toEqual([{ kind: 'chapter', chapter: 30 }]);
    expect(r.chapter).toBe(31);
    expect(r.campaignInfo()).toEqual({
      end: 33,
      blocks: [
        { id: 1, first: 1, last: 30 },
        { id: 2, first: 31, last: 33 },
      ],
      notice: 2,
    });
    // новые главы идут как обычные: проходим 31-ю
    r.stats.w = 1;
    run(r, 300);
    expect(r.chapter).toBe(32);
    expect(r.drainSignals().map((s) => (s.kind === 'chapter' ? s.chapter : -1))).toEqual([31]);
  });

  it('6. старое завершённое королевство после обновления: главы не сбрасываются, награды не повторяются, время прохождения сохранено', () => {
    const old = online(roomAt(31, reg(block(2, 31, 3, { contentReady: false })), () => T0, { play: 5000 }));
    (old as any).playDone = 4321;
    const saved = old.serialize();
    expect(saved.done ?? []).toBeDefined();
    const r = KingdomRoom.restore({ ...saved, playDone: 4321, done: [1, 2, 3, 30], rewardees: { 30: ['a'] } }, () => 0.1, { registry: reg(block(2, 31, 3)), now: () => T0 });
    expect(r.chapter).toBe(31);
    expect(r.campaignInfo()).toMatchObject({ end: 33, notice: 2 });
    expect([...r.done].sort((a, b) => a - b)).toEqual([1, 2, 3, 30]);
    expect(r.rewardees[30]).toEqual(['a']);
    expect(r.drainSignals()).toEqual([]); // загрузка не награждает
    expect((r as any).playDone).toBe(4321); // время прохождения блока 1 не меняется
  });

  it('7. повторный вход: уведомление приходит, пока не подтверждено; после подтверждения - никогда (и после перезапуска)', () => {
    const r = roomAt(31);
    expect(r.welcome('a').campaign.notice).toBe(2);
    expect(r.welcome('a').campaign.notice).toBe(2); // перезаход без подтверждения: снова
    expect(r.ackCampaign(3)).toBe(false); // блока 3 нет
    expect(r.ackCampaign(1)).toBe(false); // блок 1 - не новинка
    expect(r.ackCampaign(2)).toBe(true);
    expect(r.ackCampaign(2)).toBe(false); // идемпотентно
    const again = KingdomRoom.restore(r.serialize(), () => 0.1, { registry: reg(block(2, 31, 3)), now: () => T0 });
    expect(again.welcome('a').campaign.notice).toBeNull();
    expect(again.campaignInfo().end).toBe(33);
  });

  it('8. публикация по дате: пока дата не наступила - свободная игра, потом комната сама продолжается, время не идёт назад', () => {
    let now = T0;
    const r = online(roomAt(31, reg(block(2, 31, 3, { publishAt: '2030-01-02T00:00:00Z' })), () => now));
    expect(r.campaignInfo().end).toBe(30);
    expect(r.refreshCampaign()).toBe(false);
    now = Date.parse('2030-01-02T00:00:01Z');
    expect(r.refreshCampaign()).toBe(true);
    expect(r.campaignInfo()).toMatchObject({ end: 33, notice: 2 });
    r.stats.w = 1;
    run(r, 300);
    expect(r.chapter).toBe(32);
    now = T0 - 1e9; // часы пошли назад: прогресс внутри открытого блока не отбираем
    expect(r.refreshCampaign()).toBe(false);
    expect(r.campaignInfo().end).toBe(33);
  });

  it('9. блок сняли с публикации после того, как игрок в него зашёл: прогресс не теряется', () => {
    const r = roomAt(32, reg(block(2, 31, 3, { contentReady: false })));
    expect(r.chapter).toBe(32);
    expect(r.campaignInfo().end).toBe(33);
    expect(r.serialize().chapter).toBe(32);
  });

  it('10. в сохранённом состоянии новые поля необязательны: старый формат читается', () => {
    const base = new KingdomRoom(3, () => 0.1);
    const old = { ...base.serialize() } as Partial<PersistedRoom>;
    delete old.cs;
    const r = KingdomRoom.restore(old as PersistedRoom, () => 0.1, { registry: reg(block(2, 31, 3)), now: () => T0 });
    expect(r.campaignSeen).toBe(0);
    expect(r.chapter).toBe(1);
  });
});

describe('менеджер: сервер определяет доступность', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function make(registry = reg(block(2, 31, 3)), clock = { t: T0 }) {
    const started = Date.now();
    const store = new MemStore();
    const sent: { to: string; ev: string; p: any }[] = [];
    const claimed = new Set<string>();
    const rewards: string[] = [];
    const mgr = () =>
      new KingdomManager({
        store,
        campaign: registry,
        now: () => clock.t + (Date.now() - started),
        send: (to, ev, p) => sent.push({ to, ev, p }),
        claimed: async () => [],
        nameOf: async (u) => u,
        reward: async (u, ch, amount) => {
          const k = `${u}:${ch}`;
          if (claimed.has(k)) return { rubies: 0, balance: 0, duplicate: true };
          claimed.add(k);
          rewards.push(k);
          return { rubies: amount, balance: 1, duplicate: false };
        },
      });
    return { store, sent, rewards, mgr, clock };
  }
  async function seedRoom(store: MemStore, chapter: number, mode: 'solo' | 'coop' = 'solo', registry = reg(block(2, 31, 3))) {
    const r = new KingdomRoom(11, () => 0.1, mode, { registry, now: () => T0 });
    (r as any).setChapter(chapter);
    await store.create({ id: 'ROOM01', ownerId: 'A', guestId: mode === 'coop' ? 'B' : null, seed: 11, chapter, state: r.serialize(), name: 'k', mode, pendingAction: null, pendingBy: null } as any);
  }

  it('соло: прохождение блока 1 открывает блок 2, шлёт cmp, награда за 30 один раз, повторный вход и перезапуск сервера ничего не дублируют', async () => {
    const { store, sent, rewards, mgr } = make();
    await seedRoom(store, 30);
    let m = mgr();
    const w1: any = await m.enter('c1', 'A', 'A', 0, { action: 'open', code: 'ROOM01' });
    expect(w1.welcome.campaign).toMatchObject({ end: 30, notice: null });
    const live = (m as any).rooms.get('ROOM01').room as KingdomRoom;
    live.stats.w = 1;
    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(live.chapter).toBe(31);
    const cmp = sent.filter((x) => x.ev === 'cmp');
    expect(cmp).toHaveLength(1);
    expect(cmp[0].p).toMatchObject({ end: 33, notice: 2 });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(rewards).toEqual(['A:30']);
    // вышел и зашёл снова, не подтвердив: уведомление в welcome, награды нет
    m.leave('c1');
    const w2: any = await m.enter('c2', 'A', 'A', 0, { action: 'open', code: 'ROOM01' });
    expect(w2.welcome.campaign.notice).toBe(2);
    expect(m.campaignSeen('c2', 2)).toBe(true);
    await m.dispose();
    // перезапуск сервера: состояние из БД
    m = mgr();
    const w3: any = await m.enter('c3', 'A', 'A', 0, { action: 'open', code: 'ROOM01' });
    expect(w3.welcome.campaign).toMatchObject({ end: 33, notice: null });
    expect(w3.welcome.chapter).toBe(31);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(rewards).toEqual(['A:30']);
    expect(sent.filter((x) => x.ev === 'cmp')).toHaveLength(1);
    await m.dispose();
  });

  it('кооператив и переподключение: оба видят одно и то же, подтверждение одним учитывается для королевства', async () => {
    const { store, sent, mgr } = make();
    await seedRoom(store, 31, 'coop');
    const m = mgr();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'open', code: 'ROOM01' });
    const b: any = await m.enter('cb', 'B', 'B', 1, { action: 'join', code: 'ROOM01' });
    expect(a.welcome.campaign.blocks).toHaveLength(2);
    expect(b.welcome.campaign).toEqual(a.welcome.campaign);
    expect(a.welcome.campaign.notice).toBe(2);
    m.campaignSeen('ca', 2);
    m.leave('cb');
    const b2: any = await m.enter('cb2', 'B', 'B', 1, { action: 'open', code: 'ROOM01' });
    expect(b2.welcome.campaign.notice).toBeNull();
    expect(sent.filter((x) => x.ev === 'cmp')).toHaveLength(0);
    expect(m.campaignSeen('cb2', 2)).toBe(false);
    await m.dispose();
  });

  it('обновление выходит, пока комната в памяти: housekeeping открывает блок и уведомляет онлайн', async () => {
    const clock = { t: T0 };
    const { store, sent, mgr } = make(reg(block(2, 31, 3, { publishAt: '2030-03-01T00:00:00Z' })), clock);
    await seedRoom(store, 31, 'solo', reg(block(2, 31, 3, { publishAt: '2030-03-01T00:00:00Z' })));
    const m = mgr();
    const w: any = await m.enter('c1', 'A', 'A', 0, { action: 'open', code: 'ROOM01' });
    expect(w.welcome.campaign).toMatchObject({ end: 30, notice: null });
    clock.t = Date.parse('2030-03-01T00:00:05Z');
    await m.runHousekeeping();
    expect(sent.find((x) => x.ev === 'cmp')?.p).toMatchObject({ end: 33, notice: 2 });
    await m.dispose();
  });

  it('боевой реестр: ни одного cmp и ни одного блока кроме первого', async () => {
    const store = new MemStore();
    const sent: any[] = [];
    const m = new KingdomManager({ store, send: (to, ev, p) => sent.push({ to, ev, p }), claimed: async () => [], nameOf: async () => null, reward: async () => ({ rubies: 0, balance: 0, duplicate: true }) });
    const w: any = await m.enter('c1', 'A', 'A', 0, { action: 'create', mode: 'solo' });
    expect(w.welcome.campaign).toEqual({ end: 30, blocks: [{ id: 1, first: 1, last: 30 }], notice: null });
    await m.dispose();
  });
});
