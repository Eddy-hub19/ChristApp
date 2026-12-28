"use client";

/** Вкладка «Управление»: статус, чувствительность, вибрация, индикатор, калибровка и переназначение кнопок. */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Slider } from "../KingdomVolume";
import { AXIS_NAMES, PAD_ACTIONS, glyphKind, glyphText, profileFor, saveProfile, setPadPrefs, type AxisName, type Binding, type GlyphKind, type PadAction, type Profile } from "./config";
import { activePad, rumble, setCapture, setMonitor } from "./manager";
import { useInputMode, usePadPrefs, usePadStatus } from "./useKingdomPad";
import s from "../KingdomSettings.module.scss";

type Step = { kind: "neutral" } | { kind: "axis"; name: AxisName } | { kind: "button"; action: PadAction };
const FULL: Step[] = [{ kind: "neutral" }, ...AXIS_NAMES.map((name) => ({ kind: "axis" as const, name })), ...PAD_ACTIONS.map((action) => ({ kind: "button" as const, action }))];
/** Шаг без ответа пропускается: так калибровку можно пройти одним геймпадом. */
const STEP_MS = 8000;

function Switch({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  const t = useTranslations("kingdom");
  return (
    <button type="button" className={s.row} role="switch" aria-checked={on} onClick={onClick}>
      <span>{label}</span>
      <b>{on ? t("sound.on3") : t("sound.off3")}</b>
    </button>
  );
}

/** Захват следующего сигнала: сначала всё отпущено, затем первая нажатая кнопка или отклонённая ось. */
function listen(step: Step, center: number[], done: (result: Binding | { i: number; sign: 1 | -1 } | number[] | null) => void) {
  const started = performance.now();
  let armed = false;
  let rest: number[] = [];
  let buttons: boolean[] = [];
  let best: { a: number; v: number; rest: number; at: number } | null = null;
  setCapture((pad, now) => {
    const finish = (r: Parameters<typeof done>[0]) => {
      setCapture(null);
      done(r);
    };
    if (step.kind === "neutral") {
      if (now - started > 1200) finish([...pad.axes]);
      return;
    }
    if (now - started > STEP_MS) return finish(null);
    if (!armed) {
      const quiet = !pad.buttons.some((b) => b.pressed) && pad.axes.every((x, i) => Math.abs(x - (center[i] ?? 0)) < 0.25);
      if (!quiet && now - started < 1500) return;
      armed = true;
      rest = [...pad.axes];
      buttons = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      return;
    }
    if (step.kind === "button") {
      const b = pad.buttons.findIndex((x, i) => (x.pressed || x.value > 0.5) && !buttons[i]);
      if (b >= 0) return finish({ b });
    }
    // самая отклонённая ось; чуть ждём, чтобы стик дошёл до края
    pad.axes.forEach((v, a) => {
      const d = Math.abs(v - rest[a]);
      if (d > 0.5 && (!best || d > Math.abs(best.v - best.rest) + 0.02)) best = { a, v, rest: rest[a], at: best?.at ?? now };
    });
    const hit = best as { a: number; v: number; rest: number; at: number } | null;
    if (!hit || now - hit.at < 160) return;
    if (step.kind === "axis") finish({ i: hit.a, sign: hit.v > hit.rest ? 1 : -1 });
    else finish({ a: hit.a, v: hit.v, rest: hit.rest });
  });
}

export default function PadSettings() {
  const t = useTranslations("kingdom.pad");
  const status = usePadStatus();
  const mode = useInputMode();
  const prefs = usePadPrefs();
  const [run, setRun] = useState<{ steps: Step[]; at: number } | null>(null);
  const [map, setMap] = useState(false);
  const draft = useRef<{ profile: Profile; base: Profile; center: number[] } | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);
  const pad = status.connected ? activePad() : null;
  const profile = pad ? profileFor(pad) : null;
  const kind = pad ? glyphKind(pad.id) : "xbox";

  // индикатор пишет прямо в DOM: без рендера React на каждый опрос
  useEffect(() => {
    setMonitor((p) => {
      const el = liveRef.current;
      if (!el) return;
      const b = p.buttons.map((x, i) => `<i data-on="${x.pressed ? 1 : 0}">${i + 1}</i>`).join("");
      const a = p.axes.map((v, i) => `<em>${i}<u><s style="left:${Math.max(0, Math.min(100, (v + 1) * 50)).toFixed(0)}%"></s></u>${v.toFixed(2)}</em>`).join("");
      const html = `<div>${b}</div>${a}`;
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    return () => {
      setMonitor(null);
      setCapture(null);
    };
  }, []);

  useEffect(() => {
    if (!run || !draft.current) return;
    const step = run.steps[run.at];
    const d = draft.current;
    listen(step, d.center, (result) => {
      if (step.kind === "neutral" && Array.isArray(result)) d.center = result;
      else if (step.kind === "axis" && result && "sign" in result) d.profile.axes[step.name] = { i: result.i, sign: result.sign, center: Math.abs(d.center[result.i] ?? 0) < 0.6 ? (d.center[result.i] ?? 0) : 0 };
      else if (step.kind === "button" && result && ("b" in result || "a" in result)) d.profile.buttons[step.action] = result;
      if (run.at + 1 < run.steps.length) setRun({ steps: run.steps, at: run.at + 1 });
      else {
        // без «подтвердить», «назад» и настроек из игры не выйти: пропущенные берём из прежней раскладки
        for (const key of ["confirm", "back", "menu", "radial"] as const) d.profile.buttons[key] ??= d.base.buttons[key];
        const got = Object.values(d.profile.axes).some(Boolean) || Object.keys(d.profile.buttons).length > 3;
        if (status.id && got) saveProfile(status.id, d.profile);
        setRun(null);
      }
    });
    return () => setCapture(null);
  }, [run, status.id]);

  const begin = (steps: Step[], full: boolean) => {
    const p = activePad();
    if (!p) return;
    const base = profileFor(p);
    // при полной калибровке старые назначения не переносятся
    draft.current = { base, profile: full ? { buttons: {}, axes: { lx: null, ly: null, rx: null, ry: null } } : { buttons: { ...base.buttons }, axes: { ...base.axes } }, center: [...p.axes] };
    setRun({ steps, at: 0 });
  };
  const flip = (name: AxisName) => {
    const m = profile?.axes[name];
    if (!pad || !profile || !m) return;
    saveProfile(pad.id, { buttons: profile.buttons, axes: { ...profile.axes, [name]: { ...m, sign: m.sign === 1 ? -1 : 1 } } });
  };

  const step = run?.steps[run.at];
  const prompt = !step ? "" : step.kind === "neutral" ? t("cal.neutral") : step.kind === "axis" ? t(`cal.${step.name}`) : t("cal.press", { action: t(`action.${step.action}`) });
  const slider = (label: string, value: number, min: number, max: number, onChange: (v: number) => void) => (
    <Slider label={label} value={Math.round(((value - min) / (max - min)) * 100) / 100} onChange={(v) => onChange(Math.round((min + v * (max - min)) * 100) / 100)} />
  );

  return (
    <>
      <small>{status.connected ? `${status.id} · ${t("counts", { b: status.buttons, a: status.axes })}` : t("none")}</small>
      {status.connected && !status.standard && !status.calibrated ? <small>{t("needCal")}</small> : null}
      <style>{`.kg-live div{display:flex;flex-wrap:wrap;gap:3px}.kg-live i{font:600 9px/18px system-ui;width:18px;text-align:center;border-radius:9px;border:1px solid rgba(255,255,255,.25)}.kg-live i[data-on="1"]{background:#ffd36a;color:#223036}.kg-live em{display:flex;align-items:center;gap:6px;font:normal 9px system-ui}.kg-live u{position:relative;flex:1;height:5px;background:rgba(255,255,255,.14);border-radius:3px;text-decoration:none}.kg-live s{position:absolute;top:-2px;width:3px;height:9px;background:#ffd36a;text-decoration:none}`}</style>
      {status.connected ? <div ref={liveRef} className="kg-live" aria-hidden style={{ display: "grid", gap: 3 }} /> : null}

      {run ? (
        <>
          <small role="status">
            {run.at + 1}/{run.steps.length}. {prompt}
          </small>
          <button type="button" className={s.row} onClick={() => setRun(run.at + 1 < run.steps.length ? { steps: run.steps, at: run.at + 1 } : null)}>
            <span>{t("cal.skip")}</span>
          </button>
          <button type="button" className={s.row} onClick={() => setRun(null)}>
            <span>{t("cal.cancel")}</span>
          </button>
        </>
      ) : status.connected ? (
        <button type="button" className={s.row} onClick={() => begin(FULL, true)}>
          <span>{t("cal.start")}</span>
        </button>
      ) : null}

      {slider(t("sensL"), prefs.sensL, 0.5, 2, (sensL) => setPadPrefs({ sensL }))}
      {slider(t("sensR"), prefs.sensR, 0.5, 2, (sensR) => setPadPrefs({ sensR }))}
      {slider(t("dead"), prefs.dead, 0.05, 0.45, (dead) => setPadPrefs({ dead }))}
      <Switch label={t("vibro")} on={prefs.vibro} onClick={() => setPadPrefs({ vibro: !prefs.vibro })} />
      {prefs.vibro ? slider(t("power"), prefs.power, 0.1, 1, (power) => setPadPrefs({ power })) : null}
      {status.connected && !status.vibration ? <small>{t("noVibro")}</small> : null}
      {prefs.vibro && status.vibration && mode === "pad" ? (
        <button type="button" className={s.row} onClick={() => rumble("hurt")}>
          <span>{t("testVibro")}</span>
        </button>
      ) : null}
      <Switch label={t("invertX")} on={prefs.invertX} onClick={() => setPadPrefs({ invertX: !prefs.invertX })} />
      <Switch label={t("invertY")} on={prefs.invertY} onClick={() => setPadPrefs({ invertY: !prefs.invertY })} />
      <label className={s.field}>
        <span>{t("consoleMode")}</span>
        <select value={prefs.consoleMode} onChange={(e) => setPadPrefs({ consoleMode: e.target.value as "auto" | "on" | "off" })}>
          {(["auto", "on", "off"] as const).map((m) => (
            <option key={m} value={m}>
              {t(`consoleModes.${m}`)}
            </option>
          ))}
        </select>
      </label>
      <label className={s.field}>
        <span>{t("scale")}</span>
        <select value={prefs.uiScale} onChange={(e) => setPadPrefs({ uiScale: Number(e.target.value) })}>
          {[1, 1.25, 1.5, 1.75].map((n) => (
            <option key={n} value={n}>
              {Math.round(n * 100)}%
            </option>
          ))}
        </select>
      </label>
      <Switch label={t("hideTouch")} on={prefs.hideTouch} onClick={() => setPadPrefs({ hideTouch: !prefs.hideTouch })} />
      <Switch
        label={t("tv")}
        on={prefs.tv}
        onClick={() => {
          setPadPrefs({ tv: !prefs.tv });
          // полный экран браузер разрешает только по настоящему нажатию; с геймпада просто не сработает
          if (!prefs.tv) void document.documentElement.requestFullscreen?.().catch(() => {});
          else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        }}
      />
      <label className={s.field}>
        <span>{t("glyphs")}</span>
        <select value={prefs.glyphs} onChange={(e) => setPadPrefs({ glyphs: e.target.value as "auto" | GlyphKind })}>
          {(["auto", "xbox", "ps", "switch", "generic"] as const).map((g) => (
            <option key={g} value={g}>
              {t(`glyph.${g}`)}
            </option>
          ))}
        </select>
      </label>

      <button type="button" className={s.row} aria-expanded={map} onClick={() => setMap((v) => !v)}>
        <span>{t("layout")}</span>
        <b>{map ? "−" : "+"}</b>
      </button>
      {map && pad && profile ? (
        <>
          {AXIS_NAMES.map((name) => (
            <div key={name} style={{ display: "flex", gap: 6 }}>
              <button type="button" className={s.row} style={{ flex: 1 }} onClick={() => begin([{ kind: "axis", name }], false)}>
                <span>{t(`axis.${name}`)}</span>
                <b>{profile.axes[name] ? `${profile.axes[name].i}${profile.axes[name].sign < 0 ? " ⇄" : ""}` : "—"}</b>
              </button>
              <button type="button" className={s.row} style={{ width: "auto" }} aria-label={t("invertAxis")} title={t("invertAxis")} onClick={() => flip(name)}>
                ⇄
              </button>
            </div>
          ))}
          {PAD_ACTIONS.map((action) => {
            const bind = profile.buttons[action];
            return (
              <button key={action} type="button" className={s.row} onClick={() => begin([{ kind: "button", action }], false)}>
                <span>{t(`action.${action}`)}</span>
                <b>{!bind ? "—" : "a" in bind ? `${t("axisShort")} ${bind.a}` : glyphText(kind, action, profile)}</b>
              </button>
            );
          })}
        </>
      ) : null}
      {status.calibrated ? (
        <button type="button" className={s.row} onClick={() => saveProfile(status.id, null)}>
          <span>{t("reset")}</span>
        </button>
      ) : null}
    </>
  );
}
