"use client";

import { emptyNavState } from "./kingdomNav";
import { buildShipSprites, freeShipSprites } from "./kingdomShip";
import { useEffect, useRef, useState } from "react";
import KingdomPanel from "./KingdomPanel";
import KingdomHelmBar from "./KingdomHelmBar";
import { useTranslations } from "next-intl";
import type { ShipControls } from "./kingdomWorld";
import { GraphicsClock, QUALITY, type GraphicsMode } from "./kingdomGraphics";
import { KingdomRenderer } from "./kingdomRender";
import { islandSprite } from "./kingdomSprites";
import { SHIP, SHIPWRIGHT_JOB } from "./kingdomMap";
import { KingdomWorld, type SnapshotMsg, type WelcomeMsg } from "./kingdomWorld";
import { CampaignWorldRenderer } from "./campaign/campaignWorldRenderer";
import { cameraOf } from "./campaign/campaignConfig";
import { centerOn } from "./campaign/campaignCamera";

interface Fixture { scene: string; tickMs: number; welcome: WelcomeMsg; snaps: SnapshotMsg[] }
export interface PerfResult {
  scene: string; mode: string; seconds: number; frames: number; fps: number;
  cpuMean: number; cpuP50: number; cpuP95: number; cpuP99: number; cpuMax: number;
  intervalP95: number; intervalP99: number; longFrames: number;
  ops: Record<string, number>; opsPerFrame: number; stateChanges: number; canvasesCreated: number; pixelsCreated: number;
  heapStart: number | null; heapEnd: number | null; heapMax: number | null; objects: string; cacheMiB: number;
}

const DRAW = ["drawImage", "fill", "stroke", "fillRect", "strokeRect", "fillText", "strokeText", "clearRect", "putImageData", "getImageData", "createLinearGradient", "createRadialGradient", "createPattern", "clip", "save", "restore", "setTransform", "transform", "translate", "scale", "rotate"] as const;
const STATE = ["globalAlpha", "globalCompositeOperation", "fillStyle", "strokeStyle", "shadowBlur", "filter", "lineWidth", "font"] as const;

const counters: Record<string, number> = {};
let canvasesCreated = 0;
let pixelsCreated = 0;
let counting = false;

/** Счётчики вызовов Canvas 2D (draw calls и смены состояния) и создания новых canvas во время замера. */
function instrument() {
  const proto = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>;
  if (proto.__perf) return;
  proto.__perf = true;
  for (const name of DRAW) {
    const orig = proto[name] as (...a: unknown[]) => unknown;
    proto[name] = function (this: unknown, ...a: unknown[]) {
      if (counting) counters[name] = (counters[name] ?? 0) + 1;
      return orig.apply(this, a);
    };
  }
  for (const name of STATE) {
    const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, name);
    if (!d?.set) continue;
    Object.defineProperty(CanvasRenderingContext2D.prototype, name, {
      get: d.get,
      set(v) {
        if (counting) counters["set:" + name] = (counters["set:" + name] ?? 0) + 1;
        d.set!.call(this, v);
      },
      configurable: true,
    });
  }
  const create = document.createElement.bind(document);
  document.createElement = ((tag: string, o?: ElementCreationOptions) => {
    const el = create(tag, o);
    if (counting && tag.toLowerCase() === "canvas") canvasesCreated++;
    return el;
  }) as typeof document.createElement;
  // размеры новых canvas: ширина*высота, выставленные во время замера
  const w = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "width")!;
  const h = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height")!;
  Object.defineProperty(HTMLCanvasElement.prototype, "width", { get: w.get, set(v) { if (counting) pixelsCreated += v * (this.height || 1); w.set!.call(this, v); }, configurable: true });
  Object.defineProperty(HTMLCanvasElement.prototype, "height", { get: h.get, set(v) { h.set!.call(this, v); }, configurable: true });
}

const pct = (a: number[], p: number) => (a.length ? a[Math.min(a.length - 1, Math.ceil(a.length * p) - 1)] : 0);
const heap = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;

