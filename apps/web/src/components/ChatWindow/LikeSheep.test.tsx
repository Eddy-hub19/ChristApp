// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import LikeSheep from "./LikeSheep";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const show = (count: number) => act(() => root.render(<LikeSheep count={count} raised={false} label="x" onOpen={() => {}} />));
const imgs = () => host.querySelectorAll('[data-testid="like-sheep-img"]');

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("LikeSheep", () => {
  it.each([1, 2, 9, 99])("%i реакций: ровно одна овечка и верное число", (n) => {
    show(n);
    expect(imgs()).toHaveLength(1);
    expect(host.textContent).toContain(String(n));
  });

  it("больше 99 показывает 99+", () => {
    show(150);
    expect(host.textContent).toContain("99+");
  });

  it("ноль реакций - овечки нет", () => {
    show(0);
    expect(imgs()).toHaveLength(0);
  });

  it("быстрые обновления и удаление реакций: овечка одна и тот же DOM-узел, число меняется", () => {
    show(1);
    const img = imgs()[0];
    for (let n = 2; n <= 30; n++) show(n);
    expect(imgs()).toHaveLength(1);
    expect(imgs()[0]).toBe(img);
    expect(host.textContent).toContain("30");
    show(7);
    expect(host.textContent).toContain("7");
    expect(host.textContent).not.toContain("30");
    expect(imgs()).toHaveLength(1);
    show(0);
    expect(imgs()).toHaveLength(0);
  });
});
