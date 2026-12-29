import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Portrait from "@/components/BiblePeople/Portrait";
import { PEOPLE } from "@/content/biblePeople/catalog";
import { bibleShareTarget } from "./bibleTarget";
import { cardImagePath, clip, plainVerse, resolveCard } from "./cards";
import { fetchBibleUpstream } from "@/lib/bibleUpstream";
import { getMovieDetails } from "@/lib/server/tmdb";
import { sharePaths, shareUrl } from "./links";
import { STATIC_CARDS } from "./registry";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";

vi.mock("@/lib/bibleUpstream", () => ({
  fetchBibleUpstream: vi.fn(async () => ({
    status: 200,
    data: [
      { verse: 16, text: "Ибо так <i>возлюбил</i> Бог мир<sup>1</sup>" },
      { verse: 17, text: "Ибо не послал Бог" },
    ],
  })),
}));
vi.mock("@/lib/server/tmdb", () => ({
  getMovieDetails: vi.fn(async () => ({ title: "Фильм", release_date: "2004-02-25", overview: "О фильме", genres: [], poster_path: "/p.jpg" })),
}));

const OG = path.join(__dirname, "../../../public/og");
const LANGS = ["ua", "ru", "en"] as const;

describe("постоянные карточки", () => {
  it.each(LANGS)("%s: у каждого типа есть тексты и картинка", async (lang) => {
    for (const kind of Object.keys(STATIC_CARDS)) {
      const card = (await resolveCard(lang, { kind }))!;
      expect(card.title, kind).not.toContain("share.");
      expect(card.description, kind).not.toContain("share.");
      expect(existsSync(path.join(OG, "art", `${card.art}.jpg`)), card.art).toBe(true);
    }
  });

  it("набор типов одинаков во всех языках", () => {
    const kinds = Object.keys(STATIC_CARDS).sort();
    for (const m of [ru, ua, en]) expect(Object.keys(m.share.cards).sort()).toEqual(kinds);
  });
});

describe("конкретный контент", () => {
  beforeEach(() => vi.clearAllMocks());

  it("стих: адрес в заголовке, текст в описании без разметки", async () => {
    const card = (await resolveCard("ru", { kind: "verse", key: "JHN-3-16" }))!;
    expect(card.title).toBe("Иоанна 3:16");
    expect(card.description).toBe("Ибо так возлюбил Бог мир");
    expect(cardImagePath(card)).toMatch(/^\/og-card\/ru\/verse\/JHN-3-16\.jpg\?v=[0-9a-f]{12}$/);
  });

  it("отрывок подписывается диапазоном", async () => {
    expect((await resolveCard("ru", { kind: "verse", key: "JHN-3-16-17" }))!.title).toBe("Иоанна 3:16-17");
  });

  it("несуществующие адреса не превращаются в карточки", async () => {
    for (const [kind, key] of [["verse", "JHN-3-99"], ["verse", "XXX-1-1"], ["chapter", "JHN-22"], ["book", "JHN-1"], ["person", "nobody"], ["person-result", "peter-99"], ["movie", "abc"], ["flock-arena", "0"], ["nope", "1"]]) {
      expect(await resolveCard("ru", { kind, key }), `${kind} ${key}`).toBeNull();
    }
  });

  it("фильм: название, год и постер", async () => {
    const card = (await resolveCard("ru", { kind: "movie", key: "615" }))!;
    expect(card.title).toBe("Фильм (2004)");
    expect(card.side).toEqual({ url: "https://image.tmdb.org/t/p/w500/p.jpg", shape: "poster" });
  });

  it("результат теста", async () => {
    expect((await resolveCard("ru", { kind: "person-result", key: "john-baptist-3" }))!.title).toMatch(/^3 из \d+ в тесте: Иоанн Креститель$/);
  });
});

describe("адреса", () => {
  it("разбор ссылки читалки", () => {
    expect(bibleShareTarget("JHN", {}, "ru").ref).toEqual({ kind: "book", key: "JHN" });
    expect(bibleShareTarget("JHN", { chapter: "3" }, "ru").ref).toEqual({ kind: "chapter", key: "JHN-3" });
    expect(bibleShareTarget("JHN", { chapter: "3", share: "random" }, "ru").ref).toEqual({ kind: "random", key: "JHN-3" });
    expect(bibleShareTarget("JHN", { chapter: "3", verse: "16-18" }, "ru")).toEqual({ ref: { kind: "verse", key: "JHN-3-16-18" }, path: "/bible/JHN?chapter=3&verse=16-18" });
  });

  it("ссылка с локалью", () => {
    expect(shareUrl("https://a.b/", "ru", sharePaths.person("peter"))).toBe("https://a.b/ru/bible/people/peter");
    expect(shareUrl("https://a.b", "ru", "/")).toBe("https://a.b/ru");
  });

  it("обрезка и очистка текста", () => {
    expect(clip("один два три четыре", 12)).toBe("один два…");
    expect(plainVerse("a<S>123</S> <br/> <i>b</i>")).toBe("a b");
  });
});

