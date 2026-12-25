import { BLOCK3_CHAPTERS } from './kingdom.block3';
import { BLOCK4_CHAPTERS } from './kingdom.block4';
import { BLOCK5_CHAPTERS } from './kingdom.block5';
import { INTERIORS, ISLE, KINGDOM, TEMPLE_ZONE, type ChapterDef } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { KingdomRoom } from './kingdom.room';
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
  let res = 'guard';
  for (let i = 0; i < 40 && res === 'guard'; i++) {
    put(room, 'a', pt);
    res = room.zoneAct('a', 'inspect', id);
    if (res === 'guard') {
      room['cave'] = [];
      room.step(tick);
    }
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
      const a = def.sections[s.id - 1].walk[0];
      const b = s.walk[0];
      expect([s.id, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0]).toEqual([s.id, true]);
    }
    for (const p of def.points) {
      const r = def.sections[p.section].walk[0];
      expect([p.id, p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1]).toEqual([p.id, true]);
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
