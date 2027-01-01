import { CAMPAIGN_BLOCKS, campaignBlocksFor, createCampaign, campaignTotal, PRODUCTION_LAST_BLOCK } from './kingdom.campaign';
import { KingdomRoom } from './kingdom.room';
import { buildScenario } from './kingdom.scenario';
import { mapSummary } from './kingdom.summary';
import { ReplayGround } from './kingdom.replay';

describe('доступность кампании', () => {
  const limited = createCampaign(campaignBlocksFor({ NODE_ENV: 'production' }));

  it('production - только большие главы 1-13 (внутренние 1-60), локально - всё', () => {
    expect(campaignTotal(limited)).toBe(60);
    expect(PRODUCTION_LAST_BLOCK).toBe(4);
    expect(campaignBlocksFor({ NODE_ENV: 'development' })).toBe(CAMPAIGN_BLOCKS);
    expect(campaignBlocksFor({})).toBe(CAMPAIGN_BLOCKS);
    expect(campaignBlocksFor({ NODE_ENV: 'production', KINGDOM_CAMPAIGN: 'all' })).toBe(CAMPAIGN_BLOCKS);
  });

  it('тестировщик и закрытое тестирование не открывают скрытые главы', () => {
    const state = buildScenario({ chapter: 120, mode: 'solo', seed: 1, players: [{ uid: 'u', name: 'u', skin: 0 }], registry: limited });
    expect(state.chapter).toBe(60);
    const room = KingdomRoom.restore(state, undefined, { registry: limited, preview: true, sandbox: true });
    expect(room.campaignEnd).toBe(60);
  });

  it('сохранение из скрытой главы не теряет номер главы', () => {
    const state = buildScenario({ chapter: 75, mode: 'solo', seed: 1, players: [{ uid: 'u', name: 'u', skin: 0 }] });
    const room = KingdomRoom.restore(state, undefined, { registry: limited });
    expect(room.chapter).toBe(61);
    expect(room.campaignEnd).toBe(60);
    expect(room.serialize().chapter).toBe(75);
    // и на полном конфиге продолжает с неё же
    expect(KingdomRoom.restore(room.serialize()).chapter).toBe(75);
  });

  it('сводка для карты отдаёт, где стоят овечки', () => {
    const state = buildScenario({ chapter: 3, mode: 'coop', seed: 1, players: [{ uid: 'a', name: 'a', skin: 1 }, { uid: 'b', name: 'b', skin: 2 }] });
    const m = mapSummary(state, 'b')!;
    expect(m.people!.map((p) => [p[2], p[3]])).toEqual([[1, 0], [2, 1]]);
  });

  it('повторное прохождение: личная копия с нужной главой, без наград', async () => {
    const sent: unknown[] = [];
    const replay = new ReplayGround({ send: (_k, ev) => void sent.push(ev), nameOf: () => Promise.resolve(null), log: () => undefined });
    const res = await replay.enter('c1', 'u', 'u', 0, 43);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.welcome).toMatchObject({ replay: 43, chapter: 43 });
    expect(sent).not.toContain('r');
    replay.manager.leave('c1');
    await replay.drop('u');
    expect(replay.store.rows.size).toBe(0);
    await replay.manager.dispose();
  });
});
