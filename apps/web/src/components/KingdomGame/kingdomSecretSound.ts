/**
 * Окружение секретной ветки «Алмазные врата»: тихое гудение у врат, хрустальный звон у странного камня и у святилища.
 * Короткий синтез на Web Audio (без файлов), позиционный; ничего не играет, пока рядом нет источника.
 */
import { spatialMix } from "./kingdomAmbience";
import { playSynth, audioReady } from "./kingdomSound";
import { SECRET, SECRET_KEY_ROCK } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

function tone(c: AudioContext, out: AudioNode, f0: number, f1: number, peak: number, attack: number, decay: number, at = 0) {
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime + at;
  o.type = "sine";
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

/** Низкое гудение врат: два слегка расстроенных тона. */
function gateHum(c: AudioContext, out: AudioNode) {
  tone(c, out, 110, 108, 0.3, 0.6, 2.2);
  tone(c, out, 165.6, 164, 0.18, 0.8, 2);
  tone(c, out, 880, 870, 0.05, 0.4, 1.6, 0.3);
}

/** Тихий звон кристалла. */
function crystalChime(c: AudioContext, out: AudioNode, base: number) {
  tone(c, out, base, base * 0.998, 0.2, 0.01, 1.4);
  tone(c, out, base * 1.5, base * 1.5, 0.08, 0.02, 1.1, 0.06);
}

export class SecretSound {
  private nextGate = 0;
  private nextRock = 0;
  private nextSanct = 0;

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || !audioReady()) return;
    if (w.myZone === SECRET.sanctum) {
      // святилище: собственный фон - эхо-гул и редкие хрустальные ноты (в бою - чаще)
      if (now >= this.nextSanct) {
        const fight = w.beast?.type === 4;
        this.nextSanct = now + (fight ? 1400 : 2600) + Math.random() * 2600;
        const a = Math.random() * Math.PI * 2;
        const x = me.x + Math.cos(a) * 240;
        const y = me.y + Math.sin(a) * 240;
        const mix = spatialMix(me, { x, y }, 420);
        playSynth((c, out) => crystalChime(c, out, [523, 659, 784, 988][Math.floor(Math.random() * 4)]), 0.5 * Math.max(0.35, mix.gain), mix.pan, 3);
        if (!fight && Math.random() < 0.4) playSynth((c, out) => tone(c, out, 82, 78, 0.22, 1.2, 2.4), 0.5, 0, 4);
      }
      return;
    }
    if (w.myZone >= 0) return;
    const gate = spatialMix(me, SECRET.gate, 520);
    if (gate.gain > 0.03 && now >= this.nextGate) {
      this.nextGate = now + 3600;
      playSynth(gateHum, (w.secretOpen ? 0.7 : 0.5) * gate.gain, gate.pan, 4);
    }
    if (!(w.secret.k & SECRET_KEY_ROCK) && w.chapter >= 15) {
      const rock = spatialMix(me, SECRET.rock, 380);
      if (rock.gain > 0.03 && now >= this.nextRock) {
        this.nextRock = now + 2400 + Math.random() * 1600;
        playSynth((c, out) => crystalChime(c, out, 1175), 0.28 * rock.gain, rock.pan, 3);
      }
    }
  }

  dispose() {
    this.nextGate = this.nextRock = this.nextSanct = 0;
  }
}
