import { ColorIconSvg, INK, useGradient, type ColorIconProps } from "./GameIconBase";

/*
 * Власний набір кольорових іконок ігор: 24×24, пласка двотонова заливка, м'який блік,
 * тонкий темний контур (читається і на темному, і на світлому фоні). Кольори не залежать
 * від currentColor. У кожної гри свій основний колір; акцент — золото застосунку.
 */

const GOLD = "#ffc83d";
const GOLD_DEEP = "#f0a21c";
const SW = 1.15;

const stroke = { stroke: INK, strokeWidth: SW, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function DoodleIcon(props: ColorIconProps) {
  const body = useGradient("#b4ec5c", "#6cc22b");
  return (
    <ColorIconSvg {...props}>
      <defs>{body.def}</defs>
      <path d="M8 16.8l8 1.2-8 1.2 8 1.2-8 1.2" {...stroke} strokeWidth={3.6} />
      <path d="M8 16.8l8 1.2-8 1.2 8 1.2-8 1.2" stroke={GOLD} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
      <rect x="5.2" y="2.4" width="11.6" height="14" rx="5.2" fill={body.fill} {...stroke} />
      <rect x="14.4" y="8.6" width="6.4" height="3.4" rx="1.7" fill="#5aa91f" {...stroke} />
      <circle cx="9.7" cy="7.6" r="1.9" fill="#fff" {...stroke} strokeWidth={0.9} />
      <circle cx="13.7" cy="7.6" r="1.9" fill="#fff" {...stroke} strokeWidth={0.9} />
      <circle cx="10.3" cy="7.8" r="0.8" fill={INK} />
      <circle cx="14.3" cy="7.8" r="0.8" fill={INK} />
      <path d="M7.4 5.2c.9-1 2.2-1.4 3.4-1.2" stroke="#fff" strokeOpacity=".65" strokeWidth="1.3" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function GuessIcon(props: ColorIconProps) {
  const sil = useGradient("#b79cff", "#7a55e6");
  return (
    <ColorIconSvg {...props}>
      <defs>{sil.def}</defs>
      <circle cx="9.6" cy="7.6" r="4.2" fill={sil.fill} {...stroke} />
      <path d="M2.6 20.4c0-4.6 3-6.6 7-6.6 1.2 0 2.3.2 3.2.5l-.6 6.1z" fill={sil.fill} {...stroke} />
      <path d="M7.3 5.4c.7-.9 1.8-1.3 2.8-1.1" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M17 17l4 4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M17 17l4 4" stroke={GOLD_DEEP} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.2" cy="14.6" r="5.2" fill="#fff" stroke={INK} strokeWidth="2.9" />
      <circle cx="15.2" cy="14.6" r="5.2" fill="#e9f6ff" stroke={GOLD} strokeWidth="1.7" />
      <path d="M13.5 13.4a1.8 1.8 0 113 .9c-.5.6-1.3.8-1.3 1.6" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="15.2" cy="17.1" r=".6" fill={INK} />
    </ColorIconSvg>
  );
}

export function PuzzleIcon(props: ColorIconProps) {
  const piece = useGradient("#ffb066", "#ff7a1f");
  return (
    <ColorIconSvg {...props}>
      <defs>{piece.def}</defs>
      <path
        d="M3.5 7.2h5.4c-.9-2.2-.1-4.2 2.1-4.2s3 2 2.1 4.2h5.4v4c2.2-.9 4.2-.1 4.2 2.1s-2 3-4.2 2.1V20.5H3.5v-5.1c2 .8 3.6-.1 3.6-1.9s-1.6-2.7-3.6-1.9z"
        fill={piece.fill}
        {...stroke}
      />
      <path d="M5.2 8.9v3M8.8 5.3c.4-.8 1.2-1.2 2-1.1" stroke="#fff" strokeOpacity=".6" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="15.5" cy="17.2" r="1.4" fill={GOLD} stroke={INK} strokeWidth="0.8" />
    </ColorIconSvg>
  );
}

export function FlockIcon(props: ColorIconProps) {
  const wool = useGradient("#ffffff", "#efdcb8");
  const face = useGradient("#8d7898", "#54445e");
  const circles = [
    [6.6, 12, 3.6],
    [10, 9.3, 3.7],
    [11.4, 13.4, 3.5],
    [6.6, 15.4, 2.9],
  ] as const;
  return (
    <ColorIconSvg {...props}>
      <defs>{wool.def}{face.def}</defs>
      <path d="M7.4 16.5v4.2M11.6 16.5v4.2" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M7.4 16.5v4.2M11.6 16.5v4.2" stroke="#6b5a76" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.6 9.2L11.9 7.4c-.9 1.4-.2 3 1.2 3.6z" fill="#54445e" {...stroke} strokeWidth="0.9" />
      <path d="M20.6 9.2l2.4-1.4c.7 1.3 0 2.9-1.4 3.4z" fill="#54445e" {...stroke} strokeWidth="0.9" />
      <g fill="none" stroke={INK} strokeWidth={SW * 2}>
        {circles.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <g fill={wool.fill}>
        {circles.map(([cx, cy, r]) => (
          <circle key={`f-${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <ellipse cx="17.7" cy="12.6" rx="4.5" ry="5.4" fill={face.fill} {...stroke} />
      <circle cx="15.9" cy="11" r="1.7" fill="#fff" />
      <circle cx="19.6" cy="11" r="1.7" fill="#fff" />
      <circle cx="16.2" cy="11.2" r="0.9" fill={INK} />
      <circle cx="19.3" cy="11.2" r="0.9" fill={INK} />
      <ellipse cx="17.7" cy="15.4" rx="2.2" ry="1.5" fill="#ffc2cb" stroke={INK} strokeWidth="0.7" />
      <path d="M4.2 10.4c.5-1.3 1.6-2 2.9-2" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function MegaphoneIcon(props: ColorIconProps) {
  const horn = useGradient("#ff8aa0", "#f2456a");
  return (
    <ColorIconSvg {...props}>
      <defs>{horn.def}</defs>
      <path d="M7.4 15l1.1 4.8c.1.5.5.8 1 .8h1.8c.7 0 1.1-.6.9-1.2L10.8 15z" fill={GOLD} {...stroke} />
      <path d="M3.4 9.2h3.9l7.6-4.4a.9.9 0 011.4.8v12.8a.9.9 0 01-1.4.8L7.3 14.8H3.4a1.4 1.4 0 01-1.4-1.4v-2.8a1.4 1.4 0 011.4-1.4z" fill={horn.fill} {...stroke} />
      <rect x="14.6" y="4" width="3" height="16" rx="1.5" fill={GOLD} {...stroke} />
      <path d="M4 10.6h3M8.8 9.6l4-2.4" stroke="#fff" strokeOpacity=".65" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M20.2 8.8c1.1 1.7 1.1 4.7 0 6.4" stroke={GOLD_DEEP} strokeWidth="1.5" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Рубін — для майбутньої валюти «Рубіни» в «Отарі». Поряд із текстом — size 16–20. */
export function RubyIcon(props: ColorIconProps) {
  return (
    <ColorIconSvg {...props}>
      <path d="M3 9.6L7 4h10l4 5.6-9 11.4z" fill="#e5304f" />
      <path d="M3 9.6L7 4l2.6 5.6z" fill="#ff6b84" />
      <path d="M7 4h10l-2.6 5.6H9.6z" fill="#ff8da0" />
      <path d="M17 4l4 5.6h-6.6z" fill="#d11f44" />
      <path d="M3 9.6h6.6L12 21z" fill="#c9193f" />
      <path d="M9.6 9.6h4.8L12 21z" fill="#e5304f" />
      <path d="M14.4 9.6H21L12 21z" fill="#a3122f" />
      <path d="M3 9.6L7 4h10l4 5.6-9 11.4zM3 9.6h18M9.6 9.6L7 4M14.4 9.6L17 4M9.6 9.6L12 21M14.4 9.6L12 21" {...stroke} strokeWidth="1.1" />
      <path d="M8.6 6.2l1.2-1M5.6 9l.9-1.4" stroke="#fff" strokeOpacity=".85" strokeWidth="1.2" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/* Іконки для плашки «Що нового» / «Ласкаво просимо» в «Отарі». */

export function SnowflakeIcon(props: ColorIconProps) {
  const g = useGradient("#bfeaff", "#5bb8f0");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <circle cx="12" cy="12" r="10" fill={g.fill} {...stroke} />
      <path d="M12 5v14M5.9 8.5l12.2 7M18.1 8.5l-12.2 7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10 5.8l2 1.6 2-1.6M10 18.2l2-1.6 2 1.6" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </ColorIconSvg>
  );
}

export function BoltIcon(props: ColorIconProps) {
  const g = useGradient("#ffe27a", "#ffab1a");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M13.6 2L4.5 13.4h6L9.4 22l10.1-12.2h-6.3z" fill={g.fill} {...stroke} />
      <path d="M12.6 5.4L8 11.2" stroke="#fff" strokeOpacity=".75" strokeWidth="1.2" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function ScissorsIcon(props: ColorIconProps) {
  const g = useGradient("#ff9ab8", "#ff4f86");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M9.6 12.6L18.6 3.4" stroke="#e3eaf2" strokeWidth="3" strokeLinecap="round" />
      <path d="M14.4 12.6L5.4 3.4" stroke="#c4cfdb" strokeWidth="3" strokeLinecap="round" />
      <circle cx="7.4" cy="17.6" r="3.6" fill={g.fill} {...stroke} />
      <circle cx="16.6" cy="17.6" r="3.6" fill={g.fill} {...stroke} />
      <circle cx="7.4" cy="17.6" r="1.4" fill="#fff" />
      <circle cx="16.6" cy="17.6" r="1.4" fill="#fff" />
    </ColorIconSvg>
  );
}

export function NameTagIcon(props: ColorIconProps) {
  const g = useGradient("#9be3a0", "#4fb862");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <rect x="2.5" y="5" width="19" height="14" rx="3.5" fill={g.fill} {...stroke} />
      <circle cx="8.3" cy="10.6" r="2.1" fill="#fff" {...stroke} strokeWidth="0.9" />
      <path d="M4.9 16c.5-1.8 1.9-2.7 3.4-2.7s2.9.9 3.4 2.7z" fill="#fff" />
      <path d="M14 10h5M14 13.4h3.4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function LeafIcon(props: ColorIconProps) {
  const g = useGradient("#a5e58a", "#4aa84a");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M20.5 3.5C11 3 4.5 8 4.5 14.5c0 1.6.4 3 1.2 4.2C7 19.5 8.8 20 10.5 20c6.5 0 10.5-6.5 10-16.5z" fill={g.fill} {...stroke} />
      <path d="M4.5 20.5C8 15 12 11.5 16.5 9" stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function ShieldIcon(props: ColorIconProps) {
  const g = useGradient("#ff8aa0", "#e23c5e");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M12 2.5l8 3v6c0 5-3.3 8.6-8 10-4.7-1.4-8-5-8-10v-6z" fill={g.fill} {...stroke} />
      <path d="M12 6v12.4M7.2 9.2L12 11l4.8-1.8" stroke="#fff" strokeOpacity=".8" strokeWidth="1.3" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

export function TrophyIcon(props: ColorIconProps) {
  const g = useGradient("#ffe27a", "#f0a21c");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M7 4h10v5.5a5 5 0 01-10 0z" fill={g.fill} {...stroke} />
      <path d="M7 6H3.8c0 3 1.3 4.6 3.6 4.9M17 6h3.2c0 3-1.3 4.6-3.6 4.9" fill="none" {...stroke} />
      <path d="M12 14.5V18M8.5 20.5h7M9.5 18h5v2.5h-5z" fill={GOLD_DEEP} {...stroke} />
      <path d="M9.4 6.2v3" stroke="#fff" strokeOpacity=".8" strokeWidth="1.3" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Зорепад: велика зірка з хвостом, що падає, і маленька поруч. */
export function StarfallIcon(props: ColorIconProps) {
  const g = useGradient("#fff0a6", "#f5ad1f");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path
        d="M2.6 4.2L10 11M2.2 9.2l5.6 4.2M7 2.4l3.6 6.2"
        stroke="#ffd45c"
        strokeOpacity=".85"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M15.4 6.2l1.9 3.8 4.2.6-3 3 .7 4.2-3.8-2-3.8 2 .7-4.2-3-3 4.2-.6z"
        fill={g.fill}
        {...stroke}
      />
      <path
        d="M14.2 9l1.2-1.8"
        stroke="#fff"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M19.8 3.4l.5 1 1.1.2-.8.8.2 1.1-1-.5-1 .5.2-1.1-.8-.8 1.1-.2z"
        fill="#fff"
        stroke="#e08a00"
        strokeWidth=".6"
        strokeLinejoin="round"
      />
    </ColorIconSvg>
  );
}

/** Око (Орлиний зір). */
export function EagleEyeIcon(props: ColorIconProps) {
  const g = useGradient("#ffe08a", "#f0a21c");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path
        d="M1.8 12C4.6 7.4 8 5.4 12 5.4s7.4 2 10.2 6.6c-2.8 4.6-6.2 6.6-10.2 6.6S4.6 16.6 1.8 12z"
        fill="#fff"
        {...stroke}
      />
      <circle cx="12" cy="12" r="5" fill={g.fill} {...stroke} />
      <circle cx="12" cy="12" r="2.3" fill={INK} />
      <circle cx="10.6" cy="10.4" r="1.1" fill="#fff" />
      <path
        d="M3.4 7.2l2 1.6M12 2.4v2.2M20.6 7.2l-2 1.6"
        stroke={GOLD_DEEP}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </ColorIconSvg>
  );
}

/** Лава: тріщина з розжареним потоком і бризками. */
export function LavaIcon(props: ColorIconProps) {
  const g = useGradient("#ffb23d", "#e5412a");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path
        d="M2 15.2c2.4-1.6 4.4 1.2 7 0s4.6 1.6 7 0 4.4 1.2 6 .2V21H2z"
        fill={g.fill}
        {...stroke}
      />
      <path
        d="M2 11.4l3.2-3.4 2.6 2.4 3-5.4 3 5 2.6-2.6 3.6 4.2"
        fill="#3a2a2e"
        {...stroke}
      />
      <path
        d="M5 18.2c1.6-.8 3 .6 4.6 0M13 18.8c1.4-.6 2.6.4 4 0"
        stroke="#ffe08a"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="18.4" cy="5.6" r="1.1" fill="#ff8a3d" />
      <circle cx="21" cy="8.4" r=".8" fill="#ffc83d" />
    </ColorIconSvg>
  );
}

/** Загорожа (загін): стовпчики з двома поперечинами. */
export function FenceIcon(props: ColorIconProps) {
  const g = useGradient("#d8a15f", "#a2682f");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <rect
        x="1.8"
        y="7.6"
        width="20.4"
        height="3"
        rx="1.1"
        fill={g.fill}
        {...stroke}
      />
      <rect
        x="1.8"
        y="14"
        width="20.4"
        height="3"
        rx="1.1"
        fill={g.fill}
        {...stroke}
      />
      <path
        d="M4 5.2l1.8-1.8 1.8 1.8V21H4zM10.2 5.2L12 3.4l1.8 1.8V21h-3.6zM16.4 5.2l1.8-1.8L20 5.2V21h-3.6z"
        fill={g.fill}
        {...stroke}
      />
      <path
        d="M5.8 6.4v13M12 6.4v13M18.2 6.4v13"
        stroke="#fff"
        strokeOpacity=".4"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </ColorIconSvg>
  );
}

/** Вожак: вовча голова з короною. */
export function AlphaIcon(props: ColorIconProps) {
  const g = useGradient("#8b7fa6", "#4a3f60");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path
        d="M5 11.4L3.6 2.8l5.4 3.8h6l5.4-3.8L19 11.4c.7 1.2.9 2.8.4 4.2-.9 2.7-3.7 5.8-7.4 6.6-3.7-.8-6.5-3.9-7.4-6.6-.5-1.4-.3-3 .4-4.2z"
        fill={g.fill}
        {...stroke}
      />
      <ellipse cx="12" cy="17.4" rx="3.6" ry="2.9" fill="#d8d0e8" {...stroke} strokeWidth={0.9} />
      <ellipse cx="12" cy="15.9" rx="1.5" ry="1" fill={INK} />
      <path d="M7.6 12.2l3 1.1M16.4 12.2l-3 1.1" stroke="#ffe08a" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8 6.2l.9-3.4 1.8 1.6L12 1.6l1.3 2.8 1.8-1.6.9 3.4z" fill="#ffc83d" {...stroke} strokeWidth={0.9} />
    </ColorIconSvg>
  );
}

/** Сопілка пастуха: дерев'яна дудочка з нотами. */
export function PipeIcon(props: ColorIconProps) {
  const g = useGradient("#e9b77a", "#b9772f");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <rect x="2.6" y="11.2" width="14.6" height="4.4" rx="2.2" transform="rotate(-28 2.6 11.2)" fill={g.fill} {...stroke} />
      <circle cx="8.6" cy="12.2" r="0.9" fill={INK} />
      <circle cx="11.2" cy="10.6" r="0.9" fill={INK} />
      <circle cx="13.8" cy="9" r="0.9" fill={INK} />
      <path d="M18.4 5.2v5.2" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="17.2" cy="10.6" rx="1.9" ry="1.4" fill="#f4c542" {...stroke} />
      <path d="M18.4 5.2l3 1.4" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Бонус «Крильця» (карта «Небо»): пара пернатих крилець із золотим вузликом посередині. */
export function WingsIcon(props: ColorIconProps) {
  const g = useGradient("#ffffff", "#bcdcff");
  const wing = "M11.3 15.6C9.4 10.4 6.2 6.6 1.6 6.4c.2 3.2 1.6 5.4 3.4 6.8-.4 1.6.2 3 1.4 3.8.3 1.7 1.6 2.6 3.2 2.4.9 1 2.2 1.2 3.1.6z";
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d={wing} fill={g.fill} {...stroke} />
      <path d={wing} fill={g.fill} {...stroke} transform="translate(24 0) scale(-1 1)" />
      <path d="M3.6 8.4c2.8.8 5 2.8 6.4 6M6.4 13.4c1.4.2 2.6 1 3.4 2.2M5.4 10.9c1 .1 2 .6 2.8 1.4" stroke="#8fb6e6" strokeWidth="1" strokeLinecap="round" fill="none" />
      <path d="M20.4 8.4c-2.8.8-5 2.8-6.4 6M17.6 13.4c-1.4.2-2.6 1-3.4 2.2M18.6 10.9c-1 .1-2 .6-2.8 1.4" stroke="#8fb6e6" strokeWidth="1" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="16.4" r="2.2" fill="#f4c542" {...stroke} />
      <circle cx="11.3" cy="15.7" r="0.7" fill="#fff" fillOpacity=".85" />
    </ColorIconSvg>
  );
}

/** Бонус «Снежок» (карта «Снежная деревня»): белый снежный шар с голубой тенью и бликом. */
export function SnowballIcon(props: ColorIconProps) {
  const g = useGradient("#ffffff", "#a9c8ec");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <circle cx="12" cy="12.4" r="8.4" fill={g.fill} {...stroke} />
      <path d="M7.4 9.6a5.6 4.2 -28 013.8-3.4" stroke="#fff" strokeOpacity=".9" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M8 16.4c1.6 1.6 4.4 2.2 6.6 1.2" stroke="#7fa6d6" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <circle cx="15.6" cy="9.4" r="0.9" fill="#fff" />
      <circle cx="18.4" cy="4.6" r="1" fill="#cfe4ff" {...stroke} />
    </ColorIconSvg>
  );
}

/** Бонус «Магніт»: червоний підкова-магніт зі світлими кінцями. */
export function MagnetIcon(props: ColorIconProps) {
  const g = useGradient("#ff8a8a", "#e23c3c");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M4 20V11a8 8 0 0116 0v9h-5.2v-9a2.8 2.8 0 00-5.6 0v9z" fill={g.fill} {...stroke} />
      <path d="M4 20h5.2v-3.6H4zM14.8 20H20v-3.6h-5.2z" fill="#eef3f8" {...stroke} />
      <path d="M6.6 11.4a5.6 5.6 0 015-4.8" stroke="#fff" strokeOpacity=".7" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </ColorIconSvg>
  );
}

/** Бонус «Привид»: напівпрозорий привид із хвилястим низом. */
export function GhostIcon(props: ColorIconProps) {
  const g = useGradient("#f4efff", "#b9a4f0");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M12 2.8c-4.4 0-7.2 3.2-7.2 7.6v10.8l2.4-2 2.4 2 2.4-2 2.4 2 2.4-2 2.4 2V10.4c0-4.4-2.8-7.6-7.2-7.6z" fill={g.fill} {...stroke} />
      <ellipse cx="9.4" cy="10.4" rx="1.4" ry="1.9" fill={INK} />
      <ellipse cx="14.6" cy="10.4" rx="1.4" ry="1.9" fill={INK} />
      <ellipse cx="12" cy="14.6" rx="1.2" ry="1.4" fill={INK} />
    </ColorIconSvg>
  );
}

/** Бонус «Подвійна маса»: зелений значок «×2». */
export function DoubleIcon(props: ColorIconProps) {
  const g = useGradient("#9be88f", "#3fae57");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <circle cx="12" cy="12" r="9.6" fill={g.fill} {...stroke} />
      <path d="M5.6 8.6l4.4 4.4M10 8.6l-4.4 4.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M12.6 12.4c0-1.6 1.2-2.6 2.6-2.6s2.6 1 2.6 2.4c0 2-2.8 2.8-3.2 5h5.6" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(2.2 1.6) scale(0.85)" />
    </ColorIconSvg>
  );
}

/** Бонус «Золоте руно»: золота хмаринка вовни із зіркою. */
export function GoldenFleeceIcon(props: ColorIconProps) {
  const g = useGradient("#fff0a0", "#f2b61f");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M6.4 18.6a4.2 4.2 0 01-.8-8.2 4.6 4.6 0 018.4-1.8 4.4 4.4 0 015.2 4.4 4.2 4.2 0 01-3.6 5.6z" fill={g.fill} {...stroke} />
      <path d="M12 9.4l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#fff" {...stroke} strokeWidth="0.8" />
    </ColorIconSvg>
  );
}

/** Бонус «Розгін»: ракета з полум'ям. */
export function RocketIcon(props: ColorIconProps) {
  const g = useGradient("#ffc27a", "#ff7b2e");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M12 2.4c3.4 2.4 4.6 6.4 4.2 10.4H7.8C7.4 8.8 8.6 4.8 12 2.4z" fill="#eef3f8" {...stroke} />
      <circle cx="12" cy="8.6" r="1.7" fill="#5bb8f0" {...stroke} />
      <path d="M7.8 11.6L4.6 15.4l3.4-.4zM16.2 11.6l3.2 3.8-3.4-.4z" fill={g.fill} {...stroke} />
      <path d="M9.8 12.8h4.4L12 21.4z" fill="#ffd24a" {...stroke} />
    </ColorIconSvg>
  );
}

/** Ветер: три волнистых росчерка. */
export function WindIcon(props: ColorIconProps) {
  return (
    <ColorIconSvg {...props}>
      <path d="M3 8.5h10.2a2.6 2.6 0 1 0-2.4-3.6" stroke="#6fb7e8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 13h14.4a2.8 2.8 0 1 1-2.6 3.8" stroke="#8fd0f4" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 17.6h6.4a2.2 2.2 0 1 1-2 3" stroke="#6fb7e8" strokeWidth="2.2" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Режим «Звужуване коло»: кільця, що стискаються, і овечка в центрі. */
export function CircleZoneIcon(props: ColorIconProps) {
  const g = useGradient("#ffb27a", "#ee5a2b");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <circle cx="12" cy="12" r="9.4" fill="none" stroke={g.fill} strokeWidth="2.2" strokeDasharray="3.2 2.2" />
      <circle cx="12" cy="12" r="5.6" fill={g.fill} fillOpacity=".25" {...stroke} />
      <circle cx="12" cy="12" r="2.4" fill="#fff" {...stroke} />
    </ColorIconSvg>
  );
}

/** Режим «Замки»: башта із прапором. */
export function CastleIcon(props: ColorIconProps) {
  const g = useGradient("#8fb4ff", "#3b6fe0");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M4 21V9h2.6v2h2V9h2.8v2h2V9H17v2h2V9h2.2v12z" fill={g.fill} {...stroke} />
      <path d="M10 21v-4.6a2 2 0 014 0V21" fill="#17223f" fillOpacity=".75" />
      <path d="M12 8.4V2.8l4.2 1.6L12 6" fill="#ef4444" {...stroke} />
    </ColorIconSvg>
  );
}

/** Бонус «Ліхтарик»: ліхтар із теплим жовтим променем. */
export function LanternIcon(props: ColorIconProps) {
  const g = useGradient("#ffe27a", "#f0a21c");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M14.2 9.6L22 5.6v8.4l-7.8-2.2z" fill="#fff3b0" fillOpacity=".75" />
      <path d="M17.4 10.6l4.6-1.9M17.6 11.9l4.4.4" stroke="#ffd24a" strokeWidth="1" strokeLinecap="round" />
      <path d="M3.5 8.4l7.2-2.6 3 2 .6 5.4-3 2.4-7.6-2.6z" fill={g.fill} {...stroke} />
      <path d="M4.2 8.6l6.6 2.2 2.9-2.4" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1" strokeLinejoin="round" />
      <rect x="6" y="14.2" width="4.4" height="6.6" rx="1.3" fill="#8a5a2b" {...stroke} />
      <ellipse cx="12.4" cy="10.6" rx="1.6" ry="2.3" fill="#fffbe0" />
    </ColorIconSvg>
  );
}

/** Бонус «Пляшка зі світлячками»: скляна пляшка з корком і світлими крапками. */
export function FirefliesJarIcon(props: ColorIconProps) {
  const g = useGradient("#b9f6ff", "#5ec6e0");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <rect x="8" y="2.4" width="8" height="3.2" rx="1" fill="#a06a3a" {...stroke} />
      <path d="M8.6 5.6h6.8l2.6 3.4v10a2.4 2.4 0 01-2.4 2.4H8.4A2.4 2.4 0 016 19V9z" fill={g.fill} fillOpacity=".55" {...stroke} />
      <circle cx="10" cy="12" r="1.5" fill="#ffee70" />
      <circle cx="14.4" cy="15" r="1.3" fill="#c8ff7a" />
      <circle cx="11.4" cy="17.6" r="1.1" fill="#ffee70" />
      <circle cx="15" cy="10.4" r="0.9" fill="#fffbe0" />
      <path d="M8 9.6v7" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Смарагд: друга валюта «Отари». Ступінчаста огранка (зелений восьмикутник), білий блік, темна обводка; читається вже від 16 px. */
export function EmeraldIcon(props: ColorIconProps) {
  return (
    <ColorIconSvg {...props}>
      <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z" fill="#1fb572" />
      <path d="M8 3h8l-1 5H9z" fill="#7df0b8" />
      <path d="M16 3l5 5-4 2-2-2z" fill="#3fd18b" />
      <path d="M21 8v8l-4-2v-4z" fill="#14935b" />
      <path d="M21 16l-5 5-1-5 2-2z" fill="#0b7a49" />
      <path d="M16 21H8l1-5h6z" fill="#0f8a53" />
      <path d="M8 21l-5-5 4-2 2 2z" fill="#14935b" />
      <path d="M3 16V8l4 2v4z" fill="#2fc07f" />
      <path d="M3 8l5-5 1 5-2 2z" fill="#5be3a2" />
      <path d="M9 8h6l2 2v4l-2 2H9l-2-2v-4z" fill="#34d08a" />
      <path d="M9 8h6l2 2H7z" fill="#8ff5c4" fillOpacity=".55" />
      <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 8h6l2 2v4l-2 2H9l-2-2v-4zM8 3l1 5M16 3l-1 5M21 8l-4 2M21 16l-4-2M16 21l-1-5M8 21l1-5M3 16l4-2M3 8l4 2" {...stroke} strokeWidth="1.1" />
      <path d="M6.2 6.6l1.5-1.5M10.6 5.4l1.6-.2" stroke="#fff" strokeOpacity=".9" strokeWidth="1.3" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Артефакт «Щит»: круглий щит із золотою кромкою, синім полем і білою зіркою (не плутати з бонусом «Щит» - червоним). */
export function ArtifactShieldIcon(props: ColorIconProps) {
  const rim = useGradient("#ffe27a", "#e8921a");
  const face = useGradient("#5aa8f0", "#2a5fb8");
  return (
    <ColorIconSvg {...props}>
      <defs>
        {rim.def}
        {face.def}
      </defs>
      <circle cx="12" cy="12" r="10" fill={rim.fill} />
      <circle cx="12" cy="12" r="7.2" fill={face.fill} />
      <path d="M12 6.4l1.6 3.4 3.7.4-2.8 2.5.8 3.7L12 14.5l-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#fff" fillOpacity=".92" />
      <circle cx="12" cy="12" r="10" fill="none" stroke={INK} strokeWidth="1.2" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke={INK} strokeWidth="1" strokeOpacity=".75" />
      <path d="M6.2 7.4A7.4 7.4 0 0 1 10 4.6" stroke="#fff" strokeOpacity=".85" strokeWidth="1.3" strokeLinecap="round" />
    </ColorIconSvg>
  );
}

/** Щоденні завдання: сувій із галочкою. */
export function QuestScrollIcon(props: ColorIconProps) {
  const g = useGradient("#fff3c4", "#f0d28a");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M6 4.5h11a2 2 0 012 2V18a2.5 2.5 0 01-2.5 2.5H8A2.5 2.5 0 015.5 18V5z" fill={g.fill} {...stroke} />
      <path d="M6 4.5a2 2 0 100 4h2V6.5" fill={GOLD_DEEP} {...stroke} />
      <path d="M9.5 12.4l2 2 3.6-4" stroke="#2fa866" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M9.5 17.2h5.5" {...stroke} strokeOpacity=".55" />
    </ColorIconSvg>
  );
}

/** Режим «Лабіринт»: кам'яний квадрат зі стежкою й кристалом у кінці. */
export function MazeIcon(props: ColorIconProps) {
  const g = useGradient("#8d93c0", "#4f557d");
  const crystal = useGradient("#bff6ff", "#4fc3f7");
  return (
    <ColorIconSvg {...props}>
      <defs>
        {g.def}
        {crystal.def}
      </defs>
      <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="3" fill={g.fill} {...stroke} />
      <path d="M2.6 8.4h9.2M8.6 8.4v7M14.6 2.6v9.6h6.8M14.6 15.4v6M8.6 15.4h6" fill="none" stroke="#22243a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M5.6 5.4h5M5.6 11.6V8.4" fill="none" stroke="#ffd978" strokeOpacity=".0" />
      <path d="M17.4 12.8l2.1 1.9-2.1 4.2-2.1-4.2z" fill={crystal.fill} {...stroke} strokeWidth="0.9" />
      <circle cx="5.9" cy="5.6" r="1.3" fill="#ffd24a" stroke={INK} strokeWidth="0.7" />
    </ColorIconSvg>
  );
}

/** Бонус «Серце» (друге життя): глянцеве червоне серце. */
export function HeartIcon(props: ColorIconProps) {
  const g = useGradient("#ff7a9a", "#d6244f");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M12 21C5 15.6 2.8 12 2.8 8.6A4.9 4.9 0 0112 6.4a4.9 4.9 0 019.2 2.2C21.2 12 19 15.6 12 21z" fill={g.fill} {...stroke} />
      <path d="M6 8.4a2.7 2.7 0 012.4-2" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </ColorIconSvg>
  );
}

/** Бонус «Подарунок»: святкова коробка з бантом, зірочкою й конфеті. */
export function GiftIcon(props: ColorIconProps) {
  const g = useGradient("#9be07a", "#34a853");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M4 10.5h16V20.5H4z" fill={g.fill} {...stroke} />
      <path d="M3 7.5h18v3.2H3z" fill="#ff5c8a" {...stroke} />
      <path d="M10.6 7.5h2.8v13h-2.8z" fill="#ffd24a" {...stroke} />
      <path d="M12 7.4C10.2 3.6 6.6 4 7.2 6.1c.4 1.3 2.6 1.4 4.8 1.3zM12 7.4c1.8-3.8 5.4-3.4 4.8-1.3-.4 1.3-2.6 1.4-4.8 1.3z" fill="#ff5c8a" {...stroke} />
      <circle cx="20.6" cy="3.6" r=".9" fill="#5cb8ff" />
      <circle cx="3.2" cy="4.2" r=".8" fill="#ffd24a" />
      <path d="M21 14.2l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z" fill="#ffd24a" />
    </ColorIconSvg>
  );
}

/** Бонус «Льодяник»: біло-червоний круглий льодяник на паличці. */
export function CandyIcon(props: ColorIconProps) {
  return (
    <ColorIconSvg {...props}>
      <path d="M12.6 13.4L18.8 21" stroke="#f4eadf" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12.6 13.4L18.8 21" stroke={INK} strokeWidth=".6" strokeLinecap="round" strokeOpacity=".5" />
      <circle cx="10" cy="9.6" r="7.2" fill="#fff" {...stroke} />
      <path d="M10 9.6L10 2.4a7.2 7.2 0 014.6 1.7zM10 9.6l6.4 3.7a7.2 7.2 0 01-4.9 3.3zM10 9.6L5.6 15.4a7.2 7.2 0 01-2.6-5.6zM10 9.6L3.6 6A7.2 7.2 0 018 2.9z" fill="#e8344e" />
      <circle cx="10" cy="9.6" r="7.2" fill="none" {...stroke} />
      <circle cx="10" cy="9.6" r="1.3" fill="#fff" stroke={INK} strokeWidth=".8" />
    </ColorIconSvg>
  );
}

/** Чат / повідомлення: глянцева блакитна хмарка-бульбашка з хвостиком і трьома крапками (кнопка чату в «Отарі»). */
export function ChatBubbleIcon(props: ColorIconProps) {
  const g = useGradient("#8fd0ff", "#3d8fe6");
  return (
    <ColorIconSvg {...props}>
      <defs>{g.def}</defs>
      <path d="M12 3.4c5.3 0 9.4 3.4 9.4 7.7s-4.1 7.7-9.4 7.7c-.9 0-1.8-.1-2.6-.3L5 21l1.1-3.9C4 15.7 2.6 13.5 2.6 11.1 2.6 6.8 6.7 3.4 12 3.4z" fill={g.fill} {...stroke} />
      <path d="M5.6 9.2c.8-2.1 2.9-3.6 5.4-3.9" stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <circle cx="8" cy="11.2" r="1.15" fill="#fff" stroke={INK} strokeWidth=".6" />
      <circle cx="12" cy="11.2" r="1.15" fill="#fff" stroke={INK} strokeWidth=".6" />
      <circle cx="16" cy="11.2" r="1.15" fill="#fff" stroke={INK} strokeWidth=".6" />
    </ColorIconSvg>
  );
}
