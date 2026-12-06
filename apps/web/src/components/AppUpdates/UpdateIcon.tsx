import { useId, type ReactNode } from "react";
import styles from "./UpdateIcon.module.scss";

/**
 * Иконки списка обновлений: цветные «игровые» иллюстрации (мягкий объём, блики) на тёмной плитке, в стиле приложения.
 * Рисуются в сетке 48x48; `g.<цвет>` - градиентная заливка, `O` - общая тонкая тёмная обводка.
 * Новую иконку: добавить ключ сюда и сослаться на него в `icon` записи APP_WHATS_NEW.
 */
const PALETTE = {
  gold: ["#ffe590", "#e49a14"],
  red: ["#ff8f7e", "#c42f2a"],
  blue: ["#9bd2ff", "#3a78d4"],
  green: ["#86eba6", "#2a9a58"],
  purple: ["#cdb0ff", "#7a4fd6"],
  paper: ["#fff3d2", "#dfbd80"],
  wood: ["#b98456", "#6a4228"],
  steel: ["#e1e5ee", "#868ca3"],
  white: ["#ffffff", "#d3dcee"],
  pink: ["#ffa6cb", "#d2387a"],
  dark: ["#555069", "#2a263d"],
  orange: ["#ffbf70", "#e0702a"],
} as const;
type Tone = keyof typeof PALETTE;
type G = Record<Tone, string>;

const O = { stroke: "#1d1830", strokeOpacity: 0.55, strokeWidth: 1.3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** Блик: мягкое белое пятно. */
const shine = (cx: number, cy: number, rx: number, ry: number, rot = 0): ReactNode => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity=".55" transform={`rotate(${rot} ${cx} ${cy})`} />
);

