import { createHash } from "node:crypto";
import { createTranslator } from "next-intl";
import { PEOPLE, personById } from "@/content/biblePeople/catalog";
import { getBackendInternalHttpBase } from "@/lib/apiBase";
import { loadPerson } from "@/content/biblePeople/load";
import { bookDisplayName, canonicalChapterCount } from "@/lib/bibleBooks";
import { defaultTranslationForLang, isAllowedTranslation } from "@/lib/bibleTranslations";
import { fetchBibleUpstream } from "@/lib/bibleUpstream";
import { getMovieDetails } from "@/lib/server/tmdb";
import { tmdbLanguage } from "@/lib/tmdb/locale";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import { isDynamicKind, isStaticKind, RENDER_VERSION, STATIC_CARDS, type CardStyle, type ShareRef, type StaticKind } from "./registry";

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
  /** Своя картинка фоном вместо `art` (обложка канала); не загрузилась - остаётся `art`. */
  artUrl?: string;
  /** Крупная цитата (стих). */
  quote?: string;
  /** Картинка справа: файл из public/og или внешний постер. */
  side?: { file: string; shape: "portrait" } | { url: string; shape: "poster" };
  /** Источник не ответил: своей картинки нет, берётся постоянная карточка раздела (по непроверенному адресу ничего не рисуем). */
  imageOf?: StaticKind;
};

/** Сколько metadata ждёт внешний источник. Запрос не обрывается и наполняет кеш для следующего обращения. */
export const METADATA_BUDGET_MS = 1200;
/** Отрывок длиннее в карточку всё равно не помещается, а число возможных адресов без ограничения растёт квадратично. */
const MAX_PASSAGE = 30;
const MAX_ARENA = 999;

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

/** Кеш с объединением одинаковых запросов: удачный ответ живёт час, неудачный - 30 секунд. */
function keeper<T>(max: number) {
  const store = new Map<string, { until: number; value: Promise<T | null> }>();
  return (key: string, load: () => Promise<T | null>): Promise<T | null> => {
    const hit = store.get(key);
    if (hit && hit.until > Date.now()) return hit.value;
    const entry: { until: number; value: Promise<T | null> } = { until: Infinity, value: Promise.resolve(null) };
    entry.value = (async () => {
      const value = await load().catch(() => null);
      entry.until = Date.now() + (value === null ? 30_000 : 60 * 60_000);
      return value;
    })();
    store.delete(key);
    if (store.size >= max) store.delete(store.keys().next().value as string);
    store.set(key, entry);
    return entry.value;
  };
}

async function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

type Verse = { verse: number; text: string };
const chapters = keeper<Verse[]>(300);
const movies = keeper<Awaited<ReturnType<typeof getMovieDetails>>>(200);

function chapterText(translation: string, book: string, chapter: number, budgetMs: number): Promise<Verse[] | null> {
  const path = `/bible/get-text/${translation}/${book}/${chapter}`;
  return within(
    chapters(path, async () => {
      const res = await fetchBibleUpstream(path);
      if (res.status !== 200 || !Array.isArray(res.data) || !res.data.length) return null;
      return (res.data as Verse[]).map((v) => ({ verse: Number(v.verse), text: plainVerse(String(v.text ?? "")) }));
    }),
    budgetMs,
  );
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
  if ((from ?? 0) > 176) return null;
  const wanted = m[4] ? Number(m[4]) : undefined;
  const to = wanted !== undefined && from !== undefined && wanted > from ? Math.min(wanted, from + MAX_PASSAGE - 1, 176) : undefined;
  return { book: m[1], chapter, from, to };
}

type BibleKind = "book" | "chapter" | "verse" | "random";

/**
 * Ключ: `<адрес>` или `<адрес>_<ПЕРЕВОД>`, перевод - только из разрешённого списка и не основной для языка.
 * `card.ref.key` - канонический ключ: разные записи одного отрывка не дают разных картинок.
 */
async function bibleCard(lang: ShareLang, kind: BibleKind, key: string, budgetMs: number): Promise<Card | null> {
  const [address_, tr, extra] = key.split("_");
  const p = parseBibleKey(address_);
  if (!p || extra !== undefined || (tr !== undefined && !isAllowedTranslation(tr))) return null;
  const translation = tr ?? defaultTranslationForLang(lang);
  const suffix = translation === defaultTranslationForLang(lang) ? "" : `_${translation}`;
  const t = translator(lang);
  const name = bookDisplayName(p.book, lang);
  const card = (core: string) => ({ ...BIBLE_STYLE, ref: { kind, key: core } as ShareRef, lang, kicker: t("bible.kicker") });

  if (kind === "book") {
    if (p.chapter !== undefined) return null;
    const description = t("bible.bookDescription", { book: name, count: canonicalChapterCount(p.book)! });
    return { ...card(p.book), art: "bible", layout: "band", bg: "#0b1c10", title: name, description, heading: name, sub: description };
  }

  if (p.chapter === undefined || (kind === "verse") !== (p.from !== undefined)) return null;
  const verses = await chapterText(translation, p.book, p.chapter, budgetMs);

  if (kind === "verse") {
    const picked = verses?.filter((v) => v.verse >= p.from! && v.verse <= (p.to ?? p.from!)) ?? [];
    // Глава получена, а такого стиха в ней нет - не выдаём адрес за существующий.
    if (verses && !picked.length) return null;
    const last = picked.length ? picked[picked.length - 1].verse : p.to;
    const range = last && last > p.from! ? `-${last}` : "";
    const address = `${name} ${p.chapter}:${p.from}${range}`;
    const text = picked.map((v) => v.text).join(" ");
    return {
      ...card(`${p.book}-${p.chapter}-${p.from}${range}${suffix}`),
      title: address,
      description: text ? clip(text, 200) : t("bible.verseDescription", { address }),
      heading: address,
      quote: text ? clip(text, 320) : undefined,
      imageOf: verses ? undefined : "bible",
    };
  }

  const address = `${name} ${p.chapter}`;
  const opening = verses?.[0]?.text ?? "";
  const random = kind === "random";
  return {
    ...card(`${p.book}-${p.chapter}${suffix}`),
    title: random ? t("bible.randomTitle", { address }) : address,
    description: opening ? clip(opening, 200) : t("bible.chapterDescription", { address }),
    kicker: random ? t("cards.bible-random.kicker") : t("bible.kicker"),
    heading: address,
    quote: opening ? clip(opening, 220) : undefined,
    imageOf: verses ? undefined : random ? "bible-random" : "bible",
  };
}

