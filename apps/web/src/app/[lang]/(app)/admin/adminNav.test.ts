import { describe, expect, it } from "vitest";
import { ADMIN_GROUPS, ADMIN_TABS, adminTabHref, groupOfTab, parseAdminTab } from "./adminNav";

describe("adminNav", () => {
  it("группы покрывают все разделы без повторов и без «Отар»", () => {
    expect(new Set(ADMIN_TABS).size).toBe(ADMIN_TABS.length);
    expect(ADMIN_GROUPS.map((g) => g.id)).toEqual(["main", "comms", "content", "games", "system"]);
    expect(ADMIN_TABS).not.toContain("flock" as never);
  });
  it("разбирает адрес и старые значения", () => {
    expect(parseAdminTab("users")).toBe("users");
    expect(parseAdminTab("stats")).toBe("analytics");
    expect(parseAdminTab("push")).toBe("notifications");
    expect(parseAdminTab("watch")).toBe("cinema");
    expect(parseAdminTab("flock")).toBe("overview");
    expect(parseAdminTab("nope")).toBe("overview");
    expect(parseAdminTab(null)).toBe("overview");
  });
  it("группа раздела и ссылка", () => {
    expect(groupOfTab("kingdoms")).toBe("games");
    expect(adminTabHref("/ru/admin", "?a=1", "promo")).toBe("/ru/admin?a=1&tab=promo");
  });
});
