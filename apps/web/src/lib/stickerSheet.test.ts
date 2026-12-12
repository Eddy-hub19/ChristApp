import { describe, expect, it } from "vitest";
import { findStickerBoxes, removeBackground, type Rgba } from "./stickerSheet";

function canvas(w: number, h: number, bg: [number, number, number, number]): Rgba {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) data.set(bg, p * 4);
  return { data, width: w, height: h };
}
function rect(img: Rgba, x: number, y: number, w: number, h: number, c: [number, number, number, number]) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) img.data.set(c, (yy * img.width + xx) * 4);
}

describe("findStickerBoxes", () => {
  it("нарезает сетку 2x2 на белом фоне в порядке чтения", () => {
    const img = canvas(600, 600, [255, 255, 255, 255]);
    rect(img, 40, 40, 200, 200, [220, 40, 40, 255]);
    rect(img, 360, 50, 190, 190, [40, 120, 220, 255]);
    rect(img, 50, 350, 180, 200, [40, 180, 80, 255]);
    rect(img, 360, 360, 200, 190, [240, 180, 30, 255]);
    const boxes = findStickerBoxes(img);
    expect(boxes).toHaveLength(4);
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[1].y).toBeLessThan(boxes[2].y);
    expect(boxes[0]).toMatchObject({ x: 40, y: 40, w: 200, h: 200 });
  });

  it("работает по прозрачности и склеивает близкие части одного стикера", () => {
    const img = canvas(600, 300, [0, 0, 0, 0]);
    rect(img, 50, 50, 150, 150, [255, 0, 0, 255]);
    rect(img, 205, 80, 20, 20, [255, 0, 0, 255]); // деталь рядом
    rect(img, 380, 60, 160, 160, [0, 0, 255, 255]);
    const boxes = findStickerBoxes(img);
    expect(boxes).toHaveLength(2);
  });

  it("игнорирует мелкий мусор и пустой лист", () => {
    const img = canvas(400, 400, [255, 255, 255, 255]);
    rect(img, 10, 10, 4, 4, [0, 0, 0, 255]);
    expect(findStickerBoxes(img)).toHaveLength(0);
  });
});

describe("removeBackground", () => {
  it("делает фон прозрачным, а центр оставляет", () => {
    const img = canvas(100, 100, [250, 250, 250, 255]);
    rect(img, 30, 30, 40, 40, [200, 30, 30, 255]);
    removeBackground(img);
    expect(img.data[3]).toBe(0);
    expect(img.data[(50 * 100 + 50) * 4 + 3]).toBe(255);
  });
});
