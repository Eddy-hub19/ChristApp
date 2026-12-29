import { createHash } from "node:crypto";
import { createTranslator } from "next-intl";
import { PEOPLE, personById } from "@/content/biblePeople/catalog";
import { loadPerson } from "@/content/biblePeople/load";
import { bookDisplayName, canonicalChapterCount } from "@/lib/bibleBooks";
import { defaultTranslationForLang } from "@/lib/bibleTranslations";
import { fetchBibleUpstream } from "@/lib/bibleUpstream";
import { getMovieDetails } from "@/lib/server/tmdb";
import { tmdbLanguage } from "@/lib/tmdb/locale";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import { isDynamicKind, isStaticKind, RENDER_VERSION, STATIC_CARDS, type CardStyle, type ShareRef } from "./registry";

export type ShareLang = "ua" | "ru" | "en";

/** Всё, из чего складываются и metadata, и картинка. Только открытые данные: эту страницу видит любой краулер. */
export type Card = CardStyle & {
  ref: ShareRef;
  lang: ShareLang;
  /** Заголовок и описание для og/twitter. */
  title: string;
  description: string;
  /** Надписи на самой картинке. */
  kicker: string;
  heading: string;
  sub?: string;
  /** Крупная цитата (стих). */
  quote?: string;
  /** Картинка справа: файл из public/og или внешний постер. */
  side?: { file: string; shape: "portrait" } | { url: string; shape: "poster" };
};

const MESSAGES = { ua, ru, en };

export const toShareLang = (lang: string): ShareLang => (lang === "ru" || lang === "en" ? lang : "ua");

function translator(lang: ShareLang) {
  const t = createTranslator({ locale: lang === "ua" ? "uk" : lang, messages: MESSAGES[lang], namespace: "share" });
  return t as unknown as (key: string, values?: Record<string, string | number>) => string;
}

