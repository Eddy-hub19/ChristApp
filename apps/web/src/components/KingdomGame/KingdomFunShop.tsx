"use client";

/** Витрина аксессуаров и развлечений в магазине королевства. */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ACT, WEAR_IDS, drawCarpet, drawInstrument, drawSwing, drawWear, funMask, type FunId } from "./kingdomFun";
import { drawKingdomSheep } from "./kingdomSkins";
import { buyKingdomFun, setKingdomWear, type KingdomShopState } from "./kingdomApi";
import styles from "./KingdomShop.module.scss";

const GROUPS: readonly { key: string; ids: readonly FunId[] }[] = [
  { key: "funAccessories", ids: WEAR_IDS },
  { key: "funDecor", ids: ["swing"] },
  { key: "funFun", ids: ["dance"] },
  { key: "funMusic", ids: ["guitar", "flute"] },
];

/** Картинка предмета: та же отрисовка, что и в игре. */
function Preview({ id, skin, wear, size = 64 }: { id?: FunId | "carpet"; skin: number; wear?: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (id === "swing") return drawSwing(c, size / 2, size * 0.82, size / 150, 0, [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }]);
    if (id === "carpet") return drawCarpet(c, size / 2, size / 2, size / 130, -0.3, 0, 500, false);
    const r = size * 0.3;
    c.save();
    c.translate(size / 2, size / 2);
    drawKingdomSheep(c, skin, r, -0.5, 0, 0, dpr, 0);
    drawWear(c, wear ?? (id && id !== "dance" ? funMask([id]) : 0), r, -0.5, 0, 0, 0, false);
    c.restore();
    if (id === "guitar" || id === "flute") drawInstrument(c, id === "guitar" ? ACT.guitar : ACT.flute, size / 2, size / 2, r, 1, 0);
  }, [id, skin, wear, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />;
}

interface Props {
  s: KingdomShopState;
  skin: number;
  busy: boolean;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
  onChanged: () => void;
  price: (n: number) => React.ReactNode;
}

export default function KingdomFunShop({ s, skin, busy, run, onChanged, price }: Props) {
  const t = useTranslations("kingdom.shop");
  const worn = s.wear ?? [];
  const toggle = (id: FunId) => void run(() => setKingdomWear(worn.includes(id) ? worn.filter((x) => x !== id) : [...worn, id]), onChanged);
  return (
    <>
      {GROUPS.map((g) => (
        <section key={g.key} className={styles.sec}>
          <h4>{t(g.key)}</h4>
          {g.key === "funAccessories" ? (
            <div className={styles.outfit}>
              <Preview skin={skin} wear={funMask(worn)} size={96} />
              <span>{t("funPreview")}</span>
            </div>
          ) : null}
          <div className={styles.skins}>
            {g.ids.map((id) => {
              const item = s.fun?.find((x) => x.id === id);
              if (!item) return null;
              const wearable = (WEAR_IDS as readonly string[]).includes(id);
              const on = worn.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  title={t(`funDesc.${id}`)}
                  className={`${styles.skinCard} ${on ? styles.skinOn : ""}`}
                  disabled={busy || (item.owned ? !wearable : s.rubies < item.price)}
                  aria-pressed={wearable && item.owned ? on : undefined}
                  onClick={() => (item.owned ? toggle(id) : void run(() => buyKingdomFun(id, item.price), onChanged))}
                >
                  <Preview id={id} skin={skin} />
                  <span>{t(`funNames.${id}`)}</span>
                  <em>{t(`funDesc.${id}`)}</em>
                  <small>{!item.owned ? price(item.price) : wearable ? (on ? t("funTakeOff") : t("wear")) : t("funOwned")}</small>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {s.carpet ? (
        <section className={styles.sec}>
          <h4 className={styles.vip}>★ {t("premium")}</h4>
          <div className={styles.outfit}>
            <Preview id="carpet" skin={skin} size={130} />
            <b>{t("funCarpetName")}</b>
          </div>
          <p className={styles.note}>{t("funCarpetNote", { fly: s.carpet.flyMs / 1000, cd: s.carpet.cooldownMs / 1000 })}</p>
          <p className={styles.note}>{s.carpet.premium ? t("funCarpetUse") : t("funCarpetLocked")}</p>
        </section>
      ) : null}
    </>
  );
}
