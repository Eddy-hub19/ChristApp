/**
 * Режим тестировщика: состояние королевства «все главы до N пройдены». Чистые данные формата сохранения:
 * комната восстанавливает их обычным `KingdomRoom.restore`, поэтому действуют те же проверки, что и для настоящих сохранений.
 */
import { MS, SHIP } from './kingdom.block2';
import { BERTH_H, BERTH_X, BERTH_Y } from './kingdom.sail';
import { chapterDefOf, PRODUCTION_CAMPAIGN, campaignTotal, type CampaignRegistry } from './kingdom.campaign';
import {
  ANCIENT,
  CLOCK_START_MS,
  DIALOGS,
  INTERIORS,
  ISLE,
  SITES,
  SPAWN,
  TEMPLE_ZONE,
  maxLevelOf,
  type GoalDef,
  type KingdomMode,
} from './kingdom.config';
import { fullMasks } from './kingdom.interior';
import { deckToWorld } from './kingdom.map';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';
import { storyOfZone } from './kingdom.story';

/** Отдельные сюжетные сценарии главы 11 и подготовки к ней. */
export const SCENARIO_EVENTS = {
  shipPrep: { chapter: 37 },
  openSea: { chapter: 38 },
  departure: { chapter: ISLE.first },
  storm: { chapter: ISLE.first },
  awakening: { chapter: ISLE.first },
  wreck: { chapter: ISLE.first },
  partner: { chapter: ISLE.first + 1 },
  jungle: { chapter: ISLE.first + 2 },
  raft: { chapter: ISLE.last },
} as const satisfies Record<string, { chapter: number }>;

export type ScenarioEvent = keyof typeof SCENARIO_EVENTS;
export const isScenarioEvent = (v: unknown): v is ScenarioEvent => typeof v === 'string' && Object.prototype.hasOwnProperty.call(SCENARIO_EVENTS, v);

/** Участник тестового королевства (то, что переносится между сценариями). */
export interface ScenarioPlayer {
  uid: string;
  name: string;
  skin: number;
}

/** Глава (начала её части), в которой наступает диалог `id`; диалоги зон - по диапазону зоны. */
const DIALOG_CHAPTER = [26, 27, 27, 28, 28, 28, 28, 28, 29, 29, 30, 30, 30, 31, 39, 40];
/** Диалоги сюжетных зон: id -> номер зоны. */
const ZONE_DIALOGS: Record<number, number> = { 16: 4, 17: 4, 18: 4, 19: 5, 20: 5, 21: 5, 22: 6, 23: 7, 24: 8, 25: 9, 26: 10, 27: 11, 28: 12, 29: 13 };

/** Диалоги, которые к началу главы `chapter` уже точно отзвучали (чтобы не показывать всю историю заново). */
function loreBefore(chapter: number): number {
  let mask = 0;
  for (const d of DIALOGS) {
    const zone = ZONE_DIALOGS[d.id];
    const over = zone !== undefined ? (storyOfZone(zone)?.to ?? Number.MAX_SAFE_INTEGER) < chapter : (DIALOG_CHAPTER[d.id] ?? Number.MAX_SAFE_INTEGER) < chapter;
    if (over) mask |= 1 << d.id;
  }
  return mask;
}

interface Draft {
  sites: { built: boolean; level: number }[];
  tools: number[];
  ms: number;
  zones: [number, number][];
  beasts: number;
  fort: number;
  clues: number;
  rod: boolean;
  boat: boolean;
  boarded: boolean;
  ship: number;
  residents: number;
  guards: number;
  jobs: Map<number, number>;
  hold: Record<string, number>;
  depot: Record<string, number>;
  hen: { d: number[]; f: number; w: number; k: number; p: number };
  anc: { t: number; r: number; g: number; gp: number; d: number[]; p: number; x: number; f: number };
  boss: number;
}

const HOLD_ORDER = ['f', 'q', 'm', 'k'];
const DEPOT_ORDER = ['P', 'F', 'R', 'S'];
const HEN_ORDER = ['w', 's', 'f', 'i'];

function seeZonePoints(d: Draft, zone: number, points: readonly number[]) {
  const def = INTERIORS[zone];
  for (const id of points) {
    const pt = def.points[id];
    if (!pt) continue;
    d.zones[zone][1] |= 1 << id;
    for (let s = 0; s <= pt.section; s++) d.zones[zone][0] |= 1 << s;
  }
  // участки, которые открывает уже осмотренная точка: в игре они открылись бы сами
  for (const s of def.sections) if (s.open?.kind === 'inspect' && d.zones[zone][1] & (1 << s.open.point)) d.zones[zone][0] |= 1 << s.id;
}