export default function KingdomPerfHarness() {
  const [preview, setPreview] = useState<{ world: KingdomWorld; site: number } | null>(null);
  const [helm, setHelm] = useState<ShipControls | null>(null);
  const tk = useTranslations("kingdom");
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    instrument();
    const cv = ref.current!;
    const renderer = new KingdomRenderer(cv);
    let world: KingdomWorld | null = null;
    let fixture: Fixture | null = null;
    let clock = new GraphicsClock("high");
    let snapIdx = 0;
    let t0 = 0;
    let raf = 0;
    let running = false;
    let cpu: number[] = [];
    let ivl: number[] = [];
    let lastNow = 0;
    let frames = 0;
    let objects = "";
    let cacheMiB = 0;
    let mode: GraphicsMode = "high";
    const fit = () => renderer.resize(window.innerWidth, window.innerHeight, Math.min(QUALITY[clock.quality].dpr, window.devicePixelRatio || 1));
    window.addEventListener("resize", fit);

    let devShip = false;
    /** Стенд длительного плавания: корабль непрерывно ходит по бухте с поворотами, день/ночь меняются. */
    let devSail = false;
    let sailS = { x: -480, y: 3150, h: 0.4, t: 0, last: 0, dayAt: 0, night: false };
    let fxDay: Fixture | null = null;
    let fxNight: Fixture | null = null;
    const spikes: { t: number; ivl: number; dur: number; builds: number; buildMs: number; heapMB: number | null; evt: string }[] = [];
    let lastEvt = "";
    const longTasks: number[] = [];
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) longTasks.push(Math.round(e.duration)); }).observe({ entryTypes: ["longtask"] });
    } catch { /* не везде есть */ }
    let camp: CampaignWorldRenderer | null = null;
    let campMode = "pan";
    let campCur = 30;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (camp) {
        // карта кампании: pan - камера непрерывно движется, idle - стоит (рисует только декор с частотой качества)
        const view = { w: window.innerWidth, h: window.innerHeight };
        const f = cameraOf(campCur);
        const z = campMode === "overview" ? 0.35 : f.zoom;
        const t = now / 1000;
        const cam = centerOn(view, f.focus.x + (campMode === "idle" ? 0 : Math.sin(t * 0.6) * 400), f.focus.y + (campMode === "idle" ? 0 : Math.cos(t * 0.5) * 300), z, 0.5);
        if (campMode === "idle" && now - lastNow < 1000 / QUALITY[clock.quality].decorFps) return;
        const start = performance.now();
        camp.draw(cam, now);
        const dur = performance.now() - start;
        if (running) { cpu.push(dur); if (lastNow) ivl.push(now - lastNow); frames++; }
        lastNow = now;
        if (running && frames % 30 === 1) cacheMiB = 0;
        return;
      }
      const w = world;
      if (!w || !fixture) return;
      // воспроизведение серверных снапшотов в реальном времени (10 Гц)
      const elapsed = now - t0;
      const snaps = fixture.snaps;
      while (snapIdx < snaps.length && (snaps[snapIdx].t - snaps[0].t) * fixture.tickMs <= elapsed) w.applySnapshot(snaps[snapIdx++], now);
      if (!clock.due(now)) return;
      const start = performance.now();
      w.update(now);
      if (devSail) {
        const S = sailS;
        const dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0;
        S.last = now;
        S.t += dt;
        if (!S.dayAt) S.dayAt = now;
        if (now - S.dayAt > 150000 && fxDay && fxNight) {
          S.dayAt = now;
          S.night = !S.night;
          const f = S.night ? fxNight : fxDay;
          const me = world;
          world = new KingdomWorld(f.welcome, now);
          fixture = f;
          snapIdx = 0;
          t0 = now;
          lastEvt = S.night ? "toNight" : "toDay";
          void me;
          return;
        }
        let ww = 0.16 * Math.sin((S.t / 150) * Math.PI * 2) + 0.05 * Math.sin(S.t / 7);
        const dx = -480 - S.x, dy = 3150 - S.y;
        if (dx * dx + dy * dy > 260 * 260) {
          let d = Math.atan2(dy, dx) - S.h;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          ww = 0.2 * Math.sign(d);
        }
        const v = 11 + 3 * Math.sin(S.t / 31);
        S.h += ww * dt;
        S.x += Math.cos(S.h) * v * dt;
        S.y += Math.sin(S.h) * v * dt;
        const row = [Math.round(S.x), Math.round(S.y), Math.round(S.h * 1000), Math.round(v * 10), Math.round(ww * 1000), 0, 100, 8, 0, 0];
        w.ship = { stage: 9, sd: [0, 0, 0, 0], p: 0, building: false, launch: 2, launchT: 0, launchAt: null, rate: 1, at: now, nav: emptyNavState(), navRow: row };
        w.ship.nav.moored = false;
        w.navTrack.reset(row);
        w.navTrack.at(0);
        if (w.me) { w.me.x = S.x; w.me.y = S.y; w.me.online = false; }
      } else if (devShip) {
        w.ship = { stage: 9, sd: [0, 0, 0, 0], p: 0, building: false, launch: 2, launchT: 0, launchAt: null, rate: 1, at: now, nav: emptyNavState(), navRow: null };
        if (w.me) {
          w.me.x = -225 + Math.sin(now / 1500) * 12;
          w.me.y = 2810 + Math.cos(now / 1500) * 30;
        }
      }
      const b0 = renderer.shipBuilds;
      renderer.draw(w, now, { hint: true, dark: false, quality: QUALITY[clock.quality], flashes: true });
      const dur = performance.now() - start;
      if (running && lastNow && (now - lastNow > 25 || dur > 12)) {
        spikes.push({ t: Math.round(now), ivl: Math.round(now - lastNow), dur: +dur.toFixed(1), builds: renderer.shipBuilds - b0, buildMs: +renderer.shipBuildMs.toFixed(0), heapMB: heap() ? +(heap()! / 1048576).toFixed(0) : null, evt: lastEvt });
      }
      lastEvt = "";
      if (running) {
        cpu.push(dur);
        if (lastNow) ivl.push(now - lastNow);
        frames++;
      }
      lastNow = now;
      if (running && frames % 30 === 1) {
        const s = renderer.performanceStats();
        objects = `${s.visible}/${s.processed}`;
        cacheMiB = s.cacheBytes / 1048576;
      }
    };

    const api = {
      async load(sceneArg: string, m: GraphicsMode = "high") {
        // «bay-day+ship»: сцена бухты с готовым кораблём у причала, восемь персонажей и овечка на палубе, паруса и якорь работают
        const [scene, extra] = sceneArg.split("+");
        devSail = extra === "sail";
        devShip = extra === "ship" || devSail;
        if (devSail) {
          fxDay = (await (await fetch(`/kingdom-bench/bay-day.json`)).json()) as Fixture;
          fxNight = (await (await fetch(`/kingdom-bench/bay-night.json`)).json()) as Fixture;
          sailS = { x: -480, y: 3150, h: 0.4, t: 0, last: 0, dayAt: 0, night: false };
        }
        renderer.devDeckChars = devShip ? 8 : 0;
        const res = await fetch(`/kingdom-bench/${scene}.json`);
        fixture = (await res.json()) as Fixture;
        mode = m;
        clock = new GraphicsClock(m);
        fit();
        world = new KingdomWorld(fixture.welcome, performance.now());
        snapIdx = 0;
        t0 = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      },
      /** Диагностика длительного плавания: выбросы кадров, длинные задачи, счётчики сборок спрайтов и кэш. */
      sailStats() {
        const st = renderer.performanceStats();
        return { spikes: spikes.splice(0), longTasks: longTasks.splice(0), shipBuilds: renderer.shipBuilds, syncBuilds: renderer.shipSyncBuilds, rebuilds: renderer.shipRebuilds, shipBuildMs: renderer.shipBuildMs, cacheMiB: st.cacheBytes / 1048576, shipCache: renderer.shipCacheInfo(), heapMB: heap() ? heap()! / 1048576 : null };
      },
      async loadCampaign(cur: number, m: GraphicsMode, cmode: string) {
        cancelAnimationFrame(raf);
        mode = m; clock = new GraphicsClock(m); campMode = cmode; campCur = cur;
        const dpr = Math.min(QUALITY[clock.quality].dpr, window.devicePixelRatio || 1);
        camp = new CampaignWorldRenderer(cv);
        camp.resize(window.innerWidth, window.innerHeight, dpr);
        camp.setState({ seed: 1234, cur, snapshot: null, solo: false, reduced: false, fx: m === "saver" ? 0 : m === "high" ? 2 : 1 });
        fixture = null; world = null;
        raf = requestAnimationFrame(loop);
      },
      /** Детерминированный кадр для попиксельного сравнения версий: фиксированное время, фиксированный Math.random. */
      async capture(scene: string, frames = 40, opts: { zoom?: number; dark?: boolean; focus?: { x: number; y: number }; ghost?: boolean; ship?: { stage: number; building?: boolean; launch?: 0 | 1 | 2; lk?: number; chars?: number; me?: boolean; anchor?: number; nav?: { x: number; y: number; h: number; v: number; w?: number; sK?: number; aK?: number; gK?: number; moored?: boolean; docking?: boolean; helm?: number } } } = {}): Promise<string> {
        const res = await fetch(`/kingdom-bench/${scene}.json`);
        const fx = (await res.json()) as Fixture;
        const realRandom = Math.random;
        let seed = 12345;
        Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
        cancelAnimationFrame(raf);
        const q = QUALITY.high;
        renderer.resize(window.innerWidth, window.innerHeight, 2);
        if (opts.zoom) (renderer as unknown as { zoom: number; baseZoom: number }).zoom = (renderer as unknown as { zoom: number; baseZoom: number }).baseZoom = opts.zoom;
        renderer.devGhostShip = !!opts.ghost;
        renderer.devDeckChars = opts.ship?.chars ?? 0;
        renderer.devAnchorK = opts.ship?.anchor ?? null;
        const T0 = 100000;
        const w = new KingdomWorld(fx.welcome, T0);
        // ход корабля: конечная поза задана, начало восстанавливается обратным интегрированием (чтобы след за кормой был настоящим)
        const nvo = opts.ship?.nav;
        const nvS = nvo ? { x: nvo.x, y: nvo.y, h: nvo.h } : null;
        if (nvo && nvS) {
          const total = frames * 6 * 16.6667 / 1000;
          nvS.h -= (nvo.w ?? 0) * total;
          nvS.x -= Math.cos(nvo.h - (nvo.w ?? 0) * total / 2) * nvo.v * total;
          nvS.y -= Math.sin(nvo.h - (nvo.w ?? 0) * total / 2) * nvo.v * total;
        }
        for (let i = 0; i < frames; i++) {
          const now = T0 + i * 100;
          if (fx.snaps[i]) w.applySnapshot(fx.snaps[i], now);
          for (let k = 0; k < 6; k++) {
            const t = now + k * 16.6667;
            w.update(t);
            if (opts.ship?.building && w.residents.some((r) => r.job === SHIPWRIGHT_JOB && r.st !== 0)) {
              for (const r of w.residents) if (r.job === SHIPWRIGHT_JOB) r.st = 0;
              w.residents = w.residents.filter((r) => r.job === SHIPWRIGHT_JOB);
              w.residentsRev++;
            }
            if (opts.ship) w.ship = { stage: opts.ship.stage, sd: [0, 0, 0, 0], p: 0, building: !!opts.ship.building, launch: opts.ship.launch ?? 0, launchT: 0, launchAt: opts.ship.launch === 1 ? t - (opts.ship.lk ?? 0) * SHIP.launchMs : null, rate: 1, at: t, nav: emptyNavState(), navRow: null };
            if (nvo && nvS) {
              const dts = 16.6667 / 1000;
              nvS.h += (nvo.w ?? 0) * dts;
              nvS.x += Math.cos(nvS.h) * nvo.v * dts;
              nvS.y += Math.sin(nvS.h) * nvo.v * dts;
              const flags = (nvo.moored ? 1 : 0) | (nvo.docking ? 2 : 0) | (nvo.sK === 0 ? 0 : 8) | (nvo.aK ? 4 : 0) | ((nvo.gK ?? 0) > 0 ? 16 : 0) | ((nvo.gK ?? 0) >= 1 ? 32 : 0);
              const row = [Math.round(nvS.x), Math.round(nvS.y), Math.round(nvS.h * 1000), Math.round(nvo.v * 10), Math.round((nvo.w ?? 0) * 1000), Math.round((nvo.aK ?? 0) * 100), Math.round((nvo.sK ?? 1) * 100), flags, (nvo.helm ?? -1) + 1, Math.round((nvo.gK ?? 0) * 100)];
              w.ship = { ...w.ship, launch: 2, nav: emptyNavState(), navRow: row };
              w.ship.nav.moored = !!nvo.moored;
              w.ship.nav.docking = !!nvo.docking;
              w.ship.nav.gwDown = (nvo.gK ?? 0) >= 1;
              w.navTrack.reset(row);
              w.navTrack.at(0);
            }
            if (opts.focus && w.me) {
              if (i === 0 && k === 0) (renderer as unknown as { cam: { init: boolean } }).cam.init = false;
              w.me.x = opts.focus.x;
              w.me.y = opts.focus.y;
              if (opts.ship && !opts.ship.me) w.me.online = false;
            }
            renderer.draw(w, t, { hint: true, dark: !!opts.dark, quality: q, flashes: false });
          }
        }
        Math.random = realRandom;
        return cv.toDataURL("image/png");
      },
      /** Лист поворотов корабля: base + каюта + оснастка каждого номера на фоне воды (проверка геометрии и сортировки). */
      shipSheet(idxs: number[], cols = 4, sc = 0.55, bare = false): { url: string; ms: number[] } {
        const ms: number[] = [];
        const sprs = idxs.map((i) => { const t = performance.now(); const sp = buildShipSprites(9, true, i); ms.push(performance.now() - t); return sp; });
        const b0 = sprs[0].base;
        const cw = Math.ceil(b0.cv.width * sc), ch = Math.ceil(b0.cv.height * sc);
        const c = document.createElement("canvas");
        c.width = cw * cols; c.height = ch * Math.ceil(idxs.length / cols);
        const g = c.getContext("2d")!;
        g.fillStyle = "#3b8fcf"; g.fillRect(0, 0, c.width, c.height);
        sprs.forEach((sp, n) => {
          const ox = (n % cols) * cw, oy = Math.floor(n / cols) * ch;
          g.drawImage(sp.base.cv, ox, oy, cw, ch);
          if (sp.cab) g.drawImage(sp.cab.cv, ox + (b0.ax - sp.cab.ax) * sc, oy + (b0.ay - sp.cab.ay) * sc, sp.cab.cv.width * sc, sp.cab.cv.height * sc);
          if (sp.rail) g.drawImage(sp.rail.cv, ox + (b0.ax - sp.rail.ax) * sc, oy + (b0.ay - sp.rail.ay) * sc, sp.rail.cv.width * sc, sp.rail.cv.height * sc);
          g.drawImage((bare ? sp.rigBare() : sp.rig).cv, ox, oy, cw, ch);
          g.fillStyle = "#fff"; g.font = "14px sans-serif"; g.fillText(String(idxs[n]), ox + 6, oy + 16);
        });
        sprs.forEach(freeShipSprites);
        return { url: c.toDataURL("image/png"), ms };
      },
      /** Спрайт одного острова отдельно на фоне цвета воды (для проверки граней). */
      island(t: number, river = true): string {
        const L = islandSprite(t, 12345, false, river);
        const c = document.createElement("canvas");
        c.width = L.cv.width;
        c.height = L.cv.height;
        const g = c.getContext("2d")!;
        g.fillStyle = "#3b8fcf";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(L.cv, 0, 0);
        return c.toDataURL("image/png");
      },
      /** Открыть и закрыть карту кампании n раз подряд: куча и число созданных canvas после каждого цикла (проверка утечек). */
      async cycleCampaign(n: number, cur: number): Promise<{ heap: (number | null)[]; canvases: number[] }> {
        cancelAnimationFrame(raf);
        const heaps: (number | null)[] = [];
        const made: number[] = [];
        const view = { w: window.innerWidth, h: window.innerHeight };
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        counting = true;
        canvasesCreated = 0;
        for (let i = 0; i < n; i++) {
          const c = new CampaignWorldRenderer(cv);
          c.resize(view.w, view.h, dpr);
          c.setState({ seed: 1234, cur, snapshot: null, solo: false, reduced: false, fx: 2 });
          const f = cameraOf(cur);
          for (let k = 0; k < 40; k++) c.draw(centerOn(view, f.focus.x + Math.sin(k / 6) * 300, f.focus.y, f.zoom, 0.5), 1000 + i * 1000 + k * 16.6667);
          c.dispose();
          await new Promise((r) => setTimeout(r, 30));
          (window as unknown as { gc?: () => void }).gc?.();
          heaps.push(heap());
          made.push(canvasesCreated);
        }
        counting = false;
        return { heap: heaps, canvases: made };
      },
      async captureCampaign(cur: number): Promise<string> {
        cancelAnimationFrame(raf);
        const c = new CampaignWorldRenderer(cv);
        c.resize(window.innerWidth, window.innerHeight, 2);
        c.setState({ seed: 1234, cur, snapshot: null, solo: false, reduced: true, fx: 2 });
        const view = { w: window.innerWidth, h: window.innerHeight };
        const f = cameraOf(cur);
        const cam = centerOn(view, f.focus.x, f.focus.y, f.zoom, 0.5);
        for (let i = 0; i < 20; i++) c.draw(cam, 50000 + i * 16.6667);
        const url = cv.toDataURL("image/png");
        c.dispose();
        return url;
      },
      ablate(names: string[]) {
        const proto = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>;
        for (const n of names) { const orig = (proto as Record<string, unknown>)["__o_" + n] ?? proto[n]; proto["__o_" + n] = orig; proto[n] = () => undefined; }
      },
      async run(seconds: number): Promise<PerfResult> {
        cpu = []; ivl = []; frames = 0; lastNow = 0;
        for (const k of Object.keys(counters)) delete counters[k];
        canvasesCreated = 0; pixelsCreated = 0;
        const h0 = heap();
        let hMax = h0 ?? 0;
        const probe = window.setInterval(() => { const x = heap(); if (x && x > hMax) hMax = x; }, 250);
        counting = running = true;
        await new Promise((r) => setTimeout(r, seconds * 1000));
        counting = running = false;
        window.clearInterval(probe);
        const c = [...cpu].sort((a, b) => a - b);
        const i = [...ivl].sort((a, b) => a - b);
        const ops = { ...counters };
        const opsTotal = Object.entries(ops).filter(([k]) => !k.startsWith("set:")).reduce((s, [, v]) => s + v, 0);
        const stateTotal = Object.entries(ops).filter(([k]) => k.startsWith("set:")).reduce((s, [, v]) => s + v, 0);
        return {
          scene: fixture?.scene ?? (camp ? `campaign-${campCur}-${campMode}` : ""), mode, seconds, frames, fps: frames / seconds,
          cpuMean: c.reduce((s, x) => s + x, 0) / Math.max(1, c.length), cpuP50: pct(c, 0.5), cpuP95: pct(c, 0.95), cpuP99: pct(c, 0.99), cpuMax: c[c.length - 1] ?? 0,
          intervalP95: pct(i, 0.95), intervalP99: pct(i, 0.99), longFrames: i.filter((x) => x > 25).length,
          ops, opsPerFrame: opsTotal / Math.max(1, frames), stateChanges: stateTotal / Math.max(1, frames),
          canvasesCreated, pixelsCreated, heapStart: h0, heapEnd: heap(), heapMax: hMax || null, objects, cacheMiB,
        };
      },
      /** Панель здания поверх сцены (проверка интерфейсов верфи и склада): мир из фикстуры с заданными глава, склад, верфь и корабль. */
      async showPanel(scene: string, site: number, over: { unbuilt?: number[]; chapter?: number; store?: Record<string, number>; yard?: { ready?: number[]; depot?: number[]; queue?: { r: number; n: number }[]; p?: number }; ship?: { stage: number; building?: boolean; launch?: 0 | 1 | 2; p?: number; rate?: number } } = {}) {
        const res = await fetch(`/kingdom-bench/${scene}.json`);
        const fx = (await res.json()) as Fixture;
        const t = performance.now();
        const w = new KingdomWorld(fx.welcome, t);
        for (let i = 0; i < 40; i++) {
          if (fx.snaps[i]) w.applySnapshot(fx.snaps[i], t);
          w.update(t);
        }
        if (over.chapter) w.chapter = over.chapter;
        for (const id of over.unbuilt ?? []) w.sites[id].built = false;
        if (over.store) Object.assign(w.store, over.store);
        const y = over.yard;
        if (y) w.yard = { p: y.p ?? 0, ready: y.ready ?? [0, 0, 0, 0], depot: y.depot ?? [0, 0, 0, 0], queue: y.queue ?? [], at: t };
        const o = over.ship;
        if (o) w.ship = { stage: o.stage, sd: [0, 0, 0, 0], p: o.p ?? 0, building: !!o.building, launch: o.launch ?? 0, launchT: 0, launchAt: null, rate: o.rate ?? 1, at: t, nav: emptyNavState(), navRow: null };
        setPreview({ world: w, site });
        await new Promise((r) => setTimeout(r, 700));
      },
      hidePanel() { setPreview(null); },
      /** Кнопки управления кораблём поверх сцены (проверка HUD на телефоне и на десктопе). */
      async showHelm(c: ShipControls | null) { setHelm(c); await new Promise((r) => setTimeout(r, 300)); },
      dispose() { cancelAnimationFrame(raf); renderer.dispose(); camp?.dispose(); camp = null; world = null; fixture = null; },
    };
    (window as unknown as { __perf: typeof api }).__perf = api;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
      renderer.dispose();
      camp?.dispose();
    };
  }, []);
  return (
    <>
      <canvas ref={ref} style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", display: "block" }} />
      {helm ? <div style={{ position: "fixed", right: 12, bottom: 12, zIndex: 5 }}><KingdomHelmBar ship={helm} t={tk as never} onShip={() => {}} /></div> : null}
      {preview ? <KingdomPanel world={preview.world} site={preview.site} onUse={() => {}} stash={{} as never} onClose={() => setPreview(null)} /> : null}
    </>
  );
}
