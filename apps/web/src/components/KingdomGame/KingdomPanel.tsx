"use client";

import KingdomHelper from "./KingdomHelperPanel";
import { FORGE_SITE } from "./kingdomHelper";
import CostChips from "./KingdomCost";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import {
  STORE_CATEGORIES,
  categoryOf,
  siteMaxLevel,
  ADVANCED_CHAPTER,
  BAG_BONUS,
  NECKBELL,
  ARMOR,
  toolMaxLevel,
  REST_COOLDOWN_MS,
  SITES,
  TOOL_KEYS,
  toolCost,
  towerRange,
  upgradeCost,
  storeResOf,
  CHAPTERS,
  MARKET,
  MARKET_CODES,
  POP,
  JOBS,
  NEEDS,
  WELL,
  WELL_SITE,
  jobSlots,
  FRUIT_HEAL,
  GUARD_COST,
  GUARD_MAX,
  RES_CURSED,
  RES_FOX,
  RES_TAKEN,
  RES_WOUNDED,
  marketGet,
  BOAT,
  BOATS_MAX,
  BOAT_BERTHS,
  BOW,
  CAMP,
  POT_CODE,
  SHIELD,
  ARROW_CODE,
  ARMORY,
  APOTHECARY,
  SMELTER,
  YARD,
  YARD_RECIPES,
  SHIP_CODES,
  SHIP_NEEDS,
  SHIP_STAGES,
  DINGHY,
  GOLD,
  HERB,
  MEDICINES,
  CART,
  CHEST,
  ROD,
  GARDEN,
  GARDEN_MAX_LEVEL,
  gardenBedsOf,
  RES_WAIT,
  scaled,
  STORE_BUILT,
  type StoreCategory,
  type StoreCode,
} from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import KingdomTownhall from "./KingdomTownhall";
import KingdomStash, { CartUpgradeBox, type StashApi } from "./KingdomStash";
import { chestCraftState } from "./kingdomStashLogic";
import { MOOD_EMOJI, WOOL_COLORS, WOOL_NAMES, moodOf, residentColor, residentName } from "./kingdomPeople";
import { arcBig, arcOf, subLabel } from "./campaign/campaignArcs";
import { DIVE_GEAR } from "./kingdomDive";
import { PIRATES } from "./kingdomRaiders";
import styles from "./KingdomPanel.module.scss";

export const RES_EMOJI: Record<string, string> = { w: "🪵", s: "🪨", f: "🌾", i: "⛏️", a: "🍎", p: "🍐", b: "🫐", h: "🌾", r: "🍞", c: "💎", q: "💧", k: "🐟", o: "🐠", g: "🌟", u: "🍄", e: "🌱", v: "🥕", t: "🥔", d: "🍅", l: "🧶", n: "🏹", j: "🍢", m: "🥘", x: "🍲", z: "🫕", H: "🌿", Y: "🩹", D: "🧪", K: "🧰", G: "🪙", B: "🥇", P: "📐", F: "🔩", R: "🪢", S: "⛵", W: "🐺" };
const TOOL_EMOJI = ["⚔️", "🪓", "⛏️", "🎒"];
/** Значение характеристики инструмента на уровне `lvl` (меч: урон, топор/кирка: % ускорения, рюкзак: + к вместимости). */
const toolStat = (tool: number, lvl: number) => (tool === 0 ? 1 + lvl : tool === 3 ? 4 * lvl : 12 * lvl);

interface Props {
  onHelper?: (order: string, amount: number) => void;
  /** Надеть/снять шейный колокольчик. */
  onNeckBell?: (on: boolean) => void;
  world: KingdomWorld;
  site: number;
  onUse: (site: number, op: string, a?: string | number, b?: string | number) => void;
  /** Телега и сундуки (общая панель хранилища). */
  stash: StashApi;
  /** Сделка с курочками за слитки (вкладка «Торговля» ратуши). */
  onTrade?: (op: "buy" | "sell", id: number, qty: number) => void;
  onClose: () => void;
}

