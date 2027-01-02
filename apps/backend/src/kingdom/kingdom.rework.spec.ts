import { OATH, OATH_ZONE } from './kingdom.oath';
import { BOG, SWAMP_ZONE } from './kingdom.swamp';
import { campaignBlocksFor, createCampaign } from './kingdom.campaign';
import { LATE_REWARDS, PRODUCTION_CAMPAIGN, bigRangeOf, noBackpayOf } from './kingdom.campaign';
import { CHAPTER_REWARDS } from './economy/economy.defaults';
import { MS } from './kingdom.block2';
import { PO, PQ, ROUTE, SQ } from './kingdom.expedition';
import { KingdomRoom } from './kingdom.room';

describe('переработка кампании: награды и большие главы', () => {
  it('старое сохранение не получает доплату за подглавы, пройденные до появления награды', () => {
    expect(noBackpayOf([1, 10, 15, 18], 0)).toEqual([10, 18]);
    expect(noBackpayOf([10, 18, 21], 1)).toEqual([]);
    for (const ch of Object.values(LATE_REWARDS).flat()) expect(CHAPTER_REWARDS[ch]).toBeGreaterThan(0);
  });

  it('список «без доплаты» переживает сохранение и восстановление; новая комната пуста', () => {
    const room = new KingdomRoom(1);
    expect(room.noBackpay.size).toBe(0);
    const saved = room.serialize();
    const old = KingdomRoom.restore({ ...saved, rv: undefined, done: [9, 10] });
    expect([...old.noBackpay]).toEqual([10]);
    expect([...KingdomRoom.restore(old.serialize()).noBackpay]).toEqual([10]);
  });

  it('большая глава блока 1 - только свои подглавы', () => {
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 17)).toEqual({ first: 16, last: 18 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 28)).toEqual({ first: 28, last: 28 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 30)).toEqual({ first: 29, last: 30 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 35)).toEqual({ first: 31, last: 40 });
  });
});

describe('глава 11: маршрут и ход спасения', () => {
  const ready = () => {
    const room = new KingdomRoom(1);
    room.chapter = 39;
    room.ex.set(MS.mentions);
    return room;
  };
  const act = (room: KingdomRoom, op: string, n?: number) => room.ex.act('a', op, n);

  it('курс закрепляет маршрут, и он переживает сохранение', () => {
    const room = ready();
    expect(act(room, 'site', 0)).toBe('ok');
    expect(room.ex.route()).toBe(-1);
    expect(act(room, 'plan')).toBe('ok');
    act(room, 'site', 1);
    expect(room.ex.route()).toBe(ROUTE.wreck);
    expect(KingdomRoom.restore(room.serialize()).ex.route()).toBe(ROUTE.wreck);
  });

  it('этапы идут по одному и только на своём маршруте', () => {
    const room = ready();
    act(room, 'site', 0);
    act(room, 'plan');
    expect(room.ex.advanceSq(SQ.anchored)).toBe(false);
    expect(room.ex.advanceSq(SQ.collision)).toBe(true);
    expect(room.ex.advanceSq(SQ.collision)).toBe(false);
    expect(KingdomRoom.restore(room.serialize()).ex.sq()).toBe(SQ.collision);
    const other = ready();
    act(other, 'site', 1);
    act(other, 'plan');
    expect(other.ex.advanceSq(SQ.collision)).toBe(false);
  });

  it('пока ветка кальмара не пройдена, шторм следующей главы придержан; другим маршрутам не мешает', () => {
    const room = ready();
    act(room, 'site', 0);
    act(room, 'plan');
    expect(room.ex.stormHeld()).toBe(true);
    for (let n = SQ.collision; n <= SQ.treasure; n++) room.ex.advanceSq(n);
    expect(room.ex.stormHeld()).toBe(false);
    const other = ready();
    act(other, 'site', 2);
    act(other, 'plan');
    expect(other.ex.stormHeld()).toBe(false);
  });

  it('пираты: шаги по порядку, из плена только побег, исход ставится один раз и переживает сохранение', () => {
    const room = ready();
    act(room, 'site', 1);
    act(room, 'plan');
    expect(room.ex.stormHeld()).toBe(true);
    expect(room.ex.finishPirates(PO.fled)).toBe(false);
    expect(room.ex.advancePq(PQ.chase)).toBe(false);
    room.ex.advancePq(PQ.spotted);
    expect(room.ex.finishPirates(PO.captured)).toBe(false);
    expect(room.ex.finishPirates(PO.escaped)).toBe(false);
    room.ex.setCaptive(true);
    expect(KingdomRoom.restore(room.serialize()).ex.captive()).toBe(true);
    expect(room.ex.finishPirates(PO.fled)).toBe(false);
    expect(room.ex.finishPirates(PO.escaped)).toBe(true);
    expect(room.ex.finishPirates(PO.escaped)).toBe(false);
    expect(room.ex.stormHeld()).toBe(false);
    expect(KingdomRoom.restore(room.serialize()).ex.po()).toBe(PO.escaped);
  });

  it('старое сохранение с выбранным берегом без закреплённого маршрута идёт прежним путём', () => {
    const room = ready();
    act(room, 'site', 0);
    act(room, 'plan');
    const saved = room.serialize();
    expect(KingdomRoom.restore({ ...saved, ex: { ...saved.ex, rt: undefined } }).ex.route()).toBe(-1);
  });
});

