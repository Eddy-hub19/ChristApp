import { INTERIORS, KINGDOM, SITES, TOWNHALL_SITE } from './kingdom.config';
import { BLOCK2_CHAPTERS, BLOCK2_REWARDS, MS, rewardsFromEnv } from './kingdom.block2';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const T0 = Date.parse('2030-01-01T00:00:00Z');
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    r.wolves = r.wolves.filter((w) => w.boss);
  }
};
/** Комната в главе `chapter` боевого реестра; `preview` открывает закрытый блок 2. */
function roomAt(chapter: number, preview = true, mode: 'solo' | 'coop' = 'coop') {
  const base = new KingdomRoom(7, () => 0.1, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview });
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  r.anc.f |= 2; // ворота храма открыты
  return r;
}
const put = (r: KingdomRoom, x: number, y: number, uid = 'a') => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const done = (r: KingdomRoom) => r.drainSignals().filter((s) => s.kind === 'chapter').map((s) => (s.kind === 'chapter' ? s.chapter : 0));

function playChapter31(r: KingdomRoom) {
  const temple = INTERIORS[1];
  put(r, temple.entrance.x, temple.entrance.y);
  expect(r.zoneAct('a', 'enter', 1)).toBe('ok');
  expect(r.ex.has(MS.temple)).toBe(true);
  const arch = INTERIORS[3];
  // дверь архива - внутри храма
  put(r, arch.entrance.x, arch.entrance.y);
  expect(r.zoneAct('a', 'enter', 3)).toBe('ok');
  const seeAt = (id: number) => {
    const pt = arch.points[id];
    put(r, pt.x, pt.y);
    return r.zoneAct('a', 'inspect', id);
  };
  expect(seeAt(0)).toBe('ok');
  expect(seeAt(2)).toBe('locked'); // читальня закрыта, пока не потянут рычаг
  expect(seeAt(1)).toBe('ok');
  for (const id of [2, 3, 4]) expect(seeAt(id)).toBe('ok');
  expect(r.ex.has(MS.mapFound)).toBe(false);
  expect(seeAt(5)).toBe('ok'); // сундук с картой
  expect(r.ex.has(MS.mapFound)).toBe(true);
  put(r, arch.exit.x, arch.exit.y);
  expect(r.zoneAct('a', 'exit')).toBe('ok');
}

