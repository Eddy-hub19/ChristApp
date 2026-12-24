import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getAuthToken: vi.fn() }));
vi.mock("@/lib/apiFetch", () => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "http://api" }));

import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { resolveStartPath } from "./startPath";

const store = new Map<string, string>();
const cfg = (o: object) => ({ ok: true, json: async () => o }) as Response;

describe("resolveStartPath", () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    vi.mocked(getAuthToken).mockReturnValue("t");
  });
  afterEach(() => vi.clearAllMocks());

  it("сезонная вкладка включена: стартуем с Вифлеема", async () => {
    vi.mocked(apiFetch).mockResolvedValue(cfg({ bethlehem: true, bethlehemEndsAt: null }));
    expect(await resolveStartPath()).toBe("/bethlehem");
  });
  it("выключена: чаты", async () => {
    vi.mocked(apiFetch).mockResolvedValue(cfg({ bethlehem: false }));
    expect(await resolveStartPath()).toBe("/chat");
  });
  it("сервер недоступен: берём кэш, а истёкший срок в кэше игнорируем", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error("net"));
    store.set("tabBarConfig", JSON.stringify({ bethlehem: true, bethlehemEndsAt: new Date(Date.now() + 60_000).toISOString() }));
    expect(await resolveStartPath()).toBe("/bethlehem");
    store.set("tabBarConfig", JSON.stringify({ bethlehem: true, bethlehemEndsAt: new Date(Date.now() - 60_000).toISOString() }));
    expect(await resolveStartPath()).toBe("/chat");
  });
  it("без токена и кэша: чаты", async () => {
    vi.mocked(getAuthToken).mockReturnValue(null as never);
    expect(await resolveStartPath()).toBe("/chat");
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
