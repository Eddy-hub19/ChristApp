import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { KINGDOM } from './kingdom.config';
import { INTERIORS } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { KingdomRoom } from './kingdom.room';
import { BOG, fogBanks, Swamp, SWAMP_POINTS, SWAMP_ZONE } from './kingdom.swamp';

const DT = 50;
const T0 = 1_700_000_000_000;
const opts = { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true };
const def = INTERIORS[SWAMP_ZONE];

function start(mode: 'solo' | 'coop') {
  const base = new KingdomRoom(7, () => 0.9, mode);
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 61, mode }, () => 0.9, opts);
  for (const [i, u] of (mode === 'coop' ? ['a', 'b'] : ['a']).entries()) {
    r.addPlayer(u, u, i);
    r.setOnline(u, true);
  }
  r.step(DT);
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const put = (r: KingdomRoom, slot: number, [x, y]: readonly [number, number]) => Object.assign(r.players[slot], { x, y, pw: 0 });
const seen = (r: KingdomRoom, id: number) => !!(r.zones[SWAMP_ZONE][1] & (1 << id));
const heal = (r: KingdomRoom) => r.players.forEach((p) => (p.hp = KINGDOM.player.maxHp));
const act = (r: KingdomRoom, uid: string, slot: number, at: readonly [number, number], op: string) => {
  put(r, slot, at);
  return r.zoneAct(uid, 'swamp', op);
};
const inspect = (r: KingdomRoom, id: number) => {
  const pt = def.points[id];
  put(r, 0, [pt.x, pt.y]);
  for (let i = 0; i < 400; i++) {
    const res = r.zoneAct('a', 'inspect', id);
    if (res !== 'locked') return res;
    r.step(DT);
    put(r, 0, [pt.x, pt.y]);
  }
  return 'locked';
};
const mobs = (r: KingdomRoom) => (r as unknown as { storyMobs(): unknown[] }).storyMobs().length;
const killAll = (r: KingdomRoom) => {
  const h = r as unknown as { cave: { x: number; kind: number }[] };
  h.cave = h.cave.filter((m) => m.x < 14000 || m.kind !== 0);
};

