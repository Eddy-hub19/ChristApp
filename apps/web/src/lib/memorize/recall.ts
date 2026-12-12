/** Сравнение ответа «по памяти» с текстом стиха: терпимо к регистру, знакам препинания, пробелам, ё/е, дефисам и кавычкам. */

const DASHES = /[-‐‑‒–—―−]/g;

/** Слова для сравнения: нижний регистр, ё→е, дефисы как пробелы, без знаков препинания, кавычек и апострофов. */
export function normalizeWords(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(DASHES, " ")
    .replace(/['`’ʼ‘]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();
  return cleaned ? cleaned.split(/\s+/u) : [];
}

/** Слова для показа (как в тексте, по пробелам). */
export function displayWords(text: string): string[] {
  const t = text.trim();
  return t ? t.split(/\s+/u) : [];
}

export type RecallVerdict = "correct" | "near" | "wrong";
export type RecallWord = { word: string; ok: boolean };
export type RecallResult = { accuracy: number; verdict: RecallVerdict; words: RecallWord[]; exact: boolean };

/** Длина наибольшей общей подпоследовательности + какие слова эталона совпали. */
function lcsMatches(a: string[], b: string[]): boolean[] {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const hit = new Array<boolean>(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      hit[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return hit;
}

export function compareRecall(expected: string, typed: string, thresholds: { accuracy: number; near: number }): RecallResult {
  const shown = displayWords(expected);
  // каждое слово показа может дать 0..n слов сравнения (из-за дефисов): помним, какому слову показа они принадлежат
  const flat: string[] = [];
  const owner: number[] = [];
  shown.forEach((w, idx) => {
    for (const nw of normalizeWords(w)) {
      flat.push(nw);
      owner.push(idx);
    }
  });
  const got = normalizeWords(typed);
  const hit = lcsMatches(flat, got);
  const matched = hit.filter(Boolean).length;
  const denom = Math.max(flat.length, got.length);
  const accuracy = denom === 0 ? 0 : matched / denom;
  const okByWord = shown.map(() => true);
  const hasWords = shown.map(() => false);
  flat.forEach((_, k) => {
    hasWords[owner[k]] = true;
    if (!hit[k]) okByWord[owner[k]] = false;
  });
  const words = shown.map((word, idx) => ({ word, ok: hasWords[idx] ? okByWord[idx] : true }));
  const exact = flat.length > 0 && matched === flat.length && got.length === flat.length;
  const verdict: RecallVerdict = accuracy >= thresholds.accuracy ? "correct" : accuracy >= thresholds.near ? "near" : "wrong";
  return { accuracy, verdict, words, exact };
}