/** Мелкая контекстная панель здания (без интерьеров): склад, отдых в доме, кузница, улучшение. Состояние читаем из мира 4 раза в секунду. */
export default function KingdomPanel({ world, site, onUse, stash, onTrade, onClose, onNeckBell, onHelper }: Props) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const [nowMs, setNowMs] = useState(0);
  const [, setCrop] = useState(1);
  const [give, setGive] = useState("w");
  const [get, setGet] = useState("s");
  const [lots, setLots] = useState(1);
  const [arrowsN, setArrowsN] = useState(5);
  const [apoQty, setApoQty] = useState(1);
  const [smeltQty, setSmeltQty] = useState(1);
  const [yardQty, setYardQty] = useState(1);
  const [cureFor, setCureFor] = useState<number | null>(null);
  const [cureCode, setCureCode] = useState("");
  const [cat, setCat] = useState<StoreCategory>("build");
  const [cartBox, setCartBox] = useState(true);
  useEffect(() => {
    const id = setInterval(() => setNowMs(performance.now()), 250);
    return () => clearInterval(id);
  }, []);
  const def = SITES[site];
  const st = world.sites[site];
  if (!def || !st) return null;
  const bag = (c: string) => world.carriedOf(c) ?? 0;
  const kept = (c: string) => world.reachStore()[c] ?? 0;
  const funds = world.funds();
  // Великая ратуша: у площадки - оплата со склада, после постройки - вкладки (обзор, казна, дипломатия, торговля)
  if (def.type === "townhall") return st.built || (STORE_BUILT.includes(def.type) && def.chapter <= world.chapter) ? <KingdomTownhall world={world} site={site} onUse={onUse} onTrade={onTrade} emoji={RES_EMOJI} onClose={onClose} /> : null;
  // плавильня и здания бухты: у площадки - оплата со склада одним действием
  const bayType = def.type === "bigpier" || def.type === "shipyard" || def.type === "shipstore";
  if (!st.built) {
    if (def.chapter > world.chapter) return null;
    const costs = world.remainingCost(site);
    const ok = world.canPayStoreBuild(site);
    const k = bayType ? `bay.${def.type}` : def.type === "smelter" ? "smelter" : "finish";
    return (
      <div className={`${styles.panel} ${styles.panelWide}`} role="dialog" aria-label={t(`buildings.${def.type}`)} onPointerDown={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <b>{t(`buildings.${def.type}`)}</b>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            <X size={16} />
          </button>
        </div>
        <p className={styles.line}>{t(`${k}.buildInfo`)}</p>
        <CostChips costs={costs} emoji={RES_EMOJI} bag={bag} store={kept} name={(c) => t(`res.${c}`)} />
        <button type="button" className={styles.primary} disabled={!ok} onClick={() => onUse(site, "H")}>
          {t(`${k}.build`)}
        </button>
        <small className={styles.dim}>{ok ? t(`${k}.buildReady`) : t(`${k}.buildNeed`)}</small>
      </div>
    );
  }
  if (!st.built) return null;
  const solo = world.solo;
  const name = t(`buildings.${def.type}`);
  // у огорода своё улучшение внутри панели (уровень, грядки, цена), общий блок ему не нужен
  const canUpgrade = world.chapter > def.chapter && st.level < siteMaxLevel(def.type, world.chapter) && def.type !== "market" && def.type !== "garden";

  const costRow = (costs: [string, number][]) => <CostChips costs={costs} emoji={RES_EMOJI} bag={bag} store={kept} />;
  // верфь берёт сырьё только со склада: бригада работает там
  const stockRow = (costs: [string, number][]) => <CostChips costs={costs} emoji={RES_EMOJI} bag={() => 0} store={(c) => world.store[c as StoreCode] ?? 0} />;

  const storage = () => {
    const list = storeResOf(world.chapter);
    const free = Math.max(0, world.cap - world.carried);
    const counts = new Map<StoreCategory, number>();
    for (const { code } of list) counts.set(categoryOf(code), (counts.get(categoryOf(code)) ?? 0) + (world.store[code] ?? 0));
    const shown = list.filter(({ code }) => categoryOf(code) === cat);
    return (
      <>
        <div className={styles.meter} aria-label={t("panel.capacity")}>
          <span style={{ width: `${Math.min(100, (100 * world.stored) / Math.max(1, world.storeCap))}%` }} />
          <b>
            {world.stored}/{world.storeCap}
          </b>
        </div>
        <button type="button" data-tut="deposit" className={styles.primary} disabled={world.carried === 0} onClick={() => onUse(site, "D")}>
          {t("panel.depositAll")} ({world.carried})
        </button>
        {world.cart && world.cartAtStore() ? (
          <>
            <button type="button" className={styles.small} aria-expanded={cartBox} onClick={() => setCartBox((v) => !v)}>
              🛒 {t("cart.title")} · {world.cart.cargo.length}/{world.cartCap()}
            </button>
            {cartBox ? <KingdomStash world={world} kind="cart" api={stash} emoji={RES_EMOJI} onClose={() => setCartBox(false)} embedded /> : null}
          </>
        ) : null}
        <div className={styles.tabs} role="tablist">
          {STORE_CATEGORIES.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={cat === k} className={`${styles.tab} ${cat === k ? styles.tabOn : ""}`} onClick={() => setCat(k)}>
              {t(`storeCat.${k}`)}
              {(counts.get(k) ?? 0) > 0 ? <i>{counts.get(k)}</i> : null}
            </button>
          ))}
        </div>
        {shown.length === 0 ? <p className={styles.empty}>{t("storeCat.empty")}</p> : null}
        <ul className={`${styles.rows} ${styles.rowsGrid}`}>
          {shown.map(({ code }) => {
            const have = world.store[code] ?? 0;
            const arrow = code === ARROW_CODE;
            const me = world.me;
            const mine = arrow ? (me?.arrows ?? 0) : world.carriedOf(code);
            const canTake = arrow ? have >= 1 && !!me?.hasBow && (me?.arrows ?? 0) < BOW.quiverMax : have >= 1 && free >= 1;
            return (
              <li key={code} className={styles.row}>
                <span className={styles.rowName}>
                  {RES_EMOJI[code]} {t(`res.${code}`)}
                </span>
                <span className={styles.rowNum}>
                  <b>{have}</b>
                  <i>{mine > 0 ? `+${mine}` : ""}</i>
                </span>
                <span className={styles.rowBtns}>
                  <button type="button" disabled={mine === 0} onClick={() => onUse(site, "d", code)} aria-label={t("panel.deposit")}>
                    ⬆
                  </button>
                  {[1, 5, 25].map((n) => (
                    <button key={n} type="button" disabled={!canTake} onClick={() => onUse(site, "t", code, Math.min(n, have))}>
                      {n}
                    </button>
                  ))}
                  <button type="button" disabled={!canTake} onClick={() => onUse(site, "f", code)} aria-label={t("panel.fill")}>
                    {t("panel.max")}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  const house = () => {
    const left = Math.max(0, REST_COOLDOWN_MS - (nowMs - world.restAt));
    const hp = world.me?.hp ?? 10;
    const here = world.residentsOf(site);
    const kids = here.filter((r) => r.kid).length;
    const cap = POP.houseBase + st.level;
    return (
      <>
        <div className={styles.residents} aria-label={t("panel.residents", { n: here.length })}>
          {Array.from({ length: cap }, (_, i) => (
            <span key={i} className={`${styles.sheepSlot} ${i < here.length ? (here[i].kid ? styles.slotKid : styles.slotAdult) : styles.slotFree}`}>
              {i < here.length ? (here[i].st === RES_WOUNDED ? "🩹" : here[i].st === RES_TAKEN ? "⛓️" : here[i].st === RES_CURSED ? "🐺" : here[i].st === RES_FOX ? "🦊" : "🐑") : ""}
            </span>
          ))}
        </div>
        <p className={styles.line}>
          {t("panel.residents", { n: here.length })} · {t("panel.adults", { n: here.length - kids })} · {t("panel.kids", { n: kids })}
          {here.length >= cap ? ` · ${t("panel.houseFull")}` : ""}
        </p>
        <p className={styles.line}>{t("panel.population", { n: world.population, cap: world.popCap })}</p>
        {residentList(here)}
        {health()}
        {world.chapter >= 8 ? <small className={styles.dim}>{t("panel.popHint")}</small> : null}
        <button
          type="button"
          className={styles.primary}
          disabled={left > 0 || hp >= 10}
          onClick={() => {
            world.restAt = performance.now();
            onUse(site, "r");
          }}
        >
          {left > 0 ? t("panel.restWait", { s: Math.ceil(left / 1000) }) : hp >= 10 ? t("panel.restFull") : t("panel.rest")}
        </button>
      </>
    );
  };

  /** Жители этого дома: имя, цвет шерсти, возраст, здоровье, сытость, вода, настроение, профессия; покормить, напоить, назначить профессию. */
  const residentList = (here: ReturnType<typeof world.residentsOf>) => {
    if (here.length === 0) return null;
    const foodCodes = Object.keys(NEEDS.foodGain).concat(Object.keys(FRUIT_HEAL)).filter((c, i, a) => a.indexOf(c) === i);
    const hasFood = foodCodes.some((c) => (world.carriedOf(c) ?? 0) > 0 || (world.store[c] ?? 0) > 0);
    const hasWater = (world.carriedOf("q") ?? 0) > 0 || (world.store.q ?? 0) > 0 || !!world.sites[WELL_SITE]?.built;
    const used = (job: number) => world.residents.filter((x) => x.job === job).length;
    const jobSite = (job: number) => SITES.findIndex((d) => d.type === JOBS[job].building);
    const night = world.nightK > 0.6;
    return (
      <ul className={styles.folk}>
        {here.map((r) => {
          const hpMax = r.kid ? POP.hpKid : POP.hpAdult;
          const mood = moodOf(r, hpMax);
          const col = residentColor(r.id);
          const away = r.st !== 0 && r.st !== RES_WOUNDED;
          const fox = r.st === RES_FOX;
          return (
            <li key={r.id} className={styles.folkRow}>
              <div className={styles.folkHead}>
                <span className={styles.wool} style={{ background: WOOL_COLORS[col] }} aria-hidden="true" />
                <b>{residentName(r.id, locale)}</b>
                <span className={styles.dim}>
                  {t(`panel.pp_color_${WOOL_NAMES[col]}`)} · {r.kid ? t("panel.pp_kid") : t("panel.pp_adult")}
                </span>
                <span className={styles.mood} title={t("panel.pp_mood")}>
                  {fox ? `🦊 ${t("panel.pp_fox")}` : r.st >= RES_WAIT ? `💛 ${t("panel.pp_rescued")}` : `${MOOD_EMOJI[mood]} ${t(`panel.pp_m${mood[0].toUpperCase()}${mood.slice(1)}`)}`}
                </span>
              </div>
              <div className={styles.folkBars}>
                <span title={t("panel.pp_hp")}>
                  ❤ {r.hp}/{hpMax}
                </span>
                <span title={t("panel.pp_food")} className={r.food < NEEDS.low ? styles.costLack : undefined}>
                  🍞 {Math.round(r.food)}
                </span>
                <span title={t("panel.pp_wat")} className={r.water < NEEDS.low ? styles.costLack : undefined}>
                  💧 {Math.round(r.water)}
                </span>
              </div>
              {r.hp < hpMax && !away ? <p className={styles.dim}>🩹 {t("panel.pp_healHint")}</p> : null}
              {cureFor === r.id && r.hp < hpMax && !away ? cureBox(r.id, r.hp, hpMax) : null}
              <div className={styles.folkAct}>
                <button type="button" className={styles.small} disabled={!hasFood || away} onClick={() => onUse(site, "F", r.id)}>
                  {r.hp < hpMax ? `🩹 ${t("panel.pp_heal")}` : t("panel.pp_feed")}
                </button>
                <button type="button" className={styles.small} disabled={!hasWater || away} onClick={() => onUse(site, "W", r.id)}>
                  {t("panel.pp_water")}
                </button>
                {r.hp < hpMax && !away ? (
                  <button
                    type="button"
                    className={cureFor === r.id ? styles.primary : styles.small}
                    aria-expanded={cureFor === r.id}
                    onClick={() => {
                      setCureFor(cureFor === r.id ? null : r.id);
                      setCureCode("");
                    }}
                  >
                    💊 {t("panel.pp_cure")}
                  </button>
                ) : null}
                {!r.kid ? (
                  <select
                    className={styles.jobSel}
                    aria-label={t("panel.pp_job")}
                    value={r.job}
                    disabled={away}
                    onChange={(e) => onUse(site, "j", r.id, Number(e.target.value))}
                  >
                    <option value={0}>{t("panel.pp_jobNone")}</option>
                    {Object.keys(JOBS).map((k) => {
                      const job = Number(k);
                      const sid = jobSite(job);
                      const built = !!world.sites[sid]?.built;
                      const full = built && r.job !== job && used(job) >= jobSlots(world.sites[sid].level);
                      return (
                        <option key={job} value={job} disabled={!built || full}>
                          {t(`panel.pp_job${job}`)}
                          {!built ? " 🔒" : full ? " ✖" : ""}
                        </option>
                      );
                    })}
                  </select>
                ) : null}
              </div>
            </li>
          );
        })}
        {!hasFood ? <small className={styles.dim}>{t("panel.pp_noFood")}</small> : null}
        {night ? <small className={styles.dim}>{t("panel.pp_night")}</small> : null}
      </ul>
    );
  };

  /** Выбор лекарства для жителя дома: только то, что лежит на общем складе; после подтверждения сервер списывает его и лечит. */
  const cureBox = (id: number, hp: number, hpMax: number) => {
    const meds = MEDICINES.filter((m) => (world.store[m.code] ?? 0) > 0);
    if (meds.length === 0) return <p className={styles.cureNone}>{t("panel.pp_cureNone")}</p>;
    const chosen = meds.find((m) => m.code === cureCode);
    return (
      <div className={styles.cureBox} role="group" aria-label={t("panel.pp_cureChoose")}>
        <b>{t("panel.pp_cureChoose")}</b>
        <ul className={styles.cureList}>
          {meds.map((m) => (
            <li key={m.code}>
              <button type="button" className={cureCode === m.code ? styles.primary : styles.small} aria-pressed={cureCode === m.code} onClick={() => setCureCode(m.code)}>
                <span aria-hidden>{RES_EMOJI[m.code]}</span> {t(`res.${m.code}`)} · {t("panel.pp_cureGain", { n: Math.min(m.heal, hpMax - hp) })} · {t("panel.pp_cureStock", { n: world.store[m.code] ?? 0 })}
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.folkAct}>
          <button
            type="button"
            className={styles.primary}
            disabled={!chosen}
            onClick={() => {
              if (!chosen) return;
              onUse(site, "L", id, chosen.code);
              setCureFor(null);
              setCureCode("");
            }}
          >
            {t("panel.pp_cureConfirm")}
          </button>
          <button type="button" className={styles.small} onClick={() => setCureFor(null)}>
            {t("panel.pp_cureCancel")}
          </button>
        </div>
      </div>
    );
  };

  const garden = () => {
    const toolCost = (k: string) => Object.entries(GARDEN.tools[k]).map(([c, n]) => [c, scaled(n, solo)] as [string, number]);
    const afford = (cs: [string, number][]) => cs.every(([c, n]) => (funds[c] ?? 0) >= n);
    const fmt = (cs: [string, number][]) => cs.map(([c, n]) => `${n} ${RES_EMOJI[c]}`).join(" ");
    const seeds = world.carriedOf("e") ?? 0;
    const water = world.carriedOf("q") ?? 0;
    const tools: [string, number, string][] = [["hoe", 1, "⛏️"], ["can", 2, "🚿"], ["shears", 4, "✂️"]];
    const gardenLevel = st.level;
    const openBeds = gardenBedsOf(gardenLevel);
    const nextCost = gardenLevel < GARDEN_MAX_LEVEL ? (upgradeCost(def, gardenLevel + 1, solo) as [string, number][]) : [];
    const nextOk = nextCost.length > 0 && afford(nextCost);
    const stats = world.stats;
    return (
      <>
        <div className={styles.upgrade} data-testid="garden-upgrade">
          <span>{t("panel.gardenLevel", { n: gardenLevel, max: GARDEN_MAX_LEVEL, beds: openBeds })}</span>
          {gardenLevel < GARDEN_MAX_LEVEL ? (
            <>
              <span>{t("panel.gardenNext", { beds: gardenBedsOf(gardenLevel + 1) })}</span>
              {costRow(nextCost)}
              <button type="button" className={styles.small} disabled={!nextOk} onClick={() => onUse(site, "g", gardenLevel + 1)}>
                {t("panel.upgrade")}
              </button>
              <small>{t("panel.fromStorage")}</small>
            </>
          ) : (
            <b>{t("panel.gardenMax")}</b>
          )}
        </div>
        <p className={styles.line}>{t("farm.panelInfo")}</p>
        <div className={styles.gardenTools}>
          {tools.map(([k, bit, em]) =>
            world.gtools & bit ? (
              <span key={k} className={styles.gardenHave}>
                {em} {t(`panel.tool_${k}`)} ✓
              </span>
            ) : (
              <button key={k} type="button" className={styles.small} disabled={!afford(toolCost(k))} onClick={() => onUse(site, "M", k)}>
                {em} {t(`panel.tool_${k}`)} · {fmt(toolCost(k))}
              </button>
            ),
          )}
        </div>
        <p className={styles.line}>
          🌱 {seeds} · 💧 {water} · {t("farm.stats", { plant: stats.plant, water: stats.watered, harvest: stats.harvest, crops: stats.crops })}
        </p>
        <div className={styles.gardenCrops} role="group" aria-label={t("panel.gardenCrop")}>
          {(world.chapter >= HERB.unlockChapter ? [1, 2, 3, GARDEN.herbCrop] : [1, 2, 3]).map((c) => (
            <button key={c} type="button" className={world.farm.crop === c ? styles.primary : styles.small} aria-pressed={world.farm.crop === c} onClick={() => { world.farm.crop = c; setCrop(c); }}>
              {RES_EMOJI[GARDEN.crop[c]]} {t(`res.${GARDEN.crop[c]}`)}
            </button>
          ))}
          <button type="button" className={styles.small} onClick={() => onUse(site, "E")} title={t("panel.gardenSeedBoxHint")}>
            📦 {t("panel.gardenSeedBox")}
          </button>
        </div>
        <small className={styles.dim}>{t("farm.panelHint")}</small>
      </>
    );
  };

  const well = () => (
    <>
      <p className={styles.line}>{t("panel.pp_wellInfo", { n: WELL.fill })}</p>
      <p className={styles.line}>
        💧 {world.carriedOf("q") ?? 0}
      </p>
      <button type="button" className={styles.primary} onClick={() => onUse(site, "w")}>
        {t("panel.pp_wellDraw")}
      </button>
    </>
  );

  /** Сводка жителей по состояниям: показываем только непустые, чтобы в мирное время не шуметь. */
  const health = () => {
    const h = world.health();
    if (world.chapter < 11) return null;
    return (
      <p className={styles.line} aria-label={t("panel.health")}>
        <span title={t("panel.healthy")}>🐑 {h.ok}</span>
        {h.wounded > 0 ? <span title={t("panel.wounded")}> · 🩹 {h.wounded}</span> : null}
        {h.taken > 0 ? <span title={t("panel.taken")}> · ⛓️ {h.taken}</span> : null}
        {h.cursed > 0 ? <span title={t("panel.cursed")}> · 🐺 {h.cursed}</span> : null}
        {h.guards > 0 ? <span title={t("panel.guards")}> · 🛡️ {h.guards}</span> : null}
      </p>
    );
  };

  const structBar = () => {
    const sh = world.structOf(site);
    if (!sh) return null;
    const down = world.structHp[site] === 0;
    return (
      <div className={styles.meter} aria-label={t("panel.structHp")}>
        <span style={{ width: `${Math.round((100 * sh[0]) / sh[1])}%`, background: down ? "#7a6a6a" : sh[0] / sh[1] > 0.4 ? undefined : "#e5534b" }} />
        <b>
          ❤ {sh[0]}/{sh[1]}
          {down ? ` · ${t("panel.structDown")}` : ""}
        </b>
      </div>
    );
  };

  const barracks = () => {
    const costs = Object.entries(GUARD_COST).map(([c, n]) => [c, scaled(n, solo)] as [string, number]);
    const afford = costs.every(([c, n]) => (funds[c] ?? 0) >= n);
    const full = world.guards.length >= GUARD_MAX;
    const noRoom = world.population >= world.popCap;
    const down = world.structHp[site] === 0;
    return (
      <>
        {structBar()}
        <p className={styles.line}>{t("panel.guardsCount", { n: world.guards.length, max: GUARD_MAX })}</p>
        <ul className={styles.rows}>
          {world.guards.map((g, i) => (
            <li key={g.id} className={styles.row}>
              <span className={styles.rowName}>🛡️ {t("panel.guardN", { n: i + 1 })}</span>
              <span className={styles.rowNum}>
                <b>
                  ❤ {g.hp}/{world.guardMax}
                </b>
              </span>
              <span className={styles.toolHint}>{g.st === 1 ? t("panel.guardResting") : g.mode === 1 ? t("panel.guardFighting") : t("panel.guardPatrol")}</span>
            </li>
          ))}
        </ul>
        {!full ? (
          <>
            {costRow(costs)}
            <button type="button" className={styles.primary} disabled={!afford || noRoom || down} onClick={() => onUse(site, "h")}>
              {t("panel.hire")}
            </button>
            {noRoom ? <small className={styles.dim}>{t("panel.hireNoRoom")}</small> : null}
          </>
        ) : (
          <span className={styles.max}>{t("panel.guardsFull")}</span>
        )}
        {health()}
        <small className={styles.dim}>{t("panel.barracksHint")}</small>
      </>
    );
  };

  const dock = () => {
    const rodCost = Object.entries(ROD.cost).map(([c, n]) => [c, solo ? scaled(n, true) : n] as [string, number]);
    const boatCost = Object.entries(BOAT.cost).map(([c, n]) => [c, scaled(n, solo)] as [string, number]);
    const afford = (cs: [string, number][]) => cs.every(([c, n]) => (funds[c] ?? 0) >= n);
    const fmt = (cs: [string, number][]) => cs.map(([c, n]) => `${n} ${RES_EMOJI[c]}`).join(" ");
    // потерянная лодка: пустая и не у причала (сервер проверяет сам)
    const lost = world.boats.some((b) => !world.players.some((q) => q && q.boat > 0 && q.boatId === b.id) && !b.back && !BOAT_BERTHS.some((br) => Math.hypot(br.x - b.x, br.y - b.y) <= 70));
    return (
      <>
        <p className={styles.line}>{t("panel.dockInfo")}</p>
        {world.rod ? (
          <p className={styles.line}>🎣 {t("panel.rodHave")}</p>
        ) : (
          <button type="button" className={styles.small} disabled={!afford(rodCost)} onClick={() => onUse(site, "R")}>
            🎣 {t("panel.rodMake")} · {fmt(rodCost)}
          </button>
        )}
        {world.boats.length > 0 ? <p className={styles.line}>⛵ {t("panel.boatCount", { n: world.boats.length, max: BOATS_MAX })}</p> : null}
        {world.chapter >= 18 ? (
          world.boats.length < BOATS_MAX ? (
            <button type="button" className={styles.small} disabled={!afford(boatCost)} onClick={() => onUse(site, "B")}>
              ⛵ {t(world.boats.length ? "panel.boatBuildMore" : "panel.boatBuild")} · {fmt(boatCost)}
            </button>
          ) : null
        ) : (
          <small className={styles.dim}>⛵ {t("panel.boatLater")}</small>
        )}
        {world.chapter >= ADVANCED_CHAPTER ? boatUpgrade() : null}
        {world.boats.length > 0 ? (
          <>
            <button type="button" className={styles.small} disabled={!lost} onClick={() => onUse(site, "Q")}>
              ↩️ {t("panel.boatReturn")}
            </button>
            <small className={styles.dim}>{lost ? t("panel.boatReturnHint") : t("panel.boatNoLost")}</small>
          </>
        ) : null}
      </>
    );
  };

  const market = () => {
    const list = MARKET_CODES.filter((c) => storeResOf(world.chapter).some((r) => r.code === c));
    const maxLots = Math.max(1, Math.min(MARKET.maxLots, Math.floor((world.store[give] ?? 0) / MARKET.lot)));
    const n = Math.min(lots, maxLots);
    const got = marketGet(give, get, n);
    const open = world.marketOpen(nowMs);
    const ok = open && give !== get && got > 0 && (world.store[give] ?? 0) >= MARKET.lot * n;
    const pick = (cur: string, set: (c: string) => void) => (
      <span className={styles.chooser}>
        {list.map((c) => (
          <button key={c} type="button" className={c === cur ? styles.chosen : ""} onClick={() => set(c)} aria-pressed={c === cur} aria-label={t(`res.${c}`)}>
            {RES_EMOJI[c]}
            <i>{world.store[c] ?? 0}</i>
          </button>
        ))}
      </span>
    );
    return (
      <>
        {open ? null : <p className={styles.closed}>{t("panel.marketClosed")}</p>}
        <p className={styles.line}>{t("panel.marketGive")}</p>
        {pick(give, (c) => setGive(c))}
        <p className={styles.line}>{t("panel.marketGet")}</p>
        {pick(get, (c) => setGet(c))}
        <div className={styles.tradeRow}>
          <span className={styles.stepper}>
            <button type="button" disabled={n <= 1} onClick={() => setLots(Math.max(1, n - 1))} aria-label="-">
              −
            </button>
            <b>{t("panel.marketLots", { n: MARKET.lot })} × {n}</b>
            <button type="button" disabled={n >= maxLots} onClick={() => setLots(Math.min(maxLots, n + 1))} aria-label="+">
              +
            </button>
          </span>
          <span className={styles.rate}>
            {give === get ? t("panel.marketNone") : t("panel.marketRate", { give: `${MARKET.lot * n} ${RES_EMOJI[give]}`, get: `${got} ${RES_EMOJI[get]}` })}
          </span>
        </div>
        <button type="button" className={styles.primary} disabled={!ok} onClick={() => onUse(site, "x", `${give}${get}`, n)}>
          {t("panel.marketTrade")}
        </button>
        <small className={styles.dim}>{t("panel.marketHint")}</small>
      </>
    );
  };

  const craftItems = () => {
    const me = world.me;
    const items: { id: number; emoji: string; name: string; desc: string; cost: Record<string, number>; owned: boolean }[] = [
      { id: 0, emoji: "🏹", name: t("panel.bowName"), desc: t("panel.bowDesc"), cost: BOW.cost, owned: !!me?.hasBow },
      { id: 1, emoji: "🛡️", name: t("panel.shieldName"), desc: t("panel.shieldDesc"), cost: SHIELD.cost, owned: !!me?.hasShield },
      { id: 2, emoji: "➶", name: t("panel.arrowsName"), desc: t("panel.arrowsDesc"), cost: BOW.arrowCost, owned: false },
      { id: 3, emoji: RES_EMOJI[POT_CODE], name: `${t("panel.potName")} · ×${world.store[POT_CODE] ?? 0}`, desc: t("panel.potDesc"), cost: CAMP.potCost, owned: false },
      { id: 6, emoji: "🧥", name: t("panel.armorName"), desc: t("panel.armorDesc"), cost: ARMOR.cost, owned: !!me?.hasArmor },
    ];
    return (
      <>
        <p className={styles.line}>
          <b>{t("panel.craftTitle")}</b>
          {me?.hasBow ? ` · ${t("panel.quiver", { n: me.arrows, max: BOW.quiverMax })}` : ""}
        </p>
        <ul className={styles.rows}>
          {items.map((it) => {
            const costs = Object.entries(it.cost).map(([c, n]) => [c, scaled(n, solo)] as [string, number]);
            const ok = costs.every(([c, n]) => (funds[c] ?? 0) >= n);
            return (
              <li key={it.id} className={`${styles.row} ${styles.toolRow}`}>
                <span className={styles.rowName}>
                  {it.emoji} {it.name}
                </span>
                <span className={styles.toolHint}>{it.desc}</span>
                {it.owned ? (
                  <span className={styles.max}>{t("panel.owned")}</span>
                ) : (
                  <>
                    {costRow(costs)}
                    <button type="button" className={styles.small} disabled={!ok} onClick={() => onUse(site, "m", it.id)}>
                      {t("panel.craft")}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  /** Оружейная: слева-сверху экипировка игрока, ниже содержимое; щит и лук - по одному, стрелы - выбранным количеством. */
  const armory = () => {
    const me = world.me;
    const [bows, shields, arrows] = world.armory;
    const mine = me?.arrows ?? 0;
    const hasBow = !!me?.hasBow;
    const putMax = Math.max(0, Math.min(mine, ARMORY.maxArrows - arrows));
    const takeMax = hasBow ? Math.max(0, Math.min(arrows, BOW.quiverMax - mine)) : 0;
    const n = Math.max(1, arrowsN);
    const gear = (emoji: string, name: string, have: boolean, item: number, stock: number, max: number) => (
      <li className={styles.armRow}>
        <span className={styles.armInfo}>
          <span className={styles.rowName}>
            {emoji} {name}
          </span>
          <span className={styles.toolHint}>
            {t("panel.armoryYou")}: {have ? 1 : 0} · {t("panel.armoryStock")}: {stock}
          </span>
        </span>
        <span className={styles.armBtns}>
          <button type="button" className={styles.small} disabled={!have || stock >= max} onClick={() => onUse(site, "Y", item)}>
            {t("panel.armoryLeave")}
          </button>
          <button type="button" className={styles.small} disabled={have || stock <= 0} onClick={() => onUse(site, "Z", item)}>
            {t("panel.armoryTake")}
          </button>
        </span>
      </li>
    );
    return (
      <>
        <p className={styles.line}>
          <b>{t("panel.armoryYours")}</b>
        </p>
        <ul className={styles.rows}>
          <li className={styles.armRow}>
            <span className={styles.armInfo}>
              <span className={styles.rowName}>⚔️ {t("panel.armorySword")}</span>
              <span className={styles.toolHint}>{t("panel.armorySwordHint")}</span>
            </span>
          </li>
          {gear("🛡️", t("panel.shieldName"), !!me?.hasShield, 1, shields, ARMORY.maxShields)}
          {gear("🏹", t("panel.bowName"), hasBow, 0, bows, ARMORY.maxBows)}
        </ul>
        <p className={styles.line}>
          <b>{t("panel.armoryStore")}</b>
        </p>
        <ul className={styles.rows}>
          <li className={styles.armRow}>
            <span className={styles.armInfo}>
              <span className={styles.rowName}>➶ {t("panel.arrowsName")}</span>
              <span className={styles.toolHint}>
                {t("panel.armoryYou")}: {mine}/{BOW.quiverMax} · {t("panel.armoryStock")}: {arrows}/{ARMORY.maxArrows}
              </span>
            </span>
            <span className={styles.armBtns}>
              <span className={styles.stepper}>
                <button type="button" disabled={n <= 1} onClick={() => setArrowsN(Math.max(1, n - 1))} aria-label="-">
                  −
                </button>
                <b>× {n}</b>
                <button type="button" disabled={n >= BOW.quiverMax} onClick={() => setArrowsN(Math.min(BOW.quiverMax, n + 1))} aria-label="+">
                  +
                </button>
              </span>
            </span>
            <span className={`${styles.armBtns} ${styles.armBtnsFull}`}>
              <button type="button" className={styles.small} disabled={putMax < 1} onClick={() => onUse(site, "Y", 2, Math.min(n, putMax))}>
                {t("panel.armoryLeave")}
              </button>
              <button type="button" className={styles.small} disabled={takeMax < 1} onClick={() => onUse(site, "Z", 2, Math.min(n, takeMax))}>
                {t("panel.armoryTake")}
              </button>
            </span>
            {!hasBow && arrows > 0 ? <small className={styles.dim}>{t("panel.armoryNeedBow")}</small> : null}
          </li>
        </ul>
        <small className={styles.dim}>{t("panel.armoryHint")}</small>
      </>
    );
  };

  /** Аптекарская лавка: рецепты с выбором количества, очередь с прогрессом, готовые лекарства (в рюкзак или на склад). */
  const apothecary = () => {
    const a = world.apoth;
    const prog = world.apothProgress(nowMs);
    const queued = a.q.reduce((sum, [, n]) => sum + n, 0);
    const qty = Math.max(1, Math.min(APOTHECARY.maxBatch, apoQty));
    const bagFree = world.cap - world.carried;
    const storeFree = world.storeCap - world.stored;
    const anyReady = a.d.some((n) => n > 0);
    return (
      <>
        <small className={styles.dim}>{t("apothecary.hint")}</small>
        <p className={styles.line}>
          <b>{t("apothecary.recipes")}</b>
          <span className={styles.apoQty}>
            <span>{t("apothecary.qty")}</span>
            <span className={styles.stepper}>
            <button type="button" disabled={qty <= 1} onClick={() => setApoQty(Math.max(1, qty - 1))} aria-label="-">
              −
            </button>
            <b>× {qty}</b>
            <button type="button" disabled={qty >= APOTHECARY.maxBatch} onClick={() => setApoQty(Math.min(APOTHECARY.maxBatch, qty + 1))} aria-label="+">
              +
            </button>
            </span>
          </span>
        </p>
        <ul className={styles.rows}>
          {MEDICINES.map((m) => {
            const need = Object.entries(m.inputs).map(([c, n]) => [c, n * qty] as [string, number]);
            const have = need.every(([c, n]) => (funds[c] ?? 0) >= n);
            const queuedKind = a.q.reduce((sum, [r, n]) => (r === m.id ? sum + n : sum), 0);
            const limit = queued + qty > APOTHECARY.queueMax || a.d[m.id] + queuedKind + qty > APOTHECARY.readyMax;
            return (
              <li key={m.code} className={styles.apoRow}>
                <span className={styles.armInfo}>
                  <span className={styles.rowName}>
                    <span aria-hidden>{RES_EMOJI[m.code]}</span> {t(`res.${m.code}`)}
                  </span>
                  <span className={styles.toolHint}>
                    {t("apothecary.heal", { n: m.heal })} · {t("apothecary.time", { s: Math.round(m.ms / 1000) })}
                  </span>
                  {costRow(need)}
                </span>
                <button type="button" className={styles.small} disabled={!have || limit} title={!have ? t("apothecary.lack") : limit ? t("apothecary.full") : undefined} onClick={() => onUse(site, "P", m.id, qty)}>
                  {t("apothecary.make", { n: qty })}
                </button>
              </li>
            );
          })}
        </ul>
        <b>{t("apothecary.queue")}</b>
        {a.q.length === 0 ? (
          <small className={styles.dim}>{t("apothecary.queueEmpty")}</small>
        ) : (
          <>
            {prog ? (
              <div className={styles.meter} aria-label={t("apothecary.queue")}>
                <span style={{ width: `${Math.min(100, (100 * prog.ms) / MEDICINES[prog.recipe].ms)}%` }} />
                <b>{a.d[prog.recipe] >= APOTHECARY.readyMax ? t("apothecary.waiting") : t("apothecary.working", { name: t(`res.${MEDICINES[prog.recipe].code}`), s: Math.max(0, Math.ceil((MEDICINES[prog.recipe].ms - prog.ms) / 1000)) })}</b>
              </div>
            ) : null}
            <ul className={styles.apoQueue}>
              {a.q.map(([r, n], i) => (
                <li key={i}>
                  <span aria-hidden>{RES_EMOJI[MEDICINES[r].code]}</span> {t(`res.${MEDICINES[r].code}`)} ×{n}
                </li>
              ))}
            </ul>
          </>
        )}
        <b>{t("apothecary.ready")}</b>
        {!anyReady ? (
          <small className={styles.dim}>{t("apothecary.readyEmpty")}</small>
        ) : (
          <ul className={styles.rows}>
            {MEDICINES.filter((m) => a.d[m.id] > 0).map((m) => (
              <li key={m.code} className={styles.apoRow}>
                <span className={styles.rowName}>
                  <span aria-hidden>{RES_EMOJI[m.code]}</span> {t(`res.${m.code}`)} <b>×{a.d[m.id]}</b>
                </span>
                <span className={styles.armBtns}>
                  <button type="button" className={styles.small} disabled={bagFree <= 0} onClick={() => onUse(site, "N", m.id, a.d[m.id])}>
                    {t("apothecary.take")}
                  </button>
                  <button type="button" className={styles.small} disabled={storeFree <= 0} onClick={() => onUse(site, "O", m.id)}>
                    {t("apothecary.toStore")}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {anyReady ? (
          <button type="button" className={styles.primary} disabled={storeFree <= 0} onClick={() => onUse(site, "O")}>
            {t("apothecary.allToStore")}
          </button>
        ) : null}
        <small className={styles.dim}>{t("apothecary.keep")}</small>
      </>
    );
  };

  /** Плавильня: заказ слитков (3 руды + 2 дерева на штуку), очередь с прогрессом, готовые слитки (в рюкзак или на склад). */
  const smelter = () => {
    const sm = world.smelt;
    const prog = world.smeltProgress(nowMs);
    const qty = Math.max(1, Math.min(SMELTER.maxBatch, smeltQty));
    const bagFree = world.cap - world.carried;
    const storeFree = world.storeCap - world.stored;
    const need: [string, number][] = [[GOLD.code, SMELTER.ore * qty], ["w", SMELTER.fuel * qty]];
    const have = need.every(([c, n]) => (funds[c] ?? 0) >= n);
    const limit = sm.q + qty > SMELTER.queueMax || sm.d + sm.q + qty > SMELTER.readyMax;
    return (
      <>
        <small className={styles.dim}>{t("smelter.hint")}</small>
        <p className={styles.line}>
          <b>{t("smelter.recipe")}</b>
          <span className={styles.apoQty}>
            <span>{t("smelter.qty")}</span>
            <span className={styles.stepper}>
              <button type="button" disabled={qty <= 1} onClick={() => setSmeltQty(Math.max(1, qty - 1))} aria-label="-">
                −
              </button>
              <b>× {qty}</b>
              <button type="button" disabled={qty >= SMELTER.maxBatch} onClick={() => setSmeltQty(Math.min(SMELTER.maxBatch, qty + 1))} aria-label="+">
                +
              </button>
            </span>
          </span>
        </p>
        <ul className={styles.rows}>
          <li className={styles.apoRow}>
            <span className={styles.armInfo}>
              <span className={styles.rowName}>
                <span aria-hidden>{RES_EMOJI[GOLD.ingot]}</span> {t(`res.${GOLD.ingot}`)}
              </span>
              <span className={styles.toolHint}>{t("smelter.time", { s: Math.round(SMELTER.ms / 1000) })}</span>
              {costRow(need)}
            </span>
            <button type="button" className={styles.small} disabled={!have || limit} title={!have ? t("smelter.lack") : limit ? t("smelter.full") : undefined} onClick={() => onUse(site, "P", qty)}>
              {t("smelter.make", { n: qty })}
            </button>
          </li>
        </ul>
        <b>{t("smelter.queue")}</b>
        {sm.q === 0 ? (
          <small className={styles.dim}>{t("smelter.queueEmpty")}</small>
        ) : (
          <>
            {prog !== null ? (
              <div className={styles.meter} aria-label={t("smelter.queue")}>
                <span style={{ width: `${Math.min(100, (100 * prog) / SMELTER.ms)}%` }} />
                <b>{sm.d >= SMELTER.readyMax ? t("smelter.waiting") : t("smelter.working", { s: Math.max(0, Math.ceil((SMELTER.ms - prog) / 1000)) })}</b>
              </div>
            ) : null}
            <ul className={styles.apoQueue}>
              <li>
                <span aria-hidden>{RES_EMOJI[GOLD.ingot]}</span> {t(`res.${GOLD.ingot}`)} ×{sm.q}
              </li>
            </ul>
          </>
        )}
        <b>{t("smelter.ready")}</b>
        {sm.d <= 0 ? (
          <small className={styles.dim}>{t("smelter.readyEmpty")}</small>
        ) : (
          <>
            <ul className={styles.rows}>
              <li className={styles.apoRow}>
                <span className={styles.rowName}>
                  <span aria-hidden>{RES_EMOJI[GOLD.ingot]}</span> {t(`res.${GOLD.ingot}`)} <b>×{sm.d}</b>
                </span>
                <span className={styles.armBtns}>
                  <button type="button" className={styles.small} disabled={bagFree <= 0} onClick={() => onUse(site, "N", sm.d)}>
                    {t("smelter.take")}
                  </button>
                  <button type="button" className={styles.small} disabled={storeFree <= 0} onClick={() => onUse(site, "O")}>
                    {t("smelter.toStore")}
                  </button>
                </span>
              </li>
            </ul>
          </>
        )}
        <small className={styles.dim}>{t("smelter.keep")}</small>
      </>
    );
  };

  /** Водолазное снаряжение: костюм один раз, гарпуны связками. */
  const gearSection = () => {
    const g = world.gear;
    const cost = (c: Record<string, number>) => Object.entries(c).map(([code, n]) => [code, scaled(n, solo)] as [string, number]);
    return (
      <>
        <b>{t("bay.gear.title")}</b>
        <ul className={styles.rows}>
          <li className={styles.apoRow}>
            <span className={styles.armInfo}>
              <span className={styles.rowName}>
                <span aria-hidden>🤿</span> {t("bay.gear.suit")}
              </span>
              {g.suit ? null : costRow(cost(DIVE_GEAR.suit))}
            </span>
            <button type="button" className={styles.small} disabled={g.suit} onClick={() => onUse(site, "Kg")}>
              {g.suit ? "✓" : t("bay.gear.make")}
            </button>
          </li>
          <li className={styles.apoRow}>
            <span className={styles.armInfo}>
              <span className={styles.rowName}>
                <span aria-hidden>🔱</span> {t("bay.gear.spears")} +{DIVE_GEAR.spearsBatch} ({g.spears})
              </span>
              {costRow(cost(DIVE_GEAR.spears))}
            </span>
            <button type="button" className={styles.small} disabled={g.spears + DIVE_GEAR.spearsBatch > DIVE_GEAR.spearsMax} onClick={() => onUse(site, "Kh")}>
              {t("bay.gear.make")}
            </button>
          </li>
        </ul>
      </>
    );
  };

  /** Верфь: заказ корабельных материалов (доски, скобы, канаты, парусина), очередь с прогрессом, готовое забирается в рюкзак. */
  const shipyard = () => {
    const y = world.yard;
    const qty = Math.max(1, Math.min(YARD.maxBatch, yardQty));
    const queued = y.queue.reduce((a, q) => a + q.n, 0);
    const readyTotal = y.ready.reduce((a, n) => a + n, 0);
    const bagFree = world.cap - world.carried;
    const prog = world.yardProgress(nowMs);
    const head = y.queue[0];
    const rc = head ? YARD_RECIPES[head.r] : null;
    const rate = world.yardRate();
    return (
      <>
        {world.chapter >= 35 ? shipSection() : null}
        {(world.ex.sq ?? 0) >= 4 && (world.ex.sq ?? 0) < 7 ? gearSection() : null}
        {world.ex.rt === 1 && !world.ex.po ? (
          <p className={styles.line}>
            <span aria-hidden>🔥</span> {t("bay.gear.flames")} +{PIRATES.batch} ({world.flames}) {costRow(Object.entries(PIRATES.flames).map(([code, n]) => [code, scaled(n, solo)] as [string, number]))}
            <button type="button" className={styles.small} disabled={world.flames + PIRATES.batch > PIRATES.max} onClick={() => onUse(site, "Kf")}>
              {t("bay.gear.make")}
            </button>
          </p>
        ) : null}
        <small className={styles.dim}>{t("bay.yard.hint")}</small>
        <b>{t("bay.yard.recipe")}</b>
        <p className={styles.line}>
          <span className={styles.apoQty}>
            <span>{t("bay.yard.qty")}</span>
            <span className={styles.stepper}>
              <button type="button" disabled={qty <= 1} onClick={() => setYardQty(Math.max(1, qty - 1))} aria-label="-">
                −
              </button>
              <b>× {qty}</b>
              <button type="button" disabled={qty >= YARD.maxBatch} onClick={() => setYardQty(Math.min(YARD.maxBatch, qty + 1))} aria-label="+">
                +
              </button>
            </span>
          </span>
        </p>
        <ul className={styles.rows}>
          {YARD_RECIPES.map((r) => {
            const need = Object.entries(r.inp).map(([c, n]) => [c, n * qty] as [string, number]);
            const have = need.every(([c, n]) => (world.store[c] ?? 0) >= n);
            const limit = queued + qty > YARD.queueMax || readyTotal + (queued + qty) * 1 > YARD.readyMax * 4;
            return (
              <li key={r.id} className={styles.apoRow}>
                <span className={styles.armInfo}>
                  <span className={styles.rowName}>
                    <span aria-hidden>{RES_EMOJI[r.code]}</span> {t(`bay.yard.rec.${r.id}`)}
                  </span>
                  <span className={styles.toolHint}>
                    {t(`bay.yard.in.${r.id}`)} · {t("bay.yard.time", { s: Math.round(r.ms / 1000 / rate) })}
                  </span>
                  {stockRow(need)}
                </span>
                <button type="button" className={styles.small} disabled={!have || limit} title={!have ? t("bay.yard.lack") : limit ? t("bay.yard.full") : undefined} onClick={() => onUse(site, "Yo", r.id, qty)}>
                  {t("bay.yard.make", { n: qty })}
                </button>
              </li>
            );
          })}
        </ul>
        {rate > 1 ? <small className={styles.dim}>{t("bay.yard.crew", { n: rate.toFixed(1) })}</small> : null}
        <b>{t("bay.yard.queue")}</b>
        {y.queue.length === 0 || !rc ? (
          <small className={styles.dim}>{t("bay.yard.queueEmpty")}</small>
        ) : (
          <>
            <div className={styles.meter} aria-label={t("bay.yard.queue")}>
              <span style={{ width: `${Math.min(100, (100 * prog) / rc.ms)}%` }} />
              <b>{t("bay.yard.working", { s: Math.max(0, Math.ceil((rc.ms - prog) / 1000 / rate)) })}</b>
            </div>
            <ul className={styles.apoQueue}>
              {y.queue.map((q, i) => (
                <li key={i}>
                  <span aria-hidden>{RES_EMOJI[YARD_RECIPES[q.r].code]}</span> {t(`bay.yard.rec.${q.r}`)} ×{q.n}
                </li>
              ))}
            </ul>
          </>
        )}
        <b>{t("bay.yard.ready")}</b>
        {readyTotal <= 0 ? (
          <small className={styles.dim}>{t("bay.yard.readyEmpty")}</small>
        ) : (
          <ul className={styles.rows}>
            {SHIP_CODES.map((c, i) =>
              y.ready[i] > 0 ? (
                <li key={c} className={styles.apoRow}>
                  <span className={styles.rowName}>
                    <span aria-hidden>{RES_EMOJI[c]}</span> {t(`res.${c}`)} <b>×{y.ready[i]}</b>
                  </span>
                  <button type="button" className={styles.small} disabled={bagFree <= 0} onClick={() => onUse(site, "Yt", c, y.ready[i])}>
                    {t("bay.yard.take")}
                  </button>
                </li>
              ) : null,
            )}
          </ul>
        )}
        <small className={styles.dim}>{t("bay.yard.keep")}</small>
      </>
    );
  };

  /** Корабль на стапеле: этап, что ещё принести овечке на стройплощадку, спуск на воду. */
  const shipSection = () => {
    const sh = world.ship;
    const n = SHIP_STAGES.length;
    const next = sh.stage < n ? SHIP_STAGES[sh.stage] : null;
    return (
      <>
        <b>{t("bay.ship.title")}</b>
        {next ? (
          <p className={styles.line}>
            {t("bay.ship.stage", { n: sh.stage + 1, max: n })}: <b>{t(`bay.ship.stages.${sh.stage + 1}`)}</b>
          </p>
        ) : (
          <p className={styles.line}>{t("bay.ship.stage", { n, max: n })}</p>
        )}
        {sh.launch === 1 ? <small className={styles.dim}>{t("bay.ship.launching")}</small> : null}
        {sh.launch === 2 ? <small className={styles.dim}>{t("bay.ship.afloat")}</small> : null}
        {sh.launch === 0 && next ? (
          <>
            <small className={styles.dim}>{t("bay.ship.need")}</small>
            <span className={styles.costs}>
              {SHIP_CODES.map((c, i) => {
                const k = next.need[c] ?? 0;
                const got = sh.sd[i] ?? 0;
                return k > 0 ? (
                  <span key={c} className={`${styles.cost} ${got >= k ? styles.costOk : styles.costLack}`}>
                    {RES_EMOJI[c]} {t(`res.${c}`)} {got}/{k}
                  </span>
                ) : null;
              })}
            </span>
            <small className={styles.dim}>{t("bay.ship.bring")}</small>
          </>
        ) : null}
        {world.dinghy.open && world.dinghy.stage < DINGHY.stages.length ? (
          <>
            <p className={styles.line}>
              <b>{t("bay.dinghy.title")}</b>: {world.dinghy.stage}/{DINGHY.stages.length}
            </p>
            <span className={styles.costs}>
              {SHIP_CODES.map((c, i) => {
                const k = DINGHY.stages[world.dinghy.stage][c] ?? 0;
                const got = world.dinghy.sd[i] ?? 0;
                return k > 0 ? (
                  <span key={c} className={`${styles.cost} ${got >= k ? styles.costOk : styles.costLack}`}>
                    {RES_EMOJI[c]} {t(`res.${c}`)} {got}/{k}
                  </span>
                ) : null;
              })}
            </span>
            <small className={styles.dim}>{t("bay.ship.bring")}</small>
          </>
        ) : null}
        {sh.launch === 0 && !next ? (
          <>
            <small className={styles.dim}>{t("bay.ship.done")}</small>
            <button type="button" className={styles.primary} onClick={() => onUse(site, "Sl")}>
              {t("bay.ship.launch")}
            </button>
          </>
        ) : null}
      </>
    );
  };

  /** Склад верфи: корабельные материалы отдельно от общего склада; сдача из рюкзака и выдача. */
  const shipstore = () => {
    const d = world.yard.depot;
    const total = d.reduce((a, n) => a + n, 0);
    const bagShip = SHIP_CODES.reduce((a, c) => a + world.carriedOf(c), 0);
    const bagFree = world.cap - world.carried;
    // в подглаве 10.4 склад показывает, сколько чего нужно накопить
    const goal = (c: (typeof SHIP_CODES)[number]) => (world.chapter === 34 ? scaled(SHIP_NEEDS[c], solo) : 0);
    return (
      <>
        <small className={styles.dim}>{t("bay.depot.hint")}</small>
        <p className={styles.line}>{t("bay.depot.cap", { n: total, max: YARD.depotCap })}</p>
        <div className={styles.meter} aria-label={t("bay.depot.stock")}>
          <span style={{ width: `${Math.min(100, (100 * total) / YARD.depotCap)}%` }} />
          <b>{total}/{YARD.depotCap}</b>
        </div>
        <p className={styles.line}>{t("bay.depot.bag", { n: bagShip })}</p>
        <button type="button" className={styles.primary} disabled={bagShip <= 0 || total >= YARD.depotCap} onClick={() => onUse(site, "Ys")}>
          {t("bay.depot.put")}
        </button>
        <b>{t("bay.depot.stock")}</b>
        {total <= 0 && world.chapter !== 34 ? (
          <small className={styles.dim}>{t("bay.depot.empty")}</small>
        ) : (
          <ul className={styles.rows}>
            {SHIP_CODES.map((c, i) =>
              d[i] > 0 || goal(c) ? (
                <li key={c} className={styles.apoRow}>
                  <span className={styles.rowName}>
                    <span aria-hidden>{RES_EMOJI[c]}</span> {t(`res.${c}`)} <b>{goal(c) ? `${d[i]} / ${goal(c)}${d[i] >= goal(c) ? " ✓" : ""}` : `×${d[i]}`}</b>
                  </span>
                  <span className={styles.armBtns}>
                    {world.carriedOf(c) > 0 ? (
                      <button type="button" className={styles.small} onClick={() => onUse(site, "Ys", c)}>
                        {t("bay.depot.putOne", { name: t(`res.${c}`) })}
                      </button>
                    ) : null}
                    <button type="button" className={styles.small} disabled={bagFree <= 0 || d[i] <= 0} onClick={() => onUse(site, "Yw", c, d[i])}>
                      {t("bay.depot.take")}
                    </button>
                  </span>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </>
    );
  };

  const bigpier = () => (
    <>
      <p className={styles.line}>{t("bay.pier.info")}</p>
      <small className={styles.dim}>{t(world.ship.launch === 2 ? "bay.pier.moored" : world.ship.stage > 0 || world.ship.building ? "bay.pier.slip" : "bay.pier.ship")}</small>
    </>
  );

  const boatUpgrade = () => {
    const next = BOAT.levels[world.boatLvl];
    const cost = next ? (Object.entries(next.cost).map(([c, n]) => [c, scaled(n, solo)]) as [string, number][]) : [];
    return (
      <div className={styles.cartCargo}>
        <span className={styles.line}>⛵ {t("panel.boatLevel", { n: world.boatLvl, max: BOAT.levels.length })} · {t("panel.boatSpeed", { n: Math.round((BOAT.levels[world.boatLvl - 1].speedMul - 1) * 100) })}</span>
        {next ? (
          <>
            <button type="button" className={styles.small} disabled={!cost.every(([c, n]) => (funds[c] ?? 0) >= n)} onClick={() => onUse(site, "Bu", world.boatLvl + 1)}>
              {t("panel.boatUpgrade", { n: Math.round((next.speedMul - 1) * 100) })}
            </button>
            {costRow(cost)}
          </>
        ) : <span className={styles.max}>{t("panel.maxLevel")}</span>}
      </div>
    );
  };

  const forge = () => (
    <>
    <ul className={styles.rows}>
      {TOOL_KEYS.map((k, i) => {
        const lvl = world.tools[i] ?? 0;
        const top = toolMaxLevel(k, world.chapter);
        const costs = lvl < top ? toolCost(k, lvl, solo) : [];
        const stat = (l: number) => (k === "bag" ? BAG_BONUS[l] ?? 0 : toolStat(i, l));
        const ok = costs.length > 0 && costs.every(([c, n]) => (funds[c] ?? 0) >= n);
        return (
          <li key={k} className={`${styles.row} ${styles.toolRow}`}>
            <span className={styles.rowName}>
              {TOOL_EMOJI[i]} {t(`tool.${k}`)}
              <span className={styles.pips} aria-label={t("panel.level", { n: lvl })}>
                {Array.from({ length: top }, (_, p) => (
                  <i key={p} className={p < lvl ? styles.pipOn : ""} />
                ))}
              </span>
            </span>
            <span className={styles.toolHint}>
              {t(`tool.${k}Stat`, { n: stat(lvl) })}
              {costs.length ? (
                <>
                  {" → "}
                  <b>{t(`tool.${k}Stat`, { n: stat(lvl + 1) })}</b>
                </>
              ) : null}
            </span>
            {costs.length ? (
              <>
                {costRow(costs)}
                <button type="button" className={styles.small} disabled={!ok} onClick={() => onUse(site, "k", i)}>
                  {t("panel.upgrade")}
                </button>
              </>
            ) : (
              <span className={styles.max}>{t("panel.maxLevel")}</span>
            )}
          </li>
        );
      })}
    </ul>
    {world.cart ? <CartUpgradeBox world={world} site={site} onUse={onUse} emoji={RES_EMOJI} /> : null}
    {craftItems()}
    </>
  );

  const info = () => {
    switch (def.type) {
      case "market":
        return <p className={styles.line}>{t("panel.trades", { n: world.stats.trade })}</p>;
      case "sawmill": {
        const torchCost: [string, number][] = [["w", 3], ["l", 1]];
        const cost = Object.entries(CART.cost);
        const chestCost = Object.entries(CHEST.cost);
        const bellCost = Object.entries(NECKBELL.cost).map(([c, n]) => [c, scaled(n, solo)] as [string, number]);
        const chestState = chestCraftState(world.chests.length, funds, storeResOf(world.chapter).some((r) => r.code === "i"));
        return (
          <>
            <p className={styles.line}>{t("panel.stock", { n: st.stock })} · {t("panel.sawmillInfo")}</p>
            <div className={styles.cartCargo}>
              <button type="button" className={styles.small} disabled={world.me?.hasTorch || !torchCost.every(([code, n]) => (funds[code] ?? 0) >= n)} onClick={() => onUse(site, "m", 4)}>
                <span aria-hidden>🔥</span> {t(world.me?.hasTorch ? "torch.owned" : "torch.craft")}
              </button>
              {costRow(torchCost)}
            </div>
            {world.cart ? (
              <p className={styles.line}>{t("cart.built")}</p>
            ) : (
              <div className={styles.cartCargo}>
                <button type="button" className={styles.small} disabled={st.level < CART.millLevel || cost.some(([code, n]) => (funds[code] ?? 0) < n)} onClick={() => onUse(site, "C")}>
                  {t("cart.build")}
                </button>
                {costRow(cost)}
                {st.level < CART.millLevel ? <small className={styles.dim}>{t("cart.millLevel", { n: CART.millLevel })}</small> : null}
              </div>
            )}
            <div className={styles.cartCargo}>
              <button type="button" className={styles.small} disabled={chestState !== "ok"} onClick={() => onUse(site, "K")}>
                🧰 {t("chest.craft")}
              </button>
              {costRow(chestCost)}
              <span className={styles.dim}>{t("chest.count", { n: world.chests.length, max: CHEST.max })}</span>
              {chestState !== "ok" ? <small className={styles.dim}>{t(`chest.craft_${chestState}`)}</small> : null}
            </div>
            {world.chapter >= ADVANCED_CHAPTER ? (
              <div className={styles.cartCargo}>
                {world.me?.hasBell ? (
                  <button type="button" className={styles.small} onClick={() => onNeckBell?.(!world.me?.bellOn)}>
                    🔔 {t(world.me.bellOn ? "signal.unwear" : "signal.wear")}
                  </button>
                ) : (
                  <>
                    <button type="button" className={styles.small} disabled={!bellCost.every(([c, n]) => (funds[c] ?? 0) >= n)} onClick={() => onUse(site, "m", 5)}>
                      🔔 {t("signal.craft")}
                    </button>
                    {costRow(bellCost)}
                  </>
                )}
              </div>
            ) : null}
          </>
        );
      }
      case "farm":
      case "bakery":
        return (
          <p className={styles.line}>
            {t("panel.stock", { n: st.stock })} · {t(`panel.${def.type}Info`)}
          </p>
        );
      case "tower":
        return (
          <>
            {structBar()}
            <p className={styles.line}>{t("panel.towerStats", { dmg: st.level, range: towerRange(st.level) })}</p>
          </>
        );
      case "barracks":
        return barracks();
      case "castle":
        return (
          <>
            <p className={styles.line}>{t("panel.residents", { n: world.villagers })}</p>
            <p className={styles.line}>{t("panel.campaign", { arc: arcBig(arcOf(Math.min(world.chapter, CHAPTERS.length)) ?? { n: 1 }), n: subLabel(Math.min(world.chapter, CHAPTERS.length)) })}</p>
            <p className={styles.line}>{t("panel.kills", { n: world.stats.kills })}</p>
            {health()}
          </>
        );
      default:
        return null;
    }
  };

  const costs = canUpgrade ? (upgradeCost(def, st.level + 1, solo) as [string, number][]) : [];
  const upOk = costs.length > 0 && costs.every(([c, n]) => (funds[c] ?? 0) >= n);

  return (
    <div className={`${styles.panel} ${def.type === "storage" || def.type === "apothecary" || def.type === "smelter" || def.type === "shipyard" || def.type === "shipstore" ? styles.panelWide : ""}`} role="dialog" aria-label={name} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>{name}</b>
        {def.type === "helperhouse" || def.type === "armory" || def.type === "apothecary" || def.type === "smelter" || def.type === "shipyard" || def.type === "shipstore" || def.type === "bigpier" ? null : <span className={styles.lvl}>{t("panel.level", { n: st.level })}</span>}
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      {def.type === "storage" ? storage() : null}
      {def.type === "house" ? house() : null}
      {def.type === "forge" ? forge() : null}
      {def.type === "armory" ? armory() : null}
      {def.type === "apothecary" ? apothecary() : null}
      {def.type === "smelter" ? smelter() : null}
      {def.type === "shipyard" ? shipyard() : null}
      {def.type === "shipstore" ? shipstore() : null}
      {def.type === "bigpier" ? bigpier() : null}
      {def.type === "well" ? well() : null}
      {def.type === "helperhouse" && world.helper ? <KingdomHelper helper={world.helper} forge={!!world.sites[FORGE_SITE]?.built} onOrder={(order, amount) => onHelper?.(order, amount)} /> : null}
      {def.type === "garden" ? garden() : null}
      {def.type === "dock" ? dock() : null}
      {def.type === "market" ? market() : null}
      {info()}
      {canUpgrade ? (
        <div className={styles.upgrade}>
          <span>{t("panel.upgradeTo", { n: st.level + 1 })}</span>
          {costRow(costs)}
          <button type="button" className={styles.small} disabled={!upOk} onClick={() => onUse(site, "g")}>
            {t("panel.upgrade")}
          </button>
          <small>{t("panel.fromStorage")}</small>
        </div>
      ) : null}
    </div>
  );
}
