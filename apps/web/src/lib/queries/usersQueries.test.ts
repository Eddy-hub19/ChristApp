import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const apiFetch = vi.fn();
vi.mock("@/lib/apiFetch", () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }));
vi.mock("@/lib/auth", () => ({ getAuthToken: () => "tok" }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "http://api" }));

import {
  ensureUsers,
  fetchUsersByIds,
  fetchUsersDirectory,
  rememberUsers,
  resetEnsureUsersState,
  usersDirectoryQueryKey,
  usersDirectoryQueryOptions,
} from "./usersQueries";
import { queryKeys } from "@/lib/queryKeys";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe("usersQueries", () => {
  let client: QueryClient;
  beforeEach(() => {
    vi.useFakeTimers();
    apiFetch.mockReset();
    resetEnsureUsersState();
    client = new QueryClient();
  });
  afterEach(() => vi.useRealTimers());

  it("каталог = первая страница (limit=100) + total; ранее подгруженные не теряются при обновлении", async () => {
    client.setQueryData(usersDirectoryQueryKey(), [{ id: "old", username: "old" }]);
    apiFetch.mockResolvedValue(ok({ items: [{ id: "a", username: "a" }], nextCursor: "a", total: 777 }));
    const list = await fetchUsersDirectory(client);
    expect(apiFetch.mock.calls[0][0]).toBe("http://api/users?limit=100");
    expect(list.map((u) => u.id).sort()).toEqual(["a", "old"]);
    expect(client.getQueryData(queryKeys.user.directoryTotal())).toBe(777);
  });

  it("queryFn получает client из контекста React Query", async () => {
    apiFetch.mockResolvedValue(ok({ items: [{ id: "a" }], nextCursor: null, total: 1 }));
    const data = await client.fetchQuery(usersDirectoryQueryOptions());
    expect(data).toEqual([{ id: "a" }]);
    expect(client.getQueryData(queryKeys.user.directoryTotal())).toBe(1);
  });

  it("fetchUsersByIds режет на пакеты по 100", async () => {
    apiFetch.mockResolvedValue(ok({ items: [], nextCursor: null }));
    await fetchUsersByIds(Array.from({ length: 230 }, (_, i) => `u${i}`));
    expect(apiFetch).toHaveBeenCalledTimes(3);
    expect(decodeURIComponent(apiFetch.mock.calls[0][0] as string).split("ids=")[1].split(",")).toHaveLength(100);
  });

  it("ensureUsers склеивает вызовы в один запрос, пропускает известных и не повторяет чаще раза в минуту", async () => {
    client.setQueryData(usersDirectoryQueryKey(), [{ id: "known" }]);
    apiFetch.mockResolvedValue(ok({ items: [{ id: "x", username: "x" }, { id: "y", username: "y" }], nextCursor: null }));
    expect(ensureUsers(client, ["known", "x", null, undefined])).toEqual(["x"]);
    expect(ensureUsers(client, ["y", "x"])).toEqual(["y"]);
    await vi.advanceTimersByTimeAsync(100);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(decodeURIComponent(apiFetch.mock.calls[0][0] as string)).toContain("ids=x,y");
    const merged = client.getQueryData<Array<{ id: string }>>(usersDirectoryQueryKey())!;
    expect(merged.map((u) => u.id).sort()).toEqual(["known", "x", "y"]);
    // уже запрошенный и не найденный id не долбим повторно
    expect(ensureUsers(client, ["ghost"])).toEqual(["ghost"]);
    await vi.advanceTimersByTimeAsync(100);
    expect(ensureUsers(client, ["ghost"])).toEqual([]);
  });

  it("при ошибке сети id можно запросить снова", async () => {
    client.setQueryData(usersDirectoryQueryKey(), []);
    apiFetch.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
    ensureUsers(client, ["z"]);
    await vi.advanceTimersByTimeAsync(100);
    apiFetch.mockResolvedValue(ok({ items: [{ id: "z" }], nextCursor: null }));
    expect(ensureUsers(client, ["z"])).toEqual(["z"]);
  });

  it("rememberUsers дополняет поля, не заменяя запись, и не создаёт каталог из ничего", () => {
    rememberUsers(client, [{ id: "a", username: "a" }]);
    expect(client.getQueryData(usersDirectoryQueryKey())).toBeUndefined();
    client.setQueryData(usersDirectoryQueryKey(), [{ id: "a", bubbleStyle: "s" }]);
    rememberUsers(client, [{ id: "a", username: "a" }]);
    expect(client.getQueryData(usersDirectoryQueryKey())).toEqual([{ id: "a", bubbleStyle: "s", username: "a" }]);
  });
});