/** Отметить цель пройденной главы выполненной (только то, что остаётся в мире: счётчики глав обнуляются). */
function apply(d: Draft, g: GoalDef, solo: boolean) {
  const n = (v: number) => (solo ? Math.max(1, Math.ceil(v * 0.6)) : v);
  const build = (site: number, level = 1) => {
    d.sites[site] = { built: true, level: Math.max(d.sites[site].level, level) };
  };
  switch (g.kind) {
    case 'build':
      return build(g.site);
    case 'level':
      return build(g.site, g.level);
    case 'tool':
      d.tools[g.tool] = Math.max(d.tools[g.tool] ?? 0, g.level);
      return;
    case 'pop':
      d.residents = Math.max(d.residents, n(g.need));
      return;
    case 'guards':
      d.guards = Math.max(d.guards, n(g.need));
      return;
    case 'job':
      d.jobs.set(g.job, Math.max(d.jobs.get(g.job) ?? 0, g.need));
      return;
    case 'boss':
      d.boss = 1;
      return;
    case 'ms':
      d.ms |= 1 << g.id;
      return;
    case 'zp':
      return seeZonePoints(d, g.zone, g.points);
    case 'explore':
      d.zones[g.zone] = fullMasks(INTERIORS[g.zone]) as [number, number];
      return;
    case 'ship':
      d.ship = Math.max(d.ship, g.stage);
      return;
    case 'hold':
      d.hold[g.code] = Math.max(d.hold[g.code] ?? 0, n(g.need));
      return;
    case 'depot':
      d.depot[g.code] = Math.max(d.depot[g.code] ?? 0, n(g.need));
      return;
    case 'beast':
      d.beasts |= 1 << g.id;
      return;
    case 'fort':
      d.fort |= g.bit;
      return;
    case 'clue':
      d.clues |= 1 << g.id;
      return;
    case 'rod':
      d.rod = true;
      return;
    case 'boat':
      d.boat = true;
      return;
    case 'board':
      d.boat = d.boarded = true;
      return;
    case 'deliver': {
      const i = HEN_ORDER.indexOf(g.res);
      if (i >= 0) d.hen.d[i] = Math.max(d.hen.d[i], n(g.need));
      return;
    }
    case 'repair':
      d.hen.f |= (1 << g.need) - 1;
      return;
    case 'defend':
      d.hen.k = 1;
      return;
    case 'pact':
      d.hen.p = 1;
      return;
    case 'ruins':
      d.anc.x |= (1 << ANCIENT.points.length) - 1;
      return;
    case 'tablets':
      d.anc.t |= (1 << g.need) - 1;
      return;
    case 'riddles':
      d.anc.r = 0x7fffffff;
      d.anc.g = d.anc.gp = 0x7fffffff;
      d.anc.d = [...ANCIENT.discs.solution];
      d.anc.p = 5;
      return;
    case 'decipher':
      d.anc.f |= 1;
      return;
    case 'temple':
      d.anc.f |= 3;
      return;
    case 'templeStage':
      for (let s = 0; s <= g.section; s++) d.zones[TEMPLE_ZONE][0] |= 1 << s;
      return;
    case 'crown':
      d.zones[TEMPLE_ZONE] = fullMasks(INTERIORS[TEMPLE_ZONE]) as [number, number];
      return;
  }
}

export interface ScenarioArgs {
  chapter: number;
  event?: ScenarioEvent;
  mode: KingdomMode;
  seed: number;
  players: readonly ScenarioPlayer[];
  registry?: CampaignRegistry;
}

/** Последняя глава, которую можно запустить. */
export const scenarioLast = (reg: CampaignRegistry = PRODUCTION_CAMPAIGN) => campaignTotal(reg);