describe('глава 10: подглавы 10.1-10.2 (главы 31-32)', () => {
  it('реестр: блок 2 открыт всем, независимо от закрытого списка', () => {
    expect(roomAt(31, false).campaignInfo('a').blocks.map((b) => b.id)).toEqual([1, 2]);
    expect(roomAt(31, false).campaignEnd).toBe(31 + BLOCK2_CHAPTERS.length - 1);
    expect(roomAt(31, true).campaignEnd).toBe(31 + BLOCK2_CHAPTERS.length - 1);
    expect(roomAt(31, true).chapter).toBe(31);
  });

  it('10.1: храм, архив (две секции, пять точек), карта, ратуша - в строгом порядке', () => {
    const r = roomAt(31);
    playChapter31(r);
    // карту нельзя сдать издалека и без ратуши
    put(r, 100, 100);
    expect(r.exAct('a', 'give')).toBe('far');
    r.sites[TOWNHALL_SITE].built = true;
    expect(r.exAct('a', 'give')).toBe('far');
    put(r, SITES[TOWNHALL_SITE].x + 20, SITES[TOWNHALL_SITE].y + 20);
    expect(r.exAct('a', 'give')).toBe('ok');
    expect(r.exAct('a', 'give')).toBe('ok'); // идемпотентно
    run(r, 300);
    expect(done(r)).toEqual([31]);
    expect(r.chapter).toBe(32);
  });

  it('карту нельзя сдать, пока её не нашли, и главу нельзя пропустить вехами издалека', () => {
    const r = roomAt(31);
    r.sites[TOWNHALL_SITE].built = true;
    put(r, SITES[TOWNHALL_SITE].x, SITES[TOWNHALL_SITE].y);
    expect(r.exAct('a', 'give')).toBe('locked');
    expect(r.exAct('a', 'study')).toBe('locked');
    expect(r.exAct('a', 'plan')).toBe('locked');
    expect(r.exAct('a', 'nope')).toBe('bad');
    run(r, 300);
    expect(r.chapter).toBe(31);
  });

  it('10.2: достаточно изучить карту у ратуши; выбор направления откладывается до морской карты перед отплытием', () => {
    const r = roomAt(31);
    playChapter31(r);
    r.sites[TOWNHALL_SITE].built = true;
    put(r, SITES[TOWNHALL_SITE].x, SITES[TOWNHALL_SITE].y);
    r.exAct('a', 'give');
    run(r, 300);
    done(r);
    expect(r.chapter).toBe(32);
    expect(r.exAct('a', 'mark', 0)).toBe('locked'); // морская карта открывается только перед отплытием
    put(r, 100, 100);
    expect(r.exAct('a', 'study')).toBe('far');
    put(r, SITES[TOWNHALL_SITE].x, SITES[TOWNHALL_SITE].y);
    expect(r.exAct('a', 'study')).toBe('ok');
    run(r, 300);
    expect(done(r)).toEqual([32]);
    expect(r.chapter).toBe(33 > r.campaignEnd ? r.campaignEnd + 1 : 33);
  });

  it('10.9: морская карта - упоминания, направление (любой из трёх берегов) и курс; запоминается и переживает сохранение', () => {
    const r = roomAt(39);
    r.ex.set(MS.studied);
    expect(r.exAct('a', 'site', 0)).toBe('locked'); // сначала три упоминания
    expect(r.exAct('a', 'mark', 7)).toBe('bad');
    for (const i of [0, 0, 1, 2]) expect(r.exAct('a', 'mark', i)).toBe('ok');
    expect(r.ex.has(MS.mentions)).toBe(true);
    expect(r.exAct('a', 'plan')).toBe('locked'); // курс прокладывают после выбора направления
    expect(r.exAct('a', 'site', 9)).toBe('bad');
    expect(r.exAct('a', 'site', 2)).toBe('ok');
    expect(r.exAct('a', 'site', 0)).toBe('ok'); // повтор после выбора ничего не меняет
    expect(r.ex.dest).toBe(2);
    expect(r.ex.view().d).toBe(2);
    expect(r.exAct('a', 'plan')).toBe('ok');
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(again.ex.dest).toBe(2);
    expect(again.ex.has(MS.plan)).toBe(true);
  });

  it('старое сохранение с выбранным портом получает направление «Южная бухта»', () => {
    const r = roomAt(39);
    r.ex.set(MS.site);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    if (old.ex) delete old.ex.d;
    const again = KingdomRoom.restore(old, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(again.ex.dest).toBe(1);
  });

  it('сохранение и перезагрузка посреди главы: вехи, упоминания, зоны и архив переживают restore', () => {
    const r = roomAt(31);
    playChapter31(r);
    const saved = r.serialize();
    expect(saved.ex?.ms).toBeGreaterThan(0);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(saved)), () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    expect(back.chapter).toBe(31);
    expect(back.ex.has(MS.temple)).toBe(true);
    expect(back.ex.has(MS.mapFound)).toBe(true);
    expect(back.ex.has(MS.mapGiven)).toBe(false);
    expect(back.welcome('a').ex).toEqual({ ms: saved.ex!.ms, m: 0 });
    // старое сохранение без поля ex читается
    const old = { ...saved, ex: undefined };
    expect(KingdomRoom.restore(old, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true }).ex.ms).toBe(0);
  });

  it('обычная комната: блок недоступен, welcome без ex, действия экспедиции не работают', () => {
    const r = roomAt(30, false);
    expect(r.welcome('a').ex).toBeUndefined();
    expect(r.exAct('a', 'give')).toBe('locked');
    expect(r.chapter).toBe(30);
  });

  it('вехи: сообщение ex отправляется один раз за изменение', () => {
    const r = roomAt(31);
    r.takeExDirty();
    r.ex.set(MS.temple);
    expect(r.takeExDirty()).toBe(true);
    expect(r.takeExDirty()).toBe(false);
    r.ex.set(MS.temple); // повтор - без изменений
    expect(r.takeExDirty()).toBe(false);
  });

  it('награды вынесены в конфигурацию и переопределяются без релиза', () => {
    expect(BLOCK2_CHAPTERS.map((c) => c.rubies)).toEqual(BLOCK2_CHAPTERS.map((c) => BLOCK2_REWARDS[c.id]));
    expect(rewardsFromEnv({ KINGDOM_BLOCK2_REWARDS: '{"31":150,"40":300,"99":5,"32":-3,"x":1}' })).toMatchObject({ 31: 150, 32: 210, 40: 300 });
    expect(rewardsFromEnv({ KINGDOM_BLOCK2_REWARDS: 'не json' })[31]).toBe(200);
  });
});
