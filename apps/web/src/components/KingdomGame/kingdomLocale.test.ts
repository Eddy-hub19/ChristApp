import { describe, expect, it } from "vitest";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
import { TRADE_GOODS } from "./kingdomTrade";
import { BLOCK2_CHAPTERS } from "./campaign/block2";
import { ANCIENT, CAMPAIGN_DONE, CHAPTERS, DIALOGS, HEN, HEN_RES, INTERIORS, SITES, STORE_BUILT, STORE_RES, TERRITORIES, TOOL_KEYS, type GoalDef } from "./kingdomMap";

const LOCALES = { ru, ua, en } as const;

function has(root: unknown, key: string): boolean {
  let d: unknown = root;
  for (const p of key.split(".")) {
    if (typeof d !== "object" || d === null || !(p in d)) return false;
    d = (d as Record<string, unknown>)[p];
  }
  return typeof d === "string";
}

const goalKey = (g: GoalDef) => (g.kind === "ms" ? `ms${g.id}` : g.kind === "templeStage" ? `templeStage${g.section}` : g.kind === "gather" ? `gather${g.res}` : g.kind === "stat" ? `stat_${g.key}` : g.kind === "beast" ? `beast${g.id}` : g.kind === "fort" ? `fort${g.bit}` : g.kind === "have" ? `have_${g.res}` : g.kind === "deliver" ? `deliver${g.res}` : g.kind === "clue" && g.id >= 20 ? `clue${g.id}` : g.kind === "depot" ? `depot${g.code}` : g.kind === "ship" ? `ship${g.stage}` : g.kind === "hold" ? `hold${g.code}` : g.kind);
/** Подсказка постройки со склада (ратуша) отдельная (зеркало hintKey в KingdomGame.tsx). */
const hintKey = (g: GoalDef) => (g.kind === "build" && STORE_BUILT.includes(SITES[g.site].type) ? `build_${SITES[g.site].type}` : goalKey(g));

/** Ключи, которые игрок видит в HUD, на карте и в панелях: ни один не должен остаться техническим идентификатором. */
/** Тексты королевства курочек (глава 28): панель короля, HUD, тосты, ратуша, сюжет. */
const HEN_KEYS: string[] = [
  "done.story28", "story.clue21", "townhall.lockedPact", "townhall.lockedTrade", "townhall.hen.title", "townhall.hen.trust", "townhall.hen.agreement", "townhall.hen.signed", "townhall.hen.unsigned", "townhall.hen.history", "townhall.hen.historyEmpty",
  ...["met", "defended", "pact", "legend", ...HEN_RES.map((r) => `delivered_${r}`), ...HEN.repairs.map((o) => `fixed_${o.id}`)].map((k) => `townhall.hen.event.${k}`),
  ...["henGave", "henFixStart", "henFixed", "henFixFailed", "henDefensePrep", "henDefenseWave", "henDefenseDone", "henDefenseReset", "henPact"].map((k) => `toast.${k}`),
  ...["title", "help", "deliveries", "delivered", "confirm", "yes", "cancel", "all", "give", "stock", "repairs", "fixed", "fixing", "fix", "goNear", "defense", "defense_done", "defense_wave", "defense_prep", "defense_ready", "defense_locked", "defenseStart", "pactYes", "pactNo", "open", "fixBtn", "banner"].map((k) => `hen.${k}`),
  ...HEN_RES.map((r) => `hen.res.${r}`),
  ...HEN.repairs.map((o) => `hen.repair.${o.id}`),
  /** Международная торговля, дипломатия (оборот, статус), ошибки и тосты. */
  ...["title", "balance", "refresh", "refreshHint", "rareHint", "sellHint", "empty", "stock", "intake", "max", "buy", "sell", "confirmBuy", "confirmSell", "yes", "cancel", "soldOut", "intakeFull", "noGoods", "noGold", "noRoom", "footer"].map((k) => `trade.${k}`),
  ...["buy", "sell", "rare"].map((k) => `trade.tab.${k}`),
  ...["bad", "far", "poor", "cap", "stock", "locked"].map((k) => `trade.err.${k}`),
  ...TRADE_GOODS.filter((g) => g.rare).map((g) => `trade.hint.${g.code}`),
  ...TRADE_GOODS.map((g) => `res.${g.code}`),
  "use.stock", "toast.tradeBuy", "toast.tradeSell", "townhall.hen.turnover", "townhall.hen.partner", "townhall.hen.event.trade",
  ...[0, 1, 2, 3].map((n) => `townhall.hen.status.${n}`),
];

