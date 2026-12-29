/** Старый Варнава: та же объёмная овечка, что и путешественники, плюс кудри, седые брови, борода и посох. */
import { drawSheep, type SheepPose } from "./crew";
import { TAU, glow, mix, random } from "./iso";

export interface ElderPose extends SheepPose {
  /** Направление посоха на экране, радианы (-π/2 - стоит прямо). */
  staff: number;
  /** 0..1 - посох поднят в приветствии. */
  raise?: number;
}

/** Комок шерсти: кудряшки, освещённые слева сверху. */
function puff(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
  g.addColorStop(0, "#fffdf6");
  g.addColorStop(0.6, "#ece6da");
  g.addColorStop(1, "#c3bac0");
  c.fillStyle = g;
  const rnd = random(seed);
  c.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd();
    const px = x + Math.cos(a) * r * 0.5, py = y + Math.sin(a) * r * 0.5;
    c.moveTo(px + r * 0.56, py);
    c.arc(px, py, r * 0.56, 0, TAU);
  }
  c.fill();
}

function staffOf(c: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number, time: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const top = [x + dx * r * 1.75, y + dy * r * 1.75], foot = [x - dx * r * 0.85, y - dy * r * 0.85];
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [color, width, off] of [["#4a2b14", r * 0.17, 0], ["#a9743f", r * 0.07, -r * 0.035]] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(foot[0] + off, foot[1]);
    c.quadraticCurveTo((foot[0] + top[0]) / 2 + r * 0.09 + off, (foot[1] + top[1]) / 2, top[0] + off, top[1]);
    // крюк на конце
    c.bezierCurveTo(top[0] + dx * r * 0.45 + off, top[1] + dy * r * 0.45, top[0] + dx * r * 0.2 - dy * r * 0.55 + off, top[1] + dy * r * 0.2 + dx * r * 0.55, top[0] - dy * r * 0.32 + off, top[1] + dx * r * 0.32);
    c.stroke();
  }
  // живой листок и фонарик-светлячок в крюке
  c.fillStyle = "#6cbc4c";
  c.beginPath();
  c.ellipse(top[0] - dx * r * 0.2 - r * 0.14, top[1] - dy * r * 0.2, r * 0.16, r * 0.08, -0.6 + Math.sin(time * 2) * 0.2, 0, TAU);
  c.fill();
  const lx = top[0] - dy * r * 0.14 + dx * r * 0.06, ly = top[1] + dx * r * 0.14 + dy * r * 0.06;
  glow(c, lx, ly, r * 0.8, "255,214,110", 0.55 + Math.sin(time * 3) * 0.1);
  c.fillStyle = "#ffe9a8";
  c.beginPath();
  c.arc(lx, ly, r * 0.11, 0, TAU);
  c.fill();
}

