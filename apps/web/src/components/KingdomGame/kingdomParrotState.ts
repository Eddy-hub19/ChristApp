/** Снимок состояния для подсказок попугая. */
import { CHAPTERS, ISO_X, ISO_Y, SITES, siteCost, type GoalDef } from "./kingdomMap";
import { BERTH } from "./kingdomNav";
import type { ParrotState } from "./kingdomParrotHints";
import type { KingdomWorld } from "./kingdomWorld";

const WOLF_NEAR = 260;
const FAR_SITE = 400;

/** Сторона экрана, в которой лежит цель. */
function screenDir(dx: number, dy: number): "n" | "e" | "s" | "w" {
  const sx = (dx - dy) * ISO_X;
  const sy = (dx + dy) * ISO_Y;
  return Math.abs(sx) >= Math.abs(sy) ? (sx > 0 ? "e" : "w") : sy > 0 ? "s" : "n";
}

export function parrotState(w: KingdomWorld, label: (g: GoalDef) => string, resName: (code: string) => string): ParrotState {
  const me = w.me;
  const ship = w.shipControls();
  const def = CHAPTERS[w.chapter - 1];
  let goal: ParrotState["goal"] = null;
  for (const [index, g] of (def?.goals ?? []).entries()) {
    const p = w.goalProgress(g);
    if (p.done) continue;
    let lack: [string, number][] = [];
    let dir: "n" | "e" | "s" | "w" | null = null;
    if (g.kind === "build" || g.kind === "level") {
      const site = SITES[g.site];
      if (me && w.myZone < 0 && Math.hypot(site.x - me.x, site.y - me.y) > FAR_SITE) dir = screenDir(site.x - me.x, site.y - me.y);
    }
    if (g.kind === "build") {
      const have = w.sites[g.site]?.have ?? {};
      lack = siteCost(SITES[g.site], w.solo)
        .map(([code, n]): [string, number] => [code, n - (have[code] ?? 0)])
        .filter(([, n]) => n > 0);
    }
    const missing = lack.map(([code, n]) => `${resName(code)} - ${n}`).join(", ");
    goal = { label: label(g), have: p.have, need: p.need, missing, dir, index, lack };
    break;
  }
  return {
    wolvesNear: !!me && [...w.wolves.values()].some((v) => v.hp > 0 && Math.hypot(v.x - me.x, v.y - me.y) < WOLF_NEAR),
    hp: me?.hp ?? 10,
    helming: !!ship?.helming,
    anchorDown: !!ship?.anchor,
    sailUp: !!ship?.sail,
    bagFull: w.carried >= w.cap,
    inBoat: !!me && me.boat > 0,
    ship: ship ? { dist: Math.hypot(w.navNow.x - BERTH.x, w.navNow.y - BERTH.y), moored: ship.moored, docking: ship.docking, phase: ship.phase, sailUp: ship.sail, rowing: ship.rowing } : null,
    goal,
  };
}