/** Пройти всю главу командами болота; `helper` - кто помогает (в одиночку - та же овечка). */
function play(r: KingdomRoom, coop: boolean) {
  const other = coop ? ([1, 'b'] as const) : ([0, 'a'] as const);
  for (const id of [0, 1, 2, 3, 4, 5]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
  // 63: ключ, алтарь, шлюзы
  expect(act(r, 'a', 0, BOG.spring, 'key')).toBe('ok');
  expect(act(r, 'a', 0, BOG.altar, 'insert')).toBe('ok');
  expect(act(r, 'a', 0, BOG.sluices[0], 'sluice:0')).toBe('ok');
  expect(seen(r, 8)).toBe(false);
  expect(act(r, other[1], other[0], BOG.sluices[2], 'sluice:2')).toBe('ok');
  expect(seen(r, 8)).toBe(true);
  // 64: только настоящие огни
  for (let step = 0; step < 3; step++) {
    const w = r.exView()!.bog!.wl.find(([, , real]) => real)!;
    put(r, 0, [w[0], w[1]]);
    r.step(DT);
    expect(seen(r, BOG.wispPoints[step])).toBe(true);
    if (coop) put(r, 1, [16060, 1870]);
  }
  // 65: канаты по порядку
  expect(act(r, 'a', 0, BOG.ropes.posts[12], 'rope:12')).toBe('locked');
  for (const id of BOG.ropes.order) expect(act(r, 'a', 0, BOG.ropes.posts[id], `rope:${id}`)).toBe('ok');
  heal(r);
  // 66: волна пиявок, потом расчищенное место и слив
  expect(inspect(r, 15)).toBe('ok');
  for (let i = 0; i < 4; i++) {
    run(r, 200);
    killAll(r);
    run(r, 200);
    heal(r);
  }
  for (const id of [16, 17, 18, 19, 20]) expect([id, inspect(r, id)]).toEqual([id, 'ok']);
  // 68: травы, котёл по порядку, помешать
  for (const i of [0, 1, 2]) expect(act(r, 'a', 0, BOG.herbs[i], `pick:${i}`)).toBe('ok');
  for (const i of BOG.recipe) expect(act(r, 'a', 0, BOG.cauldron, `brew:${i}`)).toBe('ok');
  expect(act(r, 'a', 0, BOG.cauldron, 'stir')).toBe('ok');
  run(r, BOG.stirMs + 200);
  expect([seen(r, 21), seen(r, 22), seen(r, 23)]).toEqual([true, true, true]);
  expect(r.bog.inventory('a')[1]).toBe(BOG.antidote.batch);
  // 69: стелы
  for (const i of [0, 1]) for (let n = 0; n < 8 && !seen(r, 24 + i); n++) expect(act(r, i ? other[1] : 'a', i ? other[0] : 0, BOG.steles[i], `turn:${i}`)).toBe('ok');
  expect(seen(r, 26)).toBe(true);
  // 70: ремонт под тремя волнами
  heal(r);
  if (coop) put(r, 1, [18300, 1900]);
  expect(act(r, 'a', 0, BOG.mechanism, 'repair')).toBe('ok');
  let waves = 0;
  for (let i = 0; i < 4000 && !seen(r, 29); i++) {
    if (mobs(r)) {
      waves++;
      run(r, 300);
      killAll(r);
    }
    heal(r);
    if (!r.bog.bodies.get(0)?.work) {
      put(r, 0, BOG.mechanism);
      r.zoneAct('a', 'swamp', 'repair');
    }
    put(r, 0, BOG.mechanism);
    r.step(DT);
  }
  expect([waves, seen(r, 27), seen(r, 28), seen(r, 29)]).toEqual([3, true, true, true]);
}

describe('Туманные топи: прохождение', () => {
  it.each(['solo', 'coop'] as const)('%s: все подглавы 61-70 проходятся, после очищения болото безопасно', (mode) => {
    const r = start(mode);
    play(r, mode === 'coop');
    run(r, 500);
    expect(r.chapter).toBe(71);
  });

  it('осмотром механики не пройти', () => {
    const r = start('solo');
    r.zones[SWAMP_ZONE][0] = 1023;
    for (const id of SWAMP_POINTS) {
      put(r, 0, [def.points[id].x, def.points[id].y]);
      expect([id, r.zoneAct('a', 'inspect', id)]).toEqual([id, 'locked']);
    }
  });

  it('туман у входа ползёт: запись временами скрыта, но открывается', () => {
    const states = new Set<boolean>();
    const pt = def.points[2];
    for (let T = 0; T < 60_000; T += 500) states.add(fogBanks(T, false).some(([x, y, radius]) => Math.hypot(pt.x - x, pt.y - y) <= radius));
    expect([...states].sort()).toEqual([false, true]);
  });
});

describe('Туманные топи: опасности без тупиков', () => {
  const open = (r: KingdomRoom, points: number[]) => {
    const h = r as unknown as { completePoint(zone: number, id: number): void };
    for (const id of points) h.completePoint(SWAMP_ZONE, id);
  };
  const mire = BOG.mire.patches[0];

  it('в одиночку из трясины вытаскиваешься сама рывками; не успела - всплываешь у начала участка живой', () => {
    const r = start('solo');
    open(r, [2, 5, 8, 11]);
    put(r, 0, [mire[0], mire[1]]);
    r.step(DT);
    expect(r.bog.stuck(0)).toBe(true);
    for (let i = 0; i < 5; i++) {
      run(r, BOG.mire.pullEveryMs);
      expect(r.zoneAct('a', 'swamp', 'pull')).toBe('ok');
    }
    expect(r.bog.stuck(0)).toBe(false);
    run(r, BOG.mire.graceMs + 100);
    expect(r.bog.stuck(0)).toBe(true);
    r.players[0].hp = 1;
    run(r, BOG.mire.sinkMs + 200);
    expect([r.bog.stuck(0), r.players[0].hp > 0, r.players[0].deadUntil, interiorAt(r.players[0].x, r.players[0].y)]).toEqual([false, true, 0, SWAMP_ZONE]);
    expect(Math.hypot(r.players[0].x - mire[0], r.players[0].y - mire[1])).toBeGreaterThan(mire[2]);
  });

  it('вдвоём напарник вытаскивает быстрее; вышедший из игры не остаётся в трясине', () => {
    const r = start('coop');
    open(r, [2, 5, 8, 11]);
    put(r, 0, [mire[0], mire[1]]);
    put(r, 1, [mire[0] - 60, mire[1]]);
    r.step(DT);
    for (let i = 0; i < 3; i++) {
      run(r, BOG.mire.pullEveryMs);
      expect(r.zoneAct('b', 'swamp', 'help')).toBe('ok');
    }
    expect(r.bog.stuck(0)).toBe(false);
    run(r, BOG.mire.graceMs + 100);
    expect(r.bog.stuck(0)).toBe(true);
    r.setOnline('a', false);
    expect(r.bog.stuck(0)).toBe(false);
    expect(Math.hypot(r.players[0].x - mire[0], r.players[0].y - mire[1])).toBeGreaterThan(mire[2]);
  });

  it('ложный огонь заводит в трясину и меняет огни; настоящий отражается', () => {
    const r = start('solo');
    open(r, [2, 5, 8]);
    const before = r.exView()!.bog!.wl;
    expect(before.filter(([, , real]) => real)).toHaveLength(1);
    const bad = before.find(([, , real]) => !real)!;
    put(r, 0, [bad[0], bad[1]]);
    r.step(DT);
    expect(r.bog.stuck(0)).toBe(true);
    expect(r.exView()!.bog!.wl).not.toEqual(before);
    expect(seen(r, 10)).toBe(false);
  });

  it('вода и пиявки не убивают; пиявки снимаются самой, напарником или противоядием; в сапогах не цепляются', () => {
    const r = start('coop');
    open(r, [2, 5, 8, 11, 12, 13, 14]);
    const pool = BOG.leech.pools[0];
    put(r, 0, [pool[0], pool[1]]);
    put(r, 1, [pool[0] - 70, pool[1]]);
    run(r, BOG.leech.attachMs * 2 + 100);
    expect(r.bog.body(0).leeches).toBe(2);
    run(r, 60_000);
    expect([r.players[0].hp, r.players[0].deadUntil]).toEqual([1, 0]);
    put(r, 0, [pool[0] - 60, pool[1]]);
    expect(r.zoneAct('a', 'swamp', 'pluck')).toBe('ok');
    run(r, BOG.leech.pluckMs + 100);
    expect(r.bog.body(0).leeches).toBe(2);
    expect(r.zoneAct('b', 'swamp', 'help')).toBe('ok');
    expect(r.bog.body(0).leeches).toBe(0);
    r.bog.body(0).leeches = 2;
    r.giveBog('a', 'antidote');
    expect(r.zoneAct('a', 'swamp', 'antidote')).toBe('ok');
    expect(r.bog.body(0).leeches).toBe(0);
    r.giveBog('b', 'boots');
    put(r, 1, [pool[0], pool[1]]);
    run(r, BOG.leech.attachMs * 3);
    expect(r.bog.body(1).leeches).toBe(0);
  });

  it.each([0.1, 0.9])('в одиночку бой у очистителя посилен без снаряжения: ни одной гибели за три волны (rand %s)', (seed) => {
    const r = start('solo');
    (r as unknown as { rand: () => number }).rand = () => seed;
    open(r, [2, 5, 8, 11, 14, 17, 20, 23, 26]);
    const p = r.players[0];
    let low: number = KINGDOM.player.maxHp;
    put(r, 0, BOG.mechanism);
    for (let t = 0; t < 120_000 && !seen(r, 29); t += DT) {
      const foes = (r as unknown as { storyMobs(): { x: number; y: number }[] }).storyMobs();
      const m = foes.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (m) {
        const ang = Math.atan2(m.y - p.y, m.x - p.x);
        r.setInput('a', ang, Math.hypot(m.x - p.x, m.y - p.y) > 70 ? 1 : 0);
        p.ang = ang;
        r.swing('a');
      } else {
        r.setInput('a', 0, 0);
        put(r, 0, BOG.mechanism);
        if (!r.bog.body(0).work) r.zoneAct('a', 'swamp', 'repair');
      }
      r.step(DT);
      low = Math.min(low, p.hp);
    }
    expect([seen(r, 29), p.deadUntil, low > 2]).toEqual([true, 0, true]);
  });

  it('настой возвращает сердечки', () => {
    const r = start('solo');
    r.players[0].hp = 2;
    r.giveBog('a', 'regen');
    expect(r.zoneAct('a', 'swamp', 'regen')).toBe('ok');
    run(r, BOG.regen.everyMs * 2 + 200);
    expect(r.players[0].hp).toBe(4);
  });

  it('не тот порядок трав выливает котёл, травы не пропадают', () => {
    const b = new Swamp();
    const all = () => true;
    const cmd = (op: string, at: readonly [number, number]) => b.command(0, 'a', op, at[0], at[1], all, 0, []);
    for (const i of [0, 1, 2]) cmd(`pick:${i}`, BOG.herbs[i]);
    cmd('brew:2', BOG.cauldron);
    expect(cmd('brew:1', BOG.cauldron).events).toContainEqual({ k: 'fx', name: 'wrong', slot: 0 });
    expect([b.pot, b.picked]).toEqual([[], 7]);
  });

  it('перезапуск сервера и переподключение: сделанное и вещи сохраняются, волна начинается заново', () => {
    const r = start('solo');
    open(r, [2, 5, 8, 11, 14, 17, 20, 23, 26]);
    r.giveBog('a', 'boots');
    put(r, 0, BOG.mechanism);
    expect(r.zoneAct('a', 'swamp', 'repair')).toBe('ok');
    run(r, 2000);
    const progress = r.bog.repair;
    expect(progress).toBeGreaterThan(5);
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.9, opts);
    again.addPlayer('a', 'a', 0);
    again.setOnline('a', true);
    again.step(DT);
    expect([again.bog.repair >= Math.floor(progress), again.bog.inventory('a')[0], again.bog.cleared, mobs(again)]).toEqual([true, 1, 0, 0]);
    put(again, 0, BOG.mechanism);
    expect(again.zoneAct('a', 'swamp', 'repair')).toBe('ok');
    run(again, (BOG.repairMs * BOG.wave.calm) / 100);
    expect(mobs(again)).toBeGreaterThan(0);
    expect(again.bog.restartChapter().inventory('a')[0]).toBe(1);
  });
});
