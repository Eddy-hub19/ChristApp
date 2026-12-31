import { GEAR_GAP, GEAR_SFX, playGear, type GearSfx } from "./kingdomGearSound";

export type Sfx = GearSfx | "forge" | "chop" | "mine" | "fruit" | "build" | "sword" | "hurt" | "wolf" | "birth" | "rescue" | "chapter" | "tap" | "chatIn" | "chatOut" | "emote" | "buy" | "drop" | "sheathe" | "eagle";

const KEY = "kingdom.sound";
const last: Partial<Record<Sfx, number>> = {};
/** Минимальная пауза между одинаковыми звуками, мс: частые события не превращаются в кашу. */
const GAP: Record<Sfx, number> = { ...GEAR_GAP, forge: 250, chop: 140, mine: 140, fruit: 120, build: 300, sword: 120, hurt: 250, wolf: 3000, birth: 600, rescue: 600, chapter: 1000, tap: 60, chatIn: 400, chatOut: 200, emote: 200, buy: 300, drop: 150, sheathe: 200, eagle: 900 };

export interface SoundSettings {
  master: number;
  ambient: number;
  effects: number;
  spatial: boolean;
  muted: boolean;
  /** Звук входящих сообщений чата. */
  chat: boolean;
  /** Голос попугая. */
  parrot: boolean;
}

export const defaultSound: SoundSettings = { master: 0.85, ambient: 0.6, effects: 1, spatial: true, muted: false, chat: true, parrot: true };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
let settings: SoundSettings | undefined;
export function soundSettings(): SoundSettings {
  if (settings) return settings;
  const result = { ...defaultSound };
  try {
    result.muted = localStorage.getItem(KEY) === "0";
    const stored = JSON.parse(localStorage.getItem(KEY + ".mix") ?? "{}");
    for (const key of ["master", "ambient", "effects"] as const) {
      if (Number.isFinite(stored[key])) result[key] = clamp(stored[key]);
    }
    if (typeof stored.spatial === "boolean") result.spatial = stored.spatial;
    if (typeof stored.chat === "boolean") result.chat = stored.chat;
      if (typeof stored.parrot === "boolean") result.parrot = stored.parrot;
  } catch { /* Storage may be unavailable. */ }
  return settings = result;
}

export function updateSound(change: Partial<SoundSettings>) {
  settings = { ...soundSettings(), ...change };
  try {
    localStorage.setItem(KEY, settings.muted ? "0" : "1");
    localStorage.setItem(KEY + ".mix", JSON.stringify(settings));
  } catch { /* Keep session settings. */ }
  if (engine) applyMix(engine);
  return settings;
}
/** Голосовой чат: свои настройки (отдельный ключ), не трогают микс игровых звуков. */
export interface VoiceSettings {
  /** Голосовой чат включён (выкл. - соединения нет совсем, кнопка скрыта). */
  enabled: boolean;
  /** Громкость голоса напарника 0..1. */
  volume: number;
  /** Не слушать напарника (соединение остаётся, но звука нет). */
  mutePartner: boolean;
}
export const defaultVoice: VoiceSettings = { enabled: true, volume: 1, mutePartner: false };
let voiceCfg: VoiceSettings | undefined;
export function voiceSettings(): VoiceSettings {
  if (voiceCfg) return voiceCfg;
  const result = { ...defaultVoice };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY + ".voice") ?? "{}");
    if (Number.isFinite(stored.volume)) result.volume = clamp(stored.volume);
    // выключателей голосового чата в настройках нет: старые «выкл» не восстанавливаем, иначе включить было бы нечем
  } catch { /* Storage may be unavailable. */ }
  return voiceCfg = result;
}
export function updateVoice(change: Partial<VoiceSettings>): VoiceSettings {
  voiceCfg = { ...voiceSettings(), ...change };
  try {
    localStorage.setItem(KEY + ".voice", JSON.stringify(voiceCfg));
  } catch { /* Keep session settings. */ }
  return voiceCfg;
}

export const soundOn = () => !soundSettings().muted;
export const setSoundOn = (v: boolean) => updateSound({ muted: !v });

type Channel = "ambient" | "effects";
function createEngine(c: AudioContext) {
  const master = c.createGain();
  master.connect(c.destination);
  const ambient = c.createGain(), effects = c.createGain();
  ambient.connect(master);
  effects.connect(master);
  return { c, master, ambient, effects, active: 0, synths: 0, ambientSources: 0, abort: new AbortController(),
    cache: new Map<string, Promise<AudioBuffer | null>>() };
}
type Engine = ReturnType<typeof createEngine>;
let engine: Engine | undefined;

