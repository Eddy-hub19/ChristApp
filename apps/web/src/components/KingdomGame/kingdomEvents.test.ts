import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// switch берёт первый подходящий case: повтор кода молча отключает второй обработчик
it("каждый код события сервера обрабатывается ровно в одном месте", () => {
  const source = readFileSync(join(__dirname, "kingdomWorld.ts"), "utf8");
  const codes = [...source.matchAll(/^      case "([A-Za-z0-9+-]+)":/gm)].map((m) => m[1]);
  expect(codes.filter((c, i) => codes.indexOf(c) !== i)).toEqual([]);
});
