import { describe, expect, it } from "vitest";
import { SECRET } from "./kingdomMap";
import { drawEnergyCrystal, drawKeyIcon, secretPieces } from "./kingdomSecret";
import type { CaveMobView } from "./kingdomWorld";

/** Заглушка контекста: любые методы - пустые функции, градиенты - объект с addColorStop. */
function stubCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => undefined };
  const target: Record<string, unknown> = {};
  return new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : k.startsWith("create") ? () => grad : () => undefined),
    set: (t, k: string, v) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe("kingdomSecret", () => {
  it("кусочки на нужных местах, главах и территориях", () => {
    const p = secretPieces();
    expect(p).toBe(secretPieces());
    expect(p.map((q) => q.ch)).toEqual([13, 13, 23, 15, 17]);
    expect(p.map((q) => q.terr)).toEqual([SECRET.gate.territory, SECRET.gate.territory, SECRET.tree.territory, SECRET.rock.territory, 0]);
    // первый кусок — плоская тропа (рисуется под всем, глубина занижена намеренно)
    for (const q of p.slice(1)) expect(q.d).toBeCloseTo(q.x + q.y, -2);
  });

  it("иконка ключа и энергокристалл рисуются без ошибок", () => {
    const c = stubCtx();
    for (const bit of [1, 2, 4]) drawKeyIcon(c, 10, 10, 16, bit, 1234);
    const m = { id: 1, kind: 6, x: 0, y: 0, tx: 0, ty: 0, hp: 3, ang: 0, mode: 0, hitAt: 1000, biteAt: 0, swoopAt: 0, walk: 0, maxHp: 8 } satisfies CaveMobView;
    expect(() => drawEnergyCrystal(c, 50, 50, 1, m, 1050)).not.toThrow();
  });
});
