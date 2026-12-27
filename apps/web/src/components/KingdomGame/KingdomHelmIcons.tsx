/**
 * Значки управления кораблём: объёмные плитки. Якорь, паруса, причал и «отпустить штурвал» - готовые картинки
 * (`public/kingdom/helm`), остальные дорисованы на такой же пустой плитке.
 */
import type { ReactNode } from "react";
import styles from "./KingdomHelmIcons.module.scss";

const src = (name: string) => `/kingdom/helm/${name}.webp`;

/* eslint-disable @next/next/no-img-element */
function Tile({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <span className={styles.tile} aria-hidden>
      <img src={src(name)} alt="" draggable={false} width={48} height={48} />
      {children ? (
        <svg viewBox="0 0 100 100" focusable="false">
          <defs>
            <linearGradient id="hiGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd257" />
              <stop offset="1" stopColor="#d97a12" />
            </linearGradient>
            <linearGradient id="hiWood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d18a45" />
              <stop offset="1" stopColor="#7d4417" />
            </linearGradient>
            <linearGradient id="hiCloth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff8e8" />
              <stop offset="1" stopColor="#d9c9a8" />
            </linearGradient>
            <linearGradient id="hiRed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff6a58" />
              <stop offset="1" stopColor="#c81f14" />
            </linearGradient>
            <linearGradient id="hiGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7fe04a" />
              <stop offset="1" stopColor="#238a1c" />
            </linearGradient>
            <linearGradient id="hiBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4fd0ff" />
              <stop offset="1" stopColor="#0d7fd0" />
            </linearGradient>
          </defs>
          {children}
        </svg>
      ) : null}
    </span>
  );
}

const wheel = (cx: number, cy: number, r: number) => (
  <g transform={`translate(${cx} ${cy})`}>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <rect x={-r * 0.09} y={-r * 1.42} width={r * 0.18} height={r * 1.42} rx={r * 0.08} fill="url(#hiGold)" />
        <circle cy={-r * 1.42} r={r * 0.17} fill="url(#hiGold)" />
      </g>
    ))}
    <circle r={r} fill="none" stroke="url(#hiGold)" strokeWidth={r * 0.34} />
    <circle r={r * 0.34} fill="url(#hiGold)" stroke="#8a4a08" strokeWidth={r * 0.07} />
    <circle cx={-r * 0.08} cy={-r * 0.08} r={r * 0.09} fill="#fff0b0" />
  </g>
);

export const WheelIcon = () => (
  <Tile name="blank">{wheel(50, 50, 20)}</Tile>
);

export const AnchorIcon = () => <Tile name="anchor" />;

/** `up` - паруса стоят: картинка с надутым парусом; иначе свёрнутый на рее. */
export const SailIcon = ({ up }: { up: boolean }) =>
  up ? (
    <Tile name="sail" />
  ) : (
    <Tile name="blank">
      <rect x="47" y="19" width="6" height="48" rx="3" fill="url(#hiWood)" />
      <rect x="23" y="29" width="54" height="15" rx="7.5" fill="url(#hiCloth)" />
      <path d="M35 29.5v14M50 29.5v14M65 29.5v14" stroke="url(#hiRed)" strokeWidth="4" strokeLinecap="round" />
      <path d="M22 65h56q-3 14-15 14H37q-12 0-15-14z" fill="url(#hiWood)" />
      <path d="M27 71h46" stroke="#f0b070" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
    </Tile>
  );

/** Отдать швартовы: канат снимается с тумбы и уходит прочь. */
export const CastOffIcon = () => (
  <Tile name="blank-gold">
    <path d="M27 76V45h20v31z" fill="url(#hiWood)" />
    <rect x="21" y="35" width="32" height="12" rx="6" fill="url(#hiWood)" />
    <rect x="21" y="72" width="32" height="8" rx="4" fill="url(#hiWood)" />
    <path d="M44 58q16 16 23 0t2-22" fill="none" stroke="url(#hiGold)" strokeWidth="7" strokeLinecap="round" />
    <path d="M70 18L83 39H56z" fill="url(#hiGreen)" />
  </Tile>
);

/** Трап: мостки и стрелка - поднять или опустить. */
export const GangwayIcon = ({ raise }: { raise: boolean }) => (
  <Tile name="blank">
    <path d="M19 66L59 42l12 12-40 24z" fill="url(#hiWood)" />
    <path d="M30 60l11 12M41 53l11 12M52 46l11 12" stroke="#5a2f0d" strokeWidth="3.5" strokeLinecap="round" />
    {raise ? <path d="M67 17l17 20h-10v14H60V37H50z" fill="url(#hiGold)" /> : <path d="M67 51L50 31h10V17h14v14h10z" fill="url(#hiGreen)" />}
  </Tile>
);

export const DockIcon = () => <Tile name="dock" />;

export const CancelIcon = () => (
  <Tile name="blank">
    <path d="M33 33l34 34M67 33L33 67" stroke="url(#hiRed)" strokeWidth="13" strokeLinecap="round" />
  </Tile>
);

/** Передать штурвал напарнику. */
export const PassIcon = () => (
  <Tile name="blank">
    {wheel(50, 50, 12)}
    <path d="M22 41q6-20 28-20 10 0 17 5" fill="none" stroke="url(#hiBlue)" strokeWidth="8" strokeLinecap="round" />
    <path d="M76 17v20H56z" fill="url(#hiBlue)" />
    <path d="M78 59q-6 20-28 20-10 0-17-5" fill="none" stroke="url(#hiGreen)" strokeWidth="8" strokeLinecap="round" />
    <path d="M24 83V63h20z" fill="url(#hiGreen)" />
  </Tile>
);

export const LeaveIcon = () => <Tile name="leave" />;
