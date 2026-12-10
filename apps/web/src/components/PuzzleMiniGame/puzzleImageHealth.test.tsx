// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_RANDOM_RETRIES, canStartWith, nextRandomStep } from "./puzzleImageHealth";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
vi.mock("@/lib/apiFetch", () => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "" }));
vi.mock("@/lib/auth", () => ({ getAuthToken: () => "t" }));

import PuzzlePreviewImage from "./PuzzlePreviewImage";
import { MineThumb } from "./PuzzleCustomImage";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("«Случайная» и мёртвые картины", () => {
  it("несколько попыток выбрать другую, затем сообщение", () => {
    for (let n = 1; n <= MAX_RANDOM_RETRIES; n++) expect(nextRandomStep(n)).toBe("retry");
    expect(nextRandomStep(MAX_RANDOM_RETRIES + 1)).toBe("giveUp");
  });

  it("игра не стартует с недоступной картиной", () => {
    const failed = new Set(["https://x/dead.webp"]);
    expect(canStartWith("https://x/dead.webp", failed)).toBe(false);
    expect(canStartWith("https://x/ok.webp", failed)).toBe(true);
    expect(canStartWith(undefined, failed)).toBe(false);
  });
});

describe("превью картины", () => {
  it("ошибка загрузки показывает заглушку вместо сломанного значка и сообщает об этом", () => {
    const onFailed = vi.fn();
    const onLoaded = vi.fn();
    act(() => root.render(<PuzzlePreviewImage src="https://x/dead.webp" alt="a" fallbackLabel="Картинка недоступна" onFailed={onFailed} onLoaded={onLoaded} />));
    const img = host.querySelector("img")!;
    act(() => void img.dispatchEvent(new Event("error")));
    expect(host.querySelector("img")).toBeNull();
    expect(host.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Картинка недоступна");
    expect(onFailed).toHaveBeenCalledWith("https://x/dead.webp");
    expect(onLoaded).not.toHaveBeenCalled();
  });

  it("успешная загрузка заглушки не показывает", () => {
    const onLoaded = vi.fn();
    act(() => root.render(<PuzzlePreviewImage src="https://x/ok.webp" alt="a" fallbackLabel="n/a" onLoaded={onLoaded} />));
    act(() => void host.querySelector("img")!.dispatchEvent(new Event("load")));
    expect(onLoaded).toHaveBeenCalled();
    expect(host.querySelector("img")).not.toBeNull();
  });
});

describe("«Мои картинки»: недоступная миниатюра", () => {
  it("показывает заглушку и сообщает родителю, ничего не удаляя", () => {
    const onBroken = vi.fn();
    act(() => root.render(<MineThumb url="https://x/mine.webp" unavailableLabel="Картинка недоступна" onBroken={onBroken} />));
    act(() => void host.querySelector("img")!.dispatchEvent(new Event("error")));
    expect(host.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Картинка недоступна");
    expect(onBroken).toHaveBeenCalledWith(true);
  });
});
