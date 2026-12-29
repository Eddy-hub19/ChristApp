/** Структура энциклопедии «Библейские личности». Ссылки и порядок лежат в data.json, тексты - в ru/ua/en.json. */
export type PeopleLang = "ru" | "ua" | "en";
export type Localized = Record<PeopleLang, string>;
export type Testament = "old" | "new";

/** Откуда сведения: текст Писания, историческая наука, церковное предание или богословское толкование. */
export type SourceKind = "scripture" | "history" | "tradition" | "interpretation";

export type Portrait = {
  sky: [string, string];
  skin: string;
  hair: string;
  robe: string;
  trim: string;
  beard: "none" | "short" | "long";
  head: "bare" | "veil" | "shawl" | "crown" | "crownVeil";
  headColor?: string;
  emblem: "stars" | "coat" | "tablets" | "harp" | "fire" | "crown" | "water" | "keys" | "scroll" | "book" | "dawn" | "gift";
};

export type CatalogEntry = {
  /** Стабильный ID: по нему хранится прогресс, менять нельзя. */
  id: string;
  testament: Testament;
  name: Localized;
  tagline: Localized;
  portrait: Portrait;
};

/** Отрывок в виде "GEN 12:1-4" или "GEN 12" (код книги USFM, одна глава). */
export type Ref = string;

export type PersonData = {
  meaning: { refs: Ref[] } | null;
  biography: { id: string; refs: Ref[] }[];
  context: { id: string; kind: SourceKind; refs: Ref[] }[];
  family: { id: string; group: "parents" | "siblings" | "spouses" | "children" | "other"; refs: Ref[] }[];
  timeline: { id: string; key?: boolean; refs: Ref[] }[];
  character: { id: string; kind: SourceKind; refs: Ref[] }[];
  lessons: { id: string; type: "trial" | "mistake" | "lesson"; refs: Ref[] }[];
  /** `id` из каталога, если карточка есть, иначе любой другой стабильный ключ. */
  related: { id: string; refs: Ref[] }[];
  passages: { id: string; ref: Ref }[];
  quiz: { id: string; answer: number; ref: Ref }[];
  /** На будущее: аудиобиография по языкам (пути в public). */
  audio?: Partial<Record<PeopleLang, string>>;
};

type Block = { title: string; text: string };

export type PersonText = {
  /** Значение имени; null, если достоверно неизвестно. */
  meaning: string | null;
  summary: string;
  biography: Record<string, Block>;
  context: Record<string, Block>;
  family: Record<string, { name: string; note: string }>;
  timeline: Record<string, Block & { when?: string }>;
  character: Record<string, Block>;
  lessons: Record<string, Block>;
  related: Record<string, { name: string; note: string }>;
  passages: Record<string, { title: string }>;
  quiz: Record<string, { q: string; options: string[]; explain: string }>;
};

export type Person = { data: PersonData; text: PersonText };
