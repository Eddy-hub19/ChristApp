/** Длинную реплику показываем частями, а смену части привязываем к паузам в записи. */

/** Сколько знаков субтитра помещается за раз, чтобы он не закрывал сцену на телефоне. */
export const PART_CHARS = 90;

export function splitCaption(text: string): string[] {
  const parts: string[] = [];
  for (const sentence of text.match(/[^.!?…]+[.!?…]+\s*|[^.!?…]+$/g) ?? [text]) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + sentence.length <= PART_CHARS) parts[parts.length - 1] = last + sentence;
    else parts.push(sentence);
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * Доли реплики (0..1), с которых начинается каждая часть, кроме первой. `lips` - огибающая записи:
 * берём паузу, ближайшую к месту части по числу знаков; нет паузы рядом - остаётся это место.
 */
export function partStarts(parts: readonly string[], lips: string): number[] {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const ends = [...lips.matchAll(/0{3,}(?=[1-9])/g)].map((m) => (m.index + m[0].length) / lips.length);
  let before = 0;
  return parts.slice(0, -1).map((part) => {
    before += part.length;
    const guess = before / total;
    const near = ends.filter((e) => Math.abs(e - guess) < 0.1).sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess))[0];
    return near ?? guess;
  });
}
