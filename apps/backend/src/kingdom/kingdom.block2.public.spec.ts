import { CHAPTERS, KINGDOM, type ChapterDef } from './kingdom.config';
import { CAMPAIGN_BLOCKS, PRODUCTION_CAMPAIGN, createCampaign, endForSaved, type CampaignBlock } from './kingdom.campaign';
import { KingdomManager } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';
import { KingdomRoom } from './kingdom.room';

/** Блок 2 (главы 31-40) опубликован для всех: без закрытого списка, в соло и кооперативе, на боевом реестре. */
const T0 = Date.parse('2030-01-01T00:00:00Z');
const DT = 1000 / KINGDOM.tickHz;
const quick = (id: number): ChapterDef => ({ id, rubies: 20, goals: [{ kind: 'gather', res: 'w', need: 1 }] });
/** Боевой блок 2 после блока 1, в котором 30-я глава проходится за единицу дерева. */
const reg30 = createCampaign([
  { ...(CAMPAIGN_BLOCKS[0] as CampaignBlock), chapters: CHAPTERS.map((c) => (c.id === 30 ? quick(30) : c)) },
  CAMPAIGN_BLOCKS[1],
]);
const base = () => {
  const b = new KingdomRoom(7, () => 0.1);
  b.addPlayer('a', 'A', 0);
  return b;
};
const online = (r: KingdomRoom) => {
  r.setOnline('a', true);
  return r;
};

describe('блок 2 опубликован для всех', () => {
  it('реестр: контент готов, не staged, дата не задана', () => {
    const b2 = PRODUCTION_CAMPAIGN.blocks[1];
    expect(b2).toMatchObject({ id: 2, first: 31, last: 40, contentReady: true });
    expect(b2.staged).toBeUndefined();
    expect(b2.publishAt).toBeUndefined();
  });

  it('старое сохранение 30/30 (глава 31): без списка доступа продолжение 31-40, прогресс и награды целы', () => {
    const saved = { ...base().serialize(), chapter: 31, done: [1, 2, 30], rewardees: { 30: ['a'] }, playDone: 777 };
    const r = KingdomRoom.restore(saved, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0 });
    expect(r.chapter).toBe(31);
    expect(r.campaignInfo('a')).toMatchObject({ end: 40, notice: 2 });
    expect(r.campaignInfo('a').blocks.map((b) => b.id)).toEqual([1, 2]);
    expect([...r.done].sort((x, y) => x - y)).toEqual([1, 2, 30]);
    expect(r.rewardees[30]).toEqual(['a']);
    expect(r.drainSignals()).toEqual([]);
    expect((r as any).playDone).toBe(777);
    expect(endForSaved(PRODUCTION_CAMPAIGN, 31, T0)).toBe(40);
  });

  it('последовательность сохранена: на 29-й главе блок 2 закрыт, главы после 50 не открываются', () => {
    const r = online(KingdomRoom.restore({ ...base().serialize(), chapter: 29 }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0 }));
    expect(r.campaignInfo().end).toBe(30);
    expect(r.campaignInfo().blocks).toHaveLength(1);
    const end = KingdomRoom.restore({ ...base().serialize(), chapter: 41 }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0 });
    expect(end.campaignInfo().end).toBe(50);
    expect(end.chapter).toBe(41);
  });

  it('переход 30 -> 31: награда 30-й ровно одна, 31-я открывается сама', () => {
    const r = online(KingdomRoom.restore({ ...base().serialize(), chapter: 30 }, () => 0.1, { registry: reg30, now: () => T0 }));
    expect(r.campaignInfo().end).toBe(30); // пока 30-я не пройдена, блок 2 закрыт
    r.stats.w = 1;
    for (let t = 0; t < 300; t += DT) r.step(DT);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter')).toEqual([{ kind: 'chapter', chapter: 30 }]);
    expect(r.chapter).toBe(31);
    expect(r.campaignInfo('a').end).toBe(40);
    expect(r.campaignInfo('a').notice).toBe(2);
    expect(r.campaignInfo('a').blocks.map((b) => b.last)).toEqual([30, 40]);
  });

  it('два игрока: оба получают одинаковую кампанию, без списка доступа, в соло и кооперативе', async () => {
    const store = new MemStore();
    const sent: { to: string; ev: string; p: any }[] = [];
    const m = new KingdomManager({ store, preview: () => false, send: (to, ev, p) => sent.push({ to, ev, p }), claimed: async () => [], nameOf: async (u) => u, reward: async () => ({ rubies: 0, balance: 0, duplicate: true }) });
    const seed = async (id: string, guest: string | null, mode: 'solo' | 'coop') => {
      const r = new KingdomRoom(11, () => 0.1, mode);
      (r as any).setChapter(31);
      await store.create({ id, ownerId: 'A', guestId: guest, seed: 11, chapter: 31, state: r.serialize(), name: 'k', mode, pendingAction: null, pendingBy: null } as any);
    };
    await seed('SOLO01', null, 'solo');
    await seed('COOP01', 'B', 'coop');
    const solo: any = await m.enter('c1', 'A', 'A', 0, { action: 'open', code: 'SOLO01' });
    expect(solo.welcome.campaign.end).toBe(40);
    m.leave('c1');
    const a: any = await m.enter('c2', 'A', 'A', 0, { action: 'open', code: 'COOP01' });
    const b: any = await m.enter('c3', 'B', 'B', 0, { action: 'open', code: 'COOP01' });
    expect(a.welcome.campaign.end).toBe(40);
    expect(b.welcome.campaign).toEqual({ ...a.welcome.campaign });
    expect(b.welcome.campaign.blocks.map((x: any) => x.id)).toEqual([1, 2]);
    const list = await m.list('B');
    expect(list.rooms.find((x) => x.code === 'COOP01')?.end).toBe(40);
    await m.dispose();
  });
});
