"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Lock, X } from "lucide-react";
import { CHAPTERS, DIALOG_HEN_MEET, HEN, HEN_RES, MARKET, SITES } from "./kingdomMap";
import { TRADE_GOODS, TRADE_MAX_QTY, TRADE_RARE_SLOTS, TRADE_SELLABLE, tradeInStock, tradeLeftMs, tradeStatus } from "./kingdomTrade";
import type { KingdomWorld } from "./kingdomWorld";
import { subLabel } from "./campaign/campaignArcs";
import styles from "./KingdomPanel.module.scss";

/** Раздел панели ратуши. Этап 4 (глава 28) наполняет `diplomacy` и `trade`: достаточно заменить тело `TownhallDiplomacy` / `TownhallTrade`. */
export type TownhallTabId = "overview" | "treasury" | "diplomacy" | "trade";
export interface TownhallTabDef {
  id: TownhallTabId;
  /** С какой главы вкладка открыта (до неё - замок и подпись «открывается в главе N»). */
  unlockChapter: number;
}
export const TOWNHALL_TABS: readonly TownhallTabDef[] = [
  { id: "overview", unlockChapter: 26 },
  { id: "treasury", unlockChapter: 26 },
  { id: "diplomacy", unlockChapter: 28 },
  { id: "trade", unlockChapter: 28 },
];

export interface TownhallSectionProps {
  world: KingdomWorld;
  /** Здание-ратуша (id площадки) и действие со зданием: `onUse(site, op, a, b)`, все проверки на сервере. */
  site: number;
  onUse: (site: number, op: string, a?: string | number, b?: string | number) => void;
  /** Сделка с курочками за слитки: `buy`/`sell`, товар, число партий (все проверки на сервере). */
  onTrade?: (op: "buy" | "sell", id: number, qty: number) => void;
}

/** Международная торговля открыта (глава 28 + торговое соглашение `world.hen.pact`, приходит с сервера как `tradePact`). */
export const TOWNHALL_TRADE_ENABLED = true;

/** Вкладка открыта сейчас? Дипломатия - после торгового соглашения с королём курочек, торговля - после включения (см. `TOWNHALL_TRADE_ENABLED`). */
export function townhallTabOpen(id: TownhallTabId, world: KingdomWorld): boolean {
  if (id === "diplomacy") return world.chapter >= HEN.chapter && !!world.hen.pact;
  if (id === "trade") return TOWNHALL_TRADE_ENABLED && world.chapter >= HEN.chapter && !!world.hen.pact;
  return true;
}

/** Уровень доверия королевства курочек, %: поставки (50), ремонт (20), оборона (20), подписанное соглашение (10). */
export function henTrust(world: KingdomWorld): number {
  const h = world.hen;
  const deliver = HEN_RES.reduce((n, r, i) => n + Math.min(1, h.d[i] / world.henNeed(r)), 0) / HEN_RES.length;
  const fix = world.henFixedCount() / HEN.repairs.length;
  return Math.round(50 * deliver + 20 * fix + (h.def === 3 ? 20 : 0) + (h.pact ? 10 : 0));
}

/** История отношений: события в порядке их наступления, выведенные из сохранённого состояния (ничего отдельно не хранится). */
export function henHistory(world: KingdomWorld): string[] {
  const h = world.hen;
  const out: string[] = [];
  if ((world.lore & (1 << DIALOG_HEN_MEET)) !== 0) out.push("met");
  HEN_RES.forEach((r, i) => {
    if (h.d[i] >= world.henNeed(r)) out.push(`delivered_${r}`);
  });
  for (const o of HEN.repairs) if ((h.fix >> o.id) & 1) out.push(`fixed_${o.id}`);
  if (h.def === 3) out.push("defended");
  if (h.pact) out.push("pact");
  if (world.shop.v > 0) out.push("trade");
  if (world.henLegendTold) out.push("legend");
  return out;
}