async function personCard(lang: ShareLang, kind: "person" | "person-result", key: string): Promise<Card | null> {
  const cut = kind === "person-result" ? key.lastIndexOf("-") : key.length;
  const id = key.slice(0, cut);
  const entry = personById(id);
  if (!entry || (kind === "person" && key !== id)) return null;
  const t = translator(lang);
  const name = entry.name[lang];
  const base = {
    art: "bible",
    layout: "band" as const,
    bg: "#0b1c10",
    accent: "#f0c66a",
    ref: { kind, key: id } as ShareRef,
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
    ref: { kind, key: `${id}-${score}` },
    title: `${result}: ${name}`,
    description: t("people.resultDescription"),
    kicker: t("people.quizKicker"),
    heading: result,
    sub: name,
  };
}

async function movieCard(lang: ShareLang, key: string, budgetMs: number): Promise<Card | null> {
  if (!/^[1-9]\d{0,8}$/.test(key)) return null;
  const t = translator(lang);
  const language = tmdbLanguage(lang);
  const movie = await within(movies(`${key}:${language}`, () => getMovieDetails(Number(key), language)), budgetMs);
  if (movie) {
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
  }
  return null;
}

type PublicChannel = { username: string; title: string; description: string; coverUrl: string | null };

/** Обложка с Cloudinary в размере карточки и в JPEG (webp и heic рисовальщик не читает). */
const cardCover = (url: string) =>
  url.startsWith("https://res.cloudinary.com/") ? url.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_80/") : undefined;

/**
 * Карточка открытого канала. Закрытый канал сервер не отдаёт, и вместо него показывается общая карточка.
 * Ответ не кешируем: канал, ставший приватным, перестаёт раскрываться сразу.
 */
async function channelCard(lang: ShareLang, key: string, budgetMs: number): Promise<Card | null> {
  if (!/^[a-z][a-z0-9_]{3,31}$/.test(key)) return null;
  const channel = await within(
    fetch(`${getBackendInternalHttpBase()}/channels/public/${key}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<PublicChannel>) : null))
      .catch(() => null),
    budgetMs,
  );
  if (!channel) return null;
  const t = translator(lang);
  const description = channel.description ? clip(channel.description, 200) : t("channel.fallback", { title: channel.title });
  const artUrl = channel.coverUrl ? cardCover(channel.coverUrl) : undefined;
  return {
    art: "chat",
    layout: artUrl ? "cover" : "band",
    bg: "#0b1736",
    accent: "#8fd0ff",
    ref: { kind: "channel", key },
    lang,
    title: channel.title,
    description,
    kicker: t("channel.kicker"),
    heading: clip(channel.title, 60),
    sub: description,
    artUrl,
  };
}

/** `null` - такого контента нет (или источник недоступен): страница покажет карточку раздела, картинка ответит 404. */
export async function resolveCard(lang: ShareLang, ref: { kind: string; key?: string }, budgetMs = METADATA_BUDGET_MS): Promise<Card | null> {
  const { kind, key } = ref;
  if (isStaticKind(kind)) return key === undefined ? staticCard(lang, kind) : null;
  if (!isDynamicKind(kind) || !key) return null;
  if (kind === "person" || kind === "person-result") return personCard(lang, kind, key);
  if (kind === "movie") return movieCard(lang, key, budgetMs);
  if (kind === "channel") return channelCard(lang, key, budgetMs);
  if (kind === "flock-arena") {
    if (!/^[1-9]\d{0,2}$/.test(key) || Number(key) > MAX_ARENA) return null;
    const t = translator(lang);
    const title = t("flock.arenaTitle", { arena: key });
    return { ...STATIC_CARDS.flock, ref: { kind, key }, lang, title, description: t("cards.flock.description"), kicker: t("cards.flock.kicker"), heading: title, sub: t("cards.flock.description") };
  }
  return bibleCard(lang, kind, key, budgetMs);
}

/** Раздел, чью карточку показываем, когда конкретный контент не нашёлся. */
export const fallbackKind = (kind: string) =>
  kind === "movie" ? "movies" : kind === "channel" ? "chat" : kind === "flock-arena" ? "flock" : kind.startsWith("person") ? "bible-people" : "bible";

export function cardVersion(card: Card): string {
  return createHash("sha1").update(JSON.stringify([RENDER_VERSION, card])).digest("hex").slice(0, 12);
}

export function cardImagePath(card: Card): string {
  if (card.imageOf) return cardImagePath(staticCard(card.lang, card.imageOf));
  const { kind, key } = card.ref;
  const file = key === undefined ? `/og-static/${card.lang}/${kind}.jpg` : `/og-card/${card.lang}/${kind}/${key}.jpg`;
  return `${file}?v=${cardVersion(card)}`;
}

export const PEOPLE_IDS = PEOPLE.map((p) => p.id);
