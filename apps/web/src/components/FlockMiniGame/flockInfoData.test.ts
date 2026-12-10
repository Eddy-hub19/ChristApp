import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
// Реальный конфиг сервера: числа и список карт, которые уйдут клиенту в /flock/me (config.game), - единый источник правды.
import { FLOCK_MAPS, availableMaps, clientGameConfig } from "../../../../backend/src/flock/flock.config";
import { INFO_SECTIONS, fillInfoText, infoConfig, isInfoEntryVisible, type InfoEntry, type InfoLang } from "./flockInfoData";
import { FLOCK_KEYS } from "./flockKeys";

const LANGS: InfoLang[] = ["ru", "ua", "en"];
const MESSAGES = { ru, ua, en } as const;
const game = clientGameConfig() as unknown as Record<string, unknown>;
const cfg = infoConfig(game);
const mapNameOf = (lang: InfoLang) => (n: string) => (MESSAGES[lang].flock.mapNames as Record<string, string>)[n] ?? n;
const textEntries = INFO_SECTIONS.filter((s) => !s.artifacts).flatMap((s) => s.entries.map((e) => ({ s, e })));
const placeholders = (t: string) => [...new Set([...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

/** Предел длины карточки после подстановки чисел: 260 знаков; режимы и «Быстрые фразы» подробнее, перки уже разбиты на две карточки. */
const LIMIT_DEFAULT = 260;
const LIMIT_OVERRIDE: Record<string, number> = {
  "how/phrases": 300,
  "events/castles": 300,
  "events/snowfight": 305,
  "events/maze": 305,
  "maps/coliseum": 275,
  "maps/bethlehem": 275,
  "emeralds/quests": 275,
};

describe("«Об игре»: структура и переводы", () => {
  it("у каждой записи есть заголовок и текст на ru, ua, en, без пустых строк", () => {
    for (const { s, e } of textEntries) {
      for (const l of LANGS) {
        expect(e.title[l].trim(), `${s.id}/${e.id} title ${l}`).not.toBe("");
        expect(e.text[l].trim(), `${s.id}/${e.id} text ${l}`).not.toBe("");
      }
    }
    for (const s of INFO_SECTIONS) for (const l of LANGS) expect(s.title[l].trim()).not.toBe("");
  });

  it("плейсхолдеры одинаковы во всех языках и у каждого есть параметр (и наоборот)", () => {
    for (const { s, e } of textEntries) {
      const ru_ = placeholders(e.text.ru);
      for (const l of LANGS) expect(placeholders(e.text[l]), `${s.id}/${e.id} ${l}`).toEqual(ru_);
      expect(Object.keys(e.params ?? {}).sort(), `${s.id}/${e.id} params`).toEqual(ru_);
    }
    for (const s of INFO_SECTIONS) {
      if (!s.intro) continue;
      const ph = placeholders(s.intro.text.ru);
      for (const l of LANGS) expect(placeholders(s.intro.text[l])).toEqual(ph);
      expect(Object.keys(s.intro.params ?? {}).sort()).toEqual(ph);
    }
  });

  it("id записей уникальны внутри раздела", () => {
    for (const s of INFO_SECTIONS) expect(new Set(s.entries.map((e) => e.id)).size).toBe(s.entries.length);
  });
});

describe("«Об игре»: числа берутся из кода", () => {
  it("каждый путь параметра есть в config.game сервера (или это client.*), формат даёт нормальное число", () => {
    for (const { s, e } of textEntries) {
      if (!isInfoEntryVisible(e, cfg)) continue; // скрытые (карты/режимы нет в игре) не показываются
      for (const l of LANGS) {
        const text = fillInfoText(e.text[l], e.params, cfg, mapNameOf(l), l);
        expect(text, `${s.id}/${e.id} ${l}`).not.toContain("…");
        expect(text).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it("быстрые фразы и лента чата: числа совпадают с клиентским кодом, а не написаны руками", async () => {
    const { PHRASES } = await import("./flockPhrases");
    const { FEED_MAX } = await import("./flockFeedStore");
    const c = cfg.client as { phrases: number; feed: number; freeSkins: number };
    expect(c.phrases).toBe(PHRASES.length);
    expect(c.feed).toBe(FEED_MAX);
    expect(c.freeSkins).toBeGreaterThan(0);
    const phrases = INFO_SECTIONS.find((s) => s.id === "how")!.entries.find((e) => e.id === "phrases")!;
    expect(phrases.text.ru).not.toMatch(/\b(12|13|30|77)\b/);
  });

  it("числа в текстах записей не захардкожены там, где есть параметр (нет «голых» чисел из констант)", () => {
    const sprint = INFO_SECTIONS[0].entries.find((e) => e.id === "sprint")!;
    const text = fillInfoText(sprint.text.ru, sprint.params, cfg, undefined, "ru");
    const sp = (game.sprint as Record<string, number>);
    expect(text).toContain(`+${Math.round(sp.speedBonus * 100)}%`);
    expect(text).toContain(`${String(Math.round(sp.burnPerSec * 1000) / 10).replace(".", ",")}%`);
    expect(text).toContain(`от массы ${sp.minTotalMass}`);
    expect(text).toContain(`×${String(sp.maxSpeedMultiplier).replace(".", ",")}`);
  });
});

describe("«Об игре»: краткость", () => {
  it("карточка не длиннее предела (после подстановки чисел), на всех языках", () => {
    for (const { s, e } of textEntries) {
      if (!isInfoEntryVisible(e, cfg)) continue;
      const limit = LIMIT_OVERRIDE[`${s.id}/${e.id}`] ?? LIMIT_DEFAULT;
      for (const l of LANGS) {
        const len = fillInfoText(e.text[l], e.params, cfg, mapNameOf(l), l).length;
        expect(len, `${s.id}/${e.id} ${l}`).toBeLessThanOrEqual(limit);
      }
    }
  });
});

describe("«Об игре»: синхронизация с реестром карт", () => {
  const BACKEND = path.resolve(__dirname, "../../../../backend/src/flock/flock.config.ts");
  const names = FLOCK_MAPS.map((m) => m.name);
  const showKeys = (e: InfoEntry) => (e.show ? [e.show] : []);

  it("каждое `show: maps.<имя>` указывает на карту, которая есть в реестре сервера", () => {
    const src = fs.readFileSync(BACKEND, "utf8");
    for (const n of names) expect(src, n).toContain(`name: '${n}'`);
    for (const { s, e } of textEntries) {
      for (const k of showKeys(e).filter((x) => x.startsWith("maps."))) {
        expect(names, `${s.id}/${e.id}: карты «${k.slice(5)}» нет в реестре`).toContain(k.slice(5));
      }
    }
  });

  it("у каждой карты реестра есть название на всех языках (flock.mapNames)", () => {
    for (const l of LANGS) for (const n of names) expect((MESSAGES[l].flock.mapNames as Record<string, string>)[n], `${l}/${n}`).toBeTruthy();
  });

  it("записи недоступных сейчас карт, событий и режимов скрыты, доступных видны", () => {
    for (const { s, e } of textEntries) {
      if (!e.show) continue;
      const parts = e.show.split(".");
      const flag = parts.reduce<unknown>((cur, k) => (cur as Record<string, unknown>)?.[k], game);
      expect(typeof flag, `${s.id}/${e.id}: ${e.show} должен быть флагом в config.game`).toBe("boolean");
      expect(isInfoEntryVisible(e, cfg), `${s.id}/${e.id}`).toBe(flag);
      // пока конфиг не загружен, описания карт/режимов не показываем
      expect(isInfoEntryVisible(e, undefined)).toBe(false);
    }
  });

  it("описание карты не светится, если карты нет в игре: в видимых записях нет названий недоступных карт", () => {
    const { regular, team } = availableMaps();
    const on = new Set([...regular, ...team]);
    for (const l of LANGS) {
      const off = names.filter((n) => !on.has(n)).map((n) => (MESSAGES[l].flock.mapNames as Record<string, string>)[n]);
      for (const { s, e } of textEntries) {
        if (!isInfoEntryVisible(e, cfg)) continue;
        const text = fillInfoText(e.text[l], e.params, cfg, mapNameOf(l), l) + " " + e.title[l];
        for (const name of off) expect(text, `${s.id}/${e.id} ${l} упоминает недоступную карту «${name}»`).not.toContain(`«${name}»`);
      }
    }
  });

  it("каждая доступная сейчас карта либо описана отдельной карточкой, либо входит в списки «Карты» и событий", () => {
    const { regular, team } = availableMaps();
    const described = new Set(textEntries.flatMap(({ e }) => showKeys(e)).filter((k) => k.startsWith("maps.")).map((k) => k.slice(5)));
    const listed = new Set([...(game.regularMaps as string[])]);
    // командные карты описаны режимом (Замки/Снежки), а «Небесные террасы» ещё и своей карточкой
    const modeOf: Record<string, string> = { terraces: "modes.castles", swamp: "modes.castles", lake: "modes.castles", snowfight: "modes.snowfight" };
    for (const n of regular) expect(described.has(n) || listed.has(n), `доступная карта «${n}» нигде не описана`).toBe(true);
    for (const n of team) expect(described.has(n) || modeOf[n] !== undefined, `командная карта «${n}» не связана с режимом`).toBe(true);
  });

  it("карточки отключённых режимов привязаны к флагу режима, а не живут сами по себе", () => {
    for (const id of ["castles", "snowfight", "maze"]) {
      const e = INFO_SECTIONS.flatMap((s) => s.entries).find((x) => x.id === id)!;
      expect(e.show, id).toBe(`modes.${id}`);
    }
  });
});

describe("«Об игре»: локаль чисел, клавиши и флаги", () => {
  const find = (id: string) => INFO_SECTIONS.flatMap((s) => s.entries).find((e) => e.id === id)!;
  const fill = (e: InfoEntry, l: InfoLang, g: Record<string, unknown> = cfg) => fillInfoText(e.text[l], e.params, g, (n) => n, l);

  it("дробные числа: запятая в ru и ua, точка в en", () => {
    const g = infoConfig({ ...game, eatRatio: 1.25 });
    const how = find("eat");
    expect(fill(how, "ru", g)).toContain("1,25");
    expect(fill(how, "ua", g)).toContain("1,25");
    expect(fill(how, "en", g)).toContain("1.25");
    expect(fill(find("sprint"), "ru")).not.toMatch(/\d\.\d/);
    expect(fill(find("sprint"), "en")).toMatch(/\d/);
  });

  it("клавиши берутся из flockKeys, а коды совпадают с тем, что слушает игра", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "FlockMiniGame.tsx"), "utf8");
    for (const [k, v] of Object.entries(FLOCK_KEYS)) expect(src, `клавиша ${k}`).toContain(`e.code === "${v.code}"`);
    expect(fill(find("controls"), "ru")).toContain(`на ПК ${FLOCK_KEYS.split.label.ru}`);
    expect(fill(find("controls"), "en")).toContain(`desktop ${FLOCK_KEYS.split.label.en}`);
    expect(fill(find("sprint"), "ru")).toContain(FLOCK_KEYS.sprint.label.ru);
    expect(fill(find("snowfight"), "ru")).toContain(`${FLOCK_KEYS.snow.label.ru} или ${FLOCK_KEYS.throw.label.ru}`);
    for (const { s, e } of textEntries) for (const l of LANGS) expect(e.text[l], `${s.id}/${e.id}`).not.toMatch(/на ПК [A-ZА-Я]|desktop [A-Z]\b/);
  });

  it("«Легендарные» скины: подсказка о продаже следует за флагами конфига", () => {
    const e = find("legendary");
    const off = infoConfig({ ...game, rubies: { ...(game.rubies as object), legendaryForSale: false }, emeralds: { ...(game.emeralds as object), legendaryEmeraldSale: false } });
    const on = infoConfig({ ...game, rubies: { ...(game.rubies as object), legendaryForSale: false }, emeralds: { ...(game.emeralds as object), legendaryEmeraldSale: true } });
    expect(fill(e, "ru", off)).toContain("продажа пока закрыта");
    expect(fill(e, "ru", on)).toContain("продаются");
    expect(fill(e, "ru", on)).not.toContain("закрыта");
    expect(fill(e, "en", on)).toContain("on sale");
    expect(fill(e, "ua", off)).toContain("продаж поки закритий");
  });

  it("у вкладки «Обновления» есть пометка над журналом на всех языках", () => {
    for (const l of LANGS) expect((MESSAGES[l].flock.info as Record<string, string>).updatesNote?.trim(), l).toBeTruthy();
  });
});