/** Древний остров (глава 29): надписи, действия, тосты, ошибки, сюжет. */
const ANCIENT_KEYS: string[] = [
  "done.story29", "story.clue22", "use.tool",
  ...["clearStart", "cleared", "clearFail", "gear", "placed", "mechanism", "discs", "plateBad", "plates", "tablet", "decipher", "open", "guardsWake", "guardsReset", "guardsDown"].map((k) => `toast.ancient_${k}`),
  ...["clear", "gear", "place", "turn", "decipher", "open", "read"].map((k) => `ancient.act.${k}`),
  "ancient.guards",
  ...[0, 1, 2].map((n) => `ancient.tablet.${n}`),
  ...ANCIENT.points.flatMap((p) => [`ancient.point.${p.id}.title`, `ancient.point.${p.id}.text`]),
  ...["far", "bad", "locked", "none", "clear.tool", "clear.held", "clear.far", "clear.none", "gear.far", "gear.none", "place.locked", "place.none", "place.far", "turn.none", "turn.far", "decipher.locked", "decipher.none", "decipher.far", "open.locked", "open.none", "open.far"].map((k) => `ancient.err.${k}`),
];

function visibleKeys(): string[] {
  const keys: string[] = [];
  for (const s of SITES) keys.push(`buildings.${s.type}`);
  CHAPTERS.forEach((c, i) => {
    keys.push(`chapters.list.${i + 1}.title`);
    for (const g of c.goals) {
      keys.push(`goal.${goalKey(g)}`, `hint.${hintKey(g)}`);
      if (g.kind === "tool") keys.push(`tool.${TOOL_KEYS[g.tool]}`);
    }
  });
  // блок 2 (глава 10): подписи глав, заданий и панели экспедиции
  for (const c of BLOCK2_CHAPTERS) {
    keys.push(`chapters.list.${c.id}.title`, `chapters.list.${c.id}.goal`);
    for (const g of c.goals) keys.push(`goal.${goalKey(g)}`, `hint.${hintKey(g)}`);
  }
  keys.push("chapters.arcs.10.title", "chapters.arcs.10.desc", "chapters.arcs.10_1.title", "chapters.arcs.10_1.desc", "expedition.title", "expedition.chart", "expedition.chartLocked", ...["found", "study", "ship", "chart", "sail"].map((k) => `expedition.stages.${k}`), ...["none", "give", "study", "wait", "mark", "site", "plan", "done"].map((k) => `expedition.step.${k}`), ...["give", "study", "mark", "site", "plan"].map((k) => `expedition.act.${k}`), ...[0, 1, 2].flatMap((i) => [`expedition.mention.${i}`, `expedition.dest.${i}.name`, `expedition.dest.${i}.note`, `expedition.dest.${i}.way`]));
  for (const t of TERRITORIES) if (t.id > 0) keys.push(`territories.${t.id}`);
  for (const d of DIALOGS) {
    keys.push(`dialogs.${d.key}.name`);
    for (let i = 1; i <= d.lines; i++) keys.push(`dialogs.${d.key}.${i}`);
  }
  for (const k of ["storyDialog.title", "storyDialog.next", "storyDialog.done", "done.story26", "done.story27", "story.clue20", "toast.beastWake2", "toast.beastDown2", "toast.beastPhaseCave", "toast.zoneEnter", "toast.zoneExit", "toast.sectionOpen", "toast.mineOpened", "hud.boss.cave", "hud.zone.enter", "hud.zone.exit", "hud.zone.inspect", ...INTERIORS[0].points.map((p) => `interior.mine.point${p.id}`), ...INTERIORS[0].sections.map((s) => `interior.mine.section${s.id}`), "townhall.build", "townhall.locked", "townhall.tab.overview", "townhall.tab.treasury", "townhall.tab.diplomacy", "townhall.tab.trade"]) keys.push(k);
  keys.push(...HEN_KEYS, ...ANCIENT_KEYS,
    ...["craft", "owned", "on", "off"].map(k => `torch.${k}`),
    ...["build", "rotate", "place", "placeCost", "cancel", "stand", "sit", "move", "remove", "errors.closed", "errors.held", "errors.far"].map(k => `bench.${k}`),
    ...["ring", "cooldown", "notification"].map(k => `bell.${k}`),
    ...["1", "2", "3", "flashes"].map(k => `weather.${k}`));
  for (const r of STORE_RES) keys.push(`res.${r.code}`);
  // бухта (глава 10): панели верфи, склада и причала, профессия корабела
  keys.push("panel.pp_job9", ...["bigpier", "shipyard", "shipstore"].flatMap((b) => ["buildInfo", "build", "buildReady", "buildNeed"].map((k) => `bay.${b}.${k}`)), "bay.pier.info", "bay.pier.ship", "bay.pier.moored", "bay.pier.slip",
    ...["hint", "recipe", "qty", "make", "lack", "full", "time", "queue", "queueEmpty", "working", "ready", "readyEmpty", "take", "crew", "keep"].map((k) => `bay.yard.${k}`),
    ...[0, 1, 2, 3].flatMap((i) => [`bay.yard.rec.${i}`, `bay.yard.in.${i}`]),
    ...["title", "stage", "start", "need", "lack", "working", "wait", "nocrew", "done", "launch", "launching", "afloat", "free"].map((k) => `bay.ship.${k}`),
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `bay.ship.stages.${i}`),
    ...["hint", "put", "putOne", "stock", "empty", "cap", "take", "bag"].map((k) => `bay.depot.${k}`));
  for (const k of TOOL_KEYS) keys.push(`tool.${k}`);
  // сюжетные зоны блоков 3+: сообщение при входе (KingdomGame: toast.<key>Enter)
  for (const d of INTERIORS) if (d.id >= 4) keys.push(`toast.${d.key}Enter`);
  for (const d of INTERIORS) {
    for (const p of d.points) keys.push(`interior.${d.key}.point${p.id}`);
    for (const s of d.sections) keys.push(`interior.${d.key}.section${s.id}`);
  }
  keys.push("hud.zone.templeEnter", "hud.zone.ward", "hud.zone.crown", "hud.zone.armor", "hud.boss.guardian", "hud.boss.barrier",
    "toast.beastWake3", "toast.beastDown3", "toast.guardianPhase2", "toast.guardianPhase3", "done.artifacts", "done.campaignLoot", "done.toBeContinued", "done.overflow");
  return keys;
}

describe("локализация Королевства: нет технических ключей", () => {
  for (const [name, msgs] of Object.entries(LOCALES)) {
    it(`${name}: все видимые ключи переведены`, () => {
      const root = (msgs as { kingdom: unknown }).kingdom;
      const missing = [...new Set(visibleKeys())].filter((k) => !has(root, k));
      expect(missing).toEqual([]);
    });
  }

  it("кампания: финальные ключи есть во всех языках", () => {
    for (const msgs of Object.values(LOCALES)) {
      const root = (msgs as { kingdom: unknown }).kingdom;
      for (const k of ["allDone", "done.campaignTitle", "lobby.campaignDone", "lobby.chaptersAll", "done.allChapters"]) expect(has(root, k), k).toBe(true);
    }
    expect(CAMPAIGN_DONE).toBe(CHAPTERS.length + 1);
  });
});
