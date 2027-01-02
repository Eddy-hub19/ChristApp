"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { drawAchievement } from "./kingdomAchievementArt";
import { fetchKingdomAchievements, type KingdomAchievement } from "./kingdomApi";
import { playSfx } from "./kingdomSound";
import styles from "./KingdomAchievements.module.scss";
import base from "./KingdomGame.module.scss";

/** Сколько карточка держится на экране, мс. */
const CARD_MS = 7000;

function setup(cv: HTMLCanvasElement, w: number, h: number) {
  const c = cv.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  c?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}

function Medal({ id, unlocked }: { id: string; unlocked: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current && setup(ref.current, 64, 64);
    if (c) drawAchievement(c, id, 32, 32, 62, unlocked);
  }, [id, unlocked]);
  return <canvas ref={ref} className={styles.medal} aria-hidden />;
}

/** Окно коллекции: все достижения, полученные и ещё нет. */
export default function KingdomAchievements({ onClose }: { onClose: () => void }) {
  const t = useTranslations("kingdom");
  const [list, setList] = useState<KingdomAchievement[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchKingdomAchievements().then((a) => alive && setList(a)).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className={base.modalBack} role="dialog" aria-modal="true" aria-label={t("ach.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={`${base.modal} ${styles.window}`}>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={18} />
        </button>
        <h3>{t("ach.title")}</h3>
        {failed ? <p>{t("error.error")}</p> : null}
        <ul className={styles.list}>
          {(list ?? []).map((a) => (
            <li key={a.id} className={a.unlocked ? styles.row : `${styles.row} ${styles.locked}`}>
              <Medal id={a.id} unlocked={a.unlocked} />
              <span className={styles.text}>
                <b>{t(`ach.${a.id}.title`)}</b>
                {a.unlocked ? <small>{t(`ach.${a.id}.praise`)}</small> : null}
              </span>
              <span className={styles.prize}>
                {a.unlocked ? "✓" : a.rubies} <RubyIcon size={14} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Праздничная карточка только что полученного достижения: медаль влетает с искрами и фанфарой. */
export function KingdomAchievementCard({ id, rubies, onDone }: { id: string; rubies: number; onDone: () => void }) {
  const t = useTranslations("kingdom");
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    playSfx("chapter");
    const timer = setTimeout(() => done.current(), CARD_MS);
    const c = ref.current && setup(ref.current, 150, 150);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      if (!c) return;
      const s = still ? 3 : (now - start) / 1000;
      c.clearRect(0, 0, 150, 150);
      // медаль «выпрыгивает» с перелётом, искры разлетаются и потом мерцают
      const k = Math.min(1, s / 0.55);
      const pop = 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + i;
        const fly = Math.min(1, Math.max(0, s - 0.2) / 0.8);
        const dist = (34 + ((i * 37) % 38)) * (1 - Math.pow(1 - fly, 3));
        const twinkle = fly < 1 ? 1 - fly * 0.4 : 0.25 + 0.35 * Math.abs(Math.sin(s * 3 + i));
        c.fillStyle = `rgba(${i % 3 ? "255,215,94" : "140,230,255"},${twinkle})`;
        const x = 75 + Math.cos(a) * dist;
        const y = 75 + Math.sin(a) * dist + fly * 6;
        c.fillRect(x - 1, y - 4, 2, 8);
        c.fillRect(x - 4, y - 1, 8, 2);
      }
      drawAchievement(c, id, 75, 75, 96 * Math.max(0.05, pop), true);
      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [id]);
  return (
    <button type="button" className={styles.card} onClick={onDone} onPointerDown={(e) => e.stopPropagation()} aria-live="polite">
      <canvas ref={ref} style={{ width: 150, height: 150 }} aria-hidden />
      <b>{t(`ach.${id}.title`)}</b>
      <small>{t(`ach.${id}.praise`)}</small>
      <span className={styles.prize}>
        +{rubies} <RubyIcon size={16} />
      </span>
    </button>
  );
}
