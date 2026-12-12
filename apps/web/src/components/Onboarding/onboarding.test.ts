import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
// Сервер: число шагов тура и правила id подсказок - единый источник правды.
import { ONBOARDING_CONFIG } from "../../../../backend/src/onboarding/onboarding.config";
import { isHintId } from "../../../../backend/src/onboarding/onboarding.logic";
import { HINTS, HINT_IDS, hintForPath } from "./hintIds";
import { HINT_STEPS, TOUR_STEPS, WELCOME_CHIPS, hintKey } from "./onboardingData";

const MESSAGES = { ru: ru.onboarding, ua: ua.onboarding, en: en.onboarding } as const;
const LANGS = ["ru", "ua", "en"] as const;

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, prefix = ""): [string, string][] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[`${prefix}${k}`, v] as [string, string]] : leaves(v, `${prefix}${k}.`)));
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("тексты онбординга", () => {
  it("во всех языках одинаковые ключи, строки не пустые, плейсхолдеры совпадают", () => {
    const base = leaves(MESSAGES.ru as unknown as Tree);
    expect(base.length).toBeGreaterThan(80);
    for (const l of LANGS) {
      const got = new Map(leaves(MESSAGES[l] as unknown as Tree));
      expect([...got.keys()].sort(), l).toEqual(base.map(([k]) => k).sort());
      for (const [k, ruText] of base) {
        expect(got.get(k)?.trim(), `${l}.${k}`).toBeTruthy();
        expect(placeholders(got.get(k)!), `${l}.${k}`).toEqual(placeholders(ruText));
      }
    }
  });

  it("у каждого шага тура и чипа плашки есть тексты", () => {
    for (const l of LANGS) {
      const m = MESSAGES[l] as unknown as { tour: { steps: Record<string, { title: string; text: string }> }; welcome: { chips: Record<string, string> } };
      for (const s of TOUR_STEPS) {
        expect(m.tour.steps[s.id]?.title, `${l} ${s.id}`).toBeTruthy();
        expect(m.tour.steps[s.id]?.text, `${l} ${s.id}`).toBeTruthy();
      }
      for (const c of WELCOME_CHIPS) expect(m.welcome.chips[c.id], `${l} chip ${c.id}`).toBeTruthy();
    }
    expect(WELCOME_CHIPS.length).toBeGreaterThanOrEqual(4);
    expect(WELCOME_CHIPS.length).toBeLessThanOrEqual(6);
  });

  it("тексты шагов короткие: до двух предложений", () => {
    for (const l of LANGS) {
      const m = MESSAGES[l] as unknown as { tour: { steps: Record<string, { text: string }> } };
      for (const s of TOUR_STEPS) expect((m.tour.steps[s.id].text.match(/[.!?](\s|$)/g) ?? []).length, `${l} ${s.id}`).toBeLessThanOrEqual(2);
    }
  });
});

describe("тур", () => {
  it("число экранов совпадает с конфигом сервера (5-7 экранов)", () => {
    expect(TOUR_STEPS.length).toBe(ONBOARDING_CONFIG.tourSteps);
    expect(TOUR_STEPS.length).toBeGreaterThanOrEqual(5);
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(7);
    expect(new Set(TOUR_STEPS.map((s) => s.id)).size).toBe(TOUR_STEPS.length);
  });
});

