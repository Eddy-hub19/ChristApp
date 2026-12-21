"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { HEN, HEN_GIVE_MAX, HEN_RES, scaled } from "./kingdomMap";
import { RES_EMOJI } from "./KingdomPanel";
import type { KingdomWorld } from "./kingdomWorld";
import styles from "./KingdomPanel.module.scss";

interface Props {
  world: KingdomWorld;
  /** Передать королю `n` единиц ресурса `res` (`w`, `s`, `f`, `i`) из общего склада овечек. */
  onGive: (res: string, n: number) => void;
  /** Начать ремонт постройки. */
  onFix: (id: number) => void;
  /** Начать оборону. */
  onStart: () => void;
  onClose: () => void;
}

/** Запас ресурса на общем складе: для еды - любая съедобная еда (как считает сервер). */
export function henStock(world: KingdomWorld, res: (typeof HEN_RES)[number]): number {
  return res === "f" ? world.foodTotal() : (world.store[res] ?? 0);
}

/** Сколько ещё можно передать (не больше, чем нужно королевству, и не больше, чем лежит на складе). */
export function henGiveMax(world: KingdomWorld, res: (typeof HEN_RES)[number]): number {
  const i = HEN_RES.indexOf(res);
  const left = Math.max(0, world.henNeed(res) - world.hen.d[i]);
  return Math.min(left, henStock(world, res), HEN_GIVE_MAX);
}

/** Панель короля курочек: помощь королевству (поставки с подтверждением), ремонт, оборона, соглашение. Состояние читаем из мира 4 раза в секунду. */
export default function KingdomHenPanel({ world, onGive, onFix, onStart, onClose }: Props) {
  const t = useTranslations("kingdom");
  const [, setTick] = useState(0);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [ask, setAsk] = useState<{ res: (typeof HEN_RES)[number]; n: number } | null>(null);
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 250);
    return () => clearInterval(id);
  }, []);
  const h = world.hen;
  const near = world.nearFix();
  const fixed = world.henFixedCount();
  const cost = Object.entries(HEN.repair.cost).map(([c, n]) => ({ c, n: scaled(n, world.solo) }));
  const canPay = cost.every(({ c, n }) => (world.store[c] ?? 0) >= n);
  const defKey = h.def === 3 ? "done" : h.def === 2 ? "wave" : h.def === 1 ? "prep" : world.henCanStart() ? "ready" : "locked";

  return (
    <div className={styles.panel} role="dialog" aria-label={t("hen.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>👑 {t("hen.title")}</b>
        <span className={styles.lvl}>{t(h.pact ? "hen.pactYes" : "hen.pactNo")}</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      <small className={styles.toolHint}>{t("hen.help")}</small>

      <p className={styles.line}>
        <b>{t("hen.deliveries")}</b>
      </p>
      <ul className={styles.rows}>
        {HEN_RES.map((res, i) => {
          const need = world.henNeed(res);
          const got = Math.min(need, h.d[i]);
          const max = henGiveMax(world, res);
          const n = Math.max(1, Math.min(max, qty[res] ?? Math.min(max, 10)));
          const full = got >= need;
          const asking = ask?.res === res;
          return (
            <li key={res} className={`${styles.row} ${styles.henRow}`}>
              <span className={styles.rowName}>
                {RES_EMOJI[res]} {t(`hen.res.${res}`)}
              </span>
              <div className={styles.meter} style={{ flex: "1 1 110px" }} aria-label={t(`hen.res.${res}`)}>
                <span style={{ width: `${Math.min(100, (100 * got) / need)}%`, background: full ? "#6fcf5f" : "#e0a93a" }} />
                <b>
                  {got}/{need}
                </b>
              </div>
              {full ? (
                <span className={styles.max}>✓ {t("hen.delivered")}</span>
              ) : asking ? (
                <span className={styles.stepper}>
                  <b>{t("hen.confirm", { n: ask.n, name: t(`hen.res.${res}`) })}</b>
                  <button
                    type="button"
                    className={styles.small}
                    onClick={() => {
                      onGive(res, ask.n);
                      setAsk(null);
                    }}
                  >
                    {t("hen.yes")}
                  </button>
                  <button type="button" className={styles.small} onClick={() => setAsk(null)}>
                    {t("hen.cancel")}
                  </button>
                </span>
              ) : (
                <span className={styles.stepper}>
                  <button type="button" aria-label="-" disabled={max < 1 || n <= 1} onClick={() => setQty({ ...qty, [res]: Math.max(1, n - 10) })}>
                    −
                  </button>
                  <b>{max < 1 ? 0 : n}</b>
                  <button type="button" aria-label="+" disabled={max < 1 || n >= max} onClick={() => setQty({ ...qty, [res]: Math.min(max, n + 10) })}>
                    +
                  </button>
                  <button type="button" className={styles.small} disabled={max < 1 || n >= max} onClick={() => setQty({ ...qty, [res]: max })}>
                    {t("hen.all")}
                  </button>
                  <button type="button" className={styles.small} disabled={max < 1} onClick={() => setAsk({ res, n })}>
                    {t("hen.give")}
                  </button>
                </span>
              )}
              <small className={styles.toolHint}>{t("hen.stock", { n: henStock(world, res) })}</small>
            </li>
          );
        })}
      </ul>

      <p className={styles.line}>
        <b>{t("hen.repairs", { n: fixed, total: HEN.repairs.length })}</b>
      </p>
      <ul className={styles.rows}>
        {HEN.repairs.map((o) => {
          const ok = ((h.fix >> o.id) & 1) === 1;
          const busy = world.henJobs.has(o.id);
          return (
            <li key={o.id} className={styles.row}>
              <span className={styles.rowName}>
                {ok ? "✅" : "🔨"} {t(`hen.repair.${o.id}`)}
              </span>
              {ok ? (
                <span className={styles.max}>{t("hen.fixed")}</span>
              ) : (
                <>
                  <span className={styles.costs}>
                    {cost.map(({ c, n }) => (
                      <span key={c} className={`${styles.cost} ${(world.store[c] ?? 0) >= n ? styles.costOk : styles.costLack}`}>
                        {RES_EMOJI[c]} {n}
                      </span>
                    ))}
                  </span>
                  <button type="button" className={styles.small} disabled={near !== o.id || busy || !canPay} onClick={() => onFix(o.id)}>
                    {busy ? t("hen.fixing") : t("hen.fix")}
                  </button>
                  {near !== o.id ? <small className={styles.toolHint}>{t("hen.goNear")}</small> : null}
                </>
              )}
            </li>
          );
        })}
      </ul>

      <p className={styles.line}>
        <b>{t("hen.defense")}</b> · {t(`hen.defense_${defKey}`, { wave: Math.min(h.total, h.waves + 1), total: h.total, left: h.left })}
      </p>
      <div className={styles.rowBtns}>
        <button type="button" disabled={defKey !== "ready"} onClick={onStart}>
          🛡️ {t("hen.defenseStart")}
        </button>
      </div>
    </div>
  );
}