const DRAW = {
  bubbles: (g) => (
    <>
      <path d="M6 9a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H17l-8 6v-6.500A5 5 0 0 1 6 19z" fill={g.blue} {...O} />
      <path d="M22 22a5 5 0 0 1 5-5h12a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-1v6l-7-6h-4a5 5 0 0 1-5-5z" fill={g.white} {...O} />
      <circle cx="28" cy="26.500" r="1.700" fill="#7b7494" />
      <circle cx="33" cy="26.500" r="1.700" fill="#7b7494" />
      <circle cx="38" cy="26.500" r="1.700" fill="#7b7494" />
      {shine(12, 9, 4, 1.600, -10)}
    </>
  ),
  globe: (g) => (
    <>
      <circle cx="24" cy="24" r="18" fill={g.blue} {...O} />
      <path d="M14 12c4-1 7 1 6 4s-5 3-4 7-5 3-7-1c0-4 1-8 5-10zM29 22c4-2 8 0 9 4s-3 8-6 8-3-4-5-6 0-5 2-6z" fill={g.green} />
      {shine(17, 12, 6, 2.500, -35)}
    </>
  ),
  palette: (g) => (
    <>
      <path d="M24 6C13 6 5 14 5 24s8 18 18 18c3 0 4-2 4-4 0-3-3-3-3-6 0-2 2-4 5-4h6c5 0 8-3 8-8C43 12 35 6 24 6z" fill={g.wood} {...O} />
      <circle cx="14" cy="22" r="3.200" fill="#ff5a4f" />
      <circle cx="20" cy="14" r="3.200" fill="#ffd23a" />
      <circle cx="30" cy="14" r="3.200" fill="#4fc16a" />
      <circle cx="35" cy="23" r="3.200" fill="#4a8cf0" />
      {shine(13, 14, 4.500, 1.800, -30)}
    </>
  ),
  forest: (g) => (
    <>
      <rect x="21" y="34" width="6" height="9" rx="1.500" fill={g.wood} {...O} />
      <path d="M24 5l11 15h-6l9 12H10l9-12h-6z" fill={g.green} {...O} />
      <path d="M24 9l-4 6h3z" fill="#fff" opacity=".45" />
    </>
  ),
  sun: (g) => (
    <>
      <g stroke="#f6b81f" strokeWidth="3" strokeLinecap="round">
        <path d="M24 4v5M7 12l3.500 3.500M41 12l-3.500 3.500M3 25h5M40 25h5" />
      </g>
      <circle cx="24" cy="25" r="10" fill={g.gold} {...O} />
      <path d="M2 43l13-14 7 7 6-6 18 13z" fill={g.purple} {...O} />
      {shine(20, 21, 4, 2, -30)}
    </>
  ),
  sparkle: (g) => (
    <>
      <path d="M22 5l4.500 12.500L39 22l-12.500 4.500L22 39l-4.500-12.500L5 22l12.500-4.500z" fill={g.gold} {...O} />
      <path d="M37 28l1.800 4.700 4.700 1.800-4.700 1.800L37 41l-1.800-4.700-4.700-1.800 4.700-1.800z" fill={g.white} {...O} />
      {shine(19, 15, 2.500, 5, 20)}
    </>
  ),
  pin: (g) => (
    <>
      <path d="M17 5h14l-2 12 7 7v3H12v-3l7-7z" fill={g.red} {...O} />
      <path d="M24 27v16" stroke="#8c92a8" strokeWidth="3" strokeLinecap="round" />
      {shine(20, 12, 1.800, 5, 10)}
    </>
  ),
  smile: (g) => (
    <>
      <circle cx="24" cy="24" r="18" fill={g.gold} {...O} />
      <circle cx="17.500" cy="20" r="2.500" fill="#3a2a1a" />
      <circle cx="30.500" cy="20" r="2.500" fill="#3a2a1a" />
      <path d="M15 28c2 5 5 7 9 7s7-2 9-7" fill="none" stroke="#3a2a1a" strokeWidth="2.800" strokeLinecap="round" />
      {shine(15, 12, 5, 2, -30)}
    </>
  ),
  ticks: (g) => (
    <>
      <circle cx="24" cy="24" r="18" fill={g.green} {...O} />
      <path d="M14 24.500l7 7L34.500 17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {shine(16, 12, 5, 2, -30)}
    </>
  ),
  sticker: (g) => (
    <>
      <path d="M8 12a5 5 0 0 1 5-5h22a5 5 0 0 1 5 5v18L28 42H13a5 5 0 0 1-5-5z" fill={g.orange} {...O} />
      <path d="M40 30H33a5 5 0 0 0-5 5v7z" fill={g.paper} {...O} />
      <circle cx="18" cy="19" r="2.400" fill="#3a2a1a" />
      <circle cx="30" cy="19" r="2.400" fill="#3a2a1a" />
      <path d="M17 26c2 3.500 4.500 5 7 5s5-1.500 7-5" fill="none" stroke="#3a2a1a" strokeWidth="2.500" strokeLinecap="round" />
    </>
  ),
  medal: (g) => (
    <>
      <path d="M14 3h8l4 14h-8zM34 3h-8l-4 14h8z" fill={g.blue} {...O} />
      <circle cx="24" cy="30" r="13" fill={g.gold} {...O} />
      <circle cx="24" cy="30" r="8.500" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <path d="M24 24l2 4.200 4.600.6-3.400 3.200.9 4.600-4.100-2.300-4.100 2.300.9-4.600-3.400-3.200 4.600-.6z" fill="#fff" opacity=".85" />
    </>
  ),
  candy: (g) => (
    <>
      <path d="M26 26l12 15" stroke="#f6ecdf" strokeWidth="5" strokeLinecap="round" />
      <circle cx="21" cy="20" r="14" fill="#fff" {...O} />
      <path d="M21 20V6a14 14 0 0 1 9 3.500zM21 20l12.500 7.200A14 14 0 0 1 24 33.500zM21 20L10 29.500A14 14 0 0 1 7 20.500zM21 20L8 12.500A14 14 0 0 1 16 6.500z" fill="#e8344e" />
      <circle cx="21" cy="20" r="14" fill="none" {...O} />
      <circle cx="21" cy="20" r="2.500" fill="#fff" {...O} />
      {shine(14, 12, 4, 1.800, -40)}
    </>
  ),
  wave: (g) => (
    <>
      <path d="M3 14c5-5 8 4 14 0s9 4 14 0 8 4 14 0v8c-5 4-8-3-14 0s-9-3-14 0-9-3-14 0z" fill={g.blue} {...O} />
      <path d="M3 29c5-5 8 4 14 0s9 4 14 0 8 4 14 0v9c-5 4-8-3-14 0s-9-3-14 0-9-3-14 0z" fill={g.blue} {...O} />
      {shine(12, 16, 5, 1.500, -10)}
    </>
  ),
  rain: (g) => (
    <>
      <path d="M13 28a8 8 0 0 1-1-16 11 11 0 0 1 21 3 7 7 0 0 1 1 13z" fill={g.steel} {...O} />
      <path d="M15 33l-2 6M25 33l-2 6M35 33l-2 6" stroke="#4a95f0" strokeWidth="3.500" strokeLinecap="round" />
      {shine(16, 16, 5, 2, -20)}
    </>
  ),
  target: (g) => (
    <>
      <circle cx="22" cy="26" r="17" fill={g.red} {...O} />
      <circle cx="22" cy="26" r="11.500" fill="#fff" />
      <circle cx="22" cy="26" r="6.500" fill="#d93a32" />
      <path d="M22 26L40 8" stroke="#8a5a30" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 6l6 0 0 6zM36 6l0 6 6 0" fill="#ffe08a" stroke="#1d1830" strokeOpacity=".5" strokeWidth="1" />
    </>
  ),
  phone: (g) => (
    <path d="M11 5l7 .5 3 8-4 3a22 22 0 0 0 14 14l3-4 8 3 .5 7c0 2.500-2 4.500-5 4.500C21 41 7 27 6.500 10c0-3 2-5 4.500-5z" fill={g.green} {...O} />
  ),
  bell: (g) => (
    <>
      <path d="M24 5c-8 0-12 6-12 14v8l-4 6h32l-4-6v-8c0-8-4-14-12-14z" fill={g.gold} {...O} />
      <path d="M19 38a5 5 0 0 0 10 0z" fill="#c2791a" {...O} />
      <circle cx="24" cy="5" r="2.500" fill="#c2791a" />
      {shine(18, 17, 2.500, 7, 15)}
    </>
  ),
  missed: (g) => (
    <>
      <path d="M11 9l7 .5 3 8-4 3a22 22 0 0 0 14 14l3-4 8 3 .5 7c0 2.500-2 4.500-5 4.500C21 45 7 31 6.500 14c0-3 2-5 4.500-5z" fill={g.red} {...O} />
      <path d="M28 4l12 12M40 4L28 16" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  gear: (g) => (
    <>
      <path d="M21 4h6l1 5 4 1.700 4.300-3 4.200 4.200-3 4.300L39 20l5 1v6l-5 1-1.700 4 3 4.300-4.200 4.200-4.300-3L28 39l-1 5h-6l-1-5-4-1.700-4.300 3-4.200-4.200 3-4.300L9 28l-5-1v-6l5-1 1.700-4-3-4.300 4.200-4.200 4.300 3L20 9z" fill={g.steel} {...O} />
      <circle cx="24" cy="24" r="7" fill="#2a263d" {...O} />
      {shine(16, 14, 5, 2, -40)}
    </>
  ),
  list: (g) => (
    <>
      <path d="M12 5h26a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill={g.paper} {...O} />
      <path d="M16 14l2 2 4-4M16 24l2 2 4-4M16 34l2 2 4-4" fill="none" stroke="#3aa05a" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 14h9M26 24h9M26 34h9" stroke="#8a6a3a" strokeWidth="2.500" strokeLinecap="round" />
    </>
  ),
  gift: (g) => (
    <>
      <path d="M7 21h34v21H7z" fill={g.gold} {...O} />
      <path d="M5 14h38v8H5z" fill={g.orange} {...O} />
      <path d="M20.500 14h7v28h-7z" fill={g.red} {...O} />
      <path d="M24 14C20 5 11 6 13 11c1 3 6 3 11 3zM24 14c4-9 13-8 11-3-1 3-6 3-11 3z" fill={g.red} {...O} />
      {shine(12, 28, 2, 6, 0)}
    </>
  ),
  island: (g) => (
    <>
      <path d="M3 40c6-6 12-7 21-7s15 1 21 7z" fill={g.gold} {...O} />
      <path d="M24 34c-1-8 0-14 2-22" stroke="#8a5a30" strokeWidth="3.500" strokeLinecap="round" fill="none" />
      <path d="M26 12c-3-5-10-5-14-2 5-1 9 0 14 2zM26 12c1-6 8-8 13-5-5 0-9 2-13 5zM26 12c-5 0-9 4-10 9 3-4 6-7 10-9zM26 12c5 1 9 5 9 10-3-4-5-7-9-10z" fill={g.green} {...O} />
      <path d="M2 44c5-3 9 2 14 0s9 2 14 0 9 2 16 0" stroke="#4a95f0" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  castle: (g) => (
    <>
      <path d="M7 42V16h6v-4h4v4h4v-4h6v4h4v-4h4v4h6v26z" fill={g.steel} {...O} />
      <path d="M19 42v-9a5 5 0 0 1 10 0v9z" fill={g.dark} {...O} />
      <path d="M24 3v8" stroke="#6a4228" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 3l9 3-9 3z" fill={g.red} {...O} />
      {shine(12, 24, 2, 5, 0)}
    </>
  ),
  cloud: (g) => (
    <>
      <path d="M13 36a9 9 0 0 1-1-18 12 12 0 0 1 23 3 7.500 7.500 0 0 1 1 15z" fill={g.white} {...O} />
      {shine(16, 22, 5, 2.200, -20)}
    </>
  ),
  linkplay: (g) => (
    <>
      <rect x="5" y="9" width="38" height="30" rx="8" fill={g.red} {...O} />
      <path d="M20 17l13 7-13 7z" fill="#fff" />
      {shine(13, 14, 5, 1.800, -10)}
    </>
  ),
  radio: (g) => (
    <>
      <path d="M13 7l22-3" stroke="#8c92a8" strokeWidth="2.500" strokeLinecap="round" />
      <rect x="5" y="14" width="38" height="27" rx="6" fill={g.dark} {...O} />
      <rect x="10" y="19" width="20" height="6" rx="2" fill="#1a1630" />
      <path d="M11 36v-4M16 36v-6M21 36v-9M26 36v-12" stroke="#ffb02e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="36" cy="22" r="3.200" fill="#1a1630" />
      <circle cx="36" cy="32" r="3.200" fill="#1a1630" />
    </>
  ),
  headphones: (g) => (
    <>
      <path d="M8 29V24a16 16 0 0 1 32 0v5" fill="none" stroke="#6b5a90" strokeWidth="4" strokeLinecap="round" />
      <rect x="5" y="26" width="9" height="15" rx="4.500" fill={g.purple} {...O} />
      <rect x="34" y="26" width="9" height="15" rx="4.500" fill={g.purple} {...O} />
      {shine(9, 30, 1.400, 4, 0)}
    </>
  ),
  music: (g) => (
    <>
      <path d="M17 36V10l22-5v26" fill="none" stroke="#6b5a90" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="12" cy="37" rx="6.500" ry="5.200" fill={g.purple} {...O} />
      <ellipse cx="34" cy="32" rx="6.500" ry="5.200" fill={g.purple} {...O} />
    </>
  ),
  playlist: (g) => (
    <>
      <path d="M6 12h26M6 22h26M6 32h14" stroke="#9aa3bd" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 27l15 8.500L28 44z" fill={g.green} {...O} />
    </>
  ),
  videonote: (g) => (
    <>
      <circle cx="24" cy="24" r="18" fill={g.pink} {...O} />
      <path d="M19 15l14 9-14 9z" fill="#fff" />
      {shine(15, 12, 5, 2, -30)}
    </>
  ),
  snow: (g) => (
    <>
      <g stroke="#cfe6ff" strokeWidth="4" strokeLinecap="round">
        <path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19" />
      </g>
      <g stroke="#8fc2ff" strokeWidth="2.500" strokeLinecap="round" fill="none">
        <path d="M18 9l6 5 6-5M18 39l6-5 6 5" />
      </g>
      <circle cx="24" cy="24" r="4.500" fill={g.white} {...O} />
    </>
  ),
  crystal: (g) => (
    <>
      <path d="M24 3l13 13-5 26H16L11 16z" fill={g.purple} {...O} />
      <path d="M11 16h26M24 3l-5 13 5 26 5-26z" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.500" />
      <path d="M24 3L11 16h26z" fill="#fff" opacity=".28" />
    </>
  ),
  house: (g) => (
    <>
      <path d="M9 22h30v20H9z" fill={g.wood} {...O} />
      <path d="M4 24L24 6l20 18z" fill={g.red} {...O} />
      <path d="M20 42V31h8v11z" fill={g.gold} {...O} />
      <rect x="29" y="25" width="6" height="5" rx="1" fill="#ffe590" />
    </>
  ),
  clapper: (g) => (
    <>
      <rect x="5" y="19" width="38" height="23" rx="3.500" fill={g.dark} {...O} />
      <path d="M5 19l-1-8 38-6 1 8z" fill={g.steel} {...O} />
      <path d="M12 17l-3-9M22 15.500l-3-9M32 14l-3-9" stroke="#2a263d" strokeWidth="4" />
      <path d="M21 26l11 6-11 6z" fill={g.gold} />
    </>
  ),
} satisfies Record<string, (g: G) => ReactNode>;

export const UPDATE_ICONS = DRAW;
export type UpdateIconName = keyof typeof DRAW;

export function isUpdateIcon(name: string | undefined): name is UpdateIconName {
  return Boolean(name && name in DRAW);
}

/** `bare` - без тёмной плитки, `size` - сторона иконки в px (по умолчанию 30). */
export default function UpdateIcon({ name, className, bare = false, size = 30 }: { name: UpdateIconName; className?: string; bare?: boolean; size?: number }): ReactNode {
  const uid = useId().replace(/:/g, "");
  const g = {} as G;
  for (const t of Object.keys(PALETTE) as Tone[]) g[t] = `url(#${uid}${t})`;
  return (
    <span className={`${bare ? "" : styles.tile}${className ? ` ${className}` : ""}`.trim() || undefined} aria-hidden="true" style={bare ? { display: "inline-flex" } : undefined}>
      <svg viewBox="0 0 48 48" width={size} height={size}>
        <defs>
          {(Object.keys(PALETTE) as Tone[]).map((t) => (
            <linearGradient key={t} id={`${uid}${t}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={PALETTE[t][0]} />
              <stop offset="1" stopColor={PALETTE[t][1]} />
            </linearGradient>
          ))}
        </defs>
        {DRAW[name](g)}
      </svg>
    </span>
  );
}
