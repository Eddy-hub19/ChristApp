/**
 * Клиентский реестр сюжетных блоков (зеркало серверного `kingdom.campaign.ts`).
 *
 * Сервер решает, какие блоки доступны комнате, и присылает `CampaignView` (в welcome и в событии `cmp`). Клиент показывает
 * только то, что пришло: будущие острова, маркеры и счётчики не появляются раньше времени. Здесь лежит то, что нужно для показа:
 * большие главы блока и ленивая загрузка его ресурсов.
 *
 * Новый блок = одна запись в `CLIENT_BLOCKS` + модуль с контентом (`load`). Пока блок не пришёл от сервера, его модуль не
 * скачивается и не исполняется (динамический import). Симуляция неактивных территорий на клиенте не запускается: рисуется
 * только сцена открытых блоков.
 */
import { useEffect, useState } from "react";
import { CHAPTERS, type ChapterDef } from "../kingdomMap";
import type { Arc } from "./campaignArcs";
import type { MapNode } from "./campaignConfig";

/** Ресурсы блока, которые подгружаются отдельно: определения глав и места маркеров на карте. */
export interface BlockAssets {
  chapters: readonly ChapterDef[];
  nodes: readonly MapNode[];
}

export interface ClientBlock {
  id: number;
  first: number;
  last: number;
  /** Большие главы блока: `from..to` целиком внутри `first..last`. */
  arcs: readonly Arc[];
  /** Ленивая загрузка ресурсов (динамический import). У блока 1 нет: он в основном бандле. */
  load?: () => Promise<BlockAssets>;
}

/** Что сервер сообщает о кампании комнаты (форма совпадает с `CampaignView` на сервере). */
export interface CampaignView {
  end: number;
  /** Последняя глава, которую показывает карта (все опубликованные на этом сервере). Старый сервер не присылает. */
  top?: number;
  blocks: { id: number; first: number; last: number }[];
  notice: number | null;
}

const BLOCK1_ARCS: readonly Arc[] = [
  { n: 1, from: 1, to: 4, anchor: 1 },
  { n: 2, from: 5, to: 6, anchor: 6 },
  { n: 3, from: 7, to: 10, anchor: 7 },
  { n: 4, from: 11, to: 15, anchor: 15 },
  { n: 5, from: 16, to: 18, anchor: 17 },
  { n: 6, from: 19, to: 21, anchor: 19 },
  { n: 7, from: 22, to: 25, anchor: 25 },
  { n: 8, from: 26, to: 27, anchor: 27 },
  { n: 9, from: 28, to: 28, anchor: 28 },
  { n: 10, from: 29, to: 30, anchor: 30 },
];