describe("перевод отправителя", () => {
  it("ссылка несёт перевод, карточка берёт его текст", async () => {
    const { ref, path } = bibleShareTarget("JHN", { chapter: "3", verse: "16", tr: "NRT" }, "ru");
    expect(path).toBe("/bible/JHN?chapter=3&verse=16&tr=NRT");
    expect(ref.key).toBe("JHN-3-16_NRT");
    const card = (await resolveCard("ru", ref))!;
    expect(vi.mocked(fetchBibleUpstream)).toHaveBeenCalledWith("/bible/get-text/NRT/JHN/3");
    expect(cardImagePath(card)).toContain("/og-card/ru/verse/JHN-3-16_NRT.jpg");
  });

  it("основной перевод языка не меняет адрес картинки, неизвестный игнорируется", () => {
    expect(bibleShareTarget("JHN", { chapter: "3", tr: "SYNOD" }, "ru").ref.key).toBe("JHN-3");
    expect(bibleShareTarget("JHN", { chapter: "3", tr: "HACK" }, "ru")).toEqual({ ref: { kind: "chapter", key: "JHN-3" }, path: "/bible/JHN?chapter=3" });
  });
});

describe("число картинок ограничено", () => {
  it.each([
    ["verse", "JHN-3-16-99", "JHN-3-16-17"],
    ["verse", "JHN-3-16_SYNOD", "JHN-3-16"],
    ["person-result", "peter-07", "peter-7"],
  ])("%s %s приводится к %s", async (kind, key, canonical) => {
    expect((await resolveCard("ru", { kind, key }))!.ref.key).toBe(canonical);
  });

  it("чужие переводы, лишние арены и странные ключи не рисуются", async () => {
    for (const [kind, key] of [["verse", "JHN-3-16_HACK"], ["verse", "JHN-3-16_NRT_x"], ["flock-arena", "1000"], ["person", "peter-"]]) {
      expect(await resolveCard("ru", { kind, key }), `${kind} ${key}`).toBeNull();
    }
  });
});

describe("внешний источник недоступен", () => {
  it("Библия: metadata не ждёт, карточка - постоянная раздела", async () => {
    vi.mocked(fetchBibleUpstream).mockImplementationOnce(() => new Promise(() => {}));
    const started = Date.now();
    const card = (await resolveCard("ru", { kind: "verse", key: "ROM-8-1" }, 50))!;
    expect(Date.now() - started).toBeLessThan(500);
    expect(card.title).toBe("Римлянам 8:1");
    expect(card.imageOf).toBe("bible");
    expect(cardImagePath(card)).toMatch(/^\/og-static\/ru\/bible\.jpg\?v=/);
  });

  it("TMDB: ошибка даёт null, повторный запрос не идёт в источник", async () => {
    vi.mocked(getMovieDetails).mockClear();
    vi.mocked(getMovieDetails).mockRejectedValueOnce(new Error("down"));
    expect(await resolveCard("ru", { kind: "movie", key: "4242" })).toBeNull();
    expect(await resolveCard("ru", { kind: "movie", key: "4242" })).toBeNull();
    expect(getMovieDetails).toHaveBeenCalledTimes(1);
  });
});

/** Портреты для карточек - те же SVG, что на странице. Новый персонаж: `UPDATE_PORTRAITS=1 npx vitest run lib/share`. */
describe("портреты", () => {
  it.each(PEOPLE.map((p) => [p.id, p] as const))("%s", (id, entry) => {
    const svg = renderToStaticMarkup(createElement(Portrait, { spec: entry.portrait })).replace(/^<svg /, '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ');
    const file = path.join(OG, "people", `${id}.svg`);
    if (process.env.UPDATE_PORTRAITS) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, svg);
    }
    expect(readFileSync(file, "utf8")).toBe(svg);
  });
});
