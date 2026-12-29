"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Dices } from "lucide-react";
import s from "./BibleRandomizer.module.scss";
import { SPIN_MS, filterBooks, pickChapter, sectorAt, spinProgress, targetRotation, type RandomFilter, type WheelBook } from "./randomizer";

/** Сколько показываем результат перед переходом к главе. */
const REVEAL_MS = 1600;
const R = 196;

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

const point = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
};

type Props = {
  /** Книги текущего перевода (тот же список, что в читалке). */
  books: WheelBook[];
  onOpen: (bookId: string, chapter: number) => void;
};

export default function BibleRandomizer({ books, onOpen }: Props) {
  const t = useTranslations("bibleSection");
  const [filter, setFilter] = useState<RandomFilter>("all");
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ bookId: string; name: string; chapter: number } | null>(null);
  const list = useMemo(() => filterBooks(books, filter), [books, filter]);

  const wheelRef = useRef<SVGGElement | null>(null);
  const rotation = useRef(0);
  const frame = useRef(0);
  const timer = useRef(0);
  /** Замок от повторных нажатий: состояние React обновляется не мгновенно. */
  const busy = useRef(false);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(timer.current);
      busy.current = false;
    },
    [],
  );

  const turn = useCallback((deg: number) => {
    rotation.current = deg;
    wheelRef.current?.setAttribute("transform", `rotate(${deg})`);
  }, []);

  const changeFilter = (next: RandomFilter) => {
    if (busy.current || next === filter) return;
    setFilter(next);
    setResult(null);
    turn(0);
  };

  const spin = () => {
    if (busy.current) return;
    const pick = pickChapter(list);
    if (!pick) return;
    busy.current = true;
    setSpinning(true);
    setResult(null);

    const count = list.length;
    const from = rotation.current;
    const to = targetRotation(from, pick.index, count, (Math.random() - 0.5) * 0.7);

    const finish = () => {
      turn(to);
      setResult({ bookId: pick.book.id, name: pick.book.name, chapter: pick.chapter });
      vibrate([20, 50, 35]);
      timer.current = window.setTimeout(() => onOpenRef.current(pick.book.id, pick.chapter), REVEAL_MS);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    let start = 0;
    let sector = sectorAt(from, count);
    let lastTick = 0;
    const step = (now: number) => {
      start ||= now;
      const p = (now - start) / SPIN_MS;
      if (p >= 1) return finish();
      const deg = from + (to - from) * spinProgress(p);
      turn(deg);
      const under = sectorAt(deg, count);
      // Щелчок при смене сектора; на большой скорости не чаще раза в 90 мс.
      if (under !== sector && now - lastTick > 90) {
        sector = under;
        lastTick = now;
        vibrate(6);
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const size = 360 / (list.length || 1);
  const fontSize = list.length > 45 ? 8.6 : list.length > 30 ? 11 : 13;
  const filters: [RandomFilter, string][] = [
    ["all", t("randomAll")],
    ["old", t("filterOld")],
    ["new", t("filterNew")],
  ];

  return (
    <div className={s.root}>
      <div className={s.filters} role="group">
        {filters.map(([key, label]) => (
          <button key={key} type="button" className={s.filter} aria-pressed={filter === key} disabled={spinning} onClick={() => changeFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className={s.stage}>
        <svg className={s.wheel} viewBox="-200 -200 400 400" aria-hidden>
          <g ref={wheelRef} transform={`rotate(${rotation.current})`}>
            {list.map((book, i) => (
              <g key={book.id}>
                <path
                  className={s.sector}
                  data-tone={i === list.length - 1 && i % 3 === 0 ? 1 : i % 3}
                  d={`M0 0L${point(i * size, R)}A${R} ${R} 0 0 1 ${point((i + 1) * size, R)}Z`}
                />
                <text className={s.label} fontSize={fontSize} transform={`rotate(${(i + 0.5) * size - 90})`} x={R - 8} dy="0.35em" textAnchor="end">
                  {book.name}
                </text>
              </g>
            ))}
          </g>
          <circle className={s.rim} r={R} />
          <circle className={s.hub} r={42} />
        </svg>
        <Dices className={s.hubIcon} size={28} aria-hidden />
        <span className={s.pointer} aria-hidden />

        <div className={s.resultBox} role="status">
          {result ? (
            <div className={s.result}>
              <b>
                {result.name} {result.chapter}
              </b>
              <small>{t("randomOpening")}</small>
            </div>
          ) : null}
        </div>
      </div>

      <button type="button" className={s.spin} disabled={spinning || !list.length} onClick={spin}>
        {spinning ? t("randomSpinning") : t("randomSpin")}
      </button>
    </div>
  );
}
