import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_TABS, ADMIN_TAB_ICONS, ADMIN_TAB_SUBTITLES, DEFAULT_ADMIN_TAB, adminTabHref, nextTabIndex, parseAdminTab } from "./adminNav";

const dir = __dirname;

describe("маршрутизация разделов админки", () => {
  it("«Обзор» первый и открывается по умолчанию, в том числе по старому адресу без параметра", () => {
    expect(ADMIN_TABS[0]).toBe("overview");
    expect(parseAdminTab(null)).toBe("overview");
    expect(parseAdminTab("")).toBe("overview");
    expect(DEFAULT_ADMIN_TAB).toBe("overview");
  });

  it("прямая ссылка открывает нужный раздел, мусор открывает «Обзор»", () => {
    for (const id of ADMIN_TABS) expect(parseAdminTab(id)).toBe(id);
    expect(parseAdminTab("hack")).toBe("overview");
  });

  it("раздел записывается в адрес и сохраняет остальные параметры", () => {
    expect(adminTabHref("/ru/admin", "", "users")).toBe("/ru/admin?tab=users");
    expect(adminTabHref("/ru/admin", "?tab=stats&x=1", "flock")).toBe("/ru/admin?tab=flock&x=1");
  });

  it("у каждого раздела своя иконка и своя подпись", () => {
    expect(new Set(ADMIN_TABS.map((t) => ADMIN_TAB_ICONS[t])).size).toBe(ADMIN_TABS.length);
    expect(new Set(ADMIN_TABS.map((t) => ADMIN_TAB_SUBTITLES[t])).size).toBe(ADMIN_TABS.length);
  });
});

describe("клавиатура на вкладках", () => {
  it("стрелки идут по кругу, Home/End к краям, остальные клавиши игнорируются", () => {
    expect(nextTabIndex("ArrowRight", 7, 8)).toBe(0);
    expect(nextTabIndex("ArrowLeft", 0, 8)).toBe(7);
    expect(nextTabIndex("ArrowDown", 2, 8)).toBe(3);
    expect(nextTabIndex("ArrowUp", 2, 8)).toBe(1);
    expect(nextTabIndex("Home", 5, 8)).toBe(0);
    expect(nextTabIndex("End", 5, 8)).toBe(7);
    expect(nextTabIndex("Tab", 5, 8)).toBeNull();
  });
});

describe("доступ и ленивая загрузка", () => {
  it("оболочка /admin не показывает панель не-админу и грузит её лениво", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain("useIsAdmin");
    expect(page).toContain('dynamic(() => import("./AdminDashboard")');
    expect(page).toContain("if (!isAdmin) return null");
  });

  it("тяжёлый раздел «Обзор» не импортируется статически", () => {
    const dash = readFileSync(join(dir, "AdminDashboard.tsx"), "utf8");
    expect(dash).toContain('dynamic(() => import("./AdminOverview")');
    expect(dash).not.toMatch(/^import .* from "\.\/AdminOverview"/m);
  });
});
