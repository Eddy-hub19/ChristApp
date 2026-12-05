import { describe, expect, it } from "vitest";
import { NOTIFICATION_BODY_MAX_LEN, normalizeNotificationBody } from "./notifications";

describe("normalizeNotificationBody", () => {
  it("короткий текст не меняет, пробелы схлопывает", () => {
    expect(normalizeNotificationBody("  привет \n мир ")).toBe("привет мир");
  });

  it("длинное сообщение (толкование) обрезает до лимита с многоточием", () => {
    const out = normalizeNotificationBody("слово ".repeat(400));
    expect(out.length).toBeLessThanOrEqual(NOTIFICATION_BODY_MAX_LEN);
    expect(out.endsWith("…")).toBe(true);
  });
});
