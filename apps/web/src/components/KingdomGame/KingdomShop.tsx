"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playSfx } from "./kingdomSound";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { EmeraldIcon } from "@/components/icons/game";
import { isLegendarySkin, isPremiumSkin, isSpecialSkin, isWinterSkin } from "@/lib/rubies";
import { skinOf } from "../FlockMiniGame/flockSkins";
import { WINGS } from "./kingdomMap";
import KingdomSkinPreview from "./kingdomSkins";
import KingdomWinterSkins from "./KingdomWinterSkins";
import KingdomFunShop from "./KingdomFunShop";
import { drawParrot } from "./kingdomParrot";
import { BODY_SCALE } from "./kingdomSkins";
import { buyKingdomBody, buyKingdomOceanSkin, buyKingdomParrot, buyKingdomSkin, buyKingdomSpeed, buyKingdomWings, fetchKingdomShop, KingdomRequestError, type KingdomShopState } from "./kingdomApi";
import styles from "./KingdomShop.module.scss";

/** Прирост скорости по уровням, %. Цены приходят с сервера. */
const SPEED_BONUS = [0, 6, 12, 18, 24];

function ParrotPreview() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(72 * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawParrot(c, 40, 50, 0.62);
  }, []);
  return <canvas ref={ref} style={{ width: 72, height: 72 }} aria-hidden />;
}

interface Props {
  /** Магазин на весь экран (лобби). */
  full?: boolean;
  /** Зимний пейзаж и палитра полноэкранного магазина. */
  winter?: boolean;
  skin: number;
  onClose: () => void;
  /** После покупки/смены: сообщить игре (скин, перерасчёт скорости). */
  onChanged: (skin?: number) => void;
  onWallet: () => void;
  /** Крылья надеты сейчас и переключатель (сервер проверяет доступ). */
  wingsOn?: boolean;
  onWings?: (on: boolean) => void;
  parrotOn?: boolean;
  onParrot?: (on: boolean) => void;
}

