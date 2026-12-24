/** Снимки панелей верфи, склада верфи и причала на стенде. usage: node run-panels.mjs <outDir> <panels.json> */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium } = require("playwright-core");
const [out, file] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = process.env.BASE || "http://localhost:3100";
const browser = await chromium.launch({ channel: "chrome" });
for (const s of JSON.parse(readFileSync(file, "utf8"))) {
  const ctx = await browser.newContext({ viewport: { width: s.vp[0], height: s.vp[1] }, deviceScaleFactor: 2, hasTouch: !!s.touch, isMobile: !!s.touch });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`${base}/${s.lang || "en"}/kingdom-bench`);
  await page.waitForFunction(() => window.__perf);
  await page.evaluate((a) => window.__perf.capture(a.scene, 40, { zoom: a.zoom, focus: a.focus, ship: a.ship0 }), s);
  await page.evaluate((a) => window.__perf.showPanel(a.scene, a.site, a.over), s);
  await page.screenshot({ path: `${out}/${s.n}.png` });
  await ctx.close();
}
await browser.close();
console.log("saved", out);
