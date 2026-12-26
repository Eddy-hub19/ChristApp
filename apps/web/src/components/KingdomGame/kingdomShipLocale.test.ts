import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";

const LOCALES = { ru, ua, en } as const;
const ship = (m: unknown) => (m as { kingdom: { ship: Record<string, unknown> } }).kingdom.ship;

function flat(o: Record<string, unknown>, p = ""): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string") r[p + k] = v;
    else if (v && typeof v === "object") Object.assign(r, flat(v as Record<string, unknown>, `${p}${k}.`));
  }
  return r;
}

const holders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

/** Коды отказа сервера (UseResult), которые игрок может увидеть при действиях с кораблём. */
const ERR_CODES = ["far", "busy", "anchor", "ramp", "speed", "angle", "bad", "none", "locked", "blocked"];

describe("локализация корабля (ship.*): RU / UA / EN", () => {
  const en0 = flat(ship(en));

  it("во всех языках одинаковый набор ключей, строки не пустые", () => {
    for (const [name, m] of Object.entries(LOCALES)) {
      const f = flat(ship(m));
      expect(Object.keys(f).sort(), name).toEqual(Object.keys(en0).sort());
      for (const [k, v] of Object.entries(f)) expect(v.trim().length, `${name}:${k}`).toBeGreaterThan(0);
    }
  });

  it("подстановки ({name}) совпадают во всех языках", () => {
    for (const [name, m] of Object.entries(LOCALES)) {
      const f = flat(ship(m));
      for (const k of Object.keys(en0)) expect(holders(f[k]), `${name}:${k}`).toEqual(holders(en0[k]));
    }
  });

  it("переводы действительно переведены: ни одна строка RU и UA не равна английской", () => {
    for (const m of [ru, ua]) {
      const f = flat(ship(m));
      for (const k of Object.keys(en0)) expect(f[k], k).not.toBe(en0[k]);
    }
  });

  it("каждый код отказа сервера и каждый ключ, который запрашивают панель штурвала и игра, есть в переводе", () => {
    const code = src("./KingdomHelmBar.tsx") + src("./KingdomGame.tsx");
    const used = new Set<string>();
    for (const m of code.matchAll(/\bt\(\s*"(ship\.[A-Za-z.]+)"/g)) used.add(m[1].slice(5));
    for (const m of code.matchAll(/"(ship\.(?:anchorUp|anchorDown|sailUp|sailDown|gwUp|gwDown))"/g)) used.add(m[1].slice(5));
    for (const c of ERR_CODES) used.add(`err.${c}`);
    expect(used.size).toBeGreaterThan(12);
    for (const [name, m] of Object.entries(LOCALES)) {
      const f = flat(ship(m));
      for (const k of used) expect(f[k], `${name}:ship.${k}`).toBeTruthy();
    }
  });

  it("коды отказа корабля существуют в серверном UseResult (перевод не отстаёт от протокола)", () => {
    const server = readFileSync(new URL("../../../../backend/src/kingdom/kingdom.room.ts", import.meta.url), "utf8");
    const m = server.match(/export type UseResult\s*=([^;]+);/);
    expect(m).toBeTruthy();
    const codes = new Set([...m![1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
    for (const c of ERR_CODES) expect(codes.has(c), c).toBe(true);
  });
});
