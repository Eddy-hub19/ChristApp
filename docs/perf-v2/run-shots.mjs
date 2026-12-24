/** Кадры для визуального сравнения оформления островов. usage: node run-shots.mjs <outDir> <engine> <shots.json> */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium, webkit } = require("playwright-core");
const [out, eng = "chrome", file] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = process.env.BASE || "http://localhost:3100";
const browser = eng === "chrome" ? await chromium.launch({ channel: "chrome" }) : await webkit.launch();
const shots = JSON.parse(readFileSync(file, "utf8"));
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: { width: s.vp[0], height: s.vp[1] }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${base}/en/kingdom-bench`);
  await page.waitForFunction(() => window.__perf);
  const url = await page.evaluate((a) => window.__perf.capture(a.scene, a.frames || 40, { zoom: a.zoom || undefined, focus: a.focus, only: a.only, ghost: a.ghost, ship: a.ship }), s);
  writeFileSync(`${out}/${s.n}.png`, Buffer.from(url.split(",")[1], "base64"));
  await ctx.close();
}
await browser.close();
console.log("saved", out);
