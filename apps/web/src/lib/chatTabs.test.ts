import { describe, expect, it } from "vitest";
import { chatsForTab } from "./chatTabs";

const items = [
  { id: "global", title: "g" },
  { id: "a", title: "a" },
  { id: "b", title: "b" },
  { id: "news", title: "n", kind: "channel" as const },
];
const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe("chatsForTab", () => {
  it("делит переписки и каналы", () => {
    expect(ids(chatsForTab(items, "personal", []))).toEqual(["global", "a", "b"]);
    expect(ids(chatsForTab(items, "channels", []))).toEqual(["news"]);
  });

  it("«Частые» - переданный список людей без повторов", () => {
    expect(ids(chatsForTab(items, "frequent", [items[2], items[1], items[2]]))).toEqual(["b", "a"]);
  });
});