/** «Отношения с королевством курочек»: доверие, соглашение и история событий. */
export function TownhallDiplomacy({ world }: TownhallSectionProps): ReactNode {
  const t = useTranslations("kingdom");
  const trust = henTrust(world);
  const history = henHistory(world);
  return (
    <>
      <p className={styles.line}>
        <b>🐔 {t("townhall.hen.title")}</b>
      </p>
      <ul className={styles.rows}>
        <li className={styles.row}>
          <span className={styles.rowName}>🤝 {t("townhall.hen.trust")}</span>
          <div className={styles.meter} style={{ flex: "1 1 120px" }} aria-label={t("townhall.hen.trust")}>
            <span style={{ width: `${trust}%`, background: "#e0a93a" }} />
            <b>{trust}%</b>
          </div>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>📜 {t("townhall.hen.agreement")}</span>
          <b>{t(world.hen.pact ? "townhall.hen.signed" : "townhall.hen.unsigned")}</b>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>🥇 {t("townhall.hen.turnover")}</span>
          <b>{world.shop.v}</b>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>🤝 {t("townhall.hen.partner")}</span>
          <b>{t(`townhall.hen.status.${tradeStatus(world.shop.v)}`)}</b>
        </li>
      </ul>
      <b>{t("townhall.hen.history")}</b>
      {history.length === 0 ? (
        <small className={styles.dim}>{t("townhall.hen.historyEmpty")}</small>
      ) : (
        <ul className={styles.rows}>
          {history.map((k) => (
            <li key={k} className={styles.row}>
              <span className={styles.rowName}>✔ {t(`townhall.hen.event.${k}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export type TradeTab = "buy" | "sell" | "rare";
const TRADE_TABS: readonly TradeTab[] = ["buy", "sell", "rare"];

/** Сколько партий товара можно купить сейчас: запас, слитки, место на складе (каждая партия: +штук, -слитки). */
export function tradeBuyMax(world: KingdomWorld, id: number): number {
  const g = TRADE_GOODS[id];
  if (!g) return 0;
  const byGold = Math.floor((world.store.B ?? 0) / g.buy);
  const net = g.lot - g.buy;
  const byRoom = net > 0 ? Math.floor(Math.max(0, world.storeCap - world.stored) / net) : TRADE_MAX_QTY;
  return Math.max(0, Math.min(world.tradeStockLeft(id), byGold, byRoom, TRADE_MAX_QTY));
}

/** Сколько партий можно продать сейчас: что лежит на складе и лимит приёма. */
export function tradeSellMax(world: KingdomWorld, id: number): number {
  const g = TRADE_GOODS[id];
  if (!g || g.sell < 1) return 0;
  return Math.max(0, Math.min(world.tradeIntakeLeft(id), Math.floor((world.store[g.code] ?? 0) / g.lot), TRADE_MAX_QTY));
}

/** «Международная торговля»: покупка и продажа ресурсов, редкие товары по ротации, запасы и лимиты, таймер обновления, подтверждение сделки. */
export function TownhallTrade({ world, onTrade, emoji, initial }: TownhallSectionProps & { emoji?: Record<string, string>; initial?: { tab?: TradeTab; ask?: { op: "buy" | "sell"; id: number; n: number } } }): ReactNode {
  const t = useTranslations("kingdom");
  const [tab, setTab] = useState<TradeTab>(initial?.tab ?? "buy");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [ask, setAsk] = useState<{ op: "buy" | "sell"; id: number; n: number } | null>(initial?.ask ?? null);
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const tick = () => setNowMs(performance.now());
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, []);
  const em = emoji ?? {};
  const left = Math.ceil(tradeLeftMs(world.clockMs(nowMs)) / 1000);
  const timer = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const ids = [...TRADE_GOODS.keys()].filter((i) => (tab === "sell" ? TRADE_SELLABLE.includes(i) : tab === "rare" ? TRADE_GOODS[i].rare && tradeInStock(world.seed, world.shop.p, i) : !TRADE_GOODS[i].rare));
  const open = world.tradeOpen;
  return (
    <>
      <p className={styles.line}>
        <b>
          {em.B ?? "🥇"} {t("trade.balance", { n: world.store.B ?? 0 })}
        </b>{" "}
        · <span title={t("trade.refreshHint")}>⏳ {t("trade.refresh", { time: timer })}</span>
      </p>
      <div className={styles.tabs} role="tablist" aria-label={t("trade.title")}>
        {TRADE_TABS.map((x) => (
          <button
            key={x}
            type="button"
            role="tab"
            aria-selected={tab === x}
            className={`${styles.tab} ${tab === x ? styles.tabOn : ""}`}
            onClick={() => {
              setTab(x);
              setAsk(null);
            }}
          >
            {t(`trade.tab.${x}`)}
          </button>
        ))}
      </div>
      {tab === "rare" ? <small className={styles.dim}>{t("trade.rareHint", { n: TRADE_RARE_SLOTS })}</small> : null}
      {tab === "sell" ? <small className={styles.dim}>{t("trade.sellHint")}</small> : null}
      {ids.length === 0 ? (
        <small className={styles.dim}>{t("trade.empty")}</small>
      ) : (
        <ul className={styles.rows}>
          {ids.map((id) => {
            const g = TRADE_GOODS[id];
            const sell = tab === "sell";
            const max = sell ? tradeSellMax(world, id) : tradeBuyMax(world, id);
            const n = Math.max(1, Math.min(Math.max(1, max), qty[id] ?? 1));
            const price = (sell ? g.sell : g.buy) * n;
            const asking = ask?.id === id && ask.op === (sell ? "sell" : "buy");
            const stockLeft = sell ? world.tradeIntakeLeft(id) : world.tradeStockLeft(id);
            const full = (sell ? g.intake : g.stock) > 0 && stockLeft === 0;
            const why = sell ? ((world.store[g.code] ?? 0) < g.lot ? "trade.noGoods" : stockLeft === 0 ? "trade.intakeFull" : "") : stockLeft === 0 ? "trade.soldOut" : (world.store.B ?? 0) < g.buy ? "trade.noGold" : max < 1 ? "trade.noRoom" : "";
            return (
              <li key={id} className={styles.row} title={g.rare ? t(`trade.hint.${g.code}`) : undefined}>
                <span className={styles.rowName}>
                  {em[g.code]} {t(`res.${g.code}`)} ×{g.lot}
                </span>
                <b>
                  {em.B ?? "🥇"} {sell ? g.sell : g.buy}
                </b>
                <small className={styles.toolHint}>{sell ? t("trade.intake", { n: stockLeft, max: g.intake }) : t("trade.stock", { n: stockLeft, max: g.stock })}</small>
                {asking && ask ? (
                  <span className={styles.stepper}>
                    <b>{t(sell ? "trade.confirmSell" : "trade.confirmBuy", { n: ask.n * g.lot, name: t(`res.${g.code}`), price: ask.n * (sell ? g.sell : g.buy) })}</b>
                    <button
                      type="button"
                      className={styles.small}
                      onClick={() => {
                        onTrade?.(ask.op, ask.id, ask.n);
                        setAsk(null);
                      }}
                    >
                      {t("trade.yes")}
                    </button>
                    <button type="button" className={styles.small} onClick={() => setAsk(null)}>
                      {t("trade.cancel")}
                    </button>
                  </span>
                ) : (
                  <span className={styles.stepper}>
                    <button type="button" aria-label="-" disabled={max < 1 || n <= 1} onClick={() => setQty({ ...qty, [id]: n - 1 })}>
                      −
                    </button>
                    <b>{max < 1 ? 0 : n}</b>
                    <button type="button" aria-label="+" disabled={max < 1 || n >= max} onClick={() => setQty({ ...qty, [id]: n + 1 })}>
                      +
                    </button>
                    <button type="button" className={styles.small} disabled={max < 1 || n >= max} onClick={() => setQty({ ...qty, [id]: max })}>
                      {t("trade.max")}
                    </button>
                    <button type="button" className={styles.small} disabled={!open || max < 1 || !onTrade} onClick={() => setAsk({ op: sell ? "sell" : "buy", id, n })}>
                      {t(sell ? "trade.sell" : "trade.buy", { price })}
                    </button>
                  </span>
                )}
                {max < 1 && why ? <small className={styles.dim}>{t(why)}</small> : full ? <small className={styles.dim}>{t(sell ? "trade.intakeFull" : "trade.soldOut")}</small> : null}
              </li>
            );
          })}
        </ul>
      )}
      <small className={styles.dim}>{t("trade.footer")}</small>
    </>
  );
}

interface Props extends TownhallSectionProps {
  emoji: Record<string, string>;
  onClose: () => void;
}

/** Цена в монетах рынка одной единицы кода (0 - не продаётся). */
const coinOf = (code: string): number => MARKET.value[code] ?? 0;

/** Казна королевства: сколько стоит всё, что лежит на общем складе, по курсам рынка (монеты). */
export function treasuryOf(store: Record<string, number>): { total: number; top: [string, number, number][] } {
  const rows: [string, number, number][] = [];
  let total = 0;
  for (const [code, n] of Object.entries(store)) {
    const v = coinOf(code) * n;
    if (n > 0 && v > 0) {
      rows.push([code, n, v]);
      total += v;
    }
  }
  rows.sort((a, b) => b[2] - a[2]);
  return { total, top: rows.slice(0, 5) };
}

export default function KingdomTownhall({ world, site, onUse, onTrade, emoji, onClose }: Props) {
  const t = useTranslations("kingdom");
  const [tab, setTab] = useState<TownhallTabId>("overview");
  const def = SITES[site];
  const st = world.sites[site];
  const name = t("buildings.townhall");

  const head = (
    <div className={styles.head}>
      <b>{name}</b>
      <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
        <X size={16} />
      </button>
    </div>
  );

  // площадка: строится одним действием со склада
  if (!st.built) {
    const costs = world.storeCostOf(site);
    const ok = world.canPayStoreBuild(site);
    return (
      <div className={`${styles.panel} ${styles.panelWide}`} role="dialog" aria-label={name} onPointerDown={(e) => e.stopPropagation()}>
        {head}
        <p className={styles.line}>{t("townhall.buildInfo")}</p>
        <span className={styles.costs}>
          {costs.map(([c, n]) => {
            const have = world.funds()[c] ?? 0;
            return (
              <span key={c} className={`${styles.cost} ${have >= n ? styles.costOk : styles.costLack}`}>
                {emoji[c]} {t(`res.${c}`)} {have}/{n}
              </span>
            );
          })}
        </span>
        <button type="button" className={styles.primary} disabled={!ok} onClick={() => onUse(site, "H")}>
          {t("townhall.build")}
        </button>
        <small className={styles.dim}>{ok ? t("townhall.buildReady") : t("townhall.buildNeed")}</small>
      </div>
    );
  }

  const h = world.health();
  const open = SITES.filter((d) => d.chapter <= world.chapter);
  const builtN = world.sites.filter((s, i) => s.built && SITES[i].chapter <= world.chapter).length;
  const chDef = CHAPTERS[world.chapter - 1];
  const goals = chDef ? chDef.goals.map((g) => world.goalProgress(g)) : [];
  const goalsDone = goals.filter((g) => g.done).length;
  const treasury = treasuryOf(world.store);
  const sectionProps: TownhallSectionProps = { world, site, onUse, onTrade };

  const overview = () => (
    <>
      <p className={styles.line}>
        <b>{world.name || t("townhall.unnamed")}</b>
      </p>
      <ul className={styles.rows}>
        <li className={styles.row}>
          <span className={styles.rowName}>🐑 {t("townhall.residents")}</span>
          <b>{world.residents.length}</b>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>🛡️ {t("townhall.guards")}</span>
          <b>{h.guards}</b>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>🩺 {t("townhall.health")}</span>
          <span>
            <span title={t("panel.healthy")}>🐑 {h.ok}</span>
            <span title={t("panel.wounded")}> · 🩹 {h.wounded}</span>
            <span title={t("panel.taken")}> · ⛓️ {h.taken}</span>
            <span title={t("panel.cursed")}> · 🐺 {h.cursed}</span>
          </span>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>🏠 {t("townhall.buildings")}</span>
          <b>
            {builtN}/{open.length}
          </b>
        </li>
        <li className={styles.row}>
          <span className={styles.rowName}>📜 {t("townhall.chapter")}</span>
          <span>
            {chDef ? (
              <>
                <b>{subLabel(world.chapter)}</b> · {t(`chapters.list.${world.chapter}.title`)} · {goalsDone}/{goals.length}
              </>
            ) : (
              <b>{t("allDone")}</b>
            )}
          </span>
        </li>
      </ul>
      <b>{t("townhall.stock")}</b>
      <span className={styles.costs}>
        {(["w", "s", "i"] as const).map((c) => (
          <span key={c} className={styles.cost}>
            {emoji[c]} {t(`res.${c}`)} {world.store[c] ?? 0}
          </span>
        ))}
        <span className={styles.cost}>
          {emoji.f} {t("townhall.food")} {world.foodTotal()}
        </span>
        <span className={styles.cost}>
          {emoji.l} {t("res.l")} {world.store.l ?? 0}
        </span>
      </span>
      <small className={styles.dim}>
        {t("townhall.capacity", { n: world.stored, cap: world.storeCap })}
      </small>
    </>
  );

  const treasuryTab = () => (
    <>
      <p className={styles.line}>
        <b>🪙 {treasury.total}</b> · {t("townhall.treasuryValue")}
      </p>
      {treasury.top.length === 0 ? (
        <small className={styles.dim}>{t("townhall.treasuryEmpty")}</small>
      ) : (
        <ul className={styles.rows}>
          {treasury.top.map(([code, n, v]) => (
            <li key={code} className={styles.row}>
              <span className={styles.rowName}>
                {emoji[code]} {t(`res.${code}`)} ×{n}
              </span>
              <b>🪙 {v}</b>
            </li>
          ))}
        </ul>
      )}
      <small className={styles.dim}>{t("townhall.treasuryHint")}</small>
    </>
  );

  const body = (id: TownhallTabId): ReactNode => {
    if (id === "overview") return overview();
    if (id === "treasury") return treasuryTab();
    if (id === "diplomacy") return <TownhallDiplomacy {...sectionProps} />;
    return <TownhallTrade {...sectionProps} emoji={emoji} />;
  };

  const cur = TOWNHALL_TABS.find((x) => x.id === tab) ?? TOWNHALL_TABS[0];
  const locked = !townhallTabOpen(cur.id, world);
  const lockText = world.chapter < cur.unlockChapter ? t("townhall.locked", { n: cur.unlockChapter }) : t(cur.id === "diplomacy" ? "townhall.lockedPact" : "townhall.lockedTrade");
  void def;

  return (
    <div className={`${styles.panel} ${styles.panelWide}`} role="dialog" aria-label={name} onPointerDown={(e) => e.stopPropagation()}>
      {head}
      <div className={styles.tabs} role="tablist">
        {TOWNHALL_TABS.map((x) => {
          const lock = !townhallTabOpen(x.id, world);
          return (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className={`${styles.tab} ${tab === x.id ? styles.tabOn : ""}`} onClick={() => setTab(x.id)}>
              {lock ? <Lock size={12} aria-hidden /> : null} {t(`townhall.tab.${x.id}`)}
            </button>
          );
        })}
      </div>
      {locked ? (
        <p className={styles.line}>
          <Lock size={14} aria-hidden /> {lockText}
        </p>
      ) : (
        body(cur.id)
      )}
    </div>
  );
}
