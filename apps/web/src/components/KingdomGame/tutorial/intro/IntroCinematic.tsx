"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Backpack, BookOpen, GraduationCap, MessageCircle, ShoppingBag } from "lucide-react";
import { fillKeys } from "../../controls/config";
import { useControlPrefs, useHintDevice } from "../../controls/useControls";
import { padLabel } from "../../gamepad/useKingdomPad";
import { kingdomTitleFont } from "../../kingdomFonts";
import { hushAmbient, playSfx, soundOn } from "../../kingdomSound";
import { MENTOR_NAME } from "../catalog";
import type { Lang } from "../types";
import { partStarts, splitCaption } from "./captions";
import { createCinematic } from "./cinematic/director";
import { LIPS } from "./lipsync";
import { createNarrator, NARRATION } from "./narration";
import { BEATS, BUTTONS, INTRO_UI, type BeatId } from "./script";
import { createSoundscape } from "./soundscape";
import s from "./intro.module.scss";

const BUTTON_MS = 2000;
/** Пауза после реплики перед автоматическим переходом, мс. */
const VOICE_TAIL_MS = 600;
/** Затухание перед тем, как отдать экран практическому уроку, мс. */
const LEAVE_MS = 800;
/** Сколько ждать после последней реплики, прежде чем самим перейти к уроку, мс. */
const LAST_PAUSE_MS = 1500;
const ICONS = { bag: Backpack, shop: ShoppingBag, chat: MessageCircle, learn: GraduationCap, book: BookOpen };

/** Сколько читать один знак, когда озвучки нет, мс. */
const READ_MS = 65;