let hushed = false;
/** Приглушить звуки мира (под вступительным мультфильмом) и вернуть обратно. */
export function hushAmbient(on: boolean) {
  hushed = on;
  if (engine) applyMix(engine);
}

function applyMix(e: Engine) {
  const s = soundSettings(), now = e.c.currentTime;
  e.master.gain.setTargetAtTime(s.muted ? 0 : s.master, now, 0.035);
  e.ambient.gain.setTargetAtTime(hushed ? 0 : s.ambient, now, 0.3);
  e.effects.gain.setTargetAtTime(s.effects, now, 0.06);
}

export function unlockSound() {
  if (typeof window === "undefined" || document.hidden || !soundOn()) return;
  try {
    if (!engine) {
      const C = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      engine = createEngine(new C());
      applyMix(engine);
    }
    if (engine.c.state !== "running") void engine.c.resume().catch(() => {});
  } catch { /* Audio output unavailable. */ }
}

export function visibilitySound() {
  if (!engine) return;
  if (document.hidden) void engine.c.suspend().catch(() => {});
  else unlockSound();
}

export function disposeSound() {
  if (!engine) return;
  const old = engine;
  engine = undefined;
  old.abort.abort();
  old.cache.clear();
  void old.c.close().catch(() => {});
  for (const k of Object.keys(last) as Sfx[]) delete last[k];
}

function load(e: Engine, file: string) {
  let cached = e.cache.get(file);
  if (!cached) {
    cached = fetch("/kingdom/audio/" + file + ".mp3", { signal: e.abort.signal })
      .then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); })
      .then(bytes => e.c.decodeAudioData(bytes))
      .catch(() => { e.cache.delete(file); return null; });
    e.cache.set(file, cached);
  }
  return cached;
}

/** Запись для слоёв, которые сами управляют источником (петли погоды): тот же кеш и та же отмена загрузки, что у остальных звуков. */
export function loadClip(file: string): Promise<AudioBuffer | null> {
  return engine ? load(engine, file) : Promise.resolve(null);
}

export interface Voice {
  mix(volume: number, pan: number): void;
  /** fade - постоянная времени затухания, с (по умолчанию 0.045: быстрый обрыв; для долгих звуков больше). */
  stop(fade?: number): void;
  ended: boolean;
}

export function activeAudioSources() { return engine ? engine.active + engine.synths + engine.ambientSources : 0; }

export function trackAmbientSource(source: AudioScheduledSourceNode, filter?: AudioNode) {
  const e = engine;
  if (!e || source.context !== e.c) return;
  e.ambientSources++;
  source.addEventListener("ended", () => {
    e.ambientSources--;
    filter?.disconnect();
  }, { once: true });
}

export function audioReady() {
  return engine?.c.state === "running" && !document.hidden && soundOn();
}

/** Reserve two voices for immediate player actions. Recheck capacity after asynchronous decoding. */
export async function sample(file: string, channel: Channel, loop: boolean, rate: number, priority = false, valid = () => true, lowpass = 0): Promise<Voice | null> {
  const e = engine;
  const limit = priority ? 8 : 6;
  if (!e || !audioReady() || e.active >= limit) return null;
  const buffer = await load(e, file);
  if (!buffer || engine !== e || !audioReady() || e.active >= limit || !valid()) return null;
  const c = e.c, source = c.createBufferSource(), gain = c.createGain(), pan = c.createStereoPanner();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  gain.gain.value = 0;
  let filter: BiquadFilterNode | undefined;
  if (lowpass > 0) {
    // срезаем резкие верха: мягкий фильтр без резонанса
    filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    filter.Q.value = 0.4;
    source.connect(filter).connect(gain);
  } else source.connect(gain);
  gain.connect(pan).connect(e[channel]);
  let stopping = false;
  const voice: Voice = {
    ended: false,
    mix(volume, position) {
      if (stopping || voice.ended) return;
      gain.gain.setTargetAtTime(volume, c.currentTime, priority ? 0.002 : loop ? 0.18 : 0.025);
      pan.pan.setTargetAtTime(soundSettings().spatial ? position : 0, c.currentTime, 0.12);
    },
    stop(fade = 0.045) {
      if (stopping || voice.ended) return;
      stopping = true;
      gain.gain.setTargetAtTime(0, c.currentTime, fade);
      source.stop(c.currentTime + Math.max(0.22, fade * 5));
    },
  };
  source.onended = () => {
    voice.ended = true;
    e.active--;
    source.disconnect(); filter?.disconnect(); gain.disconnect(); pan.disconnect();
  };
  e.active++;
  source.start();
  return voice;
}

