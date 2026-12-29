import { describe, expect, it } from "vitest";
import { blockFor, type AppStatus } from "./appStatus";

const status = (on: boolean, closed: AppStatus["closed"] = []): AppStatus => ({ maintenance: { on, message: {} }, closed });

describe("blockFor", () => {
  it("обслуживание: всё, кроме админки и входа без аккаунта", () => {
    expect(blockFor("/chat", status(true), true)).toBe("maintenance");
    expect(blockFor("/admin", status(true), true)).toBeNull();
    expect(blockFor("/", status(true), false)).toBeNull();
  });
  it("закрытый раздел - только его адреса", () => {
    expect(blockFor("/cinema/abc", status(false, ["cinema"]), true)).toBe("section");
    expect(blockFor("/music", status(false, ["radio"]), true)).toBe("section");
    expect(blockFor("/games", status(false, ["flock"]), true)).toBeNull();
    expect(blockFor("/chat", undefined, true)).toBeNull();
  });
});
