import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ user: null as null | { usernameChosen?: boolean } }));
vi.mock("@/lib/authSession", () => ({ getAuthSessionSnapshot: () => session }));

import { consumePostLoginPath, forgetPostLoginPath, rememberPostLoginPath } from "./postLoginRedirect";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("путь после входа", () => {
  beforeEach(() => {
    session.user = null;
    vi.stubGlobal("window", { sessionStorage: memory(), localStorage: memory() });
  });

  it("приглашение в королевство возвращается один раз", () => {
    rememberPostLoginPath("/games/kingdom?room=ABC234");
    expect(consumePostLoginPath()).toBe("/games/kingdom?room=ABC234");
    expect(consumePostLoginPath()).toBeNull();
  });

  it("новый пользователь Google: путь ждёт выбора ника", () => {
    rememberPostLoginPath("/games/kingdom?room=ABC234");
    session.user = { usernameChosen: false };
    expect(consumePostLoginPath()).toBeNull();
    forgetPostLoginPath();
    session.user = { usernameChosen: true };
    expect(consumePostLoginPath()).toBe("/games/kingdom?room=ABC234");
  });

  it("чужие адреса не принимаются", () => {
    rememberPostLoginPath("https://evil.example/");
    rememberPostLoginPath("/games/kingdom?room=ABC234&next=//evil");
    expect(consumePostLoginPath()).toBeNull();
  });
});
