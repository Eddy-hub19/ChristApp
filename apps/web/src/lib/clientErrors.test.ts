// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createClientErrorReporter } from "./clientErrors";

describe("clientErrors", () => {
  it("шлёт ошибку один раз, без шума и не больше десяти", () => {
    const send = vi.fn();
    const report = createClientErrorReporter(send);
    expect(report(new TypeError("x is undefined"))).toBe(true);
    expect(report(new TypeError("x is undefined"))).toBe(false);
    expect(report("Failed to fetch")).toBe(false);
    for (let i = 0; i < 20; i++) report(`e${i}`);
    expect(send).toHaveBeenCalledTimes(10);
    expect(JSON.parse(send.mock.calls[0][0])).toMatchObject({ message: "TypeError: x is undefined", path: "/" });
  });
});
