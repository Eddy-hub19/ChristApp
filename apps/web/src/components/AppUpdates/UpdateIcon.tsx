import type { ReactNode } from "react";
import styles from "./UpdateIcon.module.scss";

/**
 * Иконки списка обновлений: свои, нарисованные под приложение. Плитка с градиентом (оттенок `hue`) и белый глиф;
 * `soft` - полупрозрачная заливка для акцента, `dots` - маленькие закрашенные круги.
 * Новую иконку: добавить ключ сюда и сослаться на него в `icon` записи APP_WHATS_NEW.
 */
type Glyph = { hue: number; lines?: string[]; soft?: string[]; dots?: [number, number, number][] };

const PHONE = "M7 4h2.6l1.4 3.6-1.8 1.4a9.5 9.5 0 0 0 5.8 5.8l1.4-1.8 3.6 1.4V17a2.5 2.5 0 0 1-2.5 2.5C10.7 19.5 4.5 13.3 4.5 6.5A2.5 2.5 0 0 1 7 4z";

export const UPDATE_ICONS = {
  bubbles: { hue: 205, lines: ["M4 6.5A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5v3a2.5 2.5 0 0 1-2.5 2.5H9l-3 2.5V12A2.5 2.5 0 0 1 4 9.5z"], soft: ["M12.5 13.5h5a2.5 2.5 0 0 1 2.5 2.5v2a2.5 2.5 0 0 1-2.5 2.5H17V22l-2.6-1.5h-1.9A2.5 2.5 0 0 1 10 18v-2a2.5 2.5 0 0 1 2.5-2.5z"] },
  globe: { hue: 190, lines: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M4 12h16", "M12 4c2.4 2.3 3.6 5 3.6 8s-1.2 5.7-3.6 8c-2.4-2.3-3.6-5-3.6-8S9.6 6.3 12 4z"] },
  palette: { hue: 320, lines: ["M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.6 0-.9.7-1.5 1.6-1.5H16a4 4 0 0 0 4-4C20 6.9 16.4 4 12 4z"], dots: [[8, 11, 1.2], [11, 8, 1.2], [15, 9, 1.2]] },
  forest: { hue: 145, lines: ["M12 3l5 7h-3l4 6H6l4-6H7z", "M12 16v5"] },
  sun: { hue: 38, lines: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z", "M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.6 5.6l1.4 1.4 M17 17l1.4 1.4 M18.4 5.6L17 7 M7 17l-1.4 1.4"], soft: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"] },
  sparkle: { hue: 268, lines: ["M11 3.5l1.9 5.2 5.1 1.8-5.1 1.8L11 17.5l-1.9-5.2L4 10.5l5.1-1.8z"], soft: ["M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"] },
  pin: { hue: 8, lines: ["M9 4h6l-1 5 3 3v1.5h-4.5V20l-.5.5-.5-.5v-6.5H7V12l3-3z"] },
  smile: { hue: 42, lines: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M8.5 13.5c.8 1.6 2 2.4 3.5 2.4s2.7-.8 3.5-2.4"], dots: [[9, 10, 1], [15, 10, 1]] },
  ticks: { hue: 160, lines: ["M3.5 12.5l3.5 3.5 6-8", "M11 14.5l1.5 1.5 7-9"] },
  sticker: { hue: 24, lines: ["M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5V14l-5 5H7.5A2.5 2.5 0 0 1 5 16.5z", "M19 14h-3.5a1.5 1.5 0 0 0-1.5 1.5V19"], dots: [[9.5, 9.5, 1], [14.5, 9.5, 1]] },
  medal: { hue: 215, lines: ["M12 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10z", "M8.5 4l2 4.5 M15.5 4l-2 4.5"], soft: ["M12 11.5l.9 1.8 2 .3-1.450 1.4.35 2L12 16.1l-1.8.9.350-2L9.1 13.6l2-.3z"] },
  candy: { hue: 335, lines: ["M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z", "M7.5 10L4 8l.9 4z", "M16.5 14l3.5 2-.9-4z", "M9.5 14.5l5-5"] },
  wave: { hue: 200, lines: ["M3 9c2-2 4 2 6 0s4 2 6 0 4 2 6 0", "M3 14c2-2 4 2 6 0s4 2 6 0 4 2 6 0", "M3 19c2-2 4 2 6 0s4 2 6 0 4 2 6 0"] },
  rain: { hue: 215, lines: ["M7 14a3.5 3.5 0 0 1-.4-7A5 5 0 0 1 16.5 7.5 3.3 3.3 0 0 1 17 14z", "M9 17v2.5 M13 17v2.5 M17 17v2.5"] },
  target: { hue: 5, lines: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M12 2v3 M12 19v3 M2 12h3 M19 12h3"], dots: [[12, 12, 2.5]] },
  phone: { hue: 150, lines: [PHONE], soft: [PHONE] },
  bell: { hue: 46, lines: ["M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z", "M10 20.5a2 2 0 0 0 4 0"] },
  missed: { hue: 355, lines: [PHONE, "M15.5 3.5l4.5 4.5 M20 3.5L15.5 8"] },
  gear: { hue: 232, lines: ["M4.5 8h15 M4.5 16h15"], dots: [[9, 8, 2.6], [15, 16, 2.6]] },
  list: { hue: 252, lines: ["M9 7h10 M9 12h10 M9 17h10"], dots: [[5, 7, 1.4], [5, 12, 1.4], [5, 17, 1.4]] },
  gift: { hue: 350, lines: ["M4.5 10h15v10h-15z", "M3.5 7h17v3h-17z", "M12 7v13", "M12 7c-1-2.5-4-3-4-1s2 2 4 1zm0 0c1-2.5 4-3 4-1s-2 2-4 1z"] },
  island: { hue: 172, lines: ["M12 20V10", "M12 10C11 7 8 6 6 7c2 0 4 1 6 3zm0 0c1-3 4-4 6-3-2 0-4 1-6 3z", "M4 20c2-1.5 4-1.5 8 0s6 1.5 8 0"] },
  castle: { hue: 262, lines: ["M5 20V9h2.5V7H9v2h2V7h2v2h2V7h1.5v2H19v11z", "M10.5 20v-4a1.5 1.5 0 0 1 3 0v4"] },
  cloud: { hue: 200, lines: ["M7.5 18a4 4 0 0 1-.6-7.9A5.5 5.5 0 0 1 17.6 10 4 4 0 0 1 17 18z"], soft: ["M7.5 18a4 4 0 0 1-.6-7.9A5.5 5.5 0 0 1 17.6 10 4 4 0 0 1 17 18z"] },
  linkplay: { hue: 4, lines: ["M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-.8.8", "M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l.8-.8"] },
  radio: { hue: 288, lines: ["M4.5 9h15v10h-15z", "M8 9l8-5", "M14 12.5h3 M14 15.5h3"], dots: [[9.5, 14, 2.2]] },
  headphones: { hue: 280, lines: ["M5 15v-3a7 7 0 0 1 14 0v3", "M5 14.5h2.5v5H6.5A1.5 1.5 0 0 1 5 18z", "M19 14.5h-2.5v5h1A1.5 1.5 0 0 0 19 18z"] },
  music: { hue: 300, lines: ["M9 17V6l9-2v11"], dots: [[7, 17, 2.2], [16, 15, 2.2]] },
  playlist: { hue: 120, lines: ["M4 7h12 M4 11h12 M4 15h6"], soft: ["M14 14v6l5-3z"] },
  videonote: { hue: 345, lines: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"], soft: ["M10 9.5v5l4.5-2.5z"] },
  snow: { hue: 205, lines: ["M12 3v18 M4.2 7.5l15.6 9 M19.8 7.5l-15.6 9", "M9.5 4.5L12 7l2.5-2.5 M9.5 19.5L12 17l2.5 2.5"] },
  crystal: { hue: 268, lines: ["M12 3l5 6-2 12H9L7 9z", "M7 9h10", "M12 3l-1.500 6L12 21l1.500-12z"], soft: ["M12 3l-5 6h10z"] },
  house: { hue: 22, lines: ["M3.5 11.5L12 4l8.5 7.5", "M6 10.5V20h12v-9.5", "M10 20v-5h4v5"] },
  clapper: { hue: 30, lines: ["M4 10h16v9H4z", "M4 10l2-5 3.5.9L8 10 M10 10l2-4.1 3.5.9L14 10 M16 10l2-3.3 2 .5V10"] },
} satisfies Record<string, Glyph>;

export type UpdateIconName = keyof typeof UPDATE_ICONS;

export function isUpdateIcon(name: string | undefined): name is UpdateIconName {
  return Boolean(name && name in UPDATE_ICONS);
}

export default function UpdateIcon({ name, className }: { name: UpdateIconName; className?: string }): ReactNode {
  const g: Glyph = UPDATE_ICONS[name];
  return (
    <span
      className={`${styles.tile}${className ? ` ${className}` : ""}`}
      style={{ ["--ui-hue" as string]: g.hue }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {g.soft?.map((d, i) => (
          <path key={`s${i}`} d={d} fill="rgba(255,255,255,0.45)" stroke="none" />
        ))}
        {g.lines?.map((d, i) => (
          <path key={`l${i}`} d={d} />
        ))}
        {g.dots?.map(([cx, cy, r], i) => (
          <circle key={`d${i}`} cx={cx} cy={cy} r={r} fill="#fff" stroke="none" />
        ))}
      </svg>
    </span>
  );
}
