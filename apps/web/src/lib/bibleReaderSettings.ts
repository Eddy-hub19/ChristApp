/** Настройки чтения Библии (размер шрифта, интервал, гарнитура) - хранятся локально на устройстве. */
export const BIBLE_READER_SETTINGS_KEY = "bibleReaderSettingsV1";

export type BibleFontFamily = "serif" | "sans";

export type BibleReaderSettings = {
  /** px, 15…26 */
  fontSize: number;
  /** 1.4…2.0 */
  lineHeight: number;
  fontFamily: BibleFontFamily;
};

export const BIBLE_FONT_MIN = 15;
export const BIBLE_FONT_MAX = 26;
export const BIBLE_LINE_HEIGHTS = [1.45, 1.65, 1.9] as const;

export const DEFAULT_BIBLE_READER_SETTINGS: BibleReaderSettings = {
  fontSize: 18,
  lineHeight: 1.65,
  fontFamily: "serif",
};

export function readBibleReaderSettings(): BibleReaderSettings {
  if (typeof window === "undefined") return DEFAULT_BIBLE_READER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(BIBLE_READER_SETTINGS_KEY);
    if (!raw) return DEFAULT_BIBLE_READER_SETTINGS;
    const p = JSON.parse(raw) as Partial<BibleReaderSettings>;
    const size = Number(p.fontSize);
    const lh = Number(p.lineHeight);
    return {
      fontSize:
        Number.isFinite(size) && size >= BIBLE_FONT_MIN && size <= BIBLE_FONT_MAX
          ? size
          : DEFAULT_BIBLE_READER_SETTINGS.fontSize,
      lineHeight: (BIBLE_LINE_HEIGHTS as readonly number[]).includes(lh)
        ? lh
        : DEFAULT_BIBLE_READER_SETTINGS.lineHeight,
      fontFamily: p.fontFamily === "sans" ? "sans" : "serif",
    };
  } catch {
    return DEFAULT_BIBLE_READER_SETTINGS;
  }
}

export function saveBibleReaderSettings(s: BibleReaderSettings): void {
  try {
    window.localStorage.setItem(BIBLE_READER_SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* localStorage недоступен - настройки живут до перезагрузки */
  }
}
