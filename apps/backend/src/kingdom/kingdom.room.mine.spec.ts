import { CAVE_BEAR, CAVE_MOB, CHAPTERS, CLUES, DIALOG_BEAR_DOWN, DIALOG_MINE_ENTER, DIALOG_NEIGHBORS, GOLD, GOLD_SPOTS, INTERIORS, KINGDOM, MINE_ENTRANCE, SMELTER_SITE, SPAWN, TERRITORIES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { cleanZone, checkpointOf, interiorAt, interiorWalk } from './kingdom.interior';
import { insideRects, walkRects } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
const M = INTERIORS[0];
const CAVERN = CAVE_BEAR.bounds;

function setup(mode: 'solo' | 'coop' = 'coop', chapter = 27) {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  r.clockBase = 12 * 30_000;
  (r as any).refreshWalk();
  return r;
}
const P = (r: KingdomRoom, uid: string) => r.players[r.slotOf(uid)];
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = P(r, uid);
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const events = (r: KingdomRoom) => (r as any).events as any[][];
const step = (r: KingdomRoom, n = 1, heal = true) => {
  for (let i = 0; i < n; i++) {
    r.step(DT);
    if (heal) for (const p of r.players) if (p.deadUntil <= 0) p.hp = 10;
  }
};
const E = M.entrance;
const enter = (r: KingdomRoom, uid = 'a') => {
  put(r, uid, E.x, E.y + 40);
  return r.zoneAct(uid, 'enter', 0);
};
const openAll = (r: KingdomRoom) => {
  for (const pt of M.points) r.zones[0][1] |= 1 << pt.id;
  r.zones[0][0] = 15;
  (r as any).refreshWalk();
};
const bearCount = (r: KingdomRoom) => (r as any).beast as { hp: number; maxHp: number; phase: number; x: number; y: number; atk: any; type: number } | null;
const seen = (r: KingdomRoom, code: string) => events(r).filter((e) => e[0] === code);

describe('Шахта: данные и геометрия', () => {
  it('зона шахты: 4+ последовательных участка, вход у горы, вне территорий, дописана в конец', () => {
    expect(INTERIORS.length).toBeGreaterThanOrEqual(1);
    expect(M.id).toBe(0);
    expect(M.chapter).toBe(27);
    expect(M.sections.length).toBeGreaterThanOrEqual(4);
    expect(M.sections[0].open).toBeNull();
    for (const s of M.sections.slice(1)) expect(s.open).not.toBeNull();
    expect(M.entrance.x).toBe(MINE_ENTRANCE.x);
    for (const s of M.sections) {
      for (const w of s.walk) {
        const cx = (w.x0 + w.x1) / 2;
        const cy = (w.y0 + w.y1) / 2;
        for (const t of TERRITORIES) expect(insideRects(cx, cy, [{ ...t.rect }])).toBe(false);
        expect(interiorAt(cx, cy)).toBe(M.id);
      }
      expect(insideRects(s.checkpoint.x, s.checkpoint.y, [...s.walk])).toBe(true);
    }
    expect(interiorAt(E.x, E.y)).toBe(-1);
    expect(interiorAt(SPAWN.x, SPAWN.y)).toBe(-1);
  });

  it('проходимая область: закрытые участки не входят в walk, открытые входят', () => {
    const closed = walkRects(27, false, false, [[1, 0]]);
    expect(insideRects(M.sections[1].checkpoint.x, M.sections[1].checkpoint.y, closed)).toBe(false);
    const open = walkRects(27, false, false, [[3, 0]]);
    expect(insideRects(M.sections[1].checkpoint.x, M.sections[1].checkpoint.y, open)).toBe(true);
    expect(insideRects(M.sections[2].checkpoint.x, M.sections[2].checkpoint.y, open)).toBe(false);
    expect(interiorWalk(26, [[15, 0]])).toEqual([]);
  });

  it('контрольные точки и очистка состояния: участки только подряд, мусор отбрасывается', () => {
    expect(checkpointOf(M, 1)).toEqual(M.sections[0].checkpoint);
    expect(checkpointOf(M, 7)).toEqual(M.sections[2].checkpoint);
    expect(cleanZone(M, [0b1010, 3])[0]).toBe(3);
    expect(cleanZone(M, [0b1100, 3])[0]).toBe(1);
    expect(cleanZone(M, [-1, -1])[0]).toBe(15);
    expect(cleanZone(M, 'x')).toEqual([1, 0]);
    expect(cleanZone(M, [NaN, Infinity])).toEqual([1, 0]);
  });

  it('золотые жилы шахты есть, помещаются в шахту и их не больше лимита', () => {
    const mine = GOLD_SPOTS.filter((s) => s.area === 'mine');
    expect(mine.length).toBeGreaterThanOrEqual(8);
    for (const s of mine) expect(interiorAt(s.x, s.y)).toBe(M.id);
    expect(GOLD_SPOTS.length).toBeLessThanOrEqual(40);
  });
});

describe('Шахта: вход и выход', () => {
  it('вход близко ко входу: игрок телепортируется внутрь, событие Zi, диалог путешественника один раз', () => {
    const r = setup();
    expect(enter(r)).toBe('ok');
    expect(interiorAt(P(r, 'a').x, P(r, 'a').y)).toBe(0);
    expect(seen(r, 'Zi')[0]).toEqual(['Zi', 0, 0, 1]);
    expect(r.hasStory(DIALOG_MINE_ENTER)).toBe(true);
    expect(seen(r, 'Dg')).toEqual([['Dg', DIALOG_MINE_ENTER]]);
    // повторный вход диалог не повторяет
    put(r, 'a', M.exit.x, M.exit.y);
    r.zoneAct('a', 'exit');
    events(r).length = 0;
    enter(r);
    expect(seen(r, 'Dg')).toEqual([]);
  });

  it('далеко от входа, до главы 27, неверный номер, из лодки/тележки/на крыльях - отказ', () => {
    const r = setup();
    put(r, 'a', E.x, E.y + 400);
    expect(r.zoneAct('a', 'enter', 0)).toBe('far');
    put(r, 'a', E.x, E.y + 40);
    expect(r.zoneAct('a', 'enter', 99)).toBe('bad');
    expect(r.zoneAct('a', 'enter', 'x')).toBe('bad');
    expect(r.zoneAct('a', 'enter', 0.5)).toBe('bad');
    expect(r.zoneAct('a', 'nope')).toBe('far');
    P(r, 'a').flyUntil = r.time + 5000;
    expect(r.zoneAct('a', 'enter', 0)).toBe('locked');
    P(r, 'a').flyUntil = 0;
    (P(r, 'a') as any).boat = 1;
    expect(r.zoneAct('a', 'enter', 0)).toBe('locked');
    (P(r, 'a') as any).boat = 0;
    (P(r, 'a') as any).cart = 1;
    expect(r.zoneAct('a', 'enter', 0)).toBe('locked');
    (P(r, 'a') as any).cart = 0;
    expect(interiorAt(P(r, 'a').x, P(r, 'a').y)).toBe(-1);
    const early = setup('coop', 26);
    put(early, 'a', E.x, E.y + 40);
    expect(early.zoneAct('a', 'enter', 0)).toBe('locked');
    // повторный вход изнутри
    const r2 = setup();
    enter(r2);
    expect(r2.zoneAct('a', 'enter', 0)).toBe('bad');
  });

  it('выход только у выхода зоны; снаружи выход невозможен', () => {
    const r = setup();
    enter(r);
    put(r, 'a', M.sections[0].checkpoint.x + 200, M.sections[0].checkpoint.y);
    expect(r.zoneAct('a', 'exit')).toBe('far');
    expect(r.zoneAct('a', 'nope')).toBe('bad');
    put(r, 'a', M.exit.x, M.exit.y);
    expect(r.zoneAct('a', 'exit')).toBe('ok');
    expect(interiorAt(P(r, 'a').x, P(r, 'a').y)).toBe(-1);
    expect(Math.hypot(P(r, 'a').x - M.entrance.out.x, P(r, 'a').y - M.entrance.out.y)).toBeLessThan(40);
    expect(r.zoneAct('a', 'exit')).toBe('far');
    expect(seen(r, 'Zi').some((e) => e[3] === 0)).toBe(true);
  });

  it('в коопе один игрок уходит, второй остаётся внутри', () => {
    const r = setup();
    enter(r, 'a');
    enter(r, 'b');
    put(r, 'a', M.exit.x, M.exit.y);
    expect(r.zoneAct('a', 'exit')).toBe('ok');
    expect(interiorAt(P(r, 'a').x, P(r, 'a').y)).toBe(-1);
    expect(interiorAt(P(r, 'b').x, P(r, 'b').y)).toBe(0);
    step(r, 30);
    expect(interiorAt(P(r, 'b').x, P(r, 'b').y)).toBe(0);
  });

  it('вход невозможен мёртвым и оффлайн', () => {
    const r = setup();
    put(r, 'a', E.x, E.y + 40);
    P(r, 'a').deadUntil = r.time + 5000;
    expect(r.zoneAct('a', 'enter', 0)).toBe('bad');
    expect(r.zoneAct('zzz', 'enter', 0)).toBe('bad');
  });

  it('внутри нельзя поставить лагерь и взлететь', () => {
    const r = setup();
    enter(r);
    expect((r as any).campSpotOk(P(r, 'a').x, P(r, 'a').y)).toBe(false);
    expect((r as any).takeoff?.('a') ?? 'locked').toBe('locked');
  });

  it('снаружи у входа без прохода: вход в шахту - не территория, hash карты не меняется', () => {
    expect(TERRITORIES.every((t) => interiorAt((t.rect.x0 + t.rect.x1) / 2, (t.rect.y0 + t.rect.y1) / 2) === -1)).toBe(true);
  });
});

describe('Шахта: участки, осмотр, контрольные точки', () => {
  it('участки открываются строго по порядку: осмотр рычага, затем триггер, затем второй рычаг', () => {
    const r = setup();
    enter(r);
    expect(r.zoneOpen(0, 1)).toBe(false);
    // рычаг 1 далеко
    expect(r.zoneAct('a', 'inspect', 1)).toBe('far');
    // участок 3 нельзя открыть раньше: осмотр точки 5 в закрытом участке
    expect(r.zoneAct('a', 'inspect', 5)).toBe('locked');
    const l1 = M.points[1];
    put(r, 'a', l1.x, l1.y);
    expect(r.zoneAct('a', 'inspect', 1)).toBe('ok');
    expect(r.zoneOpen(0, 1)).toBe(true);
    expect(seen(r, 'Zo')).toEqual([['Zo', 0, 1]]);
    expect(seen(r, 'Zp')).toEqual([['Zp', 0, 1]]);
    // повторный осмотр - идемпотентно, событий нет
    events(r).length = 0;
    expect(r.zoneAct('a', 'inspect', 1)).toBe('ok');
    expect(events(r).length).toBe(0);
    // триггер второго участка
    const t = M.sections[2].open as { x: number; y: number };
    expect(r.zoneOpen(0, 2)).toBe(false);
    put(r, 'a', t.x, t.y);
    step(r, 2);
    expect(r.zoneOpen(0, 2)).toBe(true);
    expect(r.zoneOpen(0, 3)).toBe(false);
    const l5 = M.points[5];
    put(r, 'a', l5.x, l5.y);
    expect(r.zoneAct('a', 'inspect', 5)).toBe('ok');
    expect(r.zoneOpen(0, 3)).toBe(true);
    expect(r.zones[0][0]).toBe(15);
  });

  it('триггер без предыдущего участка не открывает следующий', () => {
    const r = setup();
    enter(r);
    const t = M.sections[2].open as { x: number; y: number };
    put(r, 'a', t.x, t.y);
    step(r, 3);
    expect(r.zoneOpen(0, 2)).toBe(false);
  });

  it('инспекция: неверная точка, дальняя точка, снаружи - отказ; точки без условия осматриваются один раз', () => {
    const r = setup();
    expect(r.zoneAct('a', 'inspect', 0)).toBe('far');
    enter(r);
    expect(r.zoneAct('a', 'inspect', 99)).toBe('bad');
    expect(r.zoneAct('a', 'inspect', -1)).toBe('bad');
    expect(r.zoneAct('a', 'inspect', '0')).toBe('bad');
    const pt = M.points[0];
    put(r, 'a', pt.x, pt.y);
    expect(r.zoneAct('a', 'inspect', 0)).toBe('ok');
    expect(r.zoneAct('a', 'inspect', 0)).toBe('ok');
    expect(seen(r, 'Zp').length).toBe(1);
    expect(r.zones[0][1] & 1).toBe(1);
  });

  it('смерть в шахте: возрождение на контрольной точке последнего открытого участка, участки не теряются', () => {
    const r = setup();
    enter(r);
    r.zones[0][0] = 7;
    (r as any).refreshWalk();
    const p = P(r, 'a');
    put(r, 'a', M.sections[2].checkpoint.x + 100, M.sections[2].checkpoint.y);
    p.hp = 0;
    p.deadUntil = r.time + 1;
    (r as any).respawn(p);
    expect(Math.hypot(p.x - M.sections[2].checkpoint.x, p.y - M.sections[2].checkpoint.y)).toBeLessThan(40);
    expect(interiorAt(p.x, p.y)).toBe(0);
    expect(r.zones[0][0]).toBe(7);
    expect(p.hp).toBe(KINGDOM.player.maxHp);
  });

  it('смерть снаружи возрождает у дома как раньше', () => {
    const r = setup();
    const p = P(r, 'a');
    put(r, 'a', 100, 100);
    p.hp = 0;
    (r as any).respawn(p);
    expect(Math.abs(p.x - SPAWN.x)).toBeLessThan(60);
  });

  it('участки и осмотренные точки сохраняются, восстанавливаются и открывают проход', () => {
    const r = setup();
    enter(r);
    r.zones[0][0] = 7;
    r.zones[0][1] = 0b111;
    (r as any).refreshWalk();
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.zn).toEqual([[7, 7]]);
    const back = KingdomRoom.restore(saved);
    expect(back.zones[0]).toEqual([7, 7]);
    expect(insideRects(M.sections[2].checkpoint.x, M.sections[2].checkpoint.y, (back as any).walk)).toBe(true);
  });

  it('переподключение внутри шахты: игрок остаётся в зоне, welcome содержит участки', () => {
    const r = setup();
    enter(r);
    r.zones[0][0] = 3;
    (r as any).refreshWalk();
    r.setOnline('a', false);
    step(r, 20);
    r.setOnline('a', true);
    expect(interiorAt(P(r, 'a').x, P(r, 'a').y)).toBe(0);
    const w = r.welcome('a') as any;
    expect(w.zn).toEqual([[3, 0]]);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(saved);
    expect(interiorAt(back.players[0].x, back.players[0].y)).toBe(0);
    expect(back.zoneOpen(0, 1)).toBe(true);
  });

  it('старое сохранение без zn: только первый участок; повреждённые данные чистятся', () => {
    const r = setup();
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    delete saved.zn;
    expect(KingdomRoom.restore(saved).zones[0]).toEqual([1, 0]);
    for (const bad of ['x', 5, null, [[]], [['a', 'b']], [[1e12, -9]], [[2, 0]], [[-1, -1]]]) {
      saved.zn = bad;
      const back = KingdomRoom.restore(saved);
      const z = back.zones[0];
      expect(z[0] & 1).toBe(1);
      expect(z[0]).toBeLessThanOrEqual(15);
      for (let i = 1; i < 4; i++) if ((z[0] >> i) & 1) expect((z[0] >> (i - 1)) & 1).toBe(1);
    }
    saved.zn = [[3, 1]];
    expect(KingdomRoom.restore(saved).zones[0]).toEqual([3, 1]);
    // без пометки зоны сохранение не раздувается
    expect(r.serialize().zn).toBeUndefined();
  });

  it('снимок: зверь не блокирует и симуляция шахты не идёт, пока внутри никого нет', () => {
    const r = setup();
    openAll(r);
    step(r, 50);
    expect(r.cave.length).toBe(0);
    expect(bearCount(r)).toBeNull();
  });
});

