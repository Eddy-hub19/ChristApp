import { describe, expect, it } from "vitest";
import { formatUnreadCount } from "./formatUnread";

describe("formatUnreadCount", () => {
  it("точные числа ниже предела", () => {
    expect(formatUnreadCount(0)).toBe("0");
    expect(formatUnreadCount(7)).toBe("7");
    expect(formatUnreadCount(999)).toBe("999");
  });
  it("предел сервера и локальные +1 сверх него — «999+»", () => {
    expect(formatUnreadCount(1000)).toBe("999+");
    expect(formatUnreadCount(1003)).toBe("999+");
    expect(formatUnreadCount(12, true)).toBe("999+");
  });
});