export function clip(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, "")}…`;
}

/** Теги разметки и номера Стронга из ответа Bible API в предпросмотр не идут. */
export function plainVerse(raw: string): string {
  return raw
    .replace(/<(sup|S)\b[^>]*>.*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Verse = { verse: number; text: string };
const chapterCache = new Map<string, { until: number; verses: Verse[] }>();

async function chapterText(lang: ShareLang, book: string, chapter: number): Promise<Verse[]> {
  const path = `/bible/get-text/${defaultTranslationForLang(lang)}/${book}/${chapter}`;
  const hit = chapterCache.get(path);
  if (hit && hit.until > Date.now()) return hit.verses;
  let verses: Verse[] = [];
  try {
    const res = await fetchBibleUpstream(path);
    if (res.status === 200 && Array.isArray(res.data)) {
      verses = (res.data as Verse[]).map((v) => ({ verse: Number(v.verse), text: plainVerse(String(v.text ?? "")) }));
    }
  } catch {
    /* без текста: останется карточка с адресом */
  }
  if (chapterCache.size >= 300) chapterCache.delete(chapterCache.keys().next().value as string);
  chapterCache.set(path, { until: Date.now() + (verses.length ? 60 * 60_000 : 30_000), verses });
  return verses;
}

function staticCard(lang: ShareLang, kind: keyof typeof STATIC_CARDS): Card {
  const t = translator(lang);
  return {
    ...STATIC_CARDS[kind],
    ref: { kind },
    lang,
    title: t(`cards.${kind}.title`),
    description: t(`cards.${kind}.description`),
    kicker: t(`cards.${kind}.kicker`),
    heading: t(`cards.${kind}.title`),
    sub: t(`cards.${kind}.description`),
  };
}

const BIBLE_STYLE: CardStyle = { art: "night", layout: "cover", bg: "#0c1526", accent: "#f0c66a" };

/** `JHN`, `JHN-3`, `JHN-3-16`, `JHN-3-16-18`; несуществующие книги и главы отбрасываются. */
export function parseBibleKey(key: string) {
  const m = /^([1-3A-Z][A-Z]{2})(?:-([1-9]\d{0,2})(?:-([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?)?)?$/.exec(key);
  if (!m) return null;
  const max = canonicalChapterCount(m[1]);
  const chapter = m[2] ? Number(m[2]) : undefined;
  if (!max || (chapter !== undefined && chapter > max)) return null;
  const from = m[3] ? Number(m[3]) : undefined;
  const to = m[4] && from !== undefined && Number(m[4]) > from ? Number(m[4]) : undefined;
  if ((from ?? 0) > 176 || (to ?? 0) > 176) return null;
  return { book: m[1], chapter, from, to };
}

async function bibleCard(lang: ShareLang, kind: "book" | "chapter" | "verse" | "random", key: string): Promise<Card | null> {
  const p = parseBibleKey(key);
  if (!p) return null;
  const t = translator(lang);
  const name = bookDisplayName(p.book, lang);
  const base = { ...BIBLE_STYLE, ref: { kind, key } as ShareRef, lang };

  if (kind === "book") {
    if (p.chapter !== undefined) return null;
    const description = t("bible.bookDescription", { book: name, count: canonicalChapterCount(p.book)! });
    return { ...base, art: "bible", layout: "band", bg: "#0b1c10", title: name, description, kicker: t("bible.kicker"), heading: name, sub: description };
  }

  if (p.chapter === undefined || (kind === "verse") !== (p.from !== undefined)) return null;
  const verses = await chapterText(lang, p.book, p.chapter);

  if (kind === "verse") {
    const picked = verses.filter((v) => v.verse >= p.from! && v.verse <= (p.to ?? p.from!));
    // Глава получена, а такого стиха в ней нет - не выдаём адрес за существующий.
    if (verses.length && !picked.length) return null;
    const last = p.to && picked.length ? picked[picked.length - 1].verse : p.to;
    const address = `${name} ${p.chapter}:${p.from}${last && last > p.from! ? `-${last}` : ""}`;
    const text = picked.map((v) => v.text).join(" ");
    return {
      ...base,
      title: address,
      description: text ? clip(text, 200) : t("bible.verseDescription", { address }),
      kicker: t("bible.kicker"),
      heading: address,
      quote: text ? clip(text, 320) : undefined,
    };
  }

  const address = `${name} ${p.chapter}`;
  const opening = verses[0]?.text ?? "";
  const random = kind === "random";
  return {
    ...base,
    title: random ? t("bible.randomTitle", { address }) : address,
    description: opening ? clip(opening, 200) : t("bible.chapterDescription", { address }),
    kicker: random ? t("cards.bible-random.kicker") : t("bible.kicker"),
    heading: address,
    quote: opening ? clip(opening, 220) : undefined,
  };
}

async function personCard(lang: ShareLang, kind: "person" | "person-result", key: string): Promise<Card | null> {
  const cut = kind === "person-result" ? key.lastIndexOf("-") : key.length;
  const id = key.slice(0, cut);
  const entry = personById(id);
  if (!entry) return null;
  const t = translator(lang);
  const name = entry.name[lang];
  const base = {
    art: "bible",
    layout: "band" as const,
    bg: "#0b1c10",
    accent: "#f0c66a",
    ref: { kind, key } as ShareRef,
    lang,
    side: { file: `people/${id}.svg`, shape: "portrait" as const },
  };
  if (kind === "person") {
    return {
      ...base,
      title: `${name} — ${t("cards.bible-people.title")}`,
      description: `${entry.tagline[lang]}. ${t("people.description")}`,
      kicker: t("cards.bible-people.title"),
      heading: name,
      sub: entry.tagline[lang],
    };
  }
  const total = (await loadPerson(id, lang)).data.quiz.length;
  const score = /^\d{1,2}$/.test(key.slice(cut + 1)) ? Number(key.slice(cut + 1)) : -1;
  if (score < 0 || score > total) return null;
  const result = t("people.result", { score, total });
  return {
    ...base,
    title: `${result}: ${name}`,
    description: t("people.resultDescription"),
    kicker: t("people.quizKicker"),
    heading: result,
    sub: name,
  };
}

async function movieCard(lang: ShareLang, key: string): Promise<Card | null> {
  if (!/^[1-9]\d{0,8}$/.test(key)) return null;
  const t = translator(lang);
  try {
    const movie = await getMovieDetails(Number(key), tmdbLanguage(lang));
    const year = movie.release_date?.slice(0, 4);
    const title = year ? `${movie.title} (${year})` : movie.title;
    return {
      ...STATIC_CARDS.movies,
      ref: { kind: "movie", key },
      lang,
      title,
      description: movie.overview ? clip(movie.overview, 200) : t("cards.movies.description"),
      kicker: t("movie.kicker"),
      heading: clip(movie.title, 70),
      sub: [year, movie.genres.slice(0, 3).map((g) => g.name).join(" · ")].filter(Boolean).join(" · "),
      side: movie.poster_path ? { url: `https://image.tmdb.org/t/p/w500${movie.poster_path}`, shape: "poster" } : undefined,
    };
  } catch {
    return null;
  }
}

/** `null` - такого контента нет (или источник недоступен): страница покажет карточку раздела, картинка ответит 404. */
export async function resolveCard(lang: ShareLang, ref: { kind: string; key?: string }): Promise<Card | null> {
  const { kind, key } = ref;
  if (isStaticKind(kind)) return key === undefined ? staticCard(lang, kind) : null;
  if (!isDynamicKind(kind) || !key) return null;
  if (kind === "person" || kind === "person-result") return personCard(lang, kind, key);
  if (kind === "movie") return movieCard(lang, key);
  if (kind === "flock-arena") {
    if (!/^[1-9]\d{0,8}$/.test(key)) return null;
    const t = translator(lang);
    const title = t("flock.arenaTitle", { arena: key });
    return { ...STATIC_CARDS.flock, ref: { kind, key }, lang, title, description: t("cards.flock.description"), kicker: t("cards.flock.kicker"), heading: title, sub: t("cards.flock.description") };
  }
  return bibleCard(lang, kind, key);
}

/** Раздел, чью карточку показываем, когда конкретный контент не нашёлся. */
export const fallbackKind = (kind: string) =>
  kind === "movie" ? "movies" : kind === "flock-arena" ? "flock" : kind.startsWith("person") ? "bible-people" : "bible";

export function cardVersion(card: Card): string {
  return createHash("sha1").update(JSON.stringify([RENDER_VERSION, card])).digest("hex").slice(0, 12);
}

export function cardImagePath(card: Card): string {
  const { kind, key } = card.ref;
  const file = key === undefined ? `/og-static/${card.lang}/${kind}.jpg` : `/og-card/${card.lang}/${kind}/${key}.jpg`;
  return `${file}?v=${cardVersion(card)}`;
}

export const PEOPLE_IDS = PEOPLE.map((p) => p.id);
