/**
 * Реестр сюжетных блоков кампании (серверный авторитет).
 *
 * Блок - подряд идущие внутренние главы `first..last`. Первый блок - существующие главы 1-30; следующие блоки добавляются обновлениями
 * игры одной записью в `CAMPAIGN_BLOCKS` (без правок симуляции). Номера глав сквозные и не меняются: «глава N» всегда одна и та же,
 * сохранения хранят только номер текущей главы.
 *
 * Три разных множества (не смешивать):
 * - опубликованное: блок есть в реестре, его контент готов (`contentReady`) и наступила дата (`publishAt`);
 * - доступное игроку (комнате): опубликованный блок, у которого пройден предыдущий блок; плюс блок, в который комната уже зашла
 *   (прогресс не отбираем, даже если блок потом сняли с публикации);
 * - завершённое: главы с номером меньше текущей главы комнаты.
 *
 * Состояние «кампания пройдена» - это текущая глава `доступный_конец + 1`. Когда выходит следующий блок, оно само превращается
 * в первую главу нового блока: старые королевства не сбрасываются, награды за пройденные главы не выдаются повторно.
 */
import { BLOCK2_CHAPTERS } from './kingdom.block2';
import { BLOCK3_CHAPTERS } from './kingdom.block3';
import { BLOCK4_CHAPTERS } from './kingdom.block4';
import { BLOCK5_CHAPTERS } from './kingdom.block5';
import { BLOCK6_CHAPTERS } from './kingdom.block6';
import { BLOCK7_CHAPTERS } from './kingdom.block7';
import { BLOCK8_CHAPTERS } from './kingdom.block8';
import { BLOCK9_CHAPTERS } from './kingdom.block9';
import { BLOCK10_CHAPTERS } from './kingdom.block10';
import { BLOCK11_CHAPTERS } from './kingdom.block11';
import { BLOCK12_CHAPTERS } from './kingdom.block12';
import { BLOCK13_CHAPTERS } from './kingdom.block13';
import { BLOCK14_CHAPTERS } from './kingdom.block14';
import { BLOCK15_CHAPTERS } from './kingdom.block15';
import { BLOCK16_CHAPTERS } from './kingdom.block16';
import { BLOCK17_CHAPTERS } from './kingdom.block17';
import { CHAPTERS, type ChapterDef } from './kingdom.config';

export interface CampaignBlock {
  /** Порядковый номер блока (1..), без пропусков. */
  id: number;
  /** Первая и последняя внутренние главы блока (включительно). */
  first: number;
  last: number;
  /** Определения глав: `chapters[i].id === first + i`. */
  chapters: readonly ChapterDef[];
  /** Контент (механики, острова, тексты) готов и выпущен. Пока false - блок никому не открывается. */
  contentReady: boolean;
  /** Не раньше этого момента (ISO-строка); без неё блок открывается сразу, как только `contentReady`. */
  publishAt?: string;
  /**
   * Закрытое тестирование: контент есть, но не опубликован. Открыт только комнатам, где ВСЕ участники из разрешённого списка
   * (`preview`), независимо от `contentReady` и `publishAt`. Обычные игроки его не видят.
   */
  staged?: boolean;
}

export interface CampaignRegistry {
  readonly blocks: readonly CampaignBlock[];
}

/** Что сервер сообщает клиенту о кампании комнаты. */
export interface CampaignView {
  /** Последняя доступная глава. Глава `end + 1` - «пройдено, ждём обновление». */
  end: number;
  /** Последняя глава, которую показывает карта (все опубликованные здесь, включая ещё не открытые комнатой). */
  top: number;
  /** Доступные блоки по порядку. Будущие блоки здесь не появляются совсем. */
  blocks: { id: number; first: number; last: number }[];
  /** Блок, о котором игроку ещё не сообщали (или null). */
  notice: number | null;
}

/** Проверка реестра: сквозная нумерация, порядок, соответствие глав. Ошибка - при сборке реестра, а не в игре. */
export function createCampaign(blocks: readonly CampaignBlock[]): CampaignRegistry {
  let next = 1;
  blocks.forEach((b, i) => {
    if (b.id !== i + 1) throw new Error(`campaign block #${i + 1} has id ${b.id}`);
    if (b.first !== next) throw new Error(`campaign block ${b.id} must start at chapter ${next}, got ${b.first}`);
    if (b.last < b.first) throw new Error(`campaign block ${b.id} is empty`);
    if (b.chapters.length !== b.last - b.first + 1) throw new Error(`campaign block ${b.id}: chapters count differs from ${b.first}..${b.last}`);
    b.chapters.forEach((c, k) => {
      if (c.id !== b.first + k) throw new Error(`campaign block ${b.id}: chapter id ${c.id} at position ${k}`);
    });
    if (b.publishAt !== undefined && !Number.isFinite(Date.parse(b.publishAt))) throw new Error(`campaign block ${b.id}: bad publishAt`);
    next = b.last + 1;
  });
  return { blocks };
}

