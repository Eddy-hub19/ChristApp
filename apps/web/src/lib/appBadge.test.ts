import { describe, expect, it } from "vitest";
import { shouldAcceptBadge } from "@/lib/appBadge";

describe("shouldAcceptBadge", () => {
  it("принимает первый знімок", () => {
    expect(shouldAcceptBadge(undefined, 1)).toBe(true);
  });
  it("отбрасывает устаревшую версию", () => {
    expect(shouldAcceptBadge({ count: 0, version: 200 }, 100)).toBe(false);
  });
  it("принимает новую и равную версию (идемпотентно)", () => {
    expect(shouldAcceptBadge({ count: 2, version: 100 }, 101)).toBe(true);
    expect(shouldAcceptBadge({ count: 2, version: 100 }, 100)).toBe(true);
  });
});
