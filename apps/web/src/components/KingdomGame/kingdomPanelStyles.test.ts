import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = __dirname;
const sheets = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(".scss"));

/** Селекторы правил, в теле которых прямо стоит `needle`. */
function ownersOf(css: string, needle: string): string[] {
  const open: string[] = [];
  const out: string[] = [];
  for (const line of css.split("\n").map((l) => l.trim())) {
    if (line.endsWith("{")) open.push(line.slice(0, -1).trim());
    else if (line === "}") open.pop();
    else if (line.startsWith(needle)) out.push(open.at(-1) ?? "");
  }
  return out;
}

describe("окна и панели игры не реагируют на нажатие", () => {
  it("кнопочное стекло с эффектом :active подключают только кнопки", () => {
    const owners = sheets.flatMap((f) => ownersOf(readFileSync(join(root, f), "utf8"), "@include flock-glass("));
    expect(owners).toEqual([".swordBtn"]);
  });

  it("у общей панели нет состояний и запрета прокрутки", () => {
    const css = readFileSync(join(root, "_kingdomButton.scss"), "utf8");
    const panel = css.slice(css.indexOf("@mixin kg-panel"));
    expect(panel).not.toMatch(/&:(active|hover|focus)|touch-action:|transition/);
  });
});