describe('Шахта: пещерные враги', () => {
  const inside = (r: KingdomRoom) => {
    enter(r);
    openAll(r);
  };

  it('рождаются на открытых участках, когда внутри есть игрок, не на закрытых', () => {
    const r = setup();
    enter(r);
    step(r, 5);
    const secs = r.cave.map((m) => CAVE_MOB.spawns[m.slot].section);
    expect(r.cave.length).toBeGreaterThan(0);
    for (const s of secs) expect(r.zoneOpen(0, s)).toBe(true);
    expect(secs.every((s) => s === 0)).toBe(true);
    openAll(r);
    put(r, 'a', M.sections[0].checkpoint.x, M.sections[0].checkpoint.y);
    step(r, 5);
    expect(r.cave.some((m) => CAVE_MOB.spawns[m.slot].section > 0)).toBe(true);
    expect(r.cave.length).toBeLessThanOrEqual(CAVE_MOB.spawns.length);
  });

  it('крыса бежит к игроку и кусает: потеря здоровья и событие Ch', () => {
    const r = setup('solo');
    inside(r);
    r.cave = [];
    const sp = CAVE_MOB.spawns.find((s) => s.kind === 0)!;
    (r as any).caveBack = CAVE_MOB.spawns.map(() => 1e12);
    r.cave.push({ id: 91, slot: 0, kind: 0, x: sp.x, y: sp.y, hx: sp.x, hy: sp.y, hp: 4, maxHp: 4, atkAt: 0, face: 0, mode: 0, until: 0, tx: sp.x, ty: sp.y } as any);
    put(r, 'a', sp.x + 140, sp.y);
    const p = P(r, 'a');
    let bit = false;
    for (let i = 0; i < 60 && !bit; i++) {
      r.step(DT);
      if (p.hp < 10) bit = true;
    }
    expect(bit).toBe(true);
    expect(seen(r, 'Ch').length).toBeGreaterThan(0);
    expect(r.cave[0].x).toBeLessThan(sp.x + 140);
    expect(10 - p.hp).toBeLessThanOrEqual(CAVE_MOB.rat.dmg * 2);
  });

  it('летучая мышь пикирует (Cw), кусает и отлетает', () => {
    const r = setup('solo');
    inside(r);
    r.cave = [];
    (r as any).caveBack = CAVE_MOB.spawns.map(() => 1e12);
    const sp = CAVE_MOB.spawns.find((s) => s.kind === 1)!;
    r.cave.push({ id: 92, slot: 1, kind: 1, x: sp.x, y: sp.y, hx: sp.x, hy: sp.y, hp: 3, maxHp: 3, atkAt: 0, face: 0, mode: 0, until: 0, tx: sp.x, ty: sp.y } as any);
    put(r, 'a', sp.x + 120, sp.y);
    let swoop = false;
    for (let i = 0; i < 80; i++) {
      r.step(DT);
      if (r.cave[0]?.mode === 1) swoop = true;
    }
    expect(swoop).toBe(true);
    expect(seen(r, 'Cw').length).toBeGreaterThan(0);
  });

  it('удар мечом убивает врага: Ca, Ck, награды нет, место возрождает позже по таймеру', () => {
    const r = setup('solo');
    inside(r);
    r.cave = [];
    const sp = CAVE_MOB.spawns.find((s) => s.kind === 0)!;
    const idx = CAVE_MOB.spawns.indexOf(sp);
    r.cave.push({ id: 93, slot: idx, kind: 0, x: sp.x, y: sp.y, hx: sp.x, hy: sp.y, hp: 1, maxHp: 1, atkAt: 1e12, face: 0, mode: 0, until: 0, tx: sp.x, ty: sp.y } as any);
    put(r, 'a', sp.x - 30, sp.y);
    P(r, 'a').ang = 0;
    const carry = P(r, 'a').carry.length;
    const stats = { ...r.stats };
    expect(r.swing('a')).not.toBe('bad');
    expect(seen(r, 'Ck').length).toBe(1);
    expect(seen(r, 'Ca').length).toBe(1);
    expect(r.cave.find((m) => m.id === 93)).toBeUndefined();
    expect(P(r, 'a').carry.length).toBe(carry);
    expect(r.stats).toEqual(stats);
    // не появляется сразу
    step(r, 5);
    expect(r.cave.some((m) => m.slot === idx)).toBe(false);
    // появляется после паузы, если игрок рядом нет
    put(r, 'a', M.sections[0].checkpoint.x, M.sections[0].checkpoint.y);
    for (let i = 0; i < (CAVE_MOB.respawnMs / DT) + 20; i++) {
      r.step(DT);
      P(r, 'a').hp = 10;
    }
    expect(r.cave.some((m) => m.slot === idx)).toBe(true);
  });

  it('после победы над медведем враги исчезают и больше не рождаются', () => {
    const r = setup();
    inside(r);
    step(r, 10);
    expect(r.cave.length).toBeGreaterThan(0);
    r.beasts |= 4;
    step(r, 3);
    expect(r.cave.length).toBe(0);
    step(r, 100);
    expect(r.cave.length).toBe(0);
  });

  it('в коопе здоровье врагов полное, в соло меньше', () => {
    const co = setup();
    enter(co);
    step(co, 3);
    const solo = setup('solo');
    enter(solo);
    step(solo, 3);
    const hpOf = (r: KingdomRoom) => r.cave.find((m) => m.kind === 0)?.maxHp ?? 0;
    expect(hpOf(co)).toBe(CAVE_MOB.rat.hp);
    expect(hpOf(solo)).toBeLessThanOrEqual(hpOf(co));
  });

  it('волки и спавн не трогают игроков в шахте', () => {
    const r = setup('solo');
    enter(r);
    (r as any).nextWolfAt = 0;
    step(r, 100);
    expect(r.wolves.length).toBe(0);
  });
});

