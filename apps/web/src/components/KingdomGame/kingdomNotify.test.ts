import { describe, expect, it } from "vitest";
import { NOTE_MAX, pushNote, type ChatNote } from "./kingdomNotify";

const note = (id: number): ChatNote => ({ id, name: "B", skin: 1, text: String(id) });

describe("очередь уведомлений о сообщениях", () => {
  it("держит не больше лимита, старые уходят первыми", () => {
    let list: ChatNote[] = [];
    for (let i = 1; i <= NOTE_MAX + 2; i++) list = pushNote(list, note(i));
    expect(list.map((n) => n.id)).toEqual([3, 4, 5]);
  });
});
