"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { CAMP, POT_CODE, RECIPES } from "./kingdomMap";
import { RES_EMOJI } from "./KingdomPanel";
import type { KingdomWorld } from "./kingdomWorld";
import styles from "./KingdomPanel.module.scss";

interface Props {
  world: KingdomWorld;
  campId: number;
  /** Действие у костра (сообщение `cf`): l зажечь/потушить, w дрова, p казан, c варить, x отменить, t забрать, s сесть/встать, r убрать. */
  onAct: (op: string, id?: number, arg?: number) => void;
  onClose: () => void;
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Компактная панель костра: огонь, дрова, казан, рецепты и прогресс, готовые блюда. Состояние читаем из мира 4 раза в секунду. */
export default function KingdomCampPanel({ world, campId, onAct, onClose }: Props) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const [nowMs, setNowMs] = useState(() => performance.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(performance.now()), 250);
    return () => clearInterval(id);
  }, []);
  const camp = world.camps.find((c) => c.id === campId);
  if (!camp) return null;
  const me = world.me;
  const fuel = world.campFuel(camp, nowMs);
  const rc = RECIPES[camp.recipe];
  const cooking = !!rc;
  const running = world.campCooking(camp, nowMs);
  const progress = rc ? world.campCookMs(camp, nowMs) / rc.ms : 0;
  const store = (c: string) => world.store[c] ?? 0;
  const wood = world.carriedOf("w") + store("w");
  const pots = store(POT_CODE);
  const sitting = !!me?.sit;
  const stateKey = camp.lit ? "lit" : fuel > 0 ? "unlit" : "nofuel";
  const fuelFull = fuel + CAMP.fuelPerWoodMs > CAMP.fuelMaxMs + 1;
  const funds = world.funds();
  const have = (codes: readonly string[]) => codes.reduce((n, c) => n + (funds[c] ?? 0), 0);
  const emojiOf = (codes: readonly string[]) => RES_EMOJI[codes[0]] ?? "";
  const dishes = [...camp.ready].reduce<Record<string, number>>((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {});

  return (
    <div className={styles.panel} role="dialog" aria-label={t("camp.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>🔥 {t("camp.title")}</b>
        <span className={styles.lvl}>{t(`camp.state.${stateKey}`)}</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>

      <div className={styles.meter} aria-label={t("camp.fuel")}>
        <span style={{ width: `${Math.min(100, (100 * fuel) / CAMP.fuelMaxMs)}%`, background: camp.lit ? "#ff9d3c" : "#8d8d8d" }} />
        <b>{fuel > 0 ? t("camp.fuelLeft", { time: mmss(fuel) }) : t("camp.fuelEmpty")}</b>
      </div>
      <div className={styles.rowBtns}>
        <button type="button" disabled={wood < 1 || fuelFull} onClick={() => onAct("w", camp.id, 1)}>
          🪵 {t("camp.addWood")} ({wood})
        </button>
        <button type="button" disabled={!camp.lit && fuel <= 0} onClick={() => onAct("l", camp.id, camp.lit ? 0 : 1)}>
          {camp.lit ? t("camp.extinguish") : t("camp.light")}
        </button>
        <button type="button" onClick={() => onAct("s", camp.id)}>
          {sitting ? t("camp.stand") : t("camp.sit")}
        </button>
      </div>
      <small className={styles.toolHint}>{t("camp.woodHint")}</small>

      <div className={styles.row}>
        <span className={styles.rowName}>
          {RES_EMOJI[POT_CODE]} {t("camp.pot")}
        </span>
        <span className={camp.pot ? styles.max : styles.toolHint}>{camp.pot ? t("camp.potOn") : t("camp.potHave", { n: pots })}</span>
        {camp.pot ? (
          <button type="button" className={styles.small} disabled={cooking && !!rc?.needsPot} onClick={() => onAct("p", camp.id, 0)}>
            {t("camp.potRemove")}
          </button>
        ) : (
          <button type="button" className={styles.small} disabled={pots < 1} onClick={() => onAct("p", camp.id, 1)}>
            {t("camp.potInstall")}
          </button>
        )}
      </div>
      {!camp.pot && pots < 1 ? <small className={styles.toolHint}>{t("camp.potForge")}</small> : null}

      <p className={styles.line}>
        <b>{t("camp.recipes")}</b>
      </p>
      <ul className={styles.rows}>
        {RECIPES.map((r) => {
          const ok = r.inputs.every((i) => have(i.codes) >= i.n);
          const busy = cooking;
          const blocked = (r.needsPot && !camp.pot) || !camp.lit;
          return (
            <li key={r.id} className={`${styles.row} ${styles.toolRow}`}>
              <span className={styles.rowName}>
                {RES_EMOJI[r.code]} {t(`camp.recipe${r.id}`)}
              </span>
              <span className={styles.toolHint}>
                {t("camp.recipeInfo", { sec: Math.round(r.ms / 1000), heal: (r.heal / 2).toLocaleString(locale) })}
                {r.needsPot ? ` · ${RES_EMOJI[POT_CODE]} ${t("camp.needPot")}` : ""}
              </span>
              <button type="button" className={styles.small} disabled={!ok || busy || blocked} onClick={() => onAct("c", camp.id, r.id)}>
                {t("camp.cook")}
              </button>
              <span className={styles.costs}>
                {r.inputs.map((i, k) => (
                  <span key={k} className={`${styles.cost} ${have(i.codes) >= i.n ? styles.costOk : styles.costLack}`}>
                    {emojiOf(i.codes)} {Math.min(have(i.codes), 99)}/{i.n}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {!camp.lit ? <small className={styles.toolHint}>{t("camp.needFire")}</small> : null}

      {cooking && rc ? (
        <div className={styles.upgrade}>
          <span>
            {RES_EMOJI[rc.code]} {t(`camp.recipe${rc.id}`)}
          </span>
          <div className={styles.meter} style={{ flex: "1 1 120px" }}>
            <span style={{ width: `${Math.min(100, Math.round(progress * 100))}%`, background: running ? "#6fcf5f" : "#c9a43a" }} />
            <b>{running ? t("camp.cooking", { sec: Math.ceil((rc.ms * (1 - progress)) / 1000) }) : t(camp.lit ? "camp.pausedPot" : "camp.pausedFire")}</b>
          </div>
          <button type="button" className={styles.small} onClick={() => onAct("x", camp.id)}>
            {t("camp.cancel")}
          </button>
        </div>
      ) : null}

      {camp.ready.length > 0 ? (
        <div className={styles.upgrade}>
          <span>{t("camp.ready")}</span>
          <span className={styles.costs}>
            {Object.entries(dishes).map(([c, n]) => (
              <span key={c} className={`${styles.cost} ${styles.costOk}`}>
                {RES_EMOJI[c]} {t(`res.${c}`)} ×{n}
              </span>
            ))}
          </span>
          <button type="button" className={styles.small} onClick={() => onAct("t", camp.id)}>
            {t("camp.take")}
          </button>
          <small>{t("camp.takeHint")}</small>
        </div>
      ) : null}

      <div className={styles.upgrade}>
        <button type="button" className={styles.small} style={{ background: "rgba(255,255,255,0.14)" }} disabled={cooking} onClick={() => { onAct("r", camp.id); onClose(); }}>
          {t("camp.dismantle")}
        </button>
        <small>{t("camp.dismantleHint")}</small>
      </div>
    </div>
  );
}
