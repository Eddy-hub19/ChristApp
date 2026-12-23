/**
 * Длительная сессия: каждые N секунд меняем сцену (глава/остров/ночь/дождь/бой), раз в 10 с снимаем метрики.
 * usage: node run-soak.mjs <label> [minutes=5] [switchEverySec=20]
 * Память: JS-куча после принудительного GC (CDP) и RSS процессов renderer/GPU из ps (macOS). Chrome only.
 */
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium } = require("playwright-core");
const [label, minArg = "5", switchArg = "20"] = process.argv.slice(2);
const base = process.env.BASE || "http://localhost:3100";
const scenes = ["ch26-town", "ch30-ancient", "ch30-combat", "ch26-night", "ch30-town-night-storm", "ch01", "ch26-rain"];
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${base}/en/kingdom-bench`);
await page.waitForFunction(() => window.__perf);
const cdp = await ctx.newCDPSession(page);
const bcdp = await browser.newBrowserCDPSession();
const rss = (pid) => { try { return Number(execSync(`ps -o rss= -p ${pid}`).toString().trim()) / 1024; } catch { return 0; } };
const out = [];
const t0 = Date.now();
let i = 0, sceneStart = 0;
while (Date.now() - t0 < Number(minArg) * 60_000) {
  if (Date.now() - sceneStart > Number(switchArg) * 1000 || !sceneStart) {
    await page.evaluate((s) => window.__perf.load(s), scenes[i++ % scenes.length]);
    sceneStart = Date.now();
    await page.waitForTimeout(1500);
  }
  const r = await page.evaluate(() => window.__perf.run(10));
  await cdp.send("HeapProfiler.collectGarbage");
  const m = Object.fromEntries((await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] }))).metrics.map((x) => [x.name, x.value]));
  const { processInfo } = await bcdp.send("SystemInfo.getProcessInfo");
  const rend = processInfo.filter((p) => p.type === "renderer").sort((a, b) => b.cpuTime - a.cpuTime)[0];
  const gpu = processInfo.find((p) => p.type.toLowerCase().startsWith("gpu"));
  const heapGC = await page.evaluate(() => performance.memory.usedJSHeapSize / 1048576);
  const row = { t: Math.round((Date.now() - t0) / 1000), scene: r.scene, fps: +r.fps.toFixed(1), cpuP95: +r.cpuP95.toFixed(2), intP95: +r.intervalP95.toFixed(1), long: r.longFrames, canvasesCreated: r.canvasesCreated, heapGcMiB: +heapGC.toFixed(1), rendRssMiB: +rss(rend.id).toFixed(0), gpuRssMiB: gpu ? +rss(gpu.id).toFixed(0) : 0, cacheMiB: +r.cacheMiB.toFixed(1) };
  out.push(row);
  console.log(JSON.stringify(row));
}
mkdirSync(new URL("./results/", import.meta.url).pathname, { recursive: true });
writeFileSync(new URL(`./results/${label}.json`, import.meta.url).pathname, JSON.stringify(out, null, 1));
await browser.close();
