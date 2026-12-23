/** Детерминированные кадры сцен для попиксельного сравнения версий. usage: node run-capture.mjs <outDir> [engine=chrome] */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium, webkit } = require("playwright-core");
const [out, eng = "chrome"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = process.env.BASE || "http://localhost:3100";
const browser = eng === "chrome" ? await chromium.launch({ channel: "chrome" }) : await webkit.launch();
const scenes = ["ch01", "ch26-town", "ch26-night", "ch26-rain", "ch30-ancient", "ch30-combat", "ch30-town-night-storm"];
for (const name of [...scenes, "campaign:30", "campaign:12"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`${base}/en/kingdom-bench`);
  await page.waitForFunction(() => window.__perf);
  const url = name.startsWith("campaign") ? await page.evaluate((c) => window.__perf.captureCampaign(c), Number(name.split(":")[1])) : await page.evaluate((s) => window.__perf.capture(s), name);
  writeFileSync(`${out}/${name.replace(":", "-")}.png`, Buffer.from(url.split(",")[1], "base64"));
  await ctx.close();
}
await browser.close();
console.log("saved", out);
