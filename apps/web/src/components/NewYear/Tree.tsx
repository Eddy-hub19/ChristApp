"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus } from "lucide-react";
import type { Kind, Layout, Point, TreeItem } from "@/lib/newYear";
import { TreeArt } from "./art";
import s from "./NewYear.module.scss";

export const SIZE: Record<Kind, number> = { toy: 54, gift: 92, garland: 138 };
const MAX_ZOOM = 3;

type Props = {
  items: TreeItem[];
  layout: Layout;
  mine: Set<string>;
  fresh: string | null;
  lit: boolean;
  onPick: (item: TreeItem) => void;
  /** Нажатие по ёлке или перетаскивание из каталога: координаты сцены. */
  onPoint: (at: Point) => void;
  onDrag: (item: TreeItem, at: Point) => void;
};

export default function Tree({ items, layout, mine, fresh, lit, onPick, onPoint, onDrag }: Props) {
  const t = useTranslations("newYear");
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<{ item: TreeItem; at: Point; moved: boolean; from: Point } | null>(null);

  // touch-action не действует на фигуры внутри svg: прокрутку при перетаскивании гасим сами
  const dragging = useRef(false);
  // захват указателя даёт лишний click после нажатия на свою игрушку
  const skipClick = useRef(false);

  const scene = (clientX: number, clientY: number): Point => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * 1000, y: ((clientY - r.top) / r.height) * 1200 };
  };

  // щипок двумя пальцами; одним пальцем ёлку просто прокручивают
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    let start = 0;
    let base = 1;
    let current = 1;
    const spread = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      start = spread(e);
      base = Number(node.dataset.zoom) || 1;
    };
    const move = (e: TouchEvent) => {
      if (dragging.current) return e.preventDefault();
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      current = Math.min(MAX_ZOOM, Math.max(1, (base * spread(e)) / start));
      setZoom(current);
    };
    node.addEventListener("touchstart", down, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    return () => {
      node.removeEventListener("touchstart", down);
      node.removeEventListener("touchmove", move);
    };
  }, []);

  return (
    <div className={s.treeArea}>
      <div ref={box} className={s.treeScroll} data-zoom={zoom}>
        <svg
          ref={svg}
          className={s.tree}
          style={{ "--zoom": zoom } as React.CSSProperties}
          viewBox="0 0 1000 1200"
          role="application"
          aria-label={t("tree")}
          onPointerDownCapture={() => (skipClick.current = false)}
          onClick={(e) => {
            if (skipClick.current) return;
            onPoint(scene(e.clientX, e.clientY));
          }}
          onPointerMove={(e) => {
            if (!drag) return;
            const at = scene(e.clientX, e.clientY);
            setDrag({ ...drag, at, moved: drag.moved || Math.hypot(at.x - drag.from.x, at.y - drag.from.y) > 14 });
          }}
          onPointerUp={() => {
            dragging.current = false;
            if (!drag) return;
            skipClick.current = true;
            if (drag.moved) onDrag(drag.item, drag.at);
            else onPick(drag.item);
            setDrag(null);
          }}
          onPointerCancel={() => {
            dragging.current = false;
            setDrag(null);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onPoint(scene(e.clientX, e.clientY));
          }}
        >
          <TreeArt lit={lit} twinkleClass={s.twinkle} starClass={s.star} />
          {items.map((item) => {
            const spot = layout[item.kind][item.spot];
            if (!spot) return null;
            const own = mine.has(item.id);
            const at = drag?.item.id === item.id && drag.moved ? drag.at : spot;
            const size = SIZE[item.kind];
            return (
              <g
                key={item.id}
                transform={`translate(${at.x} ${at.y})`}
                className={own ? s.own : s.item}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!own) onPick(item);
                }}
                onPointerDown={
                  own
                    ? (e) => {
                        dragging.current = true;
                        svg.current!.setPointerCapture(e.pointerId);
                        const from = scene(e.clientX, e.clientY);
                        setDrag({ item, from, at: from, moved: false });
                      }
                    : undefined
                }
              >
                <g className={fresh === item.id ? s.appear : item.kind === "toy" && own ? s.swing : undefined}>
                  {own || fresh === item.id ? <circle r={size * 0.62} fill="url(#ny-glow)" /> : null}
                  <use href={`#ny-${item.design}`} x={-size / 2} y={-size / 2} width={size} height={size} />
                  {item.wish ? <circle cx={size * 0.34} cy={-size * 0.3} r="10" fill="#fff8dc" stroke="#d4af5a" strokeWidth="3" /> : null}
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <div className={s.zoom}>
        <button type="button" onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 0.5))} disabled={zoom >= MAX_ZOOM} aria-label={t("zoomIn")}>
          <Plus size={18} aria-hidden />
        </button>
        <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label={t("zoomOut")}>
          <Minus size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