/** Блок 1 - все существующие главы. Следующие блоки дописываются сюда (контент и тексты добавляются вместе с блоком). */
export const CAMPAIGN_BLOCKS: readonly CampaignBlock[] = [
  { id: 1, first: 1, last: CHAPTERS.length, chapters: CHAPTERS, contentReady: true },
  // Блок 2 (глава 10 «За горизонтом», главы 31-40): опубликован для всех. Открывается после 30-й главы; старые сохранения 30/30 продолжаются сами.
  { id: 2, first: CHAPTERS.length + 1, last: CHAPTERS.length + BLOCK2_CHAPTERS.length, chapters: BLOCK2_CHAPTERS, contentReady: true },
  // Блок 3 (глава 11 «Кораблекрушение», главы 41-50).
  { id: 3, first: CHAPTERS.length + BLOCK2_CHAPTERS.length + 1, last: CHAPTERS.length + BLOCK2_CHAPTERS.length + BLOCK3_CHAPTERS.length, chapters: BLOCK3_CHAPTERS, contentReady: true },
  // Блок 4 (глава 12 «Королевство кроликов», главы 51-60).
  { id: 4, first: 51, last: 60, chapters: BLOCK4_CHAPTERS, contentReady: true },
  // Блок 5 (глава 13 «Проклятые болота», главы 61-70).
  { id: 5, first: 61, last: 70, chapters: BLOCK5_CHAPTERS, contentReady: true },
  // Блок 6 (глава 14 «Хранитель болот», главы 71-80).
  { id: 6, first: 71, last: 80, chapters: BLOCK6_CHAPTERS, contentReady: true },
  // Блок 7 (глава 15 «Затонувший город», главы 81-90).
  { id: 7, first: 81, last: 90, chapters: BLOCK7_CHAPTERS, contentReady: true },
  // Блок 8 (глава 16 «Пустыня миражей», главы 91-100).
  { id: 8, first: 91, last: 100, chapters: BLOCK8_CHAPTERS, contentReady: true },
  // Блок 9 (глава 17 «Гробница Золотого Руна», главы 101-110).
  { id: 9, first: 101, last: 110, chapters: BLOCK9_CHAPTERS, contentReady: true },
  // Блок 10 (глава 18 «Ледяные горы», главы 111-120).
  { id: 10, first: 111, last: 120, chapters: BLOCK10_CHAPTERS, contentReady: true },
  // Блок 11 (глава 19 «Вулканическая кузница», главы 121-130).
  { id: 11, first: 121, last: 130, chapters: BLOCK11_CHAPTERS, contentReady: true },
  // Блок 12 (глава 20 «Небесный архипелаг», главы 131-140).
  { id: 12, first: 131, last: 140, chapters: BLOCK12_CHAPTERS, contentReady: true },
  // Блок 13 (глава 21 «Лес духов», главы 141-150).
  { id: 13, first: 141, last: 150, chapters: BLOCK13_CHAPTERS, contentReady: true },
  // Блок 14 (глава 22 «Город часовщиков», главы 151-160).
  { id: 14, first: 151, last: 160, chapters: BLOCK14_CHAPTERS, contentReady: true },
  // Блок 15 (глава 23 «Звёздная обсерватория», главы 161-170).
  { id: 15, first: 161, last: 170, chapters: BLOCK15_CHAPTERS, contentReady: true },
  // Блок 16 (глава 24 «Крепость Тёмного Короля», главы 171-180).
  { id: 16, first: 171, last: 180, chapters: BLOCK16_CHAPTERS, contentReady: true },
  // Блок 17 (глава 25 «Рассвет», главы 181-190).
  { id: 17, first: 181, last: 190, chapters: BLOCK17_CHAPTERS, contentReady: true },
];
/** Большие главы внутри блока 1 (`[первая, последняя]` подглава). В следующих блоках большая глава - весь блок. */
const BLOCK1_BIG: readonly (readonly [number, number])[] = [
  [1, 4], [5, 6], [7, 10], [11, 15], [16, 18], [19, 21], [22, 25], [26, 27], [28, 28], [29, 30],
];

/** Большая глава, в которой лежит подглава: в её пределах работает «начать большую главу заново». */
export function bigRangeOf(reg: CampaignRegistry, chapter: number): { first: number; last: number } | undefined {
  const b = blockOf(reg, chapter);
  if (!b) return undefined;
  if (b.id === 1) {
    const big = BLOCK1_BIG.find(([from, to]) => chapter >= from && chapter <= to);
    if (big) return { first: big[0], last: big[1] };
  }
  return { first: b.first, last: b.last };
}

/**
 * Подглавы, получившие денежную награду позже своего выхода, по номеру ревизии наград. Кто прошёл такую подглаву раньше,
 * задним числом ничего не получает (доплата старым игрокам не согласована).
 */