describe('достижения пиратов', () => {
  const end = (room: KingdomRoom, outcome: number, mode: 0 | 1 | 2) => {
    const r = room as unknown as { pirates: unknown; endPirates(o: number): void };
    r.pirates = { x: 0, y: 0, h: 0, mode, tied: new Set<number>(), boarders: new Map() };
    r.endPirates(outcome);
  };
  const base = () => {
    const room = new KingdomRoom(1);
    room.chapter = 39;
    room.ex.set(MS.mentions);
    return room;
  };
  const act = (room: KingdomRoom, op: string, n?: number) => room.ex.act('a', op, n);
  const ready = () => {
    const room = base();
    act(room, 'site', 1);
    act(room, 'plan');
    room.ex.advancePq(PQ.spotted);
    room.ex.advancePq(PQ.chase);
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    return room;
  };

  it('захват после абордажа со шлюпки даёт два достижения, один раз, и переживает сохранение', () => {
    const room = ready();
    end(room, PO.captured, 1);
    expect(Object.keys(room.achieved).sort()).toEqual(['boardingFirst', 'newCaptain']);
    end(room, PO.captured, 1);
    expect(room.achieved.newCaptain).toEqual(['a']);
    expect(KingdomRoom.restore(room.serialize()).achieved).toEqual(room.achieved);
  });

  it('побег - только «хитрее енотов»; их абордаж «первыми» не считается', () => {
    const fled = ready();
    end(fled, PO.fled, 0);
    expect(Object.keys(fled.achieved)).toEqual(['outfoxed']);
    const defended = ready();
    end(defended, PO.captured, 2);
    expect(Object.keys(defended.achieved)).toEqual(['newCaptain']);
  });
});

describe('путь на юг после Варрена', () => {
  type Inner = { storyTarget(): unknown; stepSouth(): void; nav: { moored: boolean; docking: boolean } };
  const at61 = () => {
    const room = new KingdomRoom(1);
    room.chapter = 61;
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    return { room, inner: room as unknown as Inner };
  };

  it('старое сохранение без крушения не задерживается', () => {
    const { room, inner } = at61();
    expect(room.southPending()).toBe(false);
    expect(inner.storyTarget()).toBeDefined();
  });

  it('с разбитым кораблём путь закрыт, пока новый не куплен, не побывал дома и не вышел из гавани', () => {
    const { room, inner } = at61();
    room.ship.wrecked = true;
    expect(inner.storyTarget()).toBeUndefined();
    room.ship.wrecked = false;
    room.cafe.bought = true;
    Object.defineProperty(room, 'nav', { value: { moored: false, docking: false, helm: -1, homeNow() {} }, writable: true });
    inner.stepSouth();
    expect(room.south).toBe(0);
    inner.nav.moored = true;
    inner.stepSouth();
    expect([room.south, room.southPending()]).toEqual([1, true]);
    inner.nav.moored = false;
    inner.stepSouth();
    expect([room.south, room.southPending()]).toEqual([2, false]);
    expect(inner.storyTarget()).toBeDefined();
  });
});

describe('релиз 1-13: подглавы 61+ закрыты', () => {
  const limited = createCampaign(campaignBlocksFor({ NODE_ENV: 'production' }));

  it('после 60 никого не переносит в закрытую территорию и не ждёт плавания на юг', () => {
    const room = new KingdomRoom(1, Math.random, 'coop', { registry: limited });
    room.chapter = 61;
    room.cafe.bought = true;
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    const inner = room as unknown as { storyTarget(): unknown; stepSouth(): void };
    expect(inner.storyTarget()).toBeUndefined();
    inner.stepSouth();
    expect(room.south).toBe(0);
    expect(room.exView()?.sg).toBe(1); // клиент показывает «плывите домой», пока корабль не у причала
  });
});

