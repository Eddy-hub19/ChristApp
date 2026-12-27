"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { subLabel } from "./campaign/campaignArcs";
import type { KingdomClient } from "./kingdomClient";
import type { TestInfo } from "./kingdomTester";
import { DIALOGS, STORE_RES } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import TesterScenarioPicker, { type ScenarioChoice } from "./KingdomTesterPicker";
import styles from "./KingdomTester.module.scss";

type Tab = "world" | "hero" | "story" | "diag";
const TABS: Tab[] = ["world", "hero", "story", "diag"];
const HOURS = [{ key: "dawn", h: 5.5 }, { key: "day", h: 12 }, { key: "dusk", h: 19.5 }, { key: "night", h: 23 }] as const;
const SPAWNS = [
  { key: "tester.wolves", v: "wolves" },
  { key: "hud.boss.alpha", v: "alpha" },
  { key: "hud.boss.bear", v: 0 },
  { key: "hud.boss.king", v: 1 },
  { key: "hud.boss.cave", v: 3 },
  { key: "hud.boss.guardian", v: 4 },
] as const;
const EXTRA_SKINS = [100, 101, 102, 103, 104, 105, 106, 107, 108, 110, 111, 112, 113, 114, 115];
const BUY = ["speed:1", "speed:2", "speed:3", "speed:4", "body:1", "body:2", "wings", "parrot", "ocean:110", "ocean:115"];