export const LATE_REWARDS: Readonly<Record<number, readonly number[]>> = { 1: [4, 10, 18, 21, 28, 36, 50] };
export const REWARD_REVISION = 1;

/** Подглавы из `done`, за которые не платим: сохранение ревизии `rev` прошло их, когда награды ещё не было. */
export const noBackpayOf = (done: readonly number[], rev: number): number[] =>
  Object.entries(LATE_REWARDS).flatMap(([r, list]) => (Number(r) > rev ? list.filter((ch) => done.includes(ch)) : []));

/**
 * Единственный конфиг доступности кампании. На production открыты только большие главы 1-13 (блоки 1-4, внутренние главы 1-60):
 * главы 14-26 не видит никто, включая тестировщиков и закрытое тестирование. Локально открыто всё реализованное.
 * `KINGDOM_CAMPAIGN=all` открывает всё там, где локальный стенд запущен с `NODE_ENV=production` (docker-compose.dev.yml).
 */
export const PRODUCTION_LAST_BLOCK = 4;

export function campaignBlocksFor(env: Record<string, string | undefined> = process.env): readonly CampaignBlock[] {
  const limited = env.NODE_ENV === 'production' && env.KINGDOM_CAMPAIGN !== 'all';
  return limited ? CAMPAIGN_BLOCKS.slice(0, PRODUCTION_LAST_BLOCK) : CAMPAIGN_BLOCKS;
}

export const PRODUCTION_CAMPAIGN: CampaignRegistry = createCampaign(campaignBlocksFor());

export const campaignTotal = (reg: CampaignRegistry) => (reg.blocks.length ? reg.blocks[reg.blocks.length - 1].last : 0);

export function isPublished(b: CampaignBlock, nowMs: number, preview = false): boolean {
  if (b.staged === true && preview) return true;
  return b.contentReady && (b.publishAt === undefined || nowMs >= Date.parse(b.publishAt));
}

/**
 * Последняя доступная глава для комнаты.
 * `chapter` - текущая глава (для «предыдущий блок пройден»), `reached` - наибольшая глава, в которую комната реально заходила.
 */
export function availableEnd(reg: CampaignRegistry, chapter: number, reached: number, nowMs: number, preview = false): number {
  let end = 0;
  for (let i = 0; i < reg.blocks.length; i++) {
    const b = reg.blocks[i];
    const prev = reg.blocks[i - 1];
    const open = i === 0 || (isPublished(b, nowMs, preview) && chapter > prev.last) || reached >= b.first;
    if (!open) break;
    end = b.last;
  }
  return end;
}

/** Определение главы по сквозному номеру (в любом блоке) или undefined. Без перебора блоков: бинарный поиск, годится для 100+ глав. */
export function chapterDefOf(reg: CampaignRegistry, n: number): ChapterDef | undefined {
  let lo = 0;
  let hi = reg.blocks.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const b = reg.blocks[mid];
    if (n < b.first) hi = mid - 1;
    else if (n > b.last) lo = mid + 1;
    else return b.chapters[n - b.first];
  }
  return undefined;
}

/** Блок, которому принадлежит глава (или undefined). */
export const blockOf = (reg: CampaignRegistry, chapter: number): CampaignBlock | undefined => reg.blocks.find((b) => chapter >= b.first && chapter <= b.last);

/** Заходила ли комната в контент, который ещё не опубликован для всех (закрытое тестирование). */
export function reachedUnpublished(reg: CampaignRegistry, reached: number, nowMs: number): boolean {
  return reg.blocks.some((b) => reached >= b.first && !isPublished(b, nowMs, false));
}

/** Последняя опубликованная глава подряд идущих блоков: до неё карта показывает и будущие главы. */
export function publishedEnd(reg: CampaignRegistry, nowMs: number, preview = false): number {
  let top = 0;
  for (const b of reg.blocks) {
    if (b.id > 1 && !isPublished(b, nowMs, preview)) break;
    top = b.last;
  }
  return top;
}

export function campaignView(reg: CampaignRegistry, end: number, seen: number, top = end): CampaignView {
  const blocks = reg.blocks.filter((b) => b.last <= end).map((b) => ({ id: b.id, first: b.first, last: b.last }));
  // сообщаем только о новом блоке (не о первом): самый ранний ещё не показанный
  const notice = blocks.find((b) => b.id > 1 && b.id > seen)?.id ?? null;
  return { end, top: Math.max(end, top), blocks, notice };
}

/** Последняя доступная глава для сохранённого королевства (список, карточки): та же логика, что при загрузке комнаты. */
export function endForSaved(reg: CampaignRegistry, chapter: number, nowMs: number, preview = false): number {
  const ch = Math.max(1, chapter | 0);
  const base = availableEnd(reg, ch, 0, nowMs, preview);
  const reached = ch > base + 1 ? ch : Math.min(ch, base);
  return availableEnd(reg, ch, reached, nowMs, preview);
}
