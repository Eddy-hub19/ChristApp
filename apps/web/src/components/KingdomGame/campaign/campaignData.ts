/**
 * Данные карты: что известно о конкретном королевстве и как это превращается в мир для рисования.
 *
 * Источники правды, в порядке приоритета:
 *  1. сводка сохранения (`CampaignSnapshot`: из /kingdom/list в лобби или из живого мира в игре) - построенные здания и уровни, жители, звери;
 *  2. факты, которые следуют из пройденных глав по конфигурации игры (CHAPTERS): если глава пройдена, её цели выполнены;
 *  3. живые цели текущей главы (только внутри игры).
 * Ничего сверх этого не выдумывается: нет данных - здание не рисуется построенным, жители не рисуются.
 *
 * Мир для рисования - настоящий KingdomWorld игры, собранный из такого «welcome»: его используют те же функции рисования, что в игре.
 */
import {
  ANCIENT,
  ANCIENT_GEARS_MASK,
  ANCIENT_POINTS_MASK,
  ANCIENT_RUBBLE_MASK,
  CHAPTERS,
  CLOCK,
  HEN,
  HEN_RES,
  INTERIORS,
  SITES,
  fullMasks,
  type GoalDef,
} from "../kingdomMap";
import { KingdomWorld, type WelcomeMsg } from "../kingdomWorld";
import { normChapter } from "./campaignProgress";

/** Сводка сохранения королевства (формат совпадает с `map` в /kingdom/list; все поля необязательны: старые сохранения неполные). */
export interface CampaignSnapshot {
  seed?: number;
  /** Построенные здания: [id площадки, уровень]. */
  sites?: readonly (readonly [number, number])[];
  /** Жители: [id, ребёнок 0|1, дом, состояние]. */
  res?: readonly (readonly [number, number, number, number])[];
  beasts?: number;
  fort?: number;
  fox?: number;
  hn?: readonly number[];
  an?: readonly number[];
  zn?: readonly (readonly number[])[];
  /** Секретная ветка: [найденные ключи, вставленные, флаги: 1 врата открыты, 2 осмотрены, 4 хранитель побеждён, 8 сундук вскрыт]. Нет в старых сохранениях. */
  sx?: readonly number[];
  /** Главы, награду за которые игрок получил в этом королевстве. */
  rewarded?: readonly number[];
  /** Где стоят овечки королевства: [x, y, скин, это я 0|1] (игровые координаты). */
  people?: readonly (readonly [number, number, number, number])[];
  /** Корабли на карте: [наш (0 нет, 1 в родных водах, 2 у Королевства кроликов), трофейный 0|1]. */
  ships?: readonly [number, number];
}

/** Живые цели текущей главы (внутри игры), по порядку CHAPTERS[cur-1].goals. */
export type LiveGoals = readonly { have: number; need: number; done: boolean }[] | null | undefined;

/** Факты, подтверждённые пройденными главами (по конфигурации игры). */
export interface Confirmed {
  /** id площадки -> минимальный подтверждённый уровень (1 = построено). */
  sites: Map<number, number>;
  beasts: number;
  fort: number;
}

export function confirmedBy(cur: number, live?: LiveGoals): Confirmed {
  const c = normChapter(cur, 1000);
  const out: Confirmed = { sites: new Map(), beasts: 0, fort: 0 };
  const apply = (g: GoalDef) => {
    if (g.kind === "build") out.sites.set(g.site, Math.max(out.sites.get(g.site) ?? 0, 1));
    else if (g.kind === "level") out.sites.set(g.site, Math.max(out.sites.get(g.site) ?? 0, 1, g.level));
    else if (g.kind === "beast") out.beasts |= 1 << g.id;
    else if (g.kind === "fort") out.fort |= g.bit;
  };
  for (const ch of CHAPTERS) {
    if (ch.id < c) ch.goals.forEach(apply);
    else if (ch.id === c && live) ch.goals.forEach((g, i) => live[i]?.done && apply(g));
  }
  return out;
}

/** Состояния зон шахты и храма по конфигурации: пройденная глава значит, что зона исследована. */
function zonesFor(cur: number, snap?: CampaignSnapshot) {
  return INTERIORS.map((def, i) => {
    if (def.needs !== "gateOpen" && cur > def.chapter) return [...fullMasks(def)];
    const z = snap?.zn?.[i];
    return z && z.length >= 2 ? [z[0], z[1]] : [1, 0];
  });
}

/** Строка `hn` (курочки) по конфигурации: пройденная глава 28 значит, что всё доставлено, починено, оборона отбита, договор заключён. */
function hensFor(cur: number, snap?: CampaignSnapshot, solo = false): number[] | undefined {
  if (cur > HEN.chapter) {
    const need = HEN_RES.map((r) => (solo ? Math.ceil(HEN.need[r] * 0.6) : HEN.need[r]));
    return [...need, (1 << HEN.repairs.length) - 1, HEN.defense.waves.length, 3, 1, 0, HEN.defense.waves.length];
  }
  return snap?.hn ? [...snap.hn] : undefined;
}

