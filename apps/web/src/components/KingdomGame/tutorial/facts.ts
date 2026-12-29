/** Снимок фактов из мира клиента. Только чтение: обучение ничего не меняет в игре. */
import { nodeActive } from "../kingdomMap";
import type { KingdomWorld } from "../kingdomWorld";
import type { Facts, Target } from "./types";

export interface UiFacts {
  panel: number | null;
  bagOpen: boolean;
  shopOpen: boolean;
  mapOpen: boolean;
  chatOpen: boolean;
  helpOpen: boolean;
  expeditionOpen: boolean;
  touch: boolean;
}

export function factsOf(w: KingdomWorld, ui: UiFacts): Facts | null {
  const me = w.me;
  if (!me) return null;
  const bag: Record<string, number> = {};
  for (const c of me.carry) bag[c] = (bag[c] ?? 0) + 1;
  const built = new Set<number>();
  const levels: Record<number, number> = {};
  w.sites.forEach((s, id) => {
    if (s.built) {
      built.add(id);
      levels[id] = s.level;
    }
  });
  const lacks: Record<number, string[]> = {};
  for (const id of [0, 1]) lacks[id] = w.costOf(id).filter(([c, n]) => (w.sites[id]?.have[c] ?? 0) + (bag[c] ?? 0) < n).map(([c]) => c);
  const partner = w.players.find((p) => p && p.slot !== w.you);
  const health = w.health();
  const ship = w.shipControls();
  const chest = w.chestActions();
  const wolves = [...w.wolves.values()];
  return {
    chapter: w.chapter,
    coop: w.mode === "coop",
    partner: !!partner?.online,
    ...ui,
    x: me.x,
    y: me.y,
    hp: me.hp,
    bag,
    carried: w.carried,
    cap: w.cap,
    stored: w.stored,
    built,
    lacks,
    levels,
    armed: me.armed,
    swingAt: me.swingAt,
    weapon: me.weapon,
    guard: me.guard,
    hasGear: me.hasBow || me.hasShield,
    wings: w.vip && me.wings,
    flying: me.flying,
    parrot: !!me.parrot,
    hasBell: !!me.hasBell,
    bellCd: w.bells[w.you]?.cdAt ?? 0,
    emoteAt: w.emotes.get(w.you)?.until ?? 0,
    chatMine: w.chat.filter((m) => m.slot === w.you).length,
    chestNear: chest.pick,
    chestCarried: chest.carried.length,
    inBoat: me.boat > 0,
    boatBuilt: w.boat.built,
    rod: w.rod,
    stats: { ...w.stats },
    tools: w.tools.reduce((n, v) => n + v, 0),
    camps: w.camps.length,
    campCanBuild: w.chapter >= 2 && me.hp > 0 && !me.boat && w.campBuildState() === "ok",
    residents: w.residents.length,
    taken: health.taken,
    guards: health.guards,
    wolves: wolves.length,
    wolfKinds: new Set(wolves.map((x) => x.kind)),
    boss: (!!w.beast && !w.beast.dyingAt) || wolves.some((x) => x.boss || x.kind === "alpha"),
    siege: w.siege.wave > 0 && w.siege.left > 0,
    zone: w.myZone,
    gateNear: w.nearGate(),
    ancient: w.ancientActions().length > 0,
    clues: w.clues,
    helmNear: !!ship?.nearHelm,
    helming: !!ship?.helming,
    sail: !!ship?.sail,
    anchor: !!ship?.anchor,
    moored: !!ship?.moored,
    docking: !!ship?.docking,
    gangway: !!ship?.gwDown,
    canDock: !!ship?.canDock,
    voyageFix: !!w.voyageControls()?.fix,
    shipLaunched: w.ship.launch === 2,
    storm: !!w.storm,
  };
}

export type Point = { x: number; y: number };

/** Мировая точка цели шага; кнопки интерфейса (`ui`) подсвечиваются отдельно, поверх DOM. */
export function targetPoint(w: KingdomWorld, t: Target | undefined, sites: readonly Point[]): Point | null {
  const me = w.me;
  if (!me || !t) return null;
  if (t.kind === "site") return sites[t.site] ?? null;
  if (t.kind === "node") {
    let best: Point | null = null;
    let bd = Infinity;
    w.map.nodes.forEach((n, i) => {
      if (n.kind !== t.node || !nodeActive(n, w.chapter) || w.res[i] <= 0) return;
      const d = Math.hypot(n.x - me.x, n.y - me.y);
      if (d < bd) {
        bd = d;
        best = n;
      }
    });
    return best;
  }
  if (t.kind === "partner") {
    const p = w.players.find((q) => q && q.slot !== w.you && q.online);
    return p ? { x: p.x, y: p.y } : null;
  }
  if (t.kind === "wolf") {
    const wolf = w.wolves.values().next().value;
    return wolf ? { x: wolf.x, y: wolf.y } : null;
  }
  if (t.kind === "helm") return w.ship.launch === 2 ? { x: w.navNow.x, y: w.navNow.y } : null;
  if (t.kind === "boat") return w.boat.built ? { x: w.boat.x, y: w.boat.y } : null;
  return null;
}
