import type { CSSProperties } from "react";
import styles from "./Atmosphere.module.scss";

export type Particles = "snow" | "dust" | "petals" | "fireflies" | "bubbles" | "sparks";

/** Детерминированный «шум» 0..1: без Math.random в рендере. */
const noise = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export default function Atmosphere({ kind, count = 26 }: { kind: Particles; count?: number }) {
  return (
    <div className={`${styles.field} ${styles[kind]}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--x": `${(noise(i, 1) * 100).toFixed(2)}%`,
              "--y": `${(noise(i, 2) * 100).toFixed(2)}%`,
              "--s": (0.4 + noise(i, 3)).toFixed(2),
              "--d": `${(7 + noise(i, 4) * 9).toFixed(2)}s`,
              "--o": `${(-noise(i, 5) * 16).toFixed(2)}s`,
              "--w": `${(noise(i, 6) * 80 - 40).toFixed(1)}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
