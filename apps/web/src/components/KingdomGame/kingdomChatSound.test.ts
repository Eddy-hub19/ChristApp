import { describe, expect, it } from "vitest";
import { KingdomRoom } from "../../../../backend/src/kingdom/kingdom.room";
import { KingdomWorld } from "./kingdomWorld";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function world() {
  const room = new KingdomRoom(5, () => 0.1, "coop");
  room.addPlayer("a", "A", 0);
  room.addPlayer("b", "B", 1);
  room.setOnline("a", true);
  const { v, seed, world: ws, tickHz, you, chapter, cap, speed, players, nodes, sites, snap, wolves, wings } = room.welcome("a");
  const w = new KingdomWorld({ v, seed, world: ws, tickHz, you, chapter, cap, speed, players, nodes, sites, snap, wolves, wings, code: "T" }, 0);
  const sfx: string[] = [];
  w.onSfx = (s) => sfx.push(s);
  return { w: w as any, sfx };
}

describe("звук входящего сообщения", () => {
  it("играет на сообщение напарника, но не на своё", () => {
    const { w, sfx } = world();
    w.applyEvent(["Ch", w.you, "я"], 100);
    expect(sfx).toEqual([]);
    w.applyEvent(["Ch", 1 - w.you, "привет"], 200);
    expect(sfx).toEqual(["chatIn"]);
  });

  it("повторная доставка того же события не даёт второго звука", () => {
    const { w, sfx } = world();
    w.applyEvent(["Ch", 1 - w.you, "привет"], 200);
    w.applyEvent(["Ch", 1 - w.you, "привет"], 500);
    expect(sfx).toEqual(["chatIn"]);
  });

  it("история при входе звука не даёт", () => {
    const { w, sfx } = world();
    expect(w.chat.length).toBe(0);
    expect(sfx).toEqual([]);
  });
});
