/**
 * «Только эмодзи»: текст из 1-5 эмодзи без других символов (пробелы между ними допустимы).
 * Такие сообщения показываются крупнее и без пузыря, как стикеры.
 */
const EMOJI_RE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[\u{1F3FB}-\u{1F3FF}‍️⃣]|[#*0-9]️?⃣)+$/u;
const MAX_EMOJI = 5;

export function emojiOnlyCount(text: string | null | undefined): number {
  const value = (text ?? "").replace(/\s+/g, "");
  if (!value || value.length > 40 || !EMOJI_RE.test(value)) return 0;
  // считаем графемы (эмодзи с модификаторами и ZWJ - один символ)
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new (Intl as unknown as { Segmenter: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter(undefined, { granularity: "grapheme" });
    let n = 0;
    for (const _ of seg.segment(value)) n += 1;
    return n;
  }
  return Array.from(value).length;
}

export function isEmojiOnly(text: string | null | undefined): boolean {
  const n = emojiOnlyCount(text);
  return n >= 1 && n <= MAX_EMOJI;
}
