// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveAnnouncement } from "./announcementBannerLogic";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let current: ActiveAnnouncement | null = null;
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: current }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, onClick, className }: { href: string; children: React.ReactNode; onClick?: () => void; className?: string }) => <a href={href} onClick={onClick} className={className}>{children}</a> }));
vi.mock("@/hooks/useHydrated", () => ({ useHydrated: () => true }));
vi.mock("@/lib/auth", () => ({ getAuthToken: () => "t" }));
vi.mock("@/lib/apiFetch", () => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "" }));

import AnnouncementBanner from "./AnnouncementBanner";

let host: HTMLDivElement;
let root: Root;
const render = () => act(() => root.render(<AnnouncementBanner />));
const btn = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("AnnouncementBanner", () => {
  it("с заголовком и без ссылки: заголовок, текст и только крестик", () => {
    current = { id: "a1", title: "Зимние карты", text: "Заходите играть", expiresAt: "x" };
    render();
    expect(host.textContent).toContain("Зимние карты");
    expect(host.textContent).toContain("Заходите играть");
    expect(host.querySelector("a")).toBeNull();
    expect(btn("close")).not.toBeNull();
    expect(host.querySelector('[role="status"]')?.getAttribute("aria-live")).toBe("polite");
  });

  it("старое объявление без заголовка отображается (текст в две строки)", () => {
    current = { id: "a2", text: "Старый текст", expiresAt: "x" };
    render();
    expect(host.textContent).toContain("Старый текст");
    expect(host.querySelector("[class*=textTwo]")).not.toBeNull();
    expect(host.querySelector("[class*=title]")).toBeNull();
  });

  it("с внутренней ссылкой показывает кнопку действия; внешнюю игнорирует", () => {
    current = { id: "a3", title: "T", text: "x", actionHref: "/games/flock", expiresAt: "x" };
    render();
    const link = host.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/games/flock");
    expect(link?.textContent).toBe("actionPlay");
    current = { id: "a4", title: "T", text: "x", actionHref: "https://evil.com", expiresAt: "x" };
    render();
    expect(host.querySelector("a")).toBeNull();
  });

  it("закрытие скрывает плашку и запоминается; новое объявление показывается", () => {
    current = { id: "a5", title: "T", text: "x", expiresAt: "x" };
    render();
    act(() => btn("close")!.click());
    expect(host.textContent).toBe("");
    expect(window.localStorage.getItem("christapp:dismissedAnnouncement")).toBe("a5");
    act(() => root.unmount());
    root = createRoot(host);
    render();
    expect(host.textContent).toBe("");
    current = { id: "a6", title: "Новое", text: "y", expiresAt: "x" };
    render();
    expect(host.textContent).toContain("Новое");
  });

  it("длинный текст раскрывается по нажатию и снова сворачивается; короткий не раскрывается", () => {
    current = { id: "a7", title: "T", text: "очень длинный текст", expiresAt: "x" };
    render();
    expect(host.querySelector("button[aria-expanded]")).toBeNull();
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
    act(() => root.unmount());
    root = createRoot(host);
    render();
    const toggle = host.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    act(() => toggle.click());
    expect(host.querySelector("button[aria-expanded]")!.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelector("[class*=textFull]")).not.toBeNull();
    act(() => host.querySelector<HTMLButtonElement>("button[aria-expanded]")!.click());
    expect(host.querySelector("[class*=textFull]")).toBeNull();
  });
});