let chatBusyUntil = 0;
/**
 * Входящее сообщение чата: короткий (около 0,3 с) двухнотный «динь», синтез в общем движке (без файлов и отдельного AudioContext).
 * Без панорамы: от расстояния до напарника не зависит. Пока звучит предыдущий, новый не запускается, поэтому звуки не накладываются.
 */
export function playChatIn(now = Date.now()) {
  if (!soundSettings().chat || now < chatBusyUntil) return;
  const before = engine?.synths ?? 0;
  playSynth((c, out) => {
    const t0 = c.currentTime;
    for (const [i, hz] of [988, 1319].entries()) {
      const at = t0 + i * 0.11, osc = c.createOscillator(), g = c.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.32, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.19);
    }
  }, 1, 0, 0.4, true);
  if ((engine?.synths ?? 0) > before) chatBusyUntil = now + 320;
}

export function playSfx(name: Sfx, now = Date.now()) {
  if (name === "chatIn") {
    if (audioReady() && soundSettings().effects) playChatIn(now);
    return;
  }
  if (!audioReady() || !soundSettings().effects || now - (last[name] ?? -1e9) < GAP[name]) return;
  last[name] = now;
  if (GEAR_SFX.includes(name)) {
    playSynth((c, out) => playGear(name as GearSfx, c, out), 1, 0, name === "townhall" ? 2 : 0.75, true);
    return;
  }
  if (name === "eagle") {
    // резкий орлиный крик: два нисходящих свиста
    playSynth((c, out) => {
      for (const [at, from, to] of [[0, 2600, 1700], [0.34, 2900, 1500]] as const) {
        const t0 = c.currentTime + at;
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(from, t0);
        osc.frequency.exponentialRampToValueAtTime(to, t0 + 0.28);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
        osc.connect(g).connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.32);
      }
    }, 1, 0, 1, true);
    return;
  }
  if (name === "forge") {
    void sample("effects/hammer", "effects", false, 1, true).then(v => v?.mix(1, 0));
    return;
  }
  const rate = name === "mine" || name === "chop" ? 0.94 + Math.random() * 0.12 : 1;
  void sample("effects/" + name, "effects", false, rate, true).then(v => v?.mix(1, 0));
}

/** Синтезированный звук в канал эффектов с громкостью и панорамой (для позиционных звуков без файлов). */
export function playSynth(draw: (c: AudioContext, out: AudioNode) => void, volume = 1, pan = 0, seconds = 4.5, priority = false) {
  const e = engine;
  if (!e || !audioReady() || !soundSettings().effects || e.synths >= (priority ? 12 : 8) || volume < 0.01) return;
  const { c } = e;
  const gain = c.createGain();
  gain.gain.value = volume;
  const panner = soundSettings().spatial && Math.abs(pan) > 0.01 ? c.createStereoPanner() : null;
  if (panner) {
    panner.pan.value = pan;
    gain.connect(panner).connect(e.effects);
  } else gain.connect(e.effects);

  // Тишина в конце эффекта освобождает всю одноразовую ветку по времени AudioContext.
  const tail = c.createConstantSource();
  tail.offset.value = 0;
  tail.connect(gain);
  e.synths++;
  tail.onended = () => {
    e.synths--;
    tail.disconnect();
    gain.disconnect();
    panner?.disconnect();
  };
  tail.start();
  tail.stop(c.currentTime + seconds);
  draw(c, gain);
}

/** Шина эффектов для долгих синтезированных звуков (костёр): контекст и выход, пока звук включён. */
export function synthBus(channel: Channel = "effects"): { c: AudioContext; out: AudioNode } | null {
  return engine && audioReady() && soundSettings()[channel] ? { c: engine.c, out: engine[channel] } : null;
}

/** Шина для звуков, которые синтезируются на лету (зима): тот же контекст и те же громкости. */
export function audioBus(channel: "ambient" | "effects"): { c: AudioContext; out: GainNode } | null {
  return engine && audioReady() ? { c: engine.c, out: engine[channel] } : null;
}
