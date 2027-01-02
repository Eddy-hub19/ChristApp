import { describe, expect, it } from "vitest";
import { fitSize, readTester, storeTester } from "./kingdomBugs";

describe("kingdomBugs", () => {
  it("вписывает размер, не увеличивая", () => {
    expect(fitSize(2560, 1280, 1280)).toEqual({ w: 1280, h: 640 });
    expect(fitSize(800, 600, 1280)).toEqual({ w: 800, h: 600 });
    expect(fitSize(0, 0, 100)).toEqual({ w: 1, h: 1 });
  });
  it("кнопка баг-репорта включена по умолчанию, выбор хранится локально", () => {
    const mem = new Map<string, string>();
    const ls = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    Object.defineProperty(globalThis, "localStorage", { value: ls, configurable: true });
    expect(readTester()).toBe(true);
    storeTester(false);
    expect(readTester()).toBe(false);
    expect(mem.get("kingdom.tester")).toBe("0");
    storeTester(true);
    expect(readTester()).toBe(true);
  });
});
