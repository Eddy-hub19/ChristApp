import { describe, expect, it } from "vitest";
import { snowDisabledOnPath } from "@/lib/snow";

describe("snowDisabledOnPath", () => {
  it("экраны входа и «Отара» без Fluri-снега", () => {
    for (const p of ["/", "/register", "/choose-nickname", "/offline", "/games/flock", "/games/flock/", "/games/flock/lobby"]) {
      expect(snowDisabledOnPath(p)).toBe(true);
    }
  });
  it("остальные экраны со снегом", () => {
    for (const p of ["/chat", "/games", "/games/quiz", "/profile", "/games/flockish"]) {
      expect(snowDisabledOnPath(p)).toBe(false);
    }
  });
});