/** Панель тестировщика. Все действия выполняет и проверяет сервер; здесь только кнопки. */
export default function KingdomTesterPanel({ getClient, getWorld, skins, open, setOpen }: { getClient: () => KingdomClient | null; getWorld: () => KingdomWorld | null; skins: number[]; open: boolean; setOpen: Dispatch<SetStateAction<boolean>> }) {
  const t = useTranslations("kingdom");
  const [tab, setTab] = useState<Tab>("world");
  const [info, setInfo] = useState<TestInfo | null>(null);
  const [status, setStatus] = useState("");
  const [choice, setChoice] = useState<ScenarioChoice | null>(null);
  const [walls, setWalls] = useState(false);
  const [res, setRes] = useState("w");
  const [note, setNote] = useState("");
  const [net, setNet] = useState({ fps: 0, ping: 0 });
  const wallsRef = useRef(walls);
  wallsRef.current = walls;
  const frames = useRef({ n: 0, at: 0 });

  const refresh = useCallback(async () => {
    const started = performance.now();
    const r = await getClient()?.testCommand<TestInfo>("info");
    if (!r?.info) return;
    const now = performance.now();
    const w = getWorld();
    let fps = 0;
    if (w) {
      w.debug ??= { frames: 0, walk: null };
      w.debug.walk = wallsRef.current ? r.info.walk : null;
      const dt = now - frames.current.at;
      if (frames.current.at && dt < 5000 && w.debug.frames >= frames.current.n) fps = Math.round(((w.debug.frames - frames.current.n) * 1000) / dt);
      frames.current = { n: w.debug.frames, at: now };
    }
    setNet({ fps, ping: Math.round(now - started) });
    setInfo(r.info);
    setChoice((c) => c ?? r.info!.scenario ?? { chapter: Math.min(r.info!.story.chapter, r.info!.last) });
  }, [getClient, getWorld]);

  useEffect(() => {
    if (!open) return;
    void refresh();
    // диагностика обновляется раз в секунду, и только пока открыта её вкладка; иначе - реже, чтобы не терять коллизии после перезахода
    const h = setInterval(() => void refresh(), tab === "diag" ? 1000 : 4000);
    return () => clearInterval(h);
  }, [open, tab, refresh]);
  useEffect(() => {
    void refresh();
  }, [walls, refresh]);

  const run = async (op: string, arg?: unknown) => {
    setStatus(t("tester.working"));
    const r = await getClient()?.testCommand(op, arg);
    setStatus(r?.ok ? t("tester.done") : t(r ? "tester.refused" : "tester.offline"));
    // мир мог перезагрузиться: дать клиенту перезайти
    setTimeout(() => void refresh(), 900);
  };

  const btn = (label: string, op: string, arg?: unknown, pressed?: boolean) => (
    <button key={label} type="button" aria-pressed={pressed} onClick={() => void run(op, arg)}>{label}</button>
  );
  const perks = info?.perks;
  const eventLabel = info?.scenario?.event ? t(`tester.scenes.${info.scenario.event}`) : null;

  return (
    <>
      <div className={styles.badge} onPointerDown={(e) => e.stopPropagation()}>
        <span className={styles.mark}>TEST MODE</span>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{t(open ? "tester.hide" : "tester.tools")}</button>
      </div>
      {open ? (
        <div className={styles.panel} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <div className={styles.tabs} role="tablist">
            {TABS.map((id) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{t(`tester.tab.${id}`)}</button>
            ))}
          </div>
          <div className={styles.body}>
            {status ? <p className={styles.status} role="status">{status}</p> : null}
            {tab === "world" && info ? (
              <>
                <p className={styles.label}>{t("tester.teleport")}</p>
                <div className={styles.row}>
                  {info.zone === null ? (
                    <select value="" aria-label={t("tester.teleport")} onChange={(e) => void run("territory", Number(e.target.value))}>
                      <option value="" disabled>{t("tester.pickPlace")}</option>
                      {info.territories.map((id) => (
                        <option key={id} value={id}>{id === 0 ? t("tester.home") : t(`territories.${id}`)}</option>
                      ))}
                    </select>
                  ) : (
                    <select value="" aria-label={t("tester.teleport")} onChange={(e) => void run("point", Number(e.target.value))}>
                      <option value="" disabled>{t("tester.pickPlace")}</option>
                      {info.points.map((id) => (
                        <option key={id} value={id}>{t("tester.point", { n: id })}</option>
                      ))}
                    </select>
                  )}
                </div>
                <p className={styles.label}>{t("tester.time")}</p>
                <div className={styles.row}>{HOURS.map((x) => btn(t(`tester.hours.${x.key}`), "time", x.h))}</div>
                <p className={styles.label}>{t("tester.weather")}</p>
                <div className={styles.row}>{[0, 1, 2, 3].map((k) => btn(t(`tester.sky.${k}`), "weather", k))}</div>
                <div className={styles.row}>
                  <button type="button" aria-pressed={walls} onClick={() => setWalls((v) => !v)}>{t("tester.collisions")}</button>
                </div>
              </>
            ) : null}

            {tab === "hero" && perks ? (
              <>
                <div className={styles.row}>
                  {btn(t("tester.heal"), "heal")}
                  {btn(t("tester.god"), "god", !info.god, info.god)}
                  {btn(t("tester.normal"), "normal")}
                </div>
                <p className={styles.label}>{t("tester.resources")}</p>
                <div className={styles.row}>
                  <select value={res} aria-label={t("tester.resources")} onChange={(e) => setRes(e.target.value)}>
                    {STORE_RES.map((r) => (
                      <option key={r.code} value={r.code}>{t(`res.${r.code}`)}</option>
                    ))}
                  </select>
                  {btn("+50", "give", { code: res, n: 50 })}
                  {btn("+500", "give", { code: res, n: 500 })}
                </div>
                <p className={styles.label}>{t("tester.look")}</p>
                <div className={styles.row}>
                  <select value={perks.skin} aria-label={t("chooseSheep")} onChange={(e) => void run("perks", { skin: Number(e.target.value) })}>
                    {[...new Set([perks.skin, ...skins, ...EXTRA_SKINS])].map((id) => (
                      <option key={id} value={id}>{id >= 100 ? t(`shop.skinName.${id}`) : t("tester.skinN", { n: id })}</option>
                    ))}
                  </select>
                  <select value={perks.speed} aria-label={t("tester.speed")} onChange={(e) => void run("perks", { speed: Number(e.target.value) })}>
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{t("tester.speed")} {n}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.row}>
                  {[0, 1, 2].map((n) => btn(t(`tester.body.${n}`), "perks", { body: n }, perks.body === n))}
                  {btn(t("tester.wings"), "perks", { wings: !perks.wings }, perks.wings)}
                  {btn(t("tester.parrot"), "perks", { parrot: !perks.parrot }, perks.parrot)}
                </div>
                <p className={styles.label}>{t("tester.levels")}</p>
                <div className={styles.row}>{[1, 2, 3, 5].map((n) => btn(String(n), "levels", n))}</div>
                <p className={styles.label}>{t("tester.rubies", { n: perks.rubies })}</p>
                <div className={styles.row}>
                  {btn("+500", "rubies", 500)}
                  <select value="" aria-label={t("tester.buy")} onChange={(e) => void run("buy", e.target.value)}>
                    <option value="" disabled>{t("tester.buy")}</option>
                    {BUY.filter((i) => !perks.owned.includes(i)).map((i) => (
                      <option key={i} value={i}>{i}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}

            {tab === "story" && info && choice ? (
              <>
                <TesterScenarioPicker last={info.last} events={info.events.map((e) => e.id)} value={choice} onChange={setChoice} />
                <div className={styles.row}>{btn(t("tester.start"), "scenario", choice)}</div>
                <div className={styles.row}>
                  {btn("←", "step", -1)}
                  {btn(t("tester.restart"), "restart")}
                  {btn("→", "step", 1)}
                </div>
                <div className={styles.row}>
                  {btn(t("tester.save"), "save")}
                  {info.checkpoint ? btn(t("tester.rollback"), "rollback") : null}
                </div>
                <p className={styles.label}>{t("tester.enemies")}</p>
                <div className={styles.row}>
                  {SPAWNS.map((s) => btn(t(s.key), "spawn", s.v))}
                  {btn(t("tester.clear"), "clear")}
                </div>
                <p className={styles.label}>{t("tester.dialog")}</p>
                <div className={styles.row}>
                  <select value="" aria-label={t("tester.dialog")} onChange={(e) => void run("dialog", Number(e.target.value))}>
                    <option value="" disabled>{t("tester.pickDialog")}</option>
                    {DIALOGS.map((d) => (
                      <option key={d.id} value={d.id}>{d.id} · {t(`dialogs.${d.key}.1`).slice(0, 48)}</option>
                    ))}
                  </select>
                </div>
                <p className={styles.label}>{t("tester.verdict")}</p>
                <div className={styles.row}>
                  <input value={note} maxLength={1000} placeholder={t("tester.note")} aria-label={t("tester.note")} onChange={(e) => setNote(e.target.value)} />
                  {btn(t("tester.pass"), "result", { ok: true, note })}
                  {btn(t("tester.fail"), "result", { ok: false, note })}
                </div>
              </>
            ) : null}

            {tab === "diag" && info ? (
              <pre className={styles.data}>
                {[
                  `FPS: ${net.fps || "…"}`,
                  `Ping: ${net.ping} ms`,
                  `Tick rate: ${info.diag.hz} Hz`,
                  `X/Y: ${info.diag.x}, ${info.diag.y}`,
                  `${t("tester.objects")}: ${info.diag.objects}`,
                  `${t("tester.players")}: ${info.diag.players}`,
                  `${t("tester.clock")}: ${info.diag.hour}:00`,
                  `${t("tester.chapterN", { n: subLabel(info.story.chapter) })}${eventLabel ? ` · ${eventLabel}` : ""}`,
                  ...info.story.goals.map((g) => `  ${g.kind}: ${g.have}/${g.need}`),
                  `${t("tester.flags")}: ${JSON.stringify(info.story.flags)}`,
                ].join("\n")}
              </pre>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
