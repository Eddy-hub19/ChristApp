import { describe, expect, it } from "vitest";
import { coverage } from "./localization";

describe("coverage", () => {
  it("находит отсутствующие и пустые строки", () => {
    const res = coverage({ ru: { a: "1", b: { c: "2" } }, ua: { a: "", b: { c: "2" } }, en: { a: "1" } });
    expect(res.total).toBe(2);
    expect(res.missing).toEqual({ ru: [], ua: ["a"], en: ["b.c"] });
  });
});
