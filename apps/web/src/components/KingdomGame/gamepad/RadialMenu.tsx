"use client";

/** Радиальное меню быстрого доступа: восемь секторов по часовой стрелке сверху. Само окон не рисует - открывает существующие. */
import { Backpack, Flame, Hammer, ListChecks, Map as MapIcon, MessageCircle, Settings, ShoppingBag, type LucideIcon } from "lucide-react";
import type { RadialId, RadialItem } from "./useKingdomPad";
import s from "./PadMenus.module.scss";

const ICONS: Partial<Record<string, LucideIcon>> & Record<RadialId, LucideIcon> = { bag: Backpack, map: MapIcon, build: Hammer, shop: ShoppingBag, settings: Settings, chat: MessageCircle, rest: Flame, quests: ListChecks };

const point = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)] as const;
};

/** Кольцевой сектор шириной `span` градусов с центром в направлении `i * span`. */
function wedge(i: number, span: number) {
  const from = i * span - span / 2 + 0.7;
  const to = i * span + span / 2 - 0.7;
  const [ax, ay] = point(98, from);
  const [bx, by] = point(98, to);
  const [cx, cy] = point(46, to);
  const [dx, dy] = point(46, from);
  return `M${ax} ${ay}A98 98 0 0 1 ${bx} ${by}L${cx} ${cy}A46 46 0 0 0 ${dx} ${dy}Z`;
}

export default function RadialMenu({ open, at, items, hint }: { open: boolean; at: number; items: RadialItem[]; hint: string }) {
  const current = items[at];
  // меньше четырёх пунктов не растягиваем на всё кольцо
  const span = 360 / Math.max(items.length, 4);
  return (
    <div className={s.wheel} data-open={open || undefined} aria-hidden={!open}>
      {/* passive: это не отдельное окно. Иначе навигация видит role="menu", считает, что открылось чужое окно, и тут же его закрывает */}
      <div className={s.disc} role="menu" data-pad-passive>
        <svg className={s.ring} viewBox="0 0 200 200">
          {items.map((item, i) => (
            <path key={item.id} className={s.sector} d={wedge(i, span)} data-on={i === at || undefined} role="menuitem" aria-label={item.label} aria-disabled={!!item.reason} />
          ))}
        </svg>
        {items.map((item, i) => {
          const Icon = ICONS[item.id];
          const [x, y] = point(72, i * span);
          return (
            <span key={item.id} className={s.icon} style={{ left: `${x / 2}%`, top: `${y / 2}%` }} data-on={i === at || undefined} data-off={item.reason ? true : undefined}>
              {Icon ? <Icon size={26} strokeWidth={1.7} aria-hidden /> : <b aria-hidden>{item.icon ?? i + 1}</b>}
            </span>
          );
        })}
        <div className={s.center} role="status">
          {current?.label}
          <small>{current?.reason || hint}</small>
        </div>
      </div>
    </div>
  );
}
