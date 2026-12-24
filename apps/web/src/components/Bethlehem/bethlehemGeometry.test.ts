import { describe, expect, it } from "vitest";
import * as server from "../../../../backend/src/bethlehem/bethlehem.geometry";
import { canPlace, extentFor, MIN_GAP } from "./bethlehemScene";
import { ITEM_KINDS } from "./bethlehemArt";

/** Сервер и клиент считают допустимое место одинаково: иначе игрок видит «можно», а сервер отказывает (и наоборот). */
describe("геометрия Вифлеема: клиент = сервер", () => {
  it("виды даров и зазор совпадают", () => {
    expect([...ITEM_KINDS]).toEqual([...server.ITEM_KINDS]);
    expect(MIN_GAP).toBe(server.MIN_GAP);
  });
  it("размер луга и допустимые точки совпадают на сетке", () => {
    for (const n of [0, 5, 50, 400, 5000]) expect(extentFor(n)).toBe(server.extentFor(n));
    for (const n of [0, 100, 1000]) {
      const e = server.extentFor(n);
      for (let x = -400; x <= 600; x += 23) for (let y = -300; y <= 600; y += 23) expect(canPlace(x, y, e)).toBe(server.canPlace(x, y, e));
    }
  });
});