export default function KingdomShop({ skin, onClose, onChanged, onWallet, wingsOn = false, onWings, parrotOn = true, onParrot, full, winter }: Props) {
  const t = useTranslations("kingdom.shop");
  const [s, setS] = useState<KingdomShopState | null>(null);
  const wear = skin;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => void fetchKingdomShop().then(setS).catch(() => setMsg(t("error"))), [t]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
      playSfx("buy");
      after?.();
      onWallet();
      load();
    } catch (e) {
      const code = e instanceof KingdomRequestError ? e.code : undefined;
      if (code === "not_enough_emeralds") setMsg(t("notEnoughEmeralds"));
      else setMsg(code === "not_enough" ? t("notEnough") : code === "price_changed" ? t("priceChanged") : t("error"));
      if (code === "price_changed" || code === "owned") load();
    } finally {
      setBusy(false);
    }
  };

  const put = (id: number) => onChanged(id);

  const rubyAmount = (amount: number | string) => (
    <span className={styles.rubyAmount}>
      <RubyIcon title={t("currency")} />
      {amount}
    </span>
  );

  const emeraldAmount = (amount: number) => (
    <span className={styles.rubyAmount} role="img" aria-label={t("emeraldAmount", { amount })}>
      <EmeraldIcon size={14} aria-hidden />
      {amount}
    </span>
  );

  const buyWings = () => run(async () => {
    const purchase = await buyKingdomWings(s?.wingsPrice ?? 0);
    setS((current) => current && { ...current, ...purchase });
  }, () => onChanged());

  return (
    <div data-key-shop className={`${styles.shop} ${full ? styles.full : ""} ${full && winter ? styles.winter : ""}`} aria-modal={full || undefined} role="dialog" aria-label={t("title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>{t("title")}</b>
        <span className={styles.wallet}>{rubyAmount(s?.rubies ?? "…")}</span>
        {s?.vip ? <span className={styles.wallet}>{emeraldAmount(s.emeralds)}</span> : null}
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={18} />
        </button>
      </div>
      {msg ? <p className={styles.msg} role="alert">{msg}</p> : null}
      {s ? (
        <div className={styles.body}>
          <div className={styles.cols}>
          <section className={styles.sec}>
            <h4>{t("speed")}</h4>
            <div className={styles.row}>
              <div className={styles.pips} aria-label={t("speedLvl", { n: s.speedLvl })}>
                {Array.from({ length: Math.max(s.speedMax ?? 3, s.speedLvl) }, (_, i) => i + 1).map((l) => (
                  <i key={l} className={l <= s.speedLvl ? styles.pipOn : ""} />
                ))}
              </div>
              <span className={styles.note}>{SPEED_BONUS[s.speedLvl] ? t("speedNow", { n: SPEED_BONUS[s.speedLvl] }) : t("speedBase")}</span>
              {s.speedLvl < (s.speedMax ?? 3) ? (
                <button type="button" className={styles.buy} disabled={busy || s.rubies < s.speedPrice[s.speedLvl + 1]} onClick={() => void run(() => buyKingdomSpeed(s.speedPrice[s.speedLvl + 1]), () => onChanged())}>
                  +{SPEED_BONUS[s.speedLvl + 1] - SPEED_BONUS[s.speedLvl]}% · {rubyAmount(s.speedPrice[s.speedLvl + 1])}
                </button>
              ) : (
                <span className={styles.max}>{t("max")}</span>
              )}
            </div>
            {s.speedLvl === 3 && (s.speedMax ?? 3) === 3 ? <p className={styles.note}>{t("speedLater")}</p> : null}
          </section>

          <section className={styles.sec}>
            <h4>{t("body")}</h4>
            <div className={styles.chips}>
              {BODY_SCALE.map((_, b) => {
                const have = s.bodies.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    className={`${styles.chip} ${s.body === b ? styles.chipOn : ""}`}
                    disabled={busy || (!have && s.rubies < s.bodyPrice[b])}
                    onClick={() => void run(() => buyKingdomBody(b, have, have ? undefined : s.bodyPrice[b]), () => onChanged())}
                  >
                    <span>{t(`bodies.${b}`)}</span>
                    <small>{s.body === b ? t("worn") : have ? t("wear") : rubyAmount(s.bodyPrice[b])}</small>
                  </button>
                );
              })}
            </div>
          </section>

          {s.vip && onWings ? (
            <section className={styles.sec}>
              <h4 className={styles.vip}>★ {t("premium")}</h4>
              <div className={styles.skins}>
                <button
                  type="button"
                  className={`${styles.skinCard} ${wingsOn ? styles.skinOn : ""}`}
                  disabled={busy || (!s.wingsOwned && s.emeralds < s.wingsPrice)}
                  onClick={() => s.wingsOwned ? onWings(!wingsOn) : void buyWings()}
                  aria-pressed={s.wingsOwned ? wingsOn : undefined}
                >
                  <svg width="52" height="52" viewBox="0 0 24 24" aria-hidden>
                    <path fill="#fff" stroke="#9db4dc" strokeWidth="0.6" d="M2.5 14.5c1.2-6 6-10 12-10.5-2 1.5-3 3-3.6 4.8 2.4-1.6 5-2.4 8-2.3-3.2 1.2-5.4 3-6.8 5.4 2-.7 4-.8 6-.4-2.8 1.4-5 3.3-6.3 6.3-1 2.3-3.3 3.4-5.8 3.1l-.5-1.5c.6-1.8.4-3.4-.8-4.7-1.5-1.6-2.4-2.6-2.2-4.2z" />
                  </svg>
                  <span>{t("wingsName")}</span>
                  <small>{s.wingsOwned ? (wingsOn ? t("wingsOff") : t("wingsOn")) : <>{t("buyWings")} {emeraldAmount(s.wingsPrice)}</>}</small>
                </button>
              </div>
              <p className={styles.note}>{t("wingsNote", {
                speed: WINGS.speedMul,
                duration: WINGS.maxMs / 1000,
                cooldown: WINGS.cooldownMs / 1000,
              })}</p>
            </section>
          ) : null}

          {s.vipSkins.length ? (
            <section className={styles.sec}>
              <h4 className={styles.vip}>★ {t("vipSkins")}</h4>
              <div className={styles.skins}>
                {s.vipSkins.map((id) => (
                  <button key={id} type="button" className={`${styles.skinCard} ${wear === id ? styles.skinOn : ""}`} onClick={() => put(id)}>
                    <KingdomSkinPreview skinId={id} size={52} />
                    <span>{t(`skinName.${id}`)}</span>
                    <small>{wear === id ? t("worn") : t("wear")}</small>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <KingdomFunShop s={s} skin={wear} busy={busy} run={run} onChanged={() => onChanged()} price={rubyAmount} />

          <KingdomWinterSkins
            skins={s.skins.filter((x) => isWinterSkin(x.id)).sort((a, b) => a.id - b.id)}
            wear={wear}
            rubies={s.rubies}
            busy={busy}
            price={rubyAmount}
            onWear={put}
            onBuy={(id, cost) => void run(() => buyKingdomSkin(id, cost), () => put(id))}
          />

          <section className={styles.sec}>
            <h4>{t("skins")}</h4>
            {s.skins.some((k) => k.upgrade) ? <p className={styles.note}>{t("unlockNote")}</p> : null}
            <div className={styles.skins}>
              {/* «Премиум» и «Особенные» скрыты, как и в лобби «Отары»; купленные выбираются в ряду «Твоя овечка». */}
              {s.skins.filter((k) => !isLegendarySkin(k.id) && !isPremiumSkin(k.id) && !isSpecialSkin(k.id) && !isWinterSkin(k.id) && !skinOf(k.id).anim).map((k) => {
                return (
                  <button
                    key={k.id}
                    type="button"
                    className={`${styles.skinCard} ${wear === k.id ? styles.skinOn : ""}`}
                    disabled={busy || (!k.owned && s.rubies < k.price)}
                    onClick={() => (k.owned ? put(k.id) : void run(() => buyKingdomSkin(k.id, k.price), () => put(k.id)))}
                  >
                    <KingdomSkinPreview skinId={k.id} size={52} />
                    <small>
                      {wear === k.id ? t("worn") : k.owned ? t("wear") : k.upgrade ? <>{t("unlock")} {rubyAmount(k.price)}</> : rubyAmount(k.price)}
                    </small>
                  </button>
                );
              })}
            </div>
          </section>

          {s.ocean?.length ? (
            <section className={`${styles.sec} ${styles.ocean}`}>
              <h4>{t("ocean")}</h4>
              <p className={styles.note}>{t("oceanNote")}</p>
              <div className={styles.skins}>
                {s.ocean.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    className={`${styles.skinCard} ${wear === k.id ? styles.skinOn : ""}`}
                    disabled={busy || (!k.owned && s.rubies < k.price)}
                    onClick={() => (k.owned ? put(k.id) : void run(() => buyKingdomOceanSkin(k.id, k.price), () => put(k.id)))}
                  >
                    <KingdomSkinPreview skinId={k.id} size={72} />
                    <span>{t(`skinName.${k.id}`)}</span>
                    <small>{wear === k.id ? t("worn") : k.owned ? t("wear") : rubyAmount(k.price)}</small>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {s.parrotPrice ? (
            <section className={styles.sec}>
              <h4>{t("pets")}</h4>
              <div className={styles.skins}>
                <button type="button" className={`${styles.skinCard} ${s.parrotOwned && parrotOn ? styles.skinOn : ""}`} disabled={busy || (s.parrotOwned ? !onParrot : s.rubies < s.parrotPrice)} aria-pressed={s.parrotOwned ? parrotOn : undefined} onClick={() => s.parrotOwned ? onParrot?.(!parrotOn) : void run(() => buyKingdomParrot(s.parrotPrice ?? 0), () => onChanged())}>
                  <ParrotPreview />
                  <span>{t("parrotName")}</span>
                  <small>{s.parrotOwned ? (parrotOn ? t("parrotTakeOff") : t("parrotPutOn")) : rubyAmount(s.parrotPrice)}</small>
                </button>
              </div>
            </section>
          ) : null}
          </div>
        </div>
      ) : (
        <p className={styles.msg}>{t("loading")}</p>
      )}
    </div>
  );
}