const recording = (id: BeatId, lang: Lang) => NARRATION[id]?.[lang]?.split("/").pop()?.replace(".mp3", "");
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Вступление перед «Главой 0»: анимированная сцена поверх игры, подписи и показ управления. */
export default function IntroCinematic({ lang, skin, touch, finish, onDone }: { lang: Lang; skin: number; touch: boolean; finish: "lesson" | "play" | "close"; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const indexRef = useRef(0);
  const captions = useRef<HTMLDivElement>(null);
  const device = useHintDevice();
  useControlPrefs();
  const [narrator] = useState(createNarrator);
  const beat = BEATS[index];
  const last = index === BEATS.length - 1;
  /** Кадр, у которого закончилась сценка без слов. */
  const [heard, setHeard] = useState(-1);
  const [leaving, setLeaving] = useState(false);
  /** Какая часть длинного субтитра сейчас на экране; -1 - голоса так и нет, показываем всё. */
  const [part, setPart] = useState(0);
  const quiet = !!beat.lead && heard !== index;

  const next = useCallback(() => {
    playSfx("tap");
    setIndex((i) => Math.min(BEATS.length - 1, i + 1));
  }, []);

  // Escape слушаем на окне: Safari не оставляет фокус на кнопке после клика
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onDone();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [onDone]);

  useEffect(() => narrator.preload(lang), [narrator, lang]);

  const sound = useRef<ReturnType<typeof createSoundscape> | null>(null);
  useEffect(() => {
    const scape = createSoundscape();
    sound.current = scape;
    hushAmbient(true); // звуки мира за заставкой не мешают
    return () => {
      hushAmbient(false);
      scape.dispose();
      sound.current = null;
    };
  }, []);
  useEffect(() => sound.current?.scene(BEATS[index].id), [index]);

  useEffect(() => {
    indexRef.current = index;
    if (BEATS[index].id === "build") playSfx("build");
  }, [index]);

  // голос кадра и автопереход: листаем, когда вышло время кадра и реплика договорена
  useEffect(() => {
    const { id, ms, lead: wait = 0 } = BEATS[index];
    // при «меньше движения» кадры листает сам игрок
    const auto = ms > 0 && !reducedMotion();
    const lead = reducedMotion() ? 0 : wait;
    let timeUp = false;
    let speaking = false;
    let tail: ReturnType<typeof setTimeout> | undefined;
    let heardOut = false;
    let leave: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      if (auto && timeUp && !speaking) setIndex(index + 1);
      // последняя реплика договорена - плавно отдаём экран практическому уроку
      if (heardOut && !speaking && index === BEATS.length - 1 && finish === "lesson" && !reducedMotion()) leave ??= setTimeout(() => setLeaving(true), LAST_PAUSE_MS);
    };
    let timer = setTimeout(() => {
      timeUp = true;
      if (!tail) advance();
    }, lead + Math.max(ms, ms && BEATS[index].text[lang].length * READ_MS));
    let stop = () => {};
    // реплика и субтитр вступают после сценки без слов
    const voice = setTimeout(() => {
      setHeard(index);
      stop = narrator.play(id, lang, (on) => {
        clearTimeout(tail);
        tail = undefined;
        sound.current?.duck(on);
        if (on && !speaking) {
          clearTimeout(timer);
          timer = setTimeout(() => {
            timeUp = true;
            if (!tail) advance();
          }, ms);
        }
        if (on) speaking = true;
        else
          tail = setTimeout(() => {
            tail = undefined;
            speaking = false;
            heardOut = (narrator.progress() ?? 0) > 0.95;
            advance();
          }, VOICE_TAIL_MS);
      });
    }, lead);
    return () => {
      clearTimeout(timer);
      clearTimeout(voice);
      clearTimeout(tail);
      clearTimeout(leave);
      stop();
      sound.current?.duck(false);
    };
  }, [index, lang, narrator, finish]);

  useEffect(() => {
    if (beat.id !== "buttons") return;
    const timer = setInterval(() => setLit((v) => (v + 1) % BUTTONS.length), BUTTON_MS);
    return () => clearInterval(timer);
  }, [beat.id]);

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const cinematic = createCinematic([skin, 2, 5]);
    const reduced = reducedMotion();
    let raf = 0;
    let time = 0;
    let before = performance.now();
    let shot = -1;
    let shotTime = 0;
    let progress = 0;
    let lastVoiced = -1;
    let caption = -1;
    let split: { id: BeatId; starts: number[] } | undefined;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
      before = now;
      time += dt;
      const i = indexRef.current;
      const { id } = BEATS[i];
      if (i !== shot) {
        shot = i;
        shotTime = 0;
        progress = 0;
      }
      shotTime += dt;
      const dpr = Math.min(window.innerWidth < 600 ? 1.75 : 2, window.devicePixelRatio || 1);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return; // холст уже убирают со страницы - камере не из чего считать кадр
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      // события кадра идут за голосом: реплики на разных языках разной длины
      const { ms, lead = 0, elder, text } = BEATS[i];
      const said = shotTime - (reduced ? 0 : lead / 1000);
      const voice = narrator.progress();
      const target = voice ?? Math.max(0, Math.min(1, said / ((ms || 8000) / 1000)));
      const file = recording(id, lang);
      if (file && split?.id !== id) split = { id, starts: partStarts(splitCaption(text[lang]), LIPS[file] ?? "") };
      // пока запись вот-вот зазвучит, стоит первая часть, а не вся реплика разом
      const next = !file ? -1 : voice !== null ? split!.starts.filter((s) => voice >= s).length : soundOn() && said < 1.5 ? 0 : -1;
      if (next !== caption) setPart((caption = next));
      progress = Math.max(progress, progress + (target - progress) * Math.min(1, dt * 5));
      // без записи Варнава «говорит», пока читается его фраза
      const mouth = narrator.mouth();
      // паузы в записи короче трети секунды не останавливают жесты
      if (mouth !== null && mouth > 0.1) lastVoiced = time;
      const speaking = elder && said > 0 && (mouth === null ? said < text[lang].length * 0.065 : time - lastVoiced < 0.35);
      cinematic.draw(c, { scene: id, progress, shot: shotTime, speaking, mouth: elder ? (mouth ?? undefined) : 0, time, w, h, dpr, reduced, bottom: (captions.current?.offsetHeight ?? 0) * 0.75 });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [skin, lang, narrator]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onDone, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, onDone]);

  // с записью субтитр дословно повторяет голос; подсказки по кнопкам остаются картинками рядом
  const text = recording(beat.id, lang)
    ? beat.text
    : device === "pad" && beat.padText ? beat.padText : device === "touch" || (touch && device !== "keys" && device !== "pad") ? (beat.touchText ?? beat.text) : device === "keys" && beat.keysText ? beat.keysText : beat.text;
  const full = fillKeys(text[lang]);
  const parts = recording(beat.id, lang) && part >= 0 ? splitCaption(full) : [full];
  const line = parts[Math.min(Math.max(0, part), parts.length - 1)];
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

  return (
    <div
      className={`${s.root} ${kingdomTitleFont.variable}${leaving ? ` ${s.leaving}` : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={INTRO_UI.label[lang]}
      onPointerDown={stop}
      onKeyDown={stop}
    >
      <canvas ref={canvas} className={s.canvas} aria-hidden />
      <button type="button" className={s.skip} onClick={onDone}>
        {INTRO_UI.skip[lang]}
      </button>
      <div className={s.scrim} aria-hidden />
      <div ref={captions} className={s.captions}>
        <Demo id={beat.id} device={device} lit={lit} lang={lang} />
        <section className={s.subtitle} aria-live="polite">
          <div className={quiet ? `${s.speech} ${s.quiet}` : s.speech}>
            {beat.elder ? <b className={s.name}>{MENTOR_NAME.elder[lang]}</b> : null}
            <p key={`${index}:${line}`} className={s.line}>
              {line}
            </p>
          </div>
          <footer className={s.row}>
            <div className={s.dots} aria-hidden>
              {BEATS.map((b, i) => (
                <i key={b.id} className={i === index ? s.dotNow : i < index ? s.dotDone : ""} />
              ))}
            </div>
            {/* класс primary - сюда встаёт фокус геймпада, а не на «Пропустить» */}
            <button type="button" autoFocus className={`${s.forward} primary`} onClick={last ? () => (reducedMotion() ? onDone() : setLeaving(true)) : next}>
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
        {BUTTONS.map((b, i) => {
          const Icon = ICONS[b.icon];
          return (
            <li key={b.icon} className={i === lit ? s.lit : ""}>
              <Icon className={s.icon} aria-hidden />
              <b>{b.name[lang]}</b>
              <small>{b.about[lang]}</small>
            </li>
          );
        })}
      </ul>
    );
  return null;
}
