import { DEEP_POINTS, DEEP_ZONE } from './kingdom.deep';
import { OATH_POINTS, OATH_UNDER, OATH_ZONE } from './kingdom.oath';
import { SWAMP_POINTS, SWAMP_ZONE } from './kingdom.swamp';
import { BLOCK3_CHAPTERS } from './kingdom.block3';
import { BLOCK4_CHAPTERS } from './kingdom.block4';
import { BLOCK5_CHAPTERS } from './kingdom.block5';
import { INTERIORS, ISLE, KINGDOM, TEMPLE_ZONE, type ChapterDef } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { WARREN_POINTS, WARREN_ZONE } from './kingdom.warren';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { KingdomRoom, RES_TAKEN } from './kingdom.room';
import { storyOfZone } from './kingdom.story';

const tick = 1000 / KINGDOM.tickHz;

function start(mode: 'solo' | 'coop', chapter: number) {
  const room = new KingdomRoom(4242, () => 0.3, mode);
  room.addPlayer('a', 'A', 0);
  room.setOnline('a', true);
  if (mode === 'coop') {
    room.addPlayer('b', 'B', 1);
    room.setOnline('b', true);
  }
  room['setChapter'](chapter);
  return room;
}

const put = (room: KingdomRoom, uid: string, pos: { x: number; y: number }) => Object.assign(room.players[room.slotOf(uid)], { x: pos.x, y: pos.y, pw: 0 });

/** Осмотреть точку игроком `a`; охрана точки - волны противников, которые здесь считаются побеждёнными. */
function inspect(room: KingdomRoom, zone: number, id: number) {
  const pt = INTERIORS[zone].points[id];
  // механики Варрена и болота проверяются в своих наборах: здесь они считаются решёнными
  if ((zone === WARREN_ZONE && WARREN_POINTS.includes(id)) || (zone === SWAMP_ZONE && SWAMP_POINTS.includes(id)) || (zone === OATH_ZONE && (OATH_POINTS.includes(id) || OATH_UNDER.includes(id))) || (zone === DEEP_ZONE && DEEP_POINTS.includes(id))) {
    room['completePoint'](zone, id);
    return 'ok';
  }
  let res = 'guard';
  for (let i = 0; i < 40 && res === 'guard'; i++) {
    put(room, 'a', pt);
    res = room.zoneAct('a', 'inspect', id);
    // точку у входа в топь закрывает туман: ждём, пока отползёт
    for (let t = 0; t < 600 && res === 'locked' && zone === SWAMP_ZONE && id <= 2; t++) {
      room.step(tick);
      put(room, 'a', pt);
      res = room.zoneAct('a', 'inspect', id);
    }
    if (res === 'guard') {
      room['cave'] = [];
      room.step(tick);
    }
  }
  // работа с удержанием: стоим рядом, пока не закончится
  if (res === 'ok') for (let i = 0; i < 400 && !((room.zones[zone][1] >> id) & 1); i++) {
    put(room, 'a', pt);
    room.step(tick);
  }
  return res;
}

const STORIES: [string, number, readonly ChapterDef[]][] = [
  ['11 «Кораблекрушение»', 4, BLOCK3_CHAPTERS],
  ['12 «Королевство кроликов»', 5, BLOCK4_CHAPTERS],
  ['13 «Проклятые болота»', 6, BLOCK5_CHAPTERS],
];

