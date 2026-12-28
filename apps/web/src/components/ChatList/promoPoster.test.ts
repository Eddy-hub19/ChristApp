import { describe, expect, it } from "vitest";
import { PROMO_BANNERS, PROMO_DEFAULT, PROMO_POSTERS, PROMO_RIGHT_CARDS, PROMO_SECTIONS, PROMO_ROTATE_MS, pickPromo, slotNumber } from "./promoPoster";

describe("promoPoster", () => {
  it("окно меняется ровно каждые 30 минут", () => {
    const t = 20_000 * 86_400_000;
    expect(slotNumber(t + PROMO_ROTATE_MS - 1)).toBe(slotNumber(t));
    expect(slotNumber(t + PROMO_ROTATE_MS)).toBe(slotNumber(t) + 1);
  });
  it("карточки по очереди из включённых", () => {
    expect(pickPromo(PROMO_POSTERS, ["kingdom", "snow"], 10).id).toBe("kingdom");
    expect(pickPromo(PROMO_POSTERS, ["kingdom", "snow"], 11).id).toBe("snow");
    expect(pickPromo(PROMO_SECTIONS, ["cinema"], 11).id).toBe("cinema");
  });
  it("справа доступны и разделы, и игры", () => {
    expect(PROMO_RIGHT_CARDS.map((c) => c.id)).toEqual(["cinema", "bible", "memorize", "music", "kingdom", "snow"]);
  });
  it("неизвестные id пропускаются, пустое - первая из каталога", () => {
    expect(pickPromo(PROMO_POSTERS, ["treasure", "snow"], 0).id).toBe("snow");
    expect(pickPromo(PROMO_POSTERS, [], 3).id).toBe(PROMO_POSTERS[0].id);
  });
  it("острова сокровищ и террас в каталоге нет", () => {
    expect(PROMO_POSTERS.map((p) => p.id)).toEqual(["kingdom", "snow"]);
  });
  it("широкая плашка: дневная и ночная, по умолчанию дневная", () => {
    expect(PROMO_BANNERS.map((b) => b.id)).toEqual(["day", "night"]);
    expect(PROMO_DEFAULT.top).toBe("day");
  });
});
