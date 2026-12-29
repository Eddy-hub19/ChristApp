import { mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cachedImage, RenderBusyError } from "./imageCache";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "og-test-"));
  vi.stubEnv("OG_CACHE_DIR", dir);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

const render = () => vi.fn(async () => ({ jpeg: Buffer.alloc(1000), complete: true }));

describe("кеш картинок", () => {
  it("рисует один раз на версию, даже при одновременных запросах", async () => {
    const draw = render();
    await Promise.all(Array.from({ length: 20 }, () => cachedImage("same", draw)));
    await cachedImage("same", draw);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it("не растёт больше предела: старые файлы удаляются", async () => {
    const old = new Date(2020, 0, 1);
    for (let i = 0; i < 700; i++) {
      await writeFile(path.join(dir, `old${i}.jpg`), "x");
      await utimes(path.join(dir, `old${i}.jpg`), old, old);
    }
    await cachedImage("fresh", render());
    const names = await readdir(dir);
    expect(names.length).toBe(600);
    expect(names).toContain("fresh.jpg");
  });

  it("перебор адресов упирается в лимит отрисовок", async () => {
    const results = await Promise.allSettled(Array.from({ length: 80 }, (_, i) => cachedImage(`flood${i}`, render())));
    const done = results.filter((r) => r.status === "fulfilled").length;
    expect(done).toBeLessThanOrEqual(30);
    expect(results.some((r) => r.status === "rejected" && r.reason instanceof RenderBusyError)).toBe(true);
  });
});
