"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import {
  MAX_LEVEL,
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
  marketGet,
  type StoreCode,
} from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import styles from "./KingdomPanel.module.scss";

export const RES_EMOJI: Record<string, string> = { w: "🪵", s: "🪨", f: "🌾", i: "⛏️", a: "🍎", p: "🍐", b: "🫐", h: "🌾", r: "🍞", c: "💎" };
const TOOL_EMOJI = ["⚔️", "🪓", "⛏️", "🎒"];
/** Значение характеристики инструмента на уровне `lvl` (меч: урон, топор/кирка: % ускорения, рюкзак: + к вместимости). */
const toolStat = (tool: number, lvl: number) => (tool === 0 ? 1 + lvl : tool === 3 ? 4 * lvl : 12 * lvl);

interface Props {
  world: KingdomWorld;
  site: number;
  onUse: (site: number, op: string, a?: string | number, b?: number) => void;
  onClose: () => void;
}

/** Мелкая контекстная панель здания (без интерьеров): склад, отдых в доме, кузница, улучшение. Состояние читаем из мира 4 раза в секунду. */
export default function KingdomPanel({ world, site, onUse, onClose }: Props) {
  const t = useTranslations("kingdom");
  const [nowMs, setNowMs] = useState(0);
  const [give, setGive] = useState("w");
  const [get, setGet] = useState("s");
  const [lots, setLots] = useState(1);
  useEffect(() => {
    const id = setInterval(() => setNowMs(performance.now()), 250);
    return () => clearInterval(id);
  }, []);
  const def = SITES[site];
  const st = world.sites[site];
  if (!def || !st?.built) return null;
  const solo = world.solo;
  const name = t(`buildings.${def.type}`);
  const canUpgrade = world.chapter > def.chapter && st.level < MAX_LEVEL && def.type !== "market";

  const costRow = (costs: [string, number][]) => (
    <span className={styles.costs}>
      {costs.map(([c, n]) => {
        const ok = (world.store[c] ?? 0) >= n;
        return (
          <span key={c} className={`${styles.cost} ${ok ? styles.costOk : styles.costLack}`}>
            {RES_EMOJI[c]} {world.store[c] ?? 0}/{n}
          </span>
        );
      })}
    </span>
  );

  const storage = () => {
    const list = storeResOf(world.chapter);
    const free = Math.max(0, world.cap - world.carried);
    return (
      <>
        <div className={styles.meter} aria-label={t("panel.capacity")}>
          <span style={{ width: `${Math.min(100, (100 * world.stored) / Math.max(1, world.storeCap))}%` }} />
          <b>
            {world.stored}/{world.storeCap}
          </b>
        </div>
        <button type="button" className={styles.primary} disabled={world.carried === 0} onClick={() => onUse(site, "D")}>
          {t("panel.depositAll")} ({world.carried})
        </button>
        <ul className={styles.rows}>
          {list.map(({ code }) => {
            const have = world.store[code] ?? 0;
            const mine = world.carriedOf(code);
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
                  {[1, 5].map((n) => (
                    <button key={n} type="button" disabled={have < 1 || free < 1} onClick={() => onUse(site, "t", code, Math.min(n, have))}>
                      {n}
                    </button>
                  ))}
                  <button type="button" disabled={have < 1 || free < 1} onClick={() => onUse(site, "f", code)} aria-label={t("panel.fill")}>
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
              {i < here.length ? "🐑" : ""}
            </span>
          ))}
        </div>
        <p className={styles.line}>
          {t("panel.residents", { n: here.length })} · {t("panel.adults", { n: here.length - kids })} · {t("panel.kids", { n: kids })}
          {here.length >= cap ? ` · ${t("panel.houseFull")}` : ""}
        </p>
        <p className={styles.line}>{t("panel.population", { n: world.population, cap: world.popCap })}</p>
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

  const market = () => {
    const list = MARKET_CODES.filter((c) => storeResOf(world.chapter).some((r) => r.code === c));
    const maxLots = Math.max(1, Math.min(MARKET.maxLots, Math.floor((world.store[give] ?? 0) / MARKET.lot)));
    const n = Math.min(lots, maxLots);
    const got = marketGet(give, get, n);
    const ok = give !== get && got > 0 && (world.store[give] ?? 0) >= MARKET.lot * n;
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

  const forge = () => (
    <ul className={styles.rows}>
      {TOOL_KEYS.map((k, i) => {
        const lvl = world.tools[i] ?? 0;
        const costs = toolCost(k, lvl, solo);
        const ok = costs.length > 0 && costs.every(([c, n]) => (world.store[c] ?? 0) >= n);
        return (
          <li key={k} className={`${styles.row} ${styles.toolRow}`}>
            <span className={styles.rowName}>
              {TOOL_EMOJI[i]} {t(`tool.${k}`)}
              <span className={styles.pips} aria-label={t("panel.level", { n: lvl })}>
                {[0, 1, 2].map((p) => (
                  <i key={p} className={p < lvl ? styles.pipOn : ""} />
                ))}
              </span>
            </span>
            <span className={styles.toolHint}>
              {t(`tool.${k}Stat`, { n: toolStat(i, lvl) })}
              {costs.length ? (
                <>
                  {" → "}
                  <b>{t(`tool.${k}Stat`, { n: toolStat(i, lvl + 1) })}</b>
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
  );

  const info = () => {
    switch (def.type) {
      case "market":
        return <p className={styles.line}>{t("panel.trades", { n: world.stats.trade })}</p>;
      case "sawmill":
      case "farm":
      case "bakery":
        return (
          <p className={styles.line}>
            {t("panel.stock", { n: st.stock })} · {t(`panel.${def.type}Info`)}
          </p>
        );
      case "tower":
        return (
          <p className={styles.line}>
            {t("panel.towerStats", { dmg: st.level, range: towerRange(st.level) })}
          </p>
        );
      case "castle":
        return (
          <>
            <p className={styles.line}>{t("panel.residents", { n: world.villagers })}</p>
            <p className={styles.line}>{t("panel.campaign", { n: Math.min(world.chapter, CHAPTERS.length), total: CHAPTERS.length })}</p>
            <p className={styles.line}>{t("panel.kills", { n: world.stats.kills })}</p>
          </>
        );
      default:
        return null;
    }
  };

  const costs = canUpgrade ? (upgradeCost(def, st.level + 1, solo) as [string, number][]) : [];
  const upOk = costs.length > 0 && costs.every(([c, n]) => (world.store[c as StoreCode] ?? 0) >= n);

  return (
    <div className={styles.panel} role="dialog" aria-label={name} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>{name}</b>
        <span className={styles.lvl}>{t("panel.level", { n: st.level })}</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      {def.type === "storage" ? storage() : null}
      {def.type === "house" ? house() : null}
      {def.type === "forge" ? forge() : null}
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
