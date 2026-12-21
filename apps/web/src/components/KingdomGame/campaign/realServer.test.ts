import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "../kingdomWorld";
import { createMapWorld, siteLevels, snapshotOfWorld, type CampaignSnapshot } from "./campaignData";

/**
 * Проверка на настоящих данных сервера. Фикстуры пишет backend-тест kingdom.map.socket.spec.ts (два реальных socket.io-клиента к
 * настоящему шлюзу): KINGDOM_MAP_FIXTURES=<папка> запускает его, затем тот же путь указывается здесь. Без папки тест пропускается.
 */
const dir = process.env.KINGDOM_MAP_FIXTURES;
const ready = !!dir && existsSync(`${dir}/welcome.json`) && existsSync(`${dir}/list.json`);

describe.skipIf(!ready)("настоящий сервер", () => {
  const welcome = () => JSON.parse(readFileSync(`${dir}/welcome.json`, "utf8")) as WelcomeMsg;
  const list = () => JSON.parse(readFileSync(`${dir}/list.json`, "utf8")) as { rooms: { chapter: number; map: CampaignSnapshot }[] };

  it("игровой мир из настоящего приветствия даёт сводку, совпадающую с сохранением на сервере", () => {
    const w = new KingdomWorld(welcome(), 0);
    const snap = snapshotOfWorld(w);
    expect(snap.seed).toBe(list().rooms[0].map.seed);
  });

  it("карта по сводке из /kingdom/list: настоящие здания и уровни, мир собирается", () => {
    const room = list().rooms[0];
    const levels = siteLevels({ cur: room.chapter, snapshot: room.map });
    for (const [id, level] of room.map.sites ?? []) expect(levels[id]).toBeGreaterThanOrEqual(level);
    const world = createMapWorld({ cur: room.chapter, seed: room.map.seed!, snapshot: room.map });
    expect(world.sites[0].built).toBe(true);
    expect(world.sites[0].level).toBe(2);
  });
});
