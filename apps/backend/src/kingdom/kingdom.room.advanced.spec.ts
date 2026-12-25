import { ADVANCED_CHAPTER, BOAT, CHEST, NECKBELL, SITES, STORAGE_CAP, TOOLS, maxLevelOf } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';

const T0 = Date.parse('2027-01-01T12:00:00Z');
const BAG = 3;
const STORAGE_SITE = SITES.findIndex((s) => s.type === 'storage');

type Inner = { finishBuild(i: number): void; chapter: number };
const inner = (r: KingdomRoom) => r as unknown as Inner;
const put = (r: KingdomRoom, x: number, y: number, i = 0) => Object.assign(r.players[i], { x, y });
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += 100) r.step(100);
};
function roomAt(chapter: number) {
  const base = new KingdomRoom(7, () => 0.3, 'coop', { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  base.addPlayer('a', 'A', 0);
  base.addPlayer('b', 'B', 0);
  const saved = JSON.parse(JSON.stringify(base.serialize()));
  saved.chapter = chapter;
  const r = KingdomRoom.restore(saved, () => 0.3, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  r.setOnline('a', true);
  r.setOnline('b', true);
  Object.assign(r.store, { w: 3000, s: 3000, i: 3000, f: 3000, l: 3000 });
  return r;
}
const atSite = (r: KingdomRoom, id: number) => {
  inner(r).finishBuild(id);
  put(r, SITES[id].x, SITES[id].y + 40);
};
const SAWMILL = SITES.findIndex((s) => s.type === 'sawmill');
const FORGE = SITES.findIndex((s) => s.type === 'forge');
const DOCK = SITES.findIndex((s) => s.type === 'dock');

function withChests(chapter: number, n = 2) {
  const r = roomAt(chapter);
  atSite(r, SAWMILL);
  for (let i = 0; i < n; i++) expect(r.use('a', SAWMILL, 'K')).toBe('ok');
  return r;
}
const pick = (r: KingdomRoom, id: number) => {
  const c = r.chests.find((q) => q.id === id)!;
  put(r, c.x, c.y);
  return r.chestAct('a', ['pick', id]);
};

describe('после 30-й главы: склад и рюкзак', () => {
  it('склад растёт до 7 уровня (8000), до 31-й главы - только до 5', () => {
    expect(STORAGE_CAP.slice(5)).toEqual([6000, 8000]);
    expect(maxLevelOf('storage')).toBe(7);
    for (const [chapter, last] of [[ADVANCED_CHAPTER - 1, 5], [ADVANCED_CHAPTER, 7]]) {
      const r = roomAt(chapter);
      atSite(r, STORAGE_SITE);
      for (let i = 1; i < 9; i++) r.use('a', STORAGE_SITE, 'g');
      expect(r.sites[STORAGE_SITE].level).toBe(last);
      expect(r.storeCap()).toBe(STORAGE_CAP[last - 1]);
    }
  });

  it('сумка: уровни 4-5 только после 30-й главы, уровень переживает перезагрузку', () => {
    for (const [chapter, last] of [[30, 3], [31, 5]]) {
      const r = roomAt(chapter);
      atSite(r, FORGE);
      for (let i = 0; i < 7; i++) {
        Object.assign(r.store, { w: 3000, s: 3000, i: 3000, f: 3000 });
        r.use('a', FORGE, 'k', BAG);
      }
      expect(r.tools[BAG]).toBe(last);
      const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.3, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
      expect(again.tools[BAG]).toBe(last);
    }
    expect(TOOLS.bagBonus).toEqual([0, 4, 8, 12, 18, 24]);
  });
});

describe('после 30-й главы: лодка', () => {
  it('улучшается у причала по одному уровню и сохраняется', () => {
    const early = roomAt(30);
    atSite(early, DOCK);
    early.boatBuilt = true;
    expect(early.use('a', DOCK, 'Bu', 2)).toBe('locked');
    const r = roomAt(31);
    atSite(r, DOCK);
    r.boatBuilt = true;
    expect(r.use('a', DOCK, 'Bu', 3)).toBe('none');
    expect(r.use('a', DOCK, 'Bu', 2)).toBe('ok');
    expect(r.use('a', DOCK, 'Bu', 2)).toBe('none');
    expect(r.use('a', DOCK, 'Bu', 3)).toBe('ok');
    expect(r.use('a', DOCK, 'Bu', 4)).toBe('bad');
    expect(BOAT.levels.map((l) => l.speedMul)).toEqual([1, 1.25, 1.5]);
    expect(r.serialize().boatLv).toBe(3);
  });
});

describe('после 30-й главы: сундуки', () => {
  it('улучшение увеличивает вместимость, груз сохраняется при улучшении и перезагрузке', () => {
    const r = withChests(31, 1);
    const c = r.chests[0];
    r.players[0].carry = ['w', 'w', 's'];
    put(r, c.x, c.y);
    expect(r.chestAct('a', ['put', c.id, 'w', 2])).toBe('ok');
    expect(r.chestAct('a', ['up', c.id, 2])).toBe('ok');
    expect(r.chestAct('a', ['up', c.id, 2])).toBe('none');
    expect(c.lv).toBe(2);
    expect(c.cargo).toEqual(['w', 'w']);
    expect(CHEST.levels.map((l) => l.cap)).toEqual([24, 40, 64]);
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.3, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(again.chests[0]).toMatchObject({ lv: 2, cargo: ['w', 'w'] });
  });

  it('два сундука - только крепкое телосложение после 30-й главы', () => {
    const r = withChests(31);
    const [c1, c2] = r.chests;
    expect(pick(r, c1.id)).toBe('ok');
    expect(pick(r, c2.id)).toBe('carry');
    r.setPerks('a', 0, 1, 2);
    expect(pick(r, c2.id)).toBe('ok');
    expect([r.players[0].chest, r.players[0].chest2]).toEqual([c1.id, c2.id]);
    // первый можно поставить отдельно: второй занимает его место
    expect(r.chestAct('a', ['place', c1.id])).toBe('ok');
    expect([r.players[0].chest, r.players[0].chest2]).toEqual([c2.id, 0]);
    expect(c1.by).toBeNull();
    const early = withChests(30);
    early.setPerks('a', 0, 1, 2);
    expect(pick(early, early.chests[0].id)).toBe('ok');
    expect(pick(early, early.chests[1].id)).toBe('carry');
  });

  it('потеря телосложения и отключение ставят сундуки на землю с грузом', () => {
    const r = withChests(31);
    r.setPerks('a', 0, 1, 2);
    const [c1, c2] = r.chests;
    c2.cargo.push('w');
    pick(r, c1.id);
    pick(r, c2.id);
    r.setPerks('a', 0, 1, 0);
    expect(c2.by).toBeNull();
    expect(c1.by).toBe('a');
    r.setPerks('a', 0, 1, 2);
    pick(r, c2.id);
    r.setOnline('a', false);
    expect(r.chests.map((c) => c.by)).toEqual([null, null]);
    expect(c2.cargo).toEqual(['w']);
    expect(Math.hypot(c1.x - c2.x, c1.y - c2.y)).toBeGreaterThanOrEqual(CHEST.gap - 0.001);
  });

  it('лететь с сундуками можно только если каждый не ниже II уровня', () => {
    const r = withChests(31);
    r.setPerks('a', 0, 1, 2, true);
    expect(r.setWings('a', true)).toBe('ok');
    const [c1, c2] = r.chests;
    pick(r, c1.id);
    expect(r.takeoff('a')).toBe('carry');
    expect(r.chestAct('a', ['up', c1.id, 2])).toBe('ok');
    pick(r, c2.id);
    expect(r.takeoff('a')).toBe('carry');
    expect(r.chestAct('a', ['up', c2.id, 2])).toBe('ok');
    expect(r.takeoff('a')).toBe('ok');
    r.setOnline('a', false);
    expect(r.chests.map((c) => [c.by, c.lv])).toEqual([[null, 2], [null, 2]]);
  });
});

describe('после 30-й главы: колокольчик', () => {
  const craft = (r: KingdomRoom) => {
    atSite(r, SAWMILL);
    return r.use('a', SAWMILL, 'm', 5);
  };

  it('делается на лесопилке после 30-й главы, надевается и снимается', () => {
    expect(craft(roomAt(30))).toBe('locked');
    const r = roomAt(31);
    expect(craft(r)).toBe('ok');
    expect(r.store.w).toBe(3000 - NECKBELL.cost.w);
    expect(craft(r)).toBe('bad');
    expect(r.players[0].bellOn).toBe(true);
    expect(r.neckBell('a', 'wear', false)).toBe('ok');
    expect(r.neckBell('a', 'ring')).toBe('locked');
    expect(r.neckBell('a', 'wear', true)).toBe('ok');
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.3, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(again.players[0].bellOn).toBe(true);
  });

  it('сигнал активен 30 секунд, повтор через 45; просьбу позвонить видит напарник', () => {
    const r = roomAt(31);
    craft(r);
    expect(r.neckBell('a', 'ring')).toBe('ok');
    expect(r.neckBell('a', 'ring')).toBe('cooldown');
    expect(r.welcome('b').nb).toEqual([[30_000, 45_000], [0, 0]]);
    run(r, NECKBELL.cooldownMs + 200);
    expect(r.welcome('b').nb![0]).toEqual([0, 0]);
    expect(r.neckBell('a', 'ring')).toBe('ok');
    expect(r.neckBell('b', 'ask')).toBe('ok');
    expect(r.neckBell('b', 'ask')).toBe('cooldown');
  });
});
