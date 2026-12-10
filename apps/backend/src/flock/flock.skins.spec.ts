import { FESTIVE_SKIN_IDS, TEAM_FREE_SKINS } from './flock.config';
import { FlockManager } from './flock.manager';
import { decodeState, packetType, PKT_STATE } from './protocol';

function setup() {
  const sent: { key: string; event: string; payload: any }[] = [];
  let seed = 11;
  const rng = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const mgr = new FlockManager((key, event, payload) => sent.push({ key, event, payload }), rng, () => 1_000_000, {}, { loadProbe: () => ({ loopP99Ms: 1, cpuPct: 5 }) });
  /** Скины игроков, которые клиент `key` получил в пакетах состояния (последний выигрывает, как на клиенте). */
  const skinsSeenBy = (key: string) => {
    const m = new Map<number, number>();
    for (const s of sent) if (s.key === key && s.event === 's' && packetType(s.payload) === PKT_STATE) for (const p of decodeState(s.payload).players) m.set(p.pid, p.skin);
    return m;
  };
  /** Ставит игрока рядом с другим, чтобы оба попадали в поле зрения друг друга. */
  const near = (arena: any, pid: number, toPid: number) => {
    const t = arena.world.players.get(toPid).cells[0];
    for (const c of arena.world.players.get(pid).cells) {
      c.x = t.x + 40;
      c.y = t.y;
    }
  };
  return { mgr, sent, skinsSeenBy, near };
}

describe('скины в командных режимах', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => (ctx = setup()));
  afterEach(() => ctx.mgr.dispose());

  it.each([
    ['snow', FESTIVE_SKIN_IDS[0], FESTIVE_SKIN_IDS[1]],
    ['castles', TEAM_FREE_SKINS[1][0], TEAM_FREE_SKINS[2][0]],
  ] as const)('%s: скин игрока попадает в состояние комнаты и в пакет каждому зрителю', (mode, s1, s2) => {
    const a = ctx.mgr.join('c1', 'u1', 'А', s1, { mode, team: 1 });
    const b = ctx.mgr.join('c2', 'u2', 'Б', s2, { mode, team: 2 });
    if (!a.ok || !b.ok) throw new Error('join');
    const arena = ctx.mgr._arena(1)!;
    expect(arena.world.players.get(a.pid as number)!.skin).toBe(s1);
    expect(arena.world.players.get(b.pid as number)!.skin).toBe(s2);
    ctx.near(arena, b.pid as number, a.pid as number);
    arena.step();
    for (const viewer of ['c1', 'c2']) {
      const seen = ctx.skinsSeenBy(viewer);
      expect(seen.get(a.pid as number)).toBe(s1);
      expect(seen.get(b.pid as number)).toBe(s2);
    }
  });

  it('snow: боты получают разные праздничные скины (без пустых и повторов подряд)', () => {
    const r = ctx.mgr.join('c1', 'u1', 'А', FESTIVE_SKIN_IDS[0], { mode: 'snow', team: 1 });
    if (!r.ok) throw new Error('join');
    const arena = ctx.mgr._arena(1)!;
    for (let i = 0; i < 40; i++) arena.step();
    const botSkins = [...arena.world.players.values()].filter((p) => p.bot).map((p) => p.skin);
    expect(botSkins.length).toBeGreaterThan(1);
    for (const s of botSkins) expect(FESTIVE_SKIN_IDS).toContain(s);
    expect(new Set(botSkins).size).toBe(Math.min(botSkins.length, FESTIVE_SKIN_IDS.length));
  });

  it('snow: смена скина при возрождении доходит до других зрителей (раньше у них оставался старый)', () => {
    const a = ctx.mgr.join('c1', 'u1', 'А', FESTIVE_SKIN_IDS[0], { mode: 'snow', team: 1 });
    const b = ctx.mgr.join('c2', 'u2', 'Б', FESTIVE_SKIN_IDS[1], { mode: 'snow', team: 2 });
    if (!a.ok || !b.ok) throw new Error('join');
    const arena = ctx.mgr._arena(1)!;
    ctx.near(arena, b.pid as number, a.pid as number);
    arena.step();
    expect(ctx.skinsSeenBy('c2').get(a.pid as number)).toBe(FESTIVE_SKIN_IDS[0]);
    const pa = arena.world.players.get(a.pid as number)!;
    pa.alive = false;
    const again = ctx.mgr.join('c1', 'u1', 'А', FESTIVE_SKIN_IDS[2], { mode: 'snow', team: 1 });
    if (!again.ok) throw new Error('rejoin ' + JSON.stringify(again));
    ctx.near(arena, a.pid as number, b.pid as number);
    ctx.sent.length = 0;
    for (let i = 0; i < 3; i++) arena.step();
    expect(arena.world.players.get(a.pid as number)!.skin).toBe(FESTIVE_SKIN_IDS[2]);
    expect(ctx.skinsSeenBy('c2').get(a.pid as number)).toBe(FESTIVE_SKIN_IDS[2]);
  });

  it('snow: переподключение (resume) и вход в середине матча отдают скины всех в новом пакете', () => {
    const a = ctx.mgr.join('c1', 'u1', 'А', FESTIVE_SKIN_IDS[0], { mode: 'snow', team: 1 });
    if (!a.ok) throw new Error('join');
    const arena = ctx.mgr._arena(1)!;
    for (let i = 0; i < 5; i++) arena.step();
    const late = ctx.mgr.join('c3', 'u3', 'В', FESTIVE_SKIN_IDS[3], { mode: 'snow', team: 2 });
    if (!late.ok) throw new Error('late join');
    ctx.near(arena, late.pid as number, a.pid as number);
    ctx.sent.length = 0;
    arena.step();
    const seen = ctx.skinsSeenBy('c3');
    expect(seen.get(a.pid as number)).toBe(FESTIVE_SKIN_IDS[0]);
    expect(seen.get(late.pid as number)).toBe(FESTIVE_SKIN_IDS[3]);
    const resumed = ctx.mgr.join('c4', 'u1', 'А', 0, { mode: 'snow', team: 1, resume: (a as any).token });
    if (!resumed.ok) throw new Error('resume');
    ctx.sent.length = 0;
    arena.step();
    expect(ctx.skinsSeenBy('c4').get(a.pid as number)).toBe(FESTIVE_SKIN_IDS[0]);
  });
});