describe.each(STORIES)('сюжетная глава %s', (_name, zone, chapters) => {
  it.each(['solo', 'coop'] as const)('проходится от начала до конца (%s), все участки открываются', (mode) => {
    const room = start(mode, chapters[0].id);
    if (zone === 4) room.ex.set(ISLE.storm);
    room.step(tick);
    expect(interiorAt(room.players[0].x, room.players[0].y)).toBe(zone);
    for (const ch of chapters) {
      expect(room.chapter).toBe(ch.id);
      for (const goal of ch.goals) {
        if (goal.kind !== 'zp') continue;
        // цель перечисляет точки, а порядок осмотра задаёт правило зоны (маяки, огни, грядки)
        const seq = storyOfZone(zone)!.orders?.find((o) => goal.points.every((p) => o.seq.includes(p)))?.seq;
        for (const id of seq ?? goal.points) expect([ch.id, id, inspect(room, zone, id)]).toEqual([ch.id, id, 'ok']);
      }
      room.step(tick);
    }
    expect(room.chapter).toBe(chapters[chapters.length - 1].id + 1);
    for (const s of INTERIORS[zone].sections) expect([s.id, room.zoneOpen(zone, s.id)]).toEqual([s.id, true]);
  });

  it('соседние участки соприкасаются, а точки лежат внутри своих участков', () => {
    const def = INTERIORS[zone];
    for (const s of def.sections.slice(1)) {
      const touch = def.sections[s.id - 1].walk.some((a) => s.walk.some((b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0));
      expect([s.id, touch]).toEqual([s.id, true]);
    }
    for (const p of def.points) {
      const inside = def.sections[p.section].walk.some((r) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1);
      expect([p.id, inside]).toEqual([p.id, true]);
    }
  });
});

describe('тайный архив и храм одновременно', () => {
  it('один игрок в архиве, второй в храме: оба остаются на местах, пока сервер идёт', () => {
    const room = start('coop', 31);
    room.anc.f = 3;
    for (const [uid, ids] of [['a', [TEMPLE_ZONE, 3]], ['b', [TEMPLE_ZONE]]] as const) {
      for (const id of ids) {
        put(room, uid, INTERIORS[id].entrance);
        expect(room.zoneAct(uid, 'enter', id)).toBe('ok');
      }
    }
    expect(inspect(room, 3, 1)).toBe('ok');
    put(room, 'a', INTERIORS[3].points[5]);
    for (let i = 0; i < 100; i++) room.step(tick);
    expect(room.players.map((p) => interiorAt(p.x, p.y))).toEqual([3, TEMPLE_ZONE]);
  });
});

describe('глава 11: шторм и работы на острове', () => {
  it('корабль в море в главе 41: сначала шторм на палубе, крушение и берег только после него', () => {
    const room = start('solo', 41);
    room.ship.launch = 2;
    room['nav'].moored = false;
    room.step(tick);
    expect(room.ex.has(ISLE.storm)).toBe(false);
    const nav = room['nav'];
    // стоящий корабль шторм не настигает
    for (let i = 0; i < 900; i++) {
      nav.moored = false;
      room.step(tick);
    }
    expect(room['storm']).toBeNull();
    // свой ход за бухтой: только после перехода начинается шторм
    let calm = 0;
    for (let i = 0; i < 3000 && !room.ex.has(ISLE.storm); i++) {
      nav.moored = false;
      nav.x = -600;
      nav.y = 4200;
      nav.v = 60;
      room.step(tick);
      if (!room['storm'] && !room.ex.has(ISLE.storm)) calm += tick;
    }
    expect(calm).toBeGreaterThan(25_000);
    expect(room.ex.has(ISLE.storm)).toBe(true);
    room.step(tick);
    expect(interiorAt(room.players[0].x, room.players[0].y)).toBe(4);
  });

  it('костёр не зажигается мгновенно: нужно стоять рядом, вдвоём вдвое быстрее, отошли - прогресс замирает', () => {
    const time = (mode: 'solo' | 'coop') => {
      const room = start(mode, 41);
      room.ex.set(ISLE.storm);
      room.step(tick);
      for (const id of [0, 1]) expect(inspect(room, 4, id)).toBe('ok');
      const pt = INTERIORS[4].points[2];
      put(room, 'a', pt);
      if (mode === 'coop') put(room, 'b', pt);
      expect(room.zoneAct('a', 'inspect', 2)).toBe('ok');
      expect((room.zones[4][1] >> 2) & 1).toBe(0);
      const away = { x: pt.x - 200, y: pt.y };
      put(room, 'a', away);
      if (mode === 'coop') put(room, 'b', away);
      for (let i = 0; i < 100; i++) room.step(tick);
      expect((room.zones[4][1] >> 2) & 1).toBe(0);
      put(room, 'a', pt);
      if (mode === 'coop') put(room, 'b', pt);
      let n = 0;
      while (!((room.zones[4][1] >> 2) & 1) && n < 200) {
        room.step(tick);
        n++;
      }
      return n;
    };
    expect(time('solo')).toBeGreaterThanOrEqual(39);
    expect(time('coop')).toBeLessThanOrEqual(21);
  });
});

describe('прерванный бой главы 11', () => {
  const fight = () => {
    const room = start('solo', 46);
    room.ex.set(ISLE.storm);
    room.zones[4][0] = 63;
    for (let id = 0; id < 15; id++) room.zones[4][1] |= 1 << id;
    put(room, 'a', INTERIORS[4].points[15]);
    room.step(tick);
    expect(inspect(room, 4, 15)).toBe('ok');
    room.step(tick);
    return room;
  };

  it('гибель всех игроков не засчитывает бой: гнездо снова закрыто, жемчужину не взять', () => {
    const room = fight();
    room.players[0].deadUntil = 1e12;
    room.step(tick);
    expect((room.zones[4][1] >> 15) & 1).toBe(0);
    expect(inspect(room, 4, 16)).not.toBe('ok');
  });

  it('цель «Победи выводок крабов» засчитывается только после гибели последнего противника', () => {
    const room = fight();
    const goal = BLOCK3_CHAPTERS.find((c) => c.id === 46)!.goals[0];
    expect(room.goalHave(goal)).toBe(0);
    for (let i = 0; i < 200 && room['storyWave'] > 0; i++) {
      expect(room.goalHave(goal)).toBe(0);
      room['cave'] = [];
      put(room, 'a', INTERIORS[4].points[15]);
      room.step(tick);
    }
    expect(room.goalHave(goal)).toBe(1);
  });

  it('гибель обоих не блокирует прохождение: гнездо можно разворошить снова и победить', () => {
    const room = fight();
    room.players[0].deadUntil = 1e12;
    room.step(tick);
    room.players[0].deadUntil = 0;
    put(room, 'a', INTERIORS[4].points[15]);
    room.step(tick);
    expect(inspect(room, 4, 15)).toBe('ok');
    expect(room['storyWave']).toBeGreaterThan(0);
  });

  it('сохранение посреди боя не запоминает гнездо пройденным', () => {
    const room = fight();
    expect((room.zones[4][1] >> 15) & 1).toBe(1);
    expect((room.serialize().zn![4][1] >> 15) & 1).toBe(0);
  });
});

describe('цели с боем во всех сюжетных главах', () => {
  const cases: [number, number, number][] = [];
  const chapters = PRODUCTION_CAMPAIGN.blocks.flatMap((b) => b.chapters);
  for (const c of chapters) for (const g of c.goals) if (g.kind === 'zp') for (const i of g.points) if (storyOfZone(g.zone)?.waves?.[i]) cases.push([c.id, g.zone, i]);

  it.each(cases)('глава %i, зона %i, точка %i: пока идёт волна, цель не засчитана', (chapter, zone, point) => {
    const room = start('solo', chapter);
    const goal = chapters.find((c) => c.id === chapter)!.goals.find((g) => g.kind === 'zp' && g.points.includes(point))!;
    room.zones[zone] = [room.zones[zone]?.[0] ?? 1, 1 << point];
    room['storyWave'] = 1;
    room['storyAt'] = point;
    expect(room.goalHave(goal)).toBe(0);
    room['storyWave'] = 0;
    expect(room.goalHave(goal)).toBe(1);
  });
});

describe('перезапуск главы на сохранении без точки возврата', () => {
  it('снимает только точки целей этой главы, пройденное остаётся', () => {
    const room = start('solo', 46);
    room.zones[4] = [63, (1 << 14) | (1 << 15) | (1 << 16)];
    room.done.add(45);
    room['cpChapter'] = undefined;
    expect(room.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect(room.zones[4]).toEqual([63, 1 << 14]);
    expect(room.chapter).toBe(46);
    expect(room.done.has(45)).toBe(true);
  });
});

describe('домашнее королевство во время экспедиции', () => {
  it('население не убывает: никого не похищают и пленницы не превращаются', () => {
    const room = start('solo', 46);
    room.ex.set(ISLE.storm);
    for (let i = 0; i < 4; i++) room.residents.push({ ...room['mkResident'](false, 0, 0), st: i ? 0 : RES_TAKEN, until: 5000 });
    const before = room.population();
    for (let i = 0; i < 1500; i++) room.step(tick);
    expect(room.population()).toBe(before);
    expect(room.residents.filter((r) => r.st === RES_TAKEN)).toHaveLength(1);
    expect(room['wolves']).toHaveLength(0);
  });
});