/** Следующие блоки дописываются сюда. Нумерация глав сквозная; большие главы нумеруются дальше (11, 12, ...). */
export const CLIENT_BLOCKS: readonly ClientBlock[] = [
  { id: 1, first: 1, last: CHAPTERS.length, arcs: BLOCK1_ARCS },
  // глава 11: «Послание древних» (древний остров, 31-32) и «За горизонтом» (бухта корабелов, корабль, плавание, 33-40); сервер открывает блок только допущенным аккаунтам, пока он не опубликован
  { id: 2, first: 31, last: 40, arcs: [{ n: 11, from: 31, to: 32, anchor: 31 }, { n: 11.1, from: 33, to: 40, anchor: 33, subFrom: 31 }], load: async () => (await import("./block2")).default() },
  // глава 12 «Кораблекрушение»: остров потерпевших
  { id: 3, first: 41, last: 50, arcs: [{ n: 12, from: 41, to: 50, anchor: 41 }], load: async () => (await import("./block3")).default() },
  // глава 13 «Королевство кроликов»: нора Варрен
  { id: 4, first: 51, last: 60, arcs: [{ n: 13, from: 51, to: 60, anchor: 51 }], load: async () => (await import("./block4")).default() },
  // глава 14 «Проклятые болота»
  { id: 5, first: 61, last: 70, arcs: [{ n: 14, from: 61, to: 70, anchor: 61 }], load: async () => (await import("./block5")).default() },
  // глава 15 «Хранитель болот»
  { id: 6, first: 71, last: 80, arcs: [{ n: 15, from: 71, to: 80, anchor: 71 }], load: async () => (await import("./block6")).default() },
  // глава 16 «Затонувший город»
  { id: 7, first: 81, last: 90, arcs: [{ n: 16, from: 81, to: 90, anchor: 81 }], load: async () => (await import("./block7")).default() },
  // глава 17 «Пустыня миражей»
  { id: 8, first: 91, last: 100, arcs: [{ n: 17, from: 91, to: 100, anchor: 91 }], load: async () => (await import("./block8")).default() },
  // глава 18 «Гробница Золотого Руна»
  { id: 9, first: 101, last: 110, arcs: [{ n: 18, from: 101, to: 110, anchor: 101 }], load: async () => (await import("./block9")).default() },
  // глава 19 «Ледяные горы»
  { id: 10, first: 111, last: 120, arcs: [{ n: 19, from: 111, to: 120, anchor: 111 }], load: async () => (await import("./block10")).default() },
  // глава 20 «Вулканическая кузница»
  { id: 11, first: 121, last: 130, arcs: [{ n: 20, from: 121, to: 130, anchor: 121 }], load: async () => (await import("./block11")).default() },
  // глава 21 «Небесный архипелаг»
  { id: 12, first: 131, last: 140, arcs: [{ n: 21, from: 131, to: 140, anchor: 131 }], load: async () => (await import("./block12")).default() },
  // глава 22 «Лес духов»
  { id: 13, first: 141, last: 150, arcs: [{ n: 22, from: 141, to: 150, anchor: 141 }], load: async () => (await import("./block13")).default() },
  // глава 23 «Город часовщиков»
  { id: 14, first: 151, last: 160, arcs: [{ n: 23, from: 151, to: 160, anchor: 151 }], load: async () => (await import("./block14")).default() },
  // глава 24 «Звёздная обсерватория»
  { id: 15, first: 161, last: 170, arcs: [{ n: 24, from: 161, to: 170, anchor: 161 }], load: async () => (await import("./block15")).default() },
  // глава 25 «Крепость Тёмного Короля»
  { id: 16, first: 171, last: 180, arcs: [{ n: 25, from: 171, to: 180, anchor: 171 }], load: async () => (await import("./block16")).default() },
  // глава 26 «Рассвет»
  { id: 17, first: 181, last: 190, arcs: [{ n: 26, from: 181, to: 190, anchor: 181 }], load: async () => (await import("./block17")).default() },
];

/** Конец кампании по умолчанию (старый сервер не присылает `campaign`): только блок 1. */
export const DEFAULT_END = CHAPTERS.length;
export const DEFAULT_VIEW: CampaignView = { end: DEFAULT_END, blocks: [{ id: 1, first: 1, last: DEFAULT_END }], notice: null };

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** Защитный разбор ответа сервера: мусор и неизвестные блоки отбрасываются, пустое - это блок 1. */
export function parseCampaignView(raw: unknown, registry: readonly ClientBlock[] = CLIENT_BLOCKS): CampaignView {
  if (!raw || typeof raw !== "object") return DEFAULT_VIEW;
  const r = raw as { end?: unknown; top?: unknown; blocks?: unknown; notice?: unknown };
  if (!Array.isArray(r.blocks)) return DEFAULT_VIEW;
  // блок показываем, только если клиент его знает (старый клиент не ломается о новый блок сервера)
  const blocks = r.blocks
    .filter((b): b is { id: number; first: number; last: number } => !!b && isInt(b.id) && isInt(b.first) && isInt(b.last))
    .filter((b) => registry.some((c) => c.id === b.id && c.first === b.first && c.last === b.last));
  if (!blocks.length) return DEFAULT_VIEW;
  const end = blocks[blocks.length - 1].last;
  const notice = isInt(r.notice) && blocks.some((b) => b.id === r.notice) ? r.notice : null;
  const top = isInt(r.top) && r.top > end && registry.some((c) => c.last === r.top) ? r.top : undefined;
  return { end, blocks, notice, ...(top ? { top } : {}) };
}