export function buildScenario(args: ScenarioArgs): PersistedRoom {
  const reg = args.registry ?? PRODUCTION_CAMPAIGN;
  const want = args.event ? SCENARIO_EVENTS[args.event].chapter : args.chapter;
  const chapter = Math.max(1, Math.min(campaignTotal(reg), Math.trunc(want) || 1));
  const solo = args.mode === 'solo';
  const d: Draft = {
    sites: SITES.map(() => ({ built: false, level: 0 })),
    tools: [0, 0, 0, 0],
    ms: 0,
    zones: INTERIORS.map(() => [1, 0]),
    beasts: 0,
    fort: 0,
    clues: 0,
    rod: false,
    boat: false,
    boarded: false,
    ship: 0,
    residents: 0,
    guards: 0,
    jobs: new Map(),
    hold: {},
    depot: {},
    hen: { d: [0, 0, 0, 0], f: 0, w: 0, k: 0, p: 0 },
    anc: { t: 0, r: 0, g: 0, gp: 0, d: [...ANCIENT.discs.start], p: 0, x: 0, f: 0 },
    boss: 0,
  };
  const done: number[] = [];
  for (let c = 1; c < chapter; c++) {
    done.push(c);
    for (const g of chapterDefOf(reg, c)?.goals ?? []) apply(d, g, solo);
  }
  // постройки прошедших глав, даже если их не требовала ни одна цель
  SITES.forEach((s, i) => {
    if (s.chapter < chapter && !d.sites[i].built) d.sites[i] = { built: true, level: 1 };
  });
  d.sites.forEach((s, i) => (s.level = s.built ? Math.min(s.level, maxLevelOf(SITES[i].type)) : 0));

  const goals = chapterDefOf(reg, chapter)?.goals ?? [];
  // ресурсы на складе: кроме глав, где цель «накопить» иначе выполнилась бы сама
  const hoarding = goals.some((g) => g.kind === 'stock' || g.kind === 'have' || g.kind === 'provisions');
  const store: Record<string, number> = hoarding ? {} : { w: 40, s: 40, f: 30, i: 30 };

  const houses = SITES.map((s, i) => ({ s, i })).filter(({ s, i }) => d.sites[i].built && (s.type === 'house' || s.type === 'castle'));
  const jobs = [...d.jobs].flatMap(([job, count]) => Array<number>(count).fill(job));
  const count = houses.length ? Math.max(d.residents, jobs.length, Math.min(8, houses.length * 2)) : 0;
  const residents: NonNullable<PersistedRoom['residents']> = [];
  for (let i = 0; i < count; i++) residents.push([i + 1, 0, houses[i % houses.length].i, 0, 8, 0, 0, 0, 100, 100, jobs[i] ?? 0]);

  // сцены главы 11: что уже случилось к началу сцены и где стоят игроки
  const ev = args.event;
  const stormed = ev !== 'departure' && ev !== 'storm' && (chapter > ISLE.first || ev === 'awakening' || ev === 'wreck');
  if (stormed) d.ms |= 1 << ISLE.storm;
  const launched = chapter >= 37;
  const atSea = ev === 'openSea';
  const onDeck = atSea || ev === 'departure' || ev === 'storm' || ev === 'shipPrep';
  if (ev === 'openSea') d.ms |= 1 << MS.helm;
  const wreck = INTERIORS[ISLE.zone].points[0];

  const lore = loreBefore(chapter);
  const at = (slot: number): [number, number] => {
    if (ev === 'wreck') return [wreck.x + (slot ? 40 : -40), wreck.y + 90];
    // корабль у причала: игроки сразу на палубе у штурвала
    if (onDeck && !atSea) return deckToWorld(BERTH_X, BERTH_Y, BERTH_H, slot ? 20 : -20, SHIP.nav.helm.u).map(Math.round) as [number, number];
    return [SPAWN.x + (slot ? 26 : -26), SPAWN.y];
  };
  const players = args.players.slice(0, solo ? 1 : 2).map((p, slot) => ({
    uid: p.uid,
    name: p.name,
    skin: p.skin,
    x: at(slot)[0],
    y: at(slot)[1],
    dk: onDeck ? ([slot ? 20 : -20, SHIP.nav.helm.u] as [number, number]) : undefined,
    carry: [],
    gear: chapter > 8 ? 7 : 0,
    arrows: chapter > 8 ? 20 : 0,
    ds: lore || undefined,
  }));

  const base: PersistedRoom = {
    v: 1,
    seed: args.seed,
    mode: args.mode,
    chapter,
    done,
    nodes: [],
    sites: d.sites.map((s, id) => ({ id, have: {}, built: s.built, level: s.level, stock: 0 })),
    players,
    stats: { boss: d.boss },
    residents,
    guards: Array.from({ length: Math.min(3, d.guards) }, (_, i) => [i + 1, 8, 0, 0] as [number, number, number, number]),
    clock: CLOCK_START_MS,
    store,
    tools: d.tools as PersistedRoom['tools'],
    zn: d.zones,
    beasts: d.beasts,
    fort: d.fort,
    clues: d.clues,
    rod: d.rod || undefined,
    boarded: d.boarded || undefined,
    lore,
    story15: chapter > 15 ? 3 : undefined,
    ex: { ms: d.ms || undefined, h: HOLD_ORDER.map((k) => d.hold[k] ?? 0), m: chapter > 39 ? 7 : undefined },
    yard: DEPOT_ORDER.some((k) => d.depot[k]) ? { d: DEPOT_ORDER.map((k) => d.depot[k] ?? 0) } : undefined,
    ship: d.ship > 0 ? { s: d.ship, l: launched ? 2 : undefined, n: atSea ? { x: -300, y: 2900, h: Math.PI / 2, m: 0, s: 1 } : launched ? { m: 1, g: 1 } : undefined } : undefined,
    hen: d.hen,
    anc: d.anc,
    templeGuardClear: chapter > 30 || undefined,
  };
  // точка возврата на входе в главу: иначе «Начать главу заново» в тестовой комнате ничего не сбрасывает
  base.rp = { c: { n: chapter, st: {}, ms: d.ms, m: base.ex?.m ?? 0, t: 0, zn: d.zones.map(([a, b]) => [a, b] as [number, number]), lore } };
  // лодка появляется на причале обычным способом комнаты
  if (d.boat) {
    const room = KingdomRoom.restore(base, Math.random, { registry: reg, preview: true });
    room.boatBuilt = true;
    const b = room.boat;
    base.boat = [b.x, b.y, 90];
  }
  return base;
}
