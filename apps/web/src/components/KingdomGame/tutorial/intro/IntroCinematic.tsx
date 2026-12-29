"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fillKeys } from "../../controls/config";
import { useControlPrefs, useHintDevice } from "../../controls/useControls";
import { padLabel } from "../../gamepad/useKingdomPad";
import { playSfx } from "../../kingdomSound";
import { MENTOR_NAME } from "../catalog";
import type { Lang } from "../types";
import { createNarrator } from "./narration";
import { drawScene, loadArt } from "./scene";
import { BEATS, BUTTONS, INTRO_UI, type BeatId } from "./script";
import s from "./intro.module.scss";

const BUTTON_MS = 2000;
/** Пауза после реплики перед автоматическим переходом, мс. */
const VOICE_TAIL_MS = 600;

/** Вступление перед «Главой 0»: анимированная сцена поверх игры, подписи и показ управления. */
export default function IntroCinematic({ lang, skin, touch, finish, onDone }: { lang: Lang; skin: number; touch: boolean; finish: "lesson" | "play" | "close"; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const beatAt = useRef(0);
  const indexRef = useRef(0);
  const device = useHintDevice();
  useControlPrefs();
  const [narrator] = useState(createNarrator);
  const beat = BEATS[index];
  const last = index === BEATS.length - 1;

  const next = useCallback(() => {
    playSfx("tap");
    setIndex((i) => Math.min(BEATS.length - 1, i + 1));
  }, []);

  useEffect(() => narrator.preload(lang), [narrator, lang]);

  useEffect(() => {
    indexRef.current = index;
    beatAt.current = performance.now();
    const { id } = BEATS[index];
    if (id === "gather") playSfx("chop");
    if (id === "build") playSfx("build");
    if (id === "sword") playSfx("sword");
  }, [index]);

  // голос кадра и автопереход: листаем, когда вышло время кадра и реплика договорена
  useEffect(() => {
    const { id, ms } = BEATS[index];
    // при «меньше движения» кадры листает сам игрок
    const auto = ms > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timeUp = false;
    let speaking = false;
    let tail: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      if (auto && timeUp && !speaking) setIndex(index + 1);
    };
    const timer = setTimeout(() => {
      timeUp = true;
      if (!tail) advance();
    }, ms);
    const stop = narrator.play(id, lang, (on) => {
      clearTimeout(tail);
      tail = undefined;
      if (on) speaking = true;
      else
        tail = setTimeout(() => {
          tail = undefined;
          speaking = false;
          advance();
        }, VOICE_TAIL_MS);
    });
    return () => {
      clearTimeout(timer);
      clearTimeout(tail);
      stop();
    };
  }, [index, lang, narrator]);

  useEffect(() => {
    if (beat.id !== "buttons") return;
    const timer = setInterval(() => setLit((v) => (v + 1) % BUTTONS.length), BUTTON_MS);
    return () => clearInterval(timer);
  }, [beat.id]);

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const art = loadArt();
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      drawScene(c, { beat: indexRef.current, t: Math.max(0, now - beatAt.current), now, w, h, dpr, skin, art, name: MENTOR_NAME.elder[lang] });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [skin, lang]);

  const text =
    device === "pad" && beat.padText ? beat.padText : device === "touch" || (touch && device !== "keys" && device !== "pad") ? (beat.touchText ?? beat.text) : device === "keys" && beat.keysText ? beat.keysText : beat.text;
  const line = fillKeys(text[lang]);
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

  return (
    <div
      className={s.root}
      role="dialog"
      aria-modal="true"
      aria-label={INTRO_UI.label[lang]}
      onPointerDown={stop}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onDone();
      }}
    >
      <canvas ref={canvas} className={s.canvas} aria-hidden />
      <button type="button" className={s.skip} onClick={onDone}>
        {INTRO_UI.skip[lang]}
      </button>
      <div className={s.bottom}>
        <Demo id={beat.id} device={device} lit={lit} lang={lang} />
        <section className={s.card} aria-live="polite">
          {beat.elder ? <b className={s.name}>{MENTOR_NAME.elder[lang]}</b> : null}
          <p key={`${index}:${line}`} className={s.text}>
            {line}
          </p>
          <footer className={s.row}>
            <div className={s.dots} aria-hidden>
              {BEATS.map((b, i) => (
                <i key={b.id} className={i === index ? s.dotNow : i < index ? s.dotDone : ""} />
              ))}
            </div>
            <button type="button" autoFocus className={s.primary} onClick={last ? onDone : next}>
              {last ? (finish === "lesson" ? INTRO_UI.start : finish === "play" ? INTRO_UI.play : INTRO_UI.close)[lang] : INTRO_UI.next[lang]}
            </button>
          </footer>
        </section>
      </div>
    </div>
  );
}

/** Наглядный показ: какие клавиши или кнопки нажимать в этом кадре. */
function Demo({ id, device, lit, lang }: { id: BeatId; device: string; lit: number; lang: Lang }) {
  if (id === "move") {
    if (device === "keys")
      return (
        <div className={s.wasd} aria-hidden>
          {["W", "A", "S", "D"].map((k) => (
            <kbd key={k} className={s.key}>
              {k}
            </kbd>
          ))}
        </div>
      );
    return (
      <div className={s.stick} aria-hidden>
        <span />
      </div>
    );
  }
  if (id === "bag") return <div className={s.chip} aria-hidden>🎒 5/20</div>;
  if (id === "sword") {
    if (device === "pad")
      return (
        <div className={s.pair} aria-hidden>
          <kbd className={s.key}>{padLabel("sword")}</kbd>
          <kbd className={s.key}>{padLabel("attack")}</kbd>
        </div>
      );
    return device === "keys" ? null : <div className={s.round} aria-hidden>⚔️</div>;
  }
  if (id === "buttons")
    return (
      <ul className={s.buttons}>
        {BUTTONS.map((b, i) => (
          <li key={b.icon} className={i === lit ? s.lit : ""}>
            <span className={s.icon} aria-hidden>
              {b.icon}
            </span>
            <b>{b.name[lang]}</b>
            <small>{b.about[lang]}</small>
          </li>
        ))}
      </ul>
    );
  return null;
}