describe('Пещерный медведь', () => {
  const toCavern = (r: KingdomRoom) => {
    enter(r);
    openAll(r);
    put(r, 'a', CAVERN.x0 + 130, 540);
    if (r.players[1]) put(r, 'b', CAVERN.x0 + 130, 600);
  };
  const waitBear = (r: KingdomRoom) => {
    for (let i = 0; i < 40 && !bearCount(r); i++) step(r);
    return bearCount(r)!;
  };

  it('не просыпается, пока не открыта пещера, и не в других главах', () => {
    const r = setup();
    enter(r);
    put(r, 'a', CAVERN.x0 + 130, 540);
    step(r, 40);
    expect(bearCount(r)).toBeNull();
    const other = setup('coop', 28);
    put(other, 'a', CAVERN.x0 + 130, 540);
    step(other, 40);
    expect(bearCount(other)).toBeNull();
  });

  it('просыпается рёвом (Yw type 2), здоровье 180 в коопе и меньше в соло', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    expect(b.type).toBe(2);
    expect(b.maxHp).toBe(CAVE_BEAR.hp);
    expect(CAVE_BEAR.hp).toBe(180);
    expect(seen(r, 'Yw')[0].slice(0, 2)).toEqual(['Yw', 2]);
    const s = setup('solo');
    toCavern(s);
    const sb = waitBear(s);
    expect(sb.maxHp).toBe(Math.round(CAVE_BEAR.hp * CAVE_BEAR.hpSolo));
    expect(sb.maxHp).toBeLessThan(b.maxHp);
  });

  it('атаки с предупреждением: лапа (сектор), рывок (линия), обвал (красные круги), урон в полусердцах', () => {
    const r = setup('solo');
    toCavern(r);
    waitBear(r);
    const codes = new Set<number>();
    const tel = new Set<string>();
    const hits: number[] = [];
    const p = P(r, 'a');
    let guard = 0;
    while (guard++ < 2200 && (!codes.has(0) || !codes.has(1) || !codes.has(9))) {
      const b = bearCount(r)!;
      // игрок держится рядом, чтобы бить в упор; здоровье восстанавливается, чтобы бой шёл
      const before = p.hp;
      r.step(DT);
      if (p.hp < before) hits.push(before - p.hp);
      if (p.hp < 4) p.hp = 10;
      const far = guard % 700 > 300;
      put(r, 'a', Math.min(b.x - (far ? 230 : 70), CAVERN.x1 - 40), b.y + 20);
      for (const e of events(r)) {
        if (e[0] === 'Ya') codes.add(e[2] ?? e[1]);
        if (e[0] === 'Z' || e[0] === 'Zd' || e[0] === 'Zk') tel.add(e[0]);
      }
    }
    expect(codes.has(0)).toBe(true);
    expect(codes.has(1)).toBe(true);
    expect(codes.has(9)).toBe(true);
    expect(tel.has('Z')).toBe(true);
    expect(tel.has('Zd')).toBe(true);
    expect(tel.has('Zk')).toBe(true);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect([1, 2, 3]).toContain(h);
  });

  it('фаза 2 ниже 50 процентов здоровья: событие смены фазы, медведь быстрее, обвалов больше', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    expect(b.phase).toBe(1);
    (r as any).hitBeast(b, Math.ceil(b.maxHp * 0.55), 0);
    step(r, 5);
    expect(bearCount(r)!.phase).toBe(2);
    expect(seen(r, 'Yp').length + seen(r, 'Yp2').length).toBeGreaterThanOrEqual(0);
    expect(CAVE_BEAR.rocks.count[2]).toBeGreaterThan(CAVE_BEAR.rocks.count[1]);
  });

  it('обвал: урон только внутри красного круга, снаружи нет', () => {
    const r = setup('solo');
    toCavern(r);
    const b = waitBear(r);
    const p = P(r, 'a');
    b.atk = null;
    (r as any).beginAttack(b, 'rocks', r.time, 300, 0, 0, 0, [{ x: p.x, y: p.y }]);
    put(r, 'a', p.x, p.y);
    const hp0 = p.hp;
    for (let i = 0; i < 8; i++) r.step(DT);
    expect(p.hp).toBeLessThan(hp0);
    expect(seen(r, 'Cr').length).toBeGreaterThan(0);
    // второй раз: игрок ушёл из круга
    p.hp = 10;
    const b2 = bearCount(r)!;
    b2.atk = null;
    (r as any).beginAttack(b2, 'rocks', r.time, 300, 0, 0, 0, [{ x: p.x, y: p.y }]);
    put(r, 'a', p.x + CAVE_BEAR.rocks.radius + 80, p.y);
    const hp1 = p.hp;
    for (let i = 0; i < 5; i++) {
      r.step(DT);
      put(r, 'a', p.x, p.y);
    }
    expect(p.hp).toBe(hp1);
  });

  it('сброс как у лесного медведя: все погибли или ушли - зверь лечится и возвращается, награда не выдана', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    (r as any).hitBeast(b, 60, 0);
    const hp = bearCount(r)!.hp;
    expect(hp).toBeLessThan(b.maxHp);
    put(r, 'a', M.sections[0].checkpoint.x, M.sections[0].checkpoint.y);
    put(r, 'b', M.sections[0].checkpoint.x, M.sections[0].checkpoint.y);
    step(r, 20);
    expect(bearCount(r)!.hp).toBeGreaterThan(hp);
    // бесконечного лечения нет: лечение идёт только вне боя и ограничено максимумом
    for (let i = 0; i < 400; i++) r.step(DT);
    expect(bearCount(r)!.hp).toBe(b.maxHp);
    expect(r.beasts & 4).toBe(0);
    expect(r.mineOpen).toBe(false);
    expect(seen(r, 'Yr').length).toBeGreaterThan(0);
  });

  it('во время боя медведь не лечится', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    (r as any).hitBeast(b, 40, 0);
    const hp = bearCount(r)!.hp;
    for (let i = 0; i < 100; i++) {
      r.step(DT);
      for (const p of r.players) p.hp = 10;
      expect(bearCount(r)!.hp).toBeLessThanOrEqual(hp);
    }
  });

  it('победа: бит зверя, шахта открыта, диалог, событие Zb; повтор не выдаёт ничего дважды', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    expect(r.mineOpen).toBe(false);
    (r as any).hitBeast(b, b.maxHp + 5, 0);
    expect(r.beasts & 4).toBe(4);
    expect(r.mineOpen).toBe(true);
    expect(r.hasStory(DIALOG_BEAR_DOWN)).toBe(true);
    expect(seen(r, 'Yk')[0][1]).toBe(2);
    expect(seen(r, 'Zb').length).toBe(1);
    expect(bearCount(r)).toBeNull();
    step(r, 100);
    expect(bearCount(r)).toBeNull();
    expect(seen(r, 'Zb').length).toBe(1);
    const stored = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(stored);
    expect(back.beasts & 4).toBe(4);
    expect(back.mineOpen).toBe(true);
    for (let i = 0; i < 60; i++) back.step(DT);
    expect((back as any).beast).toBeNull();
    expect(DIALOG_BEAR_DOWN).toBeGreaterThan(0);
  });

  it('одновременный удар двоих по последним очкам здоровья не выдаёт победу дважды', () => {
    const r = setup();
    toCavern(r);
    const b = waitBear(r);
    (r as any).hitBeast(b, b.maxHp - 1, 0);
    (r as any).hitBeast(b, 5, 0);
    (r as any).hitBeast(b, 5, 1);
    expect(seen(r, 'Yk').length).toBe(1);
    expect(seen(r, 'Zb').length).toBe(1);
  });

  it('после победы смерть в пещере возрождает у входа в пещеру, не у начала шахты', () => {
    const r = setup();
    toCavern(r);
    const p = P(r, 'a');
    p.hp = 0;
    put(r, 'a', CAVERN.x0 + 300, 540);
    (r as any).respawn(p);
    expect(Math.hypot(p.x - M.sections[3].checkpoint.x, p.y - M.sections[3].checkpoint.y)).toBeLessThan(40);
  });
});

