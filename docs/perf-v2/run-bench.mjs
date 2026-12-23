/**
 * Замеры рендера Sheep Kingdom на стенде /en/kingdom-bench (Playwright: Chrome и WebKit).
 * usage: PLAYWRIGHT_BROWSERS_PATH=... node run-bench.mjs <label> [engines=chrome,webkit] [scenes=...] [seconds=12] [throttle=1] [mode=high]
 * Эмуляция: вьюпорт 390x844, DPR 3 (как iPhone), это НЕ реальный iPhone. throttle>1 - CDP CPU throttling (только Chrome).
 */
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium, webkit } = require("playwright-core");
const [label, enginesArg = "chrome,webkit", scenesArg = "", secArg = "12", thr = "1", mode = "high"] = process.argv.slice(2);
const scenes = (scenesArg || "ch01,ch26-town,ch26-night,ch26-rain,ch30-ancient,ch30-town-night-storm,ch30-combat").split(",");
const seconds = Number(secArg), throttle = Number(thr);
const base = process.env.BASE || "http://localhost:3100";
const out = [];
for (const eng of enginesArg.split(",")) {
  const browser = eng === "chrome" ? await chromium.launch({ channel: "chrome", args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] }) : await webkit.launch();
  for (const scene of scenes) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error("pageerror", e.message));
    await page.goto(`${base}/en/kingdom-bench`);
    await page.waitForFunction(() => window.__perf);
    let cdp = null, m0 = null, bcdp = null, p0 = null;
    const procs = async () => { const { processInfo } = await bcdp.send("SystemInfo.getProcessInfo"); const o = {}; for (const x of processInfo) { const t = x.type.toLowerCase().startsWith("gpu") ? "gpu" : x.type; o[t] = (o[t] || 0) + x.cpuTime; } return o; };
    if (eng === "chrome") {
      cdp = await ctx.newCDPSession(page);
      bcdp = await browser.newBrowserCDPSession();
      await cdp.send("Performance.enable");
      if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    }
    if (scene.startsWith("campaign")) { const [, cur, cm] = scene.split(":"); await page.evaluate(([c, m, k]) => window.__perf.loadCampaign(c, m, k), [Number(cur), mode, cm]); }
    else await page.evaluate(([s, m]) => window.__perf.load(s, m), [scene, mode]);
    if (process.env.ABLATE) await page.evaluate((n) => window.__perf.ablate(n), process.env.ABLATE.split(","));
    await page.waitForTimeout(4000); // прогрев: кэши спрайтов, острова
    if (cdp) { await cdp.send("HeapProfiler.collectGarbage").catch(() => {}); m0 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])); p0 = await procs(); }
    const r = await page.evaluate((s) => window.__perf.run(s), seconds);
    if (cdp) {
      const m1 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
      r.chrome = {
        taskMsPerSec: ((m1.TaskDuration - m0.TaskDuration) * 1000) / seconds, scriptMsPerSec: ((m1.ScriptDuration - m0.ScriptDuration) * 1000) / seconds,
        layoutCount: m1.LayoutCount - m0.LayoutCount, jsHeapMiB: m1.JSHeapUsedSize / 1048576, nodes: m1.Nodes,
      };
      const p1 = await procs();
      // загрузка процессов хоста в % одного ядра: renderer (JS+команды), gpu (растеризация), browser (композитинг/IPC)
      r.procPct = Object.fromEntries(Object.keys(p1).map((k) => [k, ((p1[k] - (p0[k] || 0)) / seconds) * 100]));
    }
    r.engine = eng; r.throttle = throttle;
    out.push(r);
    console.log(eng.padEnd(6), scene.padEnd(24), `fps ${r.fps.toFixed(1)}  cpu ${r.cpuMean.toFixed(2)}/${r.cpuP95.toFixed(2)}/${r.cpuP99.toFixed(2)} ms  int p95 ${r.intervalP95.toFixed(1)}  long ${r.longFrames}  ops/f ${r.opsPerFrame.toFixed(0)} state/f ${r.stateChanges.toFixed(0)}  cnv+ ${r.canvasesCreated} px+ ${(r.pixelsCreated/1e6).toFixed(2)}M  obj ${r.objects}  cache ${r.cacheMiB.toFixed(1)}MiB` + (r.procPct ? `  cpu% rend ${(r.procPct.renderer||0).toFixed(0)} gpu ${(r.procPct.gpu||0).toFixed(0)} brw ${(r.procPct.browser||0).toFixed(0)}` : "") + (r.chrome ? `  task ${r.chrome.taskMsPerSec.toFixed(0)}ms/s heap ${r.chrome.jsHeapMiB.toFixed(1)}` : ""));
    await ctx.close();
  }
  await browser.close();
}
mkdirSync(new URL("./results/", import.meta.url).pathname, { recursive: true });
writeFileSync(new URL(`./results/${label}.json`, import.meta.url).pathname, JSON.stringify(out, null, 1));