describe("подсказки по разделам", () => {
  it("id подходят под правило сервера, описаны в данных и в переводах, карточек 1-4", () => {
    expect([...HINT_IDS].sort()).toEqual(Object.keys(HINT_STEPS).sort());
    for (const id of HINT_IDS) {
      expect(isHintId(id), id).toBe(true);
      const steps = HINT_STEPS[id];
      expect(steps.length, id).toBeGreaterThanOrEqual(1);
      expect(steps.length, id).toBeLessThanOrEqual(4);
      for (const l of LANGS) {
        const group = (MESSAGES[l] as unknown as { hints: Record<string, Record<string, { title: string; text: string }>> }).hints[hintKey(id)];
        expect(Object.keys(group).length, `${l} ${id}`).toBe(steps.length);
        for (let i = 1; i <= steps.length; i += 1) expect(group[`s${i}`]?.text, `${l} ${id} s${i}`).toBeTruthy();
      }
    }
  });

  it("у разделов с маршрутом есть подпись в настройках", () => {
    for (const h of HINTS.filter((x) => x.route)) for (const l of LANGS) expect((MESSAGES[l] as unknown as { settings: { names: Record<string, string> } }).settings.names[hintKey(h.id)], `${l} ${h.id}`).toBeTruthy();
  });

  it("каждый якорь подсветки есть в разметке приложения (data-onboard)", () => {
    const root = path.resolve(__dirname, "../..");
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx$/.test(e.name) && !p.includes("/Onboarding/")) files.push(p);
      }
    };
    walk(root);
    const sources = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
    const anchors = new Set(Object.values(HINT_STEPS).flatMap((steps) => steps.map((s) => s.anchor).filter(Boolean) as string[]));
    expect(anchors.size).toBeGreaterThan(8);
    for (const a of anchors) expect(sources, `якорь ${a}`).toContain(`data-onboard="${a}"`);
  });

  it("подсказка раздела выбирается по маршруту, закрытые и чужие маршруты не показываются", () => {
    expect(hintForPath("/chat", [])?.id).toBe("chat.list");
    expect(hintForPath("/chat/", [])?.id).toBe("chat.list");
    expect(hintForPath("/chat/abc", [])?.id).toBe("chat.room");
    expect(hintForPath("/games", [])?.id).toBe("games");
    expect(hintForPath("/games/flock", [])?.id).toBe("flock.lobby");
    expect(hintForPath("/bible/gen/1", [])?.id).toBe("bible");
    // новая карточка про заучивание показывается после основной подсказки Библии, один раз
    expect(hintForPath("/bible/gen/1", ["bible"])?.id).toBe("bible.memorize");
    expect(hintForPath("/bible/gen/1", ["bible", "bible.memorize"])).toBeNull();
    expect(hintForPath("/chat", ["chat.list"])).toBeNull();
    expect(hintForPath("/login", [])).toBeNull();
    expect(hintForPath("/chat-else", [])).toBeNull();
  });

  it("подсказки без маршрута приходят только событием (игра)", () => {
    expect(HINTS.filter((h) => !h.route).map((h) => h.id).sort()).toEqual(["flock.mode.castles", "flock.mode.maze", "flock.mode.snow", "flock.play"]);
  });
});

describe("отказ: все кнопки отказа ставят флаг, подсказки не грузятся без согласия", () => {
  const read = (f: string) => fs.readFileSync(path.resolve(__dirname, f), "utf8");

  it("плашка, каждый шаг тура, Esc и мягкое предложение отправляют skip", () => {
    const flow = read("OnboardingFlow.tsx");
    // welcome «Не сейчас», «Пропустить» в туре и Esc идут через skip()
    expect((flow.match(/onClick=\{skip\}/g) ?? []).length).toBe(2);
    expect(flow).toMatch(/else skip\(\);/);
    // отказ от предложения: skip, а не просто закрытие
    const decline = flow.slice(flow.indexOf("const closeOffer"), flow.indexOf("// фокус внутрь"));
    expect(decline).toContain('send({ type: "skip" })');
  });

  it("загрузчик не будит и не грузит подсказки без согласия (кроме явного запроса force)", () => {
    const gate = read("OnboardingGate.tsx");
    expect(gate).toContain("!d.force && !hintsEnabledRef.current");
    expect(gate).toContain("view.flags.hintsEnabled || Boolean(wake?.force)");
  });

  it("HintHost перепроверяет согласие и для подсказок по маршруту, и для событий (игра, Отара и режимы)", () => {
    const host = read("HintHost.tsx");
    expect(host).toContain("if (!enabled) return;");
    expect(host).toContain("if (!force && (!enabled || seen.includes(id))) return;");
  });

  it("все запуски подсказок идут через requestOnboardingHint (загрузчик), других показов нет", () => {
    const root = path.resolve(__dirname, "../..");
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name) && !p.includes("/Onboarding/") && /ONBOARDING_HINT_EVENT|HintHost/.test(fs.readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(root);
    expect(hits).toEqual([]);
  });
});