describe('сохранения, прошедшие 50-ю подглаву до выпуска', () => {
  const legacy = () => {
    const room = new KingdomRoom(1);
    room.chapter = 51;
    room.addPlayer('a', 'A', 0);
    const saved = room.serialize();
    delete saved.rv;
    return saved;
  };
  type Inner = { storyTarget(): unknown };

  it('никуда не переносятся, пока не согласятся; ответ и прогресс переживают сохранение', () => {
    const room = KingdomRoom.restore(legacy());
    const inner = room as unknown as Inner;
    expect([room.invite, room.chapter, inner.storyTarget()]).toEqual([true, 51, undefined]);
    expect(room.exView()?.iv).toBe(1);
    const again = KingdomRoom.restore(room.serialize());
    expect(again.invite).toBe(true);
    again.addPlayer('a', 'A', 0);
    again.setOnline('a', true);
    expect(again.zoneAct('a', 'invite')).toBe('ok');
    expect((again as unknown as Inner).storyTarget()).toBeDefined();
    expect(KingdomRoom.restore(again.serialize()).invite).toBe(false);
  });

  it('новые сохранения и ранние подглавы приглашения не получают', () => {
    const fresh = new KingdomRoom(1);
    fresh.chapter = 51;
    expect(KingdomRoom.restore(fresh.serialize()).invite).toBe(false);
    const early = legacy();
    early.chapter = 45;
    expect(KingdomRoom.restore(early).invite).toBe(false);
  });
});

describe('глава 14: заказ у травницы', () => {
  it('до знакомства заперто, без ресурсов «poor», сапоги выдаются один раз', () => {
    const room = new KingdomRoom(1);
    room.chapter = 68;
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    const inner = room as unknown as { players: { x: number; y: number }[]; herbalist(p: unknown, item: string): string; zones: number[][]; store: Record<string, number> };
    const p = inner.players[0];
    [p.x, p.y] = [...BOG.cauldron];
    expect(inner.herbalist(p, 'boots')).toBe('locked');
    inner.zones[SWAMP_ZONE][1] |= 1 << 20;
    expect(inner.herbalist(p, 'boots')).toBe('poor');
    inner.store.l = 50;
    inner.store.w = 50;
    expect([inner.herbalist(p, 'boots'), inner.herbalist(p, 'boots')]).toEqual(['ok', 'none']);
    expect(KingdomRoom.restore(room.serialize()).bog.inventory('a')[0]).toBe(1);
  });
});

describe('после финала главы 14 можно осмотреть очищенное болото', () => {
  it('в храм не уводит, пока игрок не решит идти; решение переживает сохранение', () => {
    const room = new KingdomRoom(1);
    room.chapter = 71;
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    const inner = room as unknown as { zones: number[][]; storyTarget(): { zone: number } | undefined };
    inner.zones[SWAMP_ZONE][1] |= 1 << 29;
    expect(inner.storyTarget()).toBeUndefined();
    expect(room.exView()?.nx).toBe(1);
    expect(room.zoneAct('a', 'onward')).toBe('ok');
    expect(inner.storyTarget()?.zone).toBe(7);
    expect((KingdomRoom.restore(room.serialize()) as unknown as typeof inner).storyTarget()?.zone).toBe(7);
  });
});

describe('глава 15: огнестойкие доспехи', () => {
  it('куются у входа после алтаря клятвы, один раз, за ресурсы', () => {
    const room = new KingdomRoom(1);
    room.chapter = 74;
    room.addPlayer('a', 'A', 0);
    const inner = room as unknown as { players: { x: number; y: number }[]; forgeFireArmor(p: unknown): string; zones: number[][]; store: Record<string, number> };
    const p = inner.players[0];
    [p.x, p.y] = [...OATH.mask];
    expect(inner.forgeFireArmor(p)).toBe('locked');
    inner.zones[OATH_ZONE][1] |= 1 << 5;
    expect(inner.forgeFireArmor(p)).toBe('poor');
    inner.store.i = 40;
    inner.store.l = 40;
    expect([inner.forgeFireArmor(p), inner.forgeFireArmor(p)]).toEqual(['ok', 'none']);
    expect(KingdomRoom.restore(room.serialize()).oath.fire.has('a')).toBe(true);
  });
});

describe('глава 16: морской дар', () => {
  it('достаётся каждой овечке, переживает перезапуск и приходящего позже напарника', () => {
    const room = new KingdomRoom(1);
    room.chapter = 90;
    room.addPlayer('a', 'A', 0);
    (room as unknown as { zones: number[][] }).zones[8][1] |= 1 << 29;
    room.addPlayer('a', 'A', 0);
    expect(room.breath.has('a', 'gift')).toBe(true);
    const restored = KingdomRoom.restore(room.serialize());
    restored.addPlayer('b', 'B', 0);
    expect([restored.breath.has('a', 'gift'), restored.breath.has('b', 'gift')]).toEqual([true, true]);
  });
});