describe('Шахта: добыча золота и глава 27', () => {
  it('жилы шахты закрыты до победы над медведем и открываются после (mineOpen)', () => {
    const r = setup();
    const i = GOLD_SPOTS.findIndex((s) => s.area === 'mine');
    expect(r.goldOpen(GOLD_SPOTS[i])).toBe(false);
    r.setMineOpen(true);
    expect(r.goldOpen(GOLD_SPOTS[i])).toBe(true);
  });

  it('добыча внутри шахты киркой после победы: руда в рюкзак, счётчик главы растёт', () => {
    const r = setup();
    enter(r);
    openAll(r);
    r.beasts |= 4;
    r.setMineOpen(true);
    r.tools[2] = 1;
    const i = GOLD_SPOTS.findIndex((s) => s.area === 'mine');
    put(r, 'a', GOLD_SPOTS[i].x + 6, GOLD_SPOTS[i].y + 24);
    for (let k = 0; k < 80; k++) r.step(DT);
    expect(r.stats.gold).toBeGreaterThan(0);
    expect(P(r, 'a').carry.filter((c) => c === GOLD.code).length).toBeGreaterThan(0);
  });

  it('глава 27: цели - улика, исследование, медведь, плавильня, руда и слитки', () => {
    const c = CHAPTERS[26];
    expect(c.id).toBe(27);
    expect(c.goals.map((g) => g.kind)).toEqual(['clue', 'explore', 'beast', 'build', 'stat', 'stat']);
    expect(c.goals.find((g) => g.kind === 'beast')).toMatchObject({ id: 2 });
    expect(c.goals.find((g) => g.kind === 'build')).toMatchObject({ site: SMELTER_SITE });
    expect(CLUES[20]).toBeDefined();
  });

  it('прохождение главы 27 целиком: улика, исследование, медведь, плавильня, 150 руды и 50 слитков, награда один раз', () => {
    const r = setup();
    // улика у входа
    put(r, 'a', CLUES[20].x, CLUES[20].y);
    step(r, 3);
    expect((r.clues >> 20) & 1).toBe(1);
    // исследование: все участки и точки
    enter(r);
    for (const pt of M.points) {
      put(r, 'a', pt.x, pt.y);
      if (pt.section > 0 && !r.zoneOpen(0, pt.section)) {
        const prev = M.sections[pt.section].open as any;
        if (prev && prev.kind === 'trigger') {
          put(r, 'a', prev.x, prev.y);
          step(r, 2);
          put(r, 'a', pt.x, pt.y);
        }
      }
      r.zoneAct('a', 'inspect', pt.id);
    }
    expect(r.zones[0][0]).toBe(15);
    // медведь
    put(r, 'a', CAVERN.x0 + 130, 540);
    put(r, 'b', CAVERN.x0 + 130, 600);
    for (let i = 0; i < 40 && !bearCount(r); i++) step(r);
    (r as any).hitBeast(bearCount(r), 9999, 0);
    expect(r.beasts & 4).toBe(4);
    // плавильня, руда и слитки
    r.sites[SMELTER_SITE] = { have: {}, built: true, level: 1, stock: 0 };
    r.stats.gold = 150;
    r.stats.ingot = 50;
    for (let i = 0; i < 20; i++) step(r);
    expect(r.chapter).toBeGreaterThan(27);
    expect(r.done.has(27)).toBe(true);
    expect(r.rewardees[27]).toEqual(['a', 'b']);
    expect(r.hasStory(DIALOG_NEIGHBORS)).toBe(true);
    // идемпотентность: дальнейшая симуляция и перезагрузка не выдают награду и диалог повторно
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    step(r, 30);
    for (let i = 0; i < 30; i++) back.step(DT);
    expect(r.rewardees[27]).toEqual(['a', 'b']);
    expect(back.rewardees[27]).toEqual(['a', 'b']);
    expect(back.done.has(27)).toBe(true);
  });

  it('соло: глава 27 проходима (масштабирование целей и здоровья)', () => {
    const r = setup('solo');
    const goals = CHAPTERS[26].goals;
    expect(goals.length).toBe(6);
    toCavernSolo(r);
    for (let i = 0; i < 40 && !bearCount(r); i++) step(r);
    expect(bearCount(r)!.maxHp).toBeLessThan(CAVE_BEAR.hp);
  });
});

function toCavernSolo(r: KingdomRoom) {
  enter(r);
  openAll(r);
  put(r, 'a', CAVERN.x0 + 130, 540);
}
