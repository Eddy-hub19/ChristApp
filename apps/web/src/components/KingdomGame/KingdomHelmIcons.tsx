/** Цветные значки управления кораблём: каждое действие узнаётся по картинке и цвету, а не по подписи. */
import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden focusable="false">
    {children}
  </svg>
);

const WOOD = "#b9773a";
const WOOD_DARK = "#7a4a1f";
const STEEL = "#c9d3dc";
const WATER = "#4fb3f6";
const GOLD = "#ffcc48";
const GREEN = "#5fd36a";
const RED = "#ff6257";

const waves = <path d="M3 27q3-3 6.5 0t6.5 0t6.5 0t6.5 0" fill="none" stroke={WATER} strokeWidth="2.6" strokeLinecap="round" />;

const wheel = (cx: number, cy: number, r: number) => (
  <g stroke={WOOD} strokeWidth="2.4" strokeLinecap="round" fill="none">
    {[0, 45, 90, 135].map((a) => {
      const x = Math.cos((a * Math.PI) / 180) * (r + 3.5);
      const y = Math.sin((a * Math.PI) / 180) * (r + 3.5);
      return <path key={a} d={`M${cx - x} ${cy - y}L${cx + x} ${cy + y}`} />;
    })}
    <circle cx={cx} cy={cy} r={r} strokeWidth="3" />
    <circle cx={cx} cy={cy} r="2.6" fill={GOLD} stroke={WOOD_DARK} strokeWidth="1.2" />
  </g>
);

export const WheelIcon = () => <Icon>{wheel(16, 16, 9.5)}</Icon>;

export const AnchorIcon = () => (
  <Icon>
    <g fill="none" stroke={STEEL} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="6" r="3" stroke={GOLD} />
      <path d="M16 9v15M11 13h10M6 18q1 8 10 8t10-8M6 18l-2 3M6 18l3 2M26 18l2 3M26 18l-3 2" />
    </g>
  </Icon>
);

/** `up` - паруса стоят: надутый парус; иначе свёрнутый на рее. */
export const SailIcon = ({ up }: { up: boolean }) => (
  <Icon>
    <path d="M16 3v20" stroke={WOOD_DARK} strokeWidth="2.4" strokeLinecap="round" />
    {up ? (
      <>
        <path d="M17.5 4q11 7 9 17h-9z" fill="#fff8e6" />
        <path d="M17.5 11.5q8 3 9.3 5h-9.3z" fill={RED} />
        <path d="M14.5 7q-8 6-8.5 14h8.5z" fill="#e9e2cc" />
      </>
    ) : (
      <>
        <rect x="6" y="6" width="20" height="5.5" rx="2.7" fill="#fff8e6" />
        <path d="M10 6v5.5M16 6v5.5M22 6v5.5" stroke={RED} strokeWidth="1.8" />
      </>
    )}
    <path d="M4 23h24l-4 6H9z" fill={WOOD} />
  </Icon>
);

/** Отдать швартовы: канат снимается с тумбы и уходит прочь. */
export const CastOffIcon = () => (
  <Icon>
    <path d="M6 28V16a4 4 0 0 1 8 0v12z" fill={WOOD} />
    <rect x="4" y="12" width="12" height="4" rx="2" fill={WOOD_DARK} />
    <path d="M14 21q6 4 8-2t6-8" fill="none" stroke={GOLD} strokeWidth="2.8" strokeLinecap="round" />
    <path d="M21 9h8v8z" fill={GREEN} />
  </Icon>
);

/** Трап: мостки и стрелка - поднять или опустить. */
export const GangwayIcon = ({ raise }: { raise: boolean }) => (
  <Icon>
    <path d="M3 24L19 12l5 5L8 29z" fill={WOOD} />
    <path d="M8 21l5 5M12 18l5 5M16 15l5 5" stroke={WOOD_DARK} strokeWidth="1.6" />
    <g fill={raise ? GOLD : GREEN}>{raise ? <path d="M25 2l6 8h-3.5v6h-5v-6H19z" /> : <path d="M25 17l-6-8h3.5V3h5v6H31z" />}</g>
  </Icon>
);

/** Причалить: метка на досках пирса. */
export const DockIcon = () => (
  <Icon>
    <path d="M16 2a8.5 8.5 0 0 1 8.5 8.5c0 6-8.5 12.5-8.5 12.5S7.5 16.5 7.5 10.5A8.5 8.5 0 0 1 16 2z" fill={GREEN} />
    <path d="M12 10.5l3 3 5.5-6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="4" y="25" width="24" height="4" rx="1.5" fill={WOOD} />
    <path d="M8 29v2M24 29v2" stroke={WOOD_DARK} strokeWidth="3" />
    {waves}
  </Icon>
);

export const CancelIcon = () => (
  <Icon>
    <circle cx="16" cy="16" r="12" fill={RED} />
    <path d="M11 11l10 10M21 11L11 21" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
  </Icon>
);

/** Передать штурвал напарнику. */
export const PassIcon = () => (
  <Icon>
    {wheel(16, 16, 5)}
    <path d="M5 11a12 12 0 0 1 19-5" fill="none" stroke={WATER} strokeWidth="2.6" strokeLinecap="round" />
    <path d="M27 2v8h-8z" fill={WATER} />
    <path d="M27 21a12 12 0 0 1-19 5" fill="none" stroke={GREEN} strokeWidth="2.6" strokeLinecap="round" />
    <path d="M5 30v-8h8z" fill={GREEN} />
  </Icon>
);

/** Отпустить штурвал: колесо и стрелка «отойти». */
export const LeaveIcon = () => (
  <Icon>
    {wheel(12, 12, 6)}
    <path d="M14 24h11" stroke={RED} strokeWidth="4" strokeLinecap="round" />
    <path d="M22 17l9 7-9 7z" fill={RED} />
  </Icon>
);