/** Строка `an` (древний остров): пройденная глава 29 значит, что всё найдено, решено и ворота храма открыты. */
function ancientFor(cur: number, snap?: CampaignSnapshot): number[] | undefined {
  if (cur > ANCIENT.chapter) return [7, ANCIENT_RUBBLE_MASK, ANCIENT_GEARS_MASK, ANCIENT_GEARS_MASK, ...ANCIENT.discs.solution, ANCIENT.plates.order.length, ANCIENT_POINTS_MASK, 3, 0, 0];
  return snap?.an ? [...snap.an] : undefined;
}

export interface WorldInput {
  /** Показываемая глава (1..CAMPAIGN_DONE). */
  cur: number;
  seed: number;
  snapshot?: CampaignSnapshot | null;
  live?: LiveGoals;
  solo?: boolean;
}

/** Каким построено здание на карте: уровень (>=1) или 0 - не построено. */
export function siteLevels(input: Pick<WorldInput, "cur" | "snapshot" | "live">): number[] {
  const conf = confirmedBy(input.cur, input.live);
  const real = new Map<number, number>();
  for (const [id, level] of input.snapshot?.sites ?? []) real.set(id, Math.max(1, level));
  return SITES.map((s) => Math.max(real.get(s.id) ?? 0, conf.sites.get(s.id) ?? 0));
}

export function buildWelcome(input: WorldInput): WelcomeMsg {
  const cur = normChapter(input.cur, 1000);
  const snap = input.snapshot ?? undefined;
  const conf = confirmedBy(cur, input.live);
  const levels = siteLevels(input);
  return {
    v: 1,
    seed: input.seed,
    world: 1600,
    tickHz: 10,
    you: 0,
    chapter: cur,
    cap: 4,
    speed: 120,
    code: "MAP000",
    mode: input.solo ? "solo" : "coop",
    players: [{ i: 0, name: "", skin: 0, online: false }],
    snap: [],
    wolves: [],
    nodes: [],
    sites: SITES.map((s, i) => ({ id: s.id, have: {}, built: levels[i] > 0, level: Math.max(1, levels[i]) })),
    // жители только из сохранения: у состояния «взрослые по правилам домов» (очень старые сохранения) их не выдумываем
    residents: (snap?.res ?? []).map((r) => [r[0], r[1], r[2], r[3] ?? 0, r[1] ? 2 : 4, 0, 0, 0, 80, 80, 0, 0, 0, 0]),
    beasts: (snap?.beasts ?? 0) | conf.beasts,
    fort: (snap?.fort ?? 0) | conf.fort,
    foxCleared: snap?.fox ?? 0,
    zn: zonesFor(cur, snap ?? undefined),
    sx: snap?.sx ? [...snap.sx] : undefined,
    hn: hensFor(cur, snap ?? undefined, !!input.solo),
    an: ancientFor(cur, snap ?? undefined),
    mo: cur > 27 ? 1 : 0,
    // полдень: окна не светятся, жители бродят
    clock: (12 / 24) * CLOCK.dayMs,
  } as unknown as WelcomeMsg;
}

/** Мир игры для рисования карты. */
export function createMapWorld(input: WorldInput): KingdomWorld {
  return new KingdomWorld(buildWelcome(input), 0);
}

/** Где сейчас стоят овечки живого мира: своя и напарника. */
export function peopleOfWorld(w: KingdomWorld): [number, number, number, number][] {
  return w.players.flatMap((p) => (p ? [[p.x, p.y, p.skin, p.slot === w.you ? 1 : 0] as [number, number, number, number]] : []));
}

/** Сводка из живого мира игры (карта открыта внутри игры): настоящие здания, жители, противники и награды. */
/** Стоянка купленного корабля у норы (как `PIRATES.escape` на сервере) и радиус, в котором он считается стоящим там. */
const PARKING = { x: -300, y: 4700, r: 400 };

/** Где сейчас корабли королевства: то же правило, что в серверной сводке для лобби. */
export function shipsOfWorld(w: KingdomWorld): readonly [number, number] {
  if (w.ship.launch !== 2) return [0, 0];
  const far = !!w.cafe?.bought && Math.hypot(w.navNow.x - PARKING.x, w.navNow.y - PARKING.y) <= PARKING.r;
  return [w.shipLost ? 0 : far ? 2 : 1, w.trophy ? 1 : 0];
}

export function snapshotOfWorld(w: KingdomWorld): CampaignSnapshot {
  return {
    seed: w.seed,
    sites: w.sites.flatMap((s, i) => (s.built ? [[i, Math.max(1, s.level)] as const] : [])),
    res: w.residents.map((r) => [r.id, r.kid ? 1 : 0, r.home, r.st] as const),
    beasts: w.beasts,
    fort: w.fort,
    sx: [w.secret.k, w.secret.i, w.secret.f],
    rewarded: [...w.claimed],
    people: peopleOfWorld(w),
    ships: shipsOfWorld(w),
  };
}
