// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { feedStore, FEED_MAX } from "./flockFeedStore";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
import FlockChatFeed from "./FlockChatFeed";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const msg = (i: number) => ({ pid: 2, name: "Bot", team: 0, phrase: 0, text: `m${i}`, at: Date.now() });

afterEach(() => {
  feedStore.clear();
  localStorage.clear();
});

describe("лента чата игры", () => {
  it("хранит не больше FEED_MAX последних сообщений", () => {
    for (let i = 0; i < FEED_MAX + 25; i++) feedStore.push(msg(i));
    const items = feedStore.getSnapshot();
    expect(items).toHaveLength(FEED_MAX);
    expect(items[items.length - 1].text).toBe(`m${FEED_MAX + 24}`);
    expect(new Set(items.map((m) => m.id)).size).toBe(FEED_MAX);
  });

  it("новое сообщение НЕ перерисовывает родителя (игру), перерисовывается только лента; список в DOM ограничен", () => {
    localStorage.setItem("christapp:flockFeedCollapsed", "0"); // развёрнута
    let parentRenders = 0;
    function Parent() {
      parentRenders++;
      return <FlockChatFeed selfPid={1} lang="ru" hideOthers={false} />;
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<Parent />));
    const base = parentRenders;
    for (let i = 0; i < 20; i++) act(() => feedStore.push(msg(i)));
    expect(parentRenders).toBe(base); // 20 сообщений - 0 перерисовок игры (раньше: 20)
    expect(host.querySelectorAll("li").length).toBe(20);
    for (let i = 20; i < FEED_MAX + 30; i++) act(() => feedStore.push(msg(i)));
    expect(host.querySelectorAll("li").length).toBe(FEED_MAX);
    act(() => root.unmount());
  });
});
