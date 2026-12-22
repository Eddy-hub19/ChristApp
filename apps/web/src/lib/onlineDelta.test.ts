import { describe, expect, it } from "vitest";
import { applyDelta, applySnapshot } from "./onlineDelta";

describe("onlineDelta", () => {
  it("снимок задаёт базу, последовательные дельты применяются", () => {
    let s = applySnapshot({ ids: ["a", "b"], seq: 4 });
    ({ state: s } = applyDelta(s, { seq: 5, added: ["c"], removed: ["a"] }));
    expect([...s.ids].sort()).toEqual(["b", "c"]);
    expect(s.seq).toBe(5);
  });

  it("пропуск seq сбрасывает базу и просит полный снимок; дальнейшие дельты игнорируются до снимка", () => {
    const s = applySnapshot({ ids: ["a"], seq: 1 });
    const r = applyDelta(s, { seq: 3, added: ["z"], removed: [] });
    expect(r.resync).toBe(true);
    expect(r.state.seq).toBeNull();
    const after = applyDelta(r.state, { seq: 4, added: ["y"], removed: [] });
    expect(after.resync).toBe(false);
    expect(after.state.ids.has("y")).toBe(false);
    const fresh = applySnapshot({ ids: ["a", "z"], seq: 3 });
    expect([...applyDelta(fresh, { seq: 4, added: ["y"], removed: [] }).state.ids].sort()).toEqual(["a", "y", "z"]);
  });

  it("дубль и устаревшая дельта игнорируются", () => {
    const s = applySnapshot({ ids: ["a"], seq: 5 });
    expect(applyDelta(s, { seq: 5, added: ["x"], removed: [] })).toEqual({ state: s, resync: false });
    expect(applyDelta(s, { seq: 2, added: ["x"], removed: [] }).state).toBe(s);
  });

  it("снимок без seq (старый сервер): дельты не применяются, поведение прежнее — полная замена", () => {
    const s = applySnapshot({ ids: ["a"] });
    expect(s.seq).toBeNull();
    expect(applyDelta(s, { seq: 1, added: ["b"], removed: [] }).state.ids.has("b")).toBe(false);
  });

  it("мусор в payload не ломает", () => {
    expect(applySnapshot({ ids: [1, "a", null] as unknown as string[], seq: "x" }).ids.size).toBe(1);
    expect(applyDelta(applySnapshot({ ids: [], seq: 0 }), { seq: 1, added: "x", removed: 5 }).state.seq).toBe(1);
  });
});
