"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import Mascot from "./Mascot";
import { HINT_STEPS, hintKey } from "./onboardingData";
import { hintForPath } from "./hintIds";
import { FLOCK_KEYS } from "@/components/FlockMiniGame/flockKeys";
import { ONBOARDING_HINT_EVENT } from "./onboardingBus";
import styles from "./HintHost.module.scss";

type Props = {
  pathname: string;
  seen: readonly string[];
  enabled: boolean;
  /** Закрыто (или пройдено): запомнить на сервере. */
  onSeen: (id: string) => void;
  /** Событие, из-за которого загрузчик смонтировал этот чанк (оно пришло до монтирования). */
  pending?: { id: string; force: boolean } | null;
};

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 6;
const SHOW_DELAY_MS = 700;
const FIND_ATTEMPTS = 6;
const FIND_EVERY_MS = 350;

function findAnchor(anchor: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-onboard="${anchor}"]`);
}

/**
 * Контекстные подсказки по разделам: 2-4 карточки, подсветка реального элемента (четыре тёмных блока вокруг него, без blur и теней)
 * и облачко с текстом. Приложение не блокируется: затемнение не перехватывает нажатия. Таймеры живут только пока подсказка ищет элемент.
 */
export default function HintHost({ pathname, seen, enabled, onSeen, pending }: Props) {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const lang = locale === "ru" || locale === "en" ? locale : "ua";
  const [active, setActive] = useState<{ id: string; forced: boolean } | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState({ w: 300, h: 150 });
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // подсказка по маршруту (через паузу: экран успевает отрисоваться)
  useEffect(() => {
    if (!enabled) return;
    const meta = hintForPath(pathname, seen);
    if (!meta) return;
    const timer = window.setTimeout(() => {
      if (!activeRef.current) {
        setIndex(0);
        setReady(false);
        setActive({ id: meta.id, forced: false });
      }
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, seen, enabled]);

  // подсказка по событию (игра, настройки)
  const open = useCallback(
    (id: string, force: boolean) => {
      if (!HINT_STEPS[id] || activeRef.current) return;
      if (!force && (!enabled || seen.includes(id))) return;
      setIndex(0);
      setReady(false);
      setActive({ id, forced: force });
    },
    [enabled, seen],
  );
  useEffect(() => {
    const onEvent = (e: Event) => {
      const { id, force } = (e as CustomEvent<{ id: string; force?: boolean }>).detail;
      open(id, Boolean(force));
    };
    window.addEventListener(ONBOARDING_HINT_EVENT, onEvent);
    return () => window.removeEventListener(ONBOARDING_HINT_EVENT, onEvent);
  }, [open]);
  const pendingRef = useRef(pending);
  useEffect(() => {
    const p = pendingRef.current;
    if (p) {
      pendingRef.current = null;
      open(p.id, p.force);
    }
  }, [open]);

  // ушли на другой маршрут - подсказка по маршруту снимается (не считается просмотренной)
  const pathRef = useRef(pathname);
  useEffect(() => {
    if (pathRef.current !== pathname) {
      pathRef.current = pathname;
      const cur = activeRef.current;
      if (cur && hintForPathId(cur.id)) setActive(null);
    }
  }, [pathname]);

  const steps = active ? HINT_STEPS[active.id] : undefined;
  const step = steps?.[index];

  const measure = useCallback(() => {
    if (!step?.anchor) {
      setRect(null);
      return false;
    }
    const el = findAnchor(step.anchor);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
    return true;
  }, [step]);

  // ищем элемент (несколько попыток), потом следим за размерами окна и прокруткой, пока подсказка открыта
  useEffect(() => {
    if (!active || !step) return;
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;
    const tryFind = () => {
      if (cancelled) return;
      if (measure() || !step.anchor) {
        setReady(true);
        return;
      }
      attempts += 1;
      if (attempts >= FIND_ATTEMPTS) {
        // первая карточка с якорем без элемента: этого экрана сейчас нет, не показываем; следующие - без подсветки
        if (index === 0) setActive(null);
        else setReady(true);
        return;
      }
      timer = window.setTimeout(tryFind, FIND_EVERY_MS);
    };
    tryFind();
    const onMove = () => measure();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [active, step, index, measure]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (el) setCardSize({ w: el.offsetWidth, h: el.offsetHeight });
  }, [index, ready, active]);

  const finish = useCallback(() => {
    const cur = activeRef.current;
    if (!cur) return;
    setActive(null);
    setRect(null);
    onSeen(cur.id);
  }, [onSeen]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, finish]);

  if (!active || !steps || !step || !ready) return null;

  const key = hintKey(active.id);
  const last = index >= steps.length - 1;
  const keyParams = { sprint: FLOCK_KEYS.sprint.label[lang], split: FLOCK_KEYS.split.label[lang] };
  const title = t(`hints.${key}.s${index + 1}.title`);
  const text = t(`hints.${key}.s${index + 1}.text`, keyParams);

  const vw = typeof window === "undefined" ? 360 : window.innerWidth;
  const vh = typeof window === "undefined" ? 640 : window.innerHeight;
  const cardW = Math.min(cardSize.w || 300, vw - 24);
  let cardStyle: React.CSSProperties;
  if (rect) {
    const below = rect.top + rect.height + 12 + cardSize.h <= vh - 8;
    const top = below ? rect.top + rect.height + 12 : Math.max(8, rect.top - 12 - cardSize.h);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 12);
    cardStyle = { top, left };
  } else {
    cardStyle = { left: 0, right: 0, marginInline: "auto", bottom: "calc(92px + env(safe-area-inset-bottom, 0px))" };
  }
  // подсказки внутри матча: не перекрывают справа кнопки «Бросить»/«Рывок» (колонка ~130 px) и не перехватывают ввод игры
  const inGame = !hintForPathId(active.id);
  if (inGame && !rect) cardStyle = { left: 12, bottom: "calc(92px + env(safe-area-inset-bottom, 0px))", width: "min(300px, calc(100vw - 24px - 130px))" };

  return (
    <div className={styles.layer}>
      {rect ? (
        <>
          <i className={styles.dim} style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top) }} />
          <i className={styles.dim} style={{ top: rect.top + rect.height, left: 0, right: 0, bottom: 0 }} />
          <i className={styles.dim} style={{ top: rect.top, left: 0, width: Math.max(0, rect.left), height: rect.height }} />
          <i className={styles.dim} style={{ top: rect.top, left: rect.left + rect.width, right: 0, height: rect.height }} />
          <i className={styles.ring} style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
        </>
      ) : null}
      <div className={`${styles.card} ${inGame ? styles.cardGame : ""}`} ref={cardRef} style={cardStyle} role="region" aria-label={t("hint.aria")}>
        <div className={styles.head}>
          <Mascot mood={index % 2 === 0 ? "joy" : "wink"} size={38} animate={false} />
          <strong className={styles.title}>{title}</strong>
          <button type="button" className={styles.close} onClick={finish} aria-label={t("hint.close")}>
            <X size={18} aria-hidden />
          </button>
        </div>
        <p className={styles.text} aria-live="polite">
          {text}
        </p>
        <div className={styles.foot}>
          <span className={styles.count}>{t("hint.step", { current: index + 1, total: steps.length })}</span>
          <button
            type="button"
            className={styles.next}
            onClick={() => {
              if (last) finish();
              else {
                setReady(false);
                setIndex(index + 1);
              }
            }}
          >
            {last ? t("hint.done") : t("hint.next")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Подсказка привязана к маршруту (а не к событию): такая снимается при уходе со страницы. */
function hintForPathId(id: string): boolean {
  return !id.startsWith("flock.play") && !id.startsWith("flock.mode");
}