export function drawElder(c: CanvasRenderingContext2D, x: number, ground: number, r: number, ang: number, pose: ElderPose) {
  const { time, staff, raise = 0, talk = 0, hop = 0, breath = 0 } = pose;
  const fx = Math.cos(ang), fy = Math.sin(ang);
  const y = ground - r * 1.02 - hop - breath;
  // посох в том копытце, что со стороны взгляда
  const side = fx >= -0.25 ? 1 : -1;
  const hx = x + side * r * 1.08, hy = ground - r * 0.9 - raise * r * 0.7;
  const behind = fy < -0.35;
  if (behind) staffOf(c, hx, hy, r, staff, time);
  // пушистый воротник за головой
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    puff(c, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.8, r * 0.34, i + 3);
  }
  drawSheep(c, 0, x, ground, r, ang, pose);

  // чуб
  for (const [dx, dy, s, seed] of [[-0.3, -0.78, 0.3, 21], [0.26, -0.8, 0.28, 22], [-0.02, -0.96, 0.34, 23]]) puff(c, x + dx * r - fx * r * 0.08, y + dy * r, s * r, seed);
  if (fy > -0.45) {
    // седые косматые брови приподнимаются, когда он говорит
    c.lineCap = "round";
    const lift = talk * r * 0.04;
    for (const s of [-1, 1]) {
      const ex = x + fx * r * 0.32 - fy * s * r * 0.2, ey = y + fy * r * 0.32 + fx * s * r * 0.2;
      const out = ex >= x + fx * r * 0.32 ? 1 : -1;
      for (const [color, width, dy] of [["#b9b0ae", 0.17, 0.02], ["#fbf8f0", 0.11, -0.01]] as const) {
        c.strokeStyle = color;
        c.lineWidth = r * width;
        c.beginPath();
        c.moveTo(ex - out * r * 0.09, ey - r * 0.17 - lift + dy * r);
        c.quadraticCurveTo(ex + out * r * 0.05, ey - r * 0.29 - lift + dy * r, ex + out * r * 0.2, ey - r * 0.12 + dy * r);
        c.stroke();
      }
    }
    // борода растёт из-под мордочки и покачивается вместе с речью
    const mx = x + fx * r * 0.7, my = y + fy * r * 0.7 + talk * r * 0.08;
    const sway = Math.sin(time * 1.7) * r * 0.05 - fx * r * 0.16;
    const long = mix(0.82, 0.95, Math.max(0, fy));
    const g = c.createLinearGradient(mx, my, mx, my + r * long);
    g.addColorStop(0, "#fffdf6");
    g.addColorStop(1, "#c9c0c2");
    c.fillStyle = g;
    c.strokeStyle = "rgba(120,108,112,0.55)";
    c.lineWidth = r * 0.035;
    c.beginPath();
    c.moveTo(mx - r * 0.36, my + r * 0.02);
    c.bezierCurveTo(mx - r * 0.56, my + r * 0.34, mx - r * 0.3, my + r * 0.4, mx - r * 0.3 + sway * 0.4, my + r * long * 0.72);
    c.quadraticCurveTo(mx - r * 0.1 + sway * 0.5, my + r * long * 0.66, mx + sway, my + r * long);
    c.quadraticCurveTo(mx + r * 0.1 + sway * 0.5, my + r * long * 0.66, mx + r * 0.3 + sway * 0.4, my + r * long * 0.72);
    c.bezierCurveTo(mx + r * 0.3, my + r * 0.4, mx + r * 0.56, my + r * 0.34, mx + r * 0.36, my + r * 0.02);
    c.quadraticCurveTo(mx, my + r * 0.3, mx - r * 0.36, my + r * 0.02);
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(150,138,142,0.45)";
    for (const s of [-0.17, 0, 0.17]) {
      c.beginPath();
      c.moveTo(mx + s * r, my + r * 0.3);
      c.quadraticCurveTo(mx + s * r * 1.3, my + r * 0.46, mx + s * r * 0.8 + sway * 0.6, my + r * long * 0.68);
      c.stroke();
    }
    // усы
    for (const s of [-1, 1]) {
      c.fillStyle = "#fbf8f0";
      c.beginPath();
      c.moveTo(mx, my - r * 0.02);
      c.quadraticCurveTo(mx + s * r * 0.3, my - r * 0.14, mx + s * r * 0.48, my + r * 0.15);
      c.quadraticCurveTo(mx + s * r * 0.24, my + r * 0.08, mx, my + r * 0.08);
      c.fill();
      c.stroke();
    }
    // рот под усами: открывается по громкости голоса, в паузах закрыт
    if (talk > 0.08) {
      c.fillStyle = "#6d2f40";
      c.beginPath();
      c.ellipse(mx, my + r * 0.12, r * 0.14, r * (0.03 + talk * 0.12), 0, 0, TAU);
      c.fill();
    }
  }
  if (!behind) {
    staffOf(c, hx, hy, r, staff, time);
    // копытце держит посох
    c.fillStyle = "#2a1d16";
    c.beginPath();
    c.ellipse(hx, hy, r * 0.17, r * 0.14, 0.3, 0, TAU);
    c.fill();
  }
}
