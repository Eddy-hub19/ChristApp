import { makeCanvas, poly, type Pt } from "./kingdomBuild";
import { ISO_X, ISO_Y } from "./kingdomMap";

export const BENCH = { max: 10, cost: 5, reach: 115, ahead: 76 };
export interface BenchPlacement { id: number; rotation: number }
export interface BenchView extends BenchPlacement { x: number; y: number }

const sprites: HTMLCanvasElement[] = [];

export function benchSprite(rotation: number): HTMLCanvasElement {
  const cached = sprites[rotation];
  if (cached) return cached;
  const { cv, g } = makeCanvas(122, 110);
  g.fillStyle = "rgba(45,36,26,0.2)";
  g.beginPath();
  g.ellipse(61, 71, 47, 12, rotation % 2 ? -0.38 : 0.38, 0, Math.PI * 2);
  g.fill();

  const angle = rotation * Math.PI / 2;
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const project = (u: number, v: number, h: number): Pt => {
    const x = u * cs - v * sn, y = u * sn + v * cs;
    return [61 + (x - y) * ISO_X, 70 + (x + y) * ISO_Y - h];
  };
  const face = (color: string, ...pts: Pt[]) => {
    g.fillStyle = color;
    poly(g, pts);
    g.fill();
  };
  const blocks: [number, number, number, number, number, number][] = [];
  for (const u of [-41, 32]) {
    blocks.push([u, -12, u + 9, -5, 0, 47], [u, 9, u + 9, 16, 0, 15]);
  }
  for (const v of [-14, -3, 8]) blocks.push([-46, v, 46, v + 10, 13, 18]);
  for (const h of [25, 36]) blocks.push([-46, -14, 46, -8, h, h + 9]);

  const depth = (b: number[]) => (b[0] + b[2]) * (cs + sn) + (b[1] + b[3]) * (cs - sn) + 0.25 * b[5];
  blocks.sort((a, b) => depth(a) - depth(b));
  for (const [u0, v0, u1, v1, lo, hi] of blocks) {
    const u = cs + sn > 0 ? u1 : u0;
    const v = cs - sn > 0 ? v1 : v0;
    face("#9b6538", project(u, v0, lo), project(u, v1, lo), project(u, v1, hi), project(u, v0, hi));
    face("#ba8552", project(u0, v, lo), project(u1, v, lo), project(u1, v, hi), project(u0, v, hi));
    face("#e9bf86", project(u0, v0, hi), project(u1, v0, hi), project(u1, v1, hi), project(u0, v1, hi));
    if (u1 - u0 > 50) {
      const [x0, y0] = project(u0 + 5, (v0 + v1) / 2, hi);
      const [x1, y1] = project(u1 - 5, (v0 + v1) / 2, hi);
      g.strokeStyle = "#d4a470";
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  }
  return sprites[rotation] = cv;
}
