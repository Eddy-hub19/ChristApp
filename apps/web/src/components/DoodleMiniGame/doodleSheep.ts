/** Скины овечки в «Дудле»: обычный (бесплатный) и три платных по 20 рубинов. Ключи совпадают с backend/src/flock/doodle-skins.ts. */
export type DoodleSkinKey = "default" | "santa" | "royal" | "galaxy";
export type DoodleAccessory = "none" | "santa" | "crown" | "stars";

export type SheepSpec = {
  wool: string;
  woolShade: string;
  /** Мордочка и ушки. */
  face: string;
  /** Копытца. */
  hoof: string;
  accessory: DoodleAccessory;
  /** Румянец на щеках (необязательный). */
  cheeks?: string;
};

export const DOODLE_SKIN_PRICE = 20;
export const PAID_DOODLE_SKINS = ["santa", "royal", "galaxy"] as const;
export const DOODLE_SKIN_KEYS: DoodleSkinKey[] = ["default", ...PAID_DOODLE_SKINS];

/** Обычная овечка: светлая тёплая мордочка вместо почти чёрной. */
const SPECS: Record<DoodleSkinKey, SheepSpec> = {
  default: { wool: "#f7f0e0", woolShade: "#e4d8bd", face: "#dcb48f", hoof: "#b98a66", accessory: "none", cheeks: "rgba(240, 140, 130, 0.45)" },
  santa: { wool: "#fff6ec", woolShade: "#ecdcc8", face: "#efcaa6", hoof: "#c99572", accessory: "santa", cheeks: "rgba(240, 110, 120, 0.55)" },
  royal: { wool: "#f8d56b", woolShade: "#e0b445", face: "#f3d6ac", hoof: "#c9985a", accessory: "crown", cheeks: "rgba(240, 130, 110, 0.45)" },
  galaxy: { wool: "#6a5bdc", woolShade: "#4d40b8", face: "#d6c8f5", hoof: "#8f7fd0", accessory: "stars", cheeks: "rgba(255, 140, 210, 0.6)" },
};

export const PEER_SPEC: SheepSpec = { wool: "#bfe4ff", woolShade: "#98cdf2", face: "#9fc0d8", hoof: "#6f93ad", accessory: "none" };

export function specFor(key: DoodleSkinKey): SheepSpec {
  return SPECS[key] ?? SPECS.default;
}

export function parseDoodleSkin(value: string | null | undefined): DoodleSkinKey {
  return DOODLE_SKIN_KEYS.includes(value as DoodleSkinKey) ? (value as DoodleSkinKey) : "default";
}

/** Выбранный скин годится для игры, только если он обычный или куплен. */
export function usableSkin(key: DoodleSkinKey, owned: readonly string[]): DoodleSkinKey {
  return key === "default" || owned.includes(key) ? key : "default";
}

export const PLAYER_W = 24;
export const PLAYER_H = 24;

/** Овечка-игрок: кудрявая шерсть, светлая мордочка с глазками, ушки, копытца и (у платных скинов) аксессуар. Рисуется один раз в спрайт 4x. */
export function makeSheepSprite(spec: SheepSpec): HTMLCanvasElement {
  const S = 4;
  const c = document.createElement("canvas");
  c.width = PLAYER_W * S;
  c.height = PLAYER_H * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  const outline = "rgba(40, 30, 15, 0.9)";
  g.lineWidth = 0.9;
  g.strokeStyle = outline;
  // копытца
  g.fillStyle = spec.hoof;
  for (const x of [7.5, 13.5]) {
    g.beginPath();
    g.roundRect(x, 19.5, 3, 4, 1);
    g.fill();
    g.stroke();
  }
  // ушки
  g.fillStyle = spec.face;
  for (const [x, rot] of [[4.2, -0.5], [19.8, 0.5]] as const) {
    g.save();
    g.translate(x, 14.5);
    g.rotate(rot);
    g.beginPath();
    g.ellipse(0, 0, 3, 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  // шерсть: облако из кружков
  const puffs: [number, number, number][] = [[12, 9, 6.2], [6.5, 11, 4.6], [17.5, 11, 4.6], [8.5, 6, 4.2], [15.5, 6, 4.2], [12, 14.5, 5.2], [5.5, 15.5, 3.4], [18.5, 15.5, 3.4]];
  g.fillStyle = spec.wool;
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // закрасить внутренние контуры, оставив внешний
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x, y, Math.max(0, r - 0.5), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = spec.woolShade;
  g.beginPath();
  g.ellipse(12, 5.6, 3.6, 1.6, 0, 0, Math.PI * 2);
  g.fill();
  if (spec.accessory === "stars") {
    // звёздная россыпь по шерсти
    g.fillStyle = "rgba(255, 255, 255, 0.9)";
    for (const [x, y, r] of [[6, 9, 0.55], [17.5, 8, 0.7], [9, 4.6, 0.5], [19, 13, 0.5], [5.2, 14, 0.45], [14.5, 4.4, 0.55]] as const) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  // мордочка
  g.fillStyle = spec.face;
  g.beginPath();
  g.ellipse(12, 15, 4.6, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (spec.cheeks) {
    g.fillStyle = spec.cheeks;
    for (const x of [8.9, 15.1]) {
      g.beginPath();
      g.ellipse(x, 16.2, 1.1, 0.75, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // глазки и носик
  g.fillStyle = "#fff";
  for (const x of [10.2, 13.8]) {
    g.beginPath();
    g.arc(x, 13.6, 1.35, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#1c1410";
  for (const x of [10.2, 13.8]) {
    g.beginPath();
    g.arc(x, 13.8, 0.7, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(12, 16.8, 1.1, 0.75, 0, 0, Math.PI * 2);
  g.fill();
  drawAccessory(g, spec.accessory);
  return c;
}

function drawAccessory(g: CanvasRenderingContext2D, kind: DoodleAccessory) {
  g.lineWidth = 0.7;
  g.strokeStyle = "rgba(40, 30, 15, 0.85)";
  if (kind === "santa") {
    // красный колпак с белой оторочкой и помпоном
    g.fillStyle = "#e23b3b";
    g.beginPath();
    g.moveTo(7.2, 5.6);
    g.quadraticCurveTo(9, 0.6, 16.4, 1.6);
    g.quadraticCurveTo(15.2, 3.4, 16.8, 5.6);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(6.4, 5, 11.2, 2, 1);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(16.6, 1.8, 1.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (kind === "crown") {
    // золотая корона с камнями
    g.fillStyle = "#ffc933";
    g.beginPath();
    g.moveTo(8, 6);
    g.lineTo(8.4, 1.8);
    g.lineTo(10.2, 3.8);
    g.lineTo(12, 1);
    g.lineTo(13.8, 3.8);
    g.lineTo(15.6, 1.8);
    g.lineTo(16, 6);
    g.closePath();
    g.fill();
    g.stroke();
    for (const [x, y, col] of [[10.2, 4.8, "#e11d48"], [12, 4.4, "#38bdf8"], [13.8, 4.8, "#e11d48"]] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, 0.65, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === "stars") {
    // звёздочка-антенна над головой и подсветка
    g.fillStyle = "#ffe36e";
    const cx = 12;
    const cy = 1.9;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 1.9 : 0.8;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
}
