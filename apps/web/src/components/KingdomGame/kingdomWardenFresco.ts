/** Фрески затопленного храма (глава 15): клятва в зале (овечки и Страж) и забытая запись о том, кем были волки. */
import { ell, poly, prism, type Piece } from "./kingdomFort";
import { mk } from "./kingdomThemeKit";

type C = CanvasRenderingContext2D;
export type Fresco = "oath" | "guard" | "curse";

const WALL = { l: "#54655a", r: "#3a4840", t: "#6f8276", line: "rgba(0,0,0,0.35)" };

function sheep(c: C, x: number, y: number, z: number, color: string) {
  for (const [dx, dy, r] of [[-5, -2, 6], [1, -4, 7], [6, -1, 5]] as const) ell(c, x + dx * z, y + dy * z, r * z, r * z, color);
  ell(c, x + 10 * z, y - 5 * z, 4 * z, 4 * z, "#2a2a24");
}

function wolf(c: C, x: number, y: number, z: number) {
  ell(c, x, y - 2 * z, 10 * z, 6 * z, "#5a5460");
  ell(c, x + 10 * z, y - 7 * z, 5 * z, 4 * z, "#5a5460");
  poly(c, [{ X: x + 7 * z, Y: y - 10 * z }, { X: x + 9 * z, Y: y - 17 * z }, { X: x + 12 * z, Y: y - 10 * z }], "#5a5460");
  ell(c, x + 12 * z, y - 8 * z, 1.3 * z, 1.3 * z, "#c060ff");
}

/** Стенная плита с росписью; стоит у дальней кромки зала. */
export function fresco(x: number, y: number, kind: Fresco): Piece {
  return mk(x, y, 150, ({ c, P, z, now }) => {
    prism(c, P, z, x - 44, y - 6, x + 44, y + 6, 0, 72, WALL, 3);
    const p = P(x, y + 6);
    const Y = p.Y - 40 * z;
    poly(c, [{ X: p.X - 34 * z, Y: Y - 24 * z }, { X: p.X + 34 * z, Y: Y - 14 * z }, { X: p.X + 34 * z, Y: Y + 22 * z }, { X: p.X - 34 * z, Y: Y + 12 * z }], "#c9b88a");
    if (kind === "oath") {
      sheep(c, p.X - 20 * z, Y + 4 * z, z, "#f6f1e2");
      sheep(c, p.X + 18 * z, Y + 10 * z, z, "#f6f1e2");
      ell(c, p.X, Y - 6 * z, 7 * z + Math.sin(now / 600) * z, 7 * z, "#e8b84a");
    } else if (kind === "guard") {
      ell(c, p.X, Y, 9 * z, 13 * z, "#6a7a5a");
      ell(c, p.X, Y - 15 * z, 5 * z, 5 * z, "#6a7a5a");
      for (const s of [-1, 1]) poly(c, [{ X: p.X + s * 3 * z, Y: Y - 18 * z }, { X: p.X + s * 13 * z, Y: Y - 24 * z }, { X: p.X + s * 7 * z, Y: Y - 14 * z }], "#6a4a2a");
      sheep(c, p.X - 22 * z, Y + 8 * z, z * 0.8, "#f6f1e2");
    } else {
      sheep(c, p.X - 22 * z, Y + 2 * z, z, "#f6f1e2");
      ell(c, p.X, Y + 2 * z, 8 * z, 8 * z, "rgba(120,60,170,0.8)");
      wolf(c, p.X + 18 * z, Y + 12 * z, z);
    }
  });
}
