import { describe, expect, it, vi } from "vitest";
import { CHAPTERS } from "../kingdomMap";
import { arcsDone, arcsTotal, subsDone, subsTotal, visibleArcs } from "./campaignArcs";
import { CLIENT_BLOCKS, DEFAULT_VIEW, arcsOfView, availableBlocks, createBlockLoader, parseCampaignView, viewForEnd, type BlockAssets, type ClientBlock } from "./campaignBlocks";
import { campaignFinished, nodeState, normChapter } from "./campaignProgress";

// Фикстуры будущих блоков живут только в тестах: в боевой реестр фиктивные главы не попадают.
const chapter = (id: number) => ({ id, rubies: 5, goals: [{ kind: "gather", res: "w", need: 1 }] }) as unknown as BlockAssets["chapters"][number];
const assets = (first: number, n: number): BlockAssets => ({ chapters: Array.from({ length: n }, (_, i) => chapter(first + i)), nodes: [] });
const futureBlock = (id: number, first: number, n: number, load: () => Promise<BlockAssets>): ClientBlock => ({
  id,
  first,
  last: first + n - 1,
  arcs: [{ n: 10, from: first, to: first + n - 1, anchor: first }],
  load,
});
const fixtureRegistry = (load: () => Promise<BlockAssets>) => [CLIENT_BLOCKS[0], futureBlock(2, 31, 4, load)];

describe("реестр клиентских блоков", () => {
  it("боевой реестр: блок 1 (главы 1-30) в бандле и ленивый блок 2; 9 больших глав блока 1 подряд без дыр", () => {
    expect(CLIENT_BLOCKS).toHaveLength(2);
    expect(CLIENT_BLOCKS[1]).toMatchObject({ id: 2, first: 31 });
    expect(CLIENT_BLOCKS[1].load).toBeTypeOf("function");
    expect(CLIENT_BLOCKS[0]).toMatchObject({ id: 1, first: 1, last: CHAPTERS.length });
    expect(CLIENT_BLOCKS[0].load).toBeUndefined(); // блок 1 в основном бандле
    expect(visibleArcs(30)).toHaveLength(9);
  });

  it("старый сервер без `campaign`, мусор и неизвестные блоки: показываем только блок 1", () => {
    expect(parseCampaignView(undefined)).toEqual(DEFAULT_VIEW);
    expect(parseCampaignView({ blocks: "x" })).toEqual(DEFAULT_VIEW);
    expect(parseCampaignView({ end: 99, blocks: [{ id: 7, first: 1, last: 99 }], notice: 7 })).toEqual(DEFAULT_VIEW);
  });

  it("сервер открыл блок 2: клиент, который его знает, показывает его, не знающий - нет", () => {
    const raw = { end: 34, blocks: [{ id: 1, first: 1, last: 30 }, { id: 2, first: 31, last: 34 }], notice: 2 };
    const reg = fixtureRegistry(async () => assets(31, 4));
    expect(parseCampaignView(raw, reg)).toEqual(raw);
    expect(parseCampaignView({ ...raw, end: 44, blocks: [raw.blocks[0], { id: 2, first: 31, last: 44 }] })).toEqual(DEFAULT_VIEW); // клиент не знает блок с другими границами
  });

  it("будущие большие главы не видны, пока блок не открыт", () => {
    const reg = fixtureRegistry(async () => assets(31, 4));
    expect(arcsOfView(DEFAULT_VIEW, reg).map((a) => a.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const open = parseCampaignView({ end: 34, blocks: [{ id: 1, first: 1, last: 30 }, { id: 2, first: 31, last: 34 }], notice: null }, reg);
    expect(arcsOfView(open, reg).map((a) => a.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(availableBlocks(DEFAULT_VIEW, reg).map((b) => b.id)).toEqual([1]);
    expect(viewForEnd(30, reg).blocks).toHaveLength(1);
    expect(viewForEnd(34, reg).end).toBe(34);
    expect(viewForEnd(33, reg).end).toBe(30); // блок целиком или никак
  });
});

describe("счётчики считаются по доступному контенту", () => {
  it("конец 30 - как раньше", () => {
    expect([subsDone(16), subsTotal(), arcsDone(16), arcsTotal()]).toEqual([15, 30, 4, 9]);
    expect([subsDone(31), subsTotal(), arcsDone(31), arcsTotal()]).toEqual([30, 30, 9, 9]);
  });

  it("конец 40: номер главы не обрезается по 31, «пройдено» наступает после 40", () => {
    expect(normChapter(35, 40)).toBe(35);
    expect(normChapter(99, 40)).toBe(41);
    expect(subsTotal(40)).toBe(40);
    expect(subsDone(35, 40)).toBe(34);
    expect(nodeState(33, 35, 40)).toBe("done");
    expect(nodeState(35, 35, 40)).toBe("current");
    expect(nodeState(36, 35, 40)).toBe("locked");
    expect(campaignFinished(40, 40)).toBe(false);
    expect(campaignFinished(41, 40)).toBe(true);
  });

  it("глава 31 при конце 30 - кампания пройдена, при конце 40 - первая глава нового блока", () => {
    expect(campaignFinished(31)).toBe(true);
    expect(campaignFinished(31, 40)).toBe(false);
  });
});

describe("ленивая загрузка ресурсов блоков", () => {
  it("недоступный блок не загружается; доступный - один раз; ресурсы находятся по номеру главы", async () => {
    const load = vi.fn(async () => assets(31, 4));
    const loader = createBlockLoader(fixtureRegistry(load));
    expect(load).not.toHaveBeenCalled();
    expect(loader.chapter(32)).toBeUndefined();
    expect(loader.load(1)).toBeNull(); // блок 1 - из бандла
    await Promise.all([loader.load(2), loader.load(2)]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(loader.chapter(32)?.id).toBe(32);
    expect(loader.chapter(35)).toBeUndefined();
  });

  it("сбой загрузки можно повторить", async () => {
    let n = 0;
    const loader = createBlockLoader(fixtureRegistry(async () => (++n === 1 ? Promise.reject(new Error("offline")) : assets(31, 4))));
    await expect(loader.load(2)).rejects.toThrow("offline");
    await expect(loader.load(2)).resolves.toBeDefined();
    expect(n).toBe(2);
  });
});