/** Вид кампании по последней доступной главе (карточки лобби, где есть только `end`). Блок входит, если помещается целиком. */
export const viewForEnd = (end: number, registry: readonly ClientBlock[] = CLIENT_BLOCKS): CampaignView => {
  const blocks = registry.filter((b) => b.last <= end).map((b) => ({ id: b.id, first: b.first, last: b.last }));
  return blocks.length ? { end: blocks[blocks.length - 1].last, blocks, notice: null } : DEFAULT_VIEW;
};

/** Блоки реестра, которые сейчас доступны (в порядке реестра). */
export const availableBlocks = (view: CampaignView, registry: readonly ClientBlock[] = CLIENT_BLOCKS): ClientBlock[] =>
  registry.filter((b) => view.blocks.some((v) => v.id === b.id));

/** Большие главы доступных блоков. */
export const arcsOfView = (view: CampaignView, registry: readonly ClientBlock[] = CLIENT_BLOCKS): Arc[] => availableBlocks(view, registry).flatMap((b) => [...b.arcs]);

// ---------------------------------------------------------------------------------------------- ленивая загрузка

/** Загрузчик ресурсов блоков: каждый блок грузится один раз и только по запросу. */
export function createBlockLoader(registry: readonly ClientBlock[] = CLIENT_BLOCKS) {
  const pending = new Map<number, Promise<BlockAssets>>();
  const loaded = new Map<number, BlockAssets>();
  return {
    /** Грузит блок, если у него есть `load` и он ещё не грузился. Блок без `load` (в бандле) - без работы. */
    load(id: number): Promise<BlockAssets> | null {
      const b = registry.find((x) => x.id === id);
      if (!b?.load) return null;
      let p = pending.get(id);
      if (!p) {
        p = b.load().then(
          (a) => {
            loaded.set(id, a);
            return a;
          },
          (e) => {
            pending.delete(id); // можно повторить позже
            throw e;
          },
        );
        pending.set(id, p);
      }
      return p;
    },
    assets: (id: number) => loaded.get(id),
    /** Главу блока из загруженных ресурсов. */
    chapter: (n: number): ChapterDef | undefined => {
      for (const a of loaded.values()) {
        const c = a.chapters.find((x) => x.id === n);
        if (c) return c;
      }
      return undefined;
    },
    node: (chapter: number): MapNode | undefined => {
      for (const a of loaded.values()) {
        const nd = a.nodes.find((x) => x.chapter === chapter);
        if (nd) return nd;
      }
      return undefined;
    },
    /** Для тестов и выгрузки при выходе из игры. */
    clear() {
      pending.clear();
      loaded.clear();
    },
  };
}

export const blockLoader = createBlockLoader();

/** Определение главы: блок 1 - из бандла, остальные - из загруженных ресурсов (undefined, пока не загружены). */
export const chapterDefOf = (n: number): ChapterDef | undefined => CHAPTERS[n - 1] ?? blockLoader.chapter(n);
export const nodeOfChapter = (chapter: number): MapNode | undefined => blockLoader.node(chapter);

/** Подгружает ресурсы доступных блоков (кроме бандла). Возвращает номер версии: растёт, когда подгрузился новый блок. */
export function useBlockAssets(view: CampaignView): number {
  const [version, setVersion] = useState(0);
  const key = view.blocks.map((b) => b.id).join(",");
  useEffect(() => {
    let live = true;
    for (const b of availableBlocks(view)) {
      const p = blockLoader.load(b.id);
      p?.then(
        () => live && setVersion((v) => v + 1),
        () => undefined,
      );
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return version;
}
