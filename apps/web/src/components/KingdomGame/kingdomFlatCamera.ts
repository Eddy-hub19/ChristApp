/** Камера мест с видом сверху: помещает карту между панелями интерфейса, а если не влезает - следит за овечкой. */
export function flatFit(W: number, H: number, w: number, h: number, min: number, max: number) {
  // на узком экране панели занимают меньше по краям, но больше сверху и снизу
  const pad = W > 700 ? { l: 84, r: 84, t: 136, b: 84 } : { l: 8, r: 8, t: 150, b: 170 };
  const z = Math.max(min, Math.min(max, Math.min((W - pad.l - pad.r) / w, (H - pad.t - pad.b) / h)));
  const axis = (pos: number, view: number, size: number, lo: number, hi: number) => {
    const free = view - lo - hi;
    if (size * z <= free) return lo + (free - size * z) / 2;
    return -Math.max(-lo, Math.min(size * z - view + hi, pos * z - lo - free / 2));
  };
  return { z, at: (x: number, y: number): [number, number] => [axis(x, W, w, pad.l, pad.r), axis(y, H, h, pad.t, pad.b)] };
}
