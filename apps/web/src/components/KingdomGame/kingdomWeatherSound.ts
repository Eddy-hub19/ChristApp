import { synthBus, trackAmbientSource } from "./kingdomSound";
import { rainStrength } from "./kingdomWeather";
import type { KingdomWorld } from "./kingdomWorld";

function rainBuffer(c: AudioContext) {
  const b = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
  const data = b.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < data.length; i++) {
    const noise = Math.random() * 2 - 1;
    smooth += (noise - smooth) * 0.12;
    data[i] = 0.22 * noise + 0.78 * smooth;
  }
  return b;
}

const THUNDER_DELAY = [690, 950, 1260];
const THUNDER_FREQ = [112, 147, 92];

type RainVoice = { source: AudioBufferSourceNode; gain: GainNode; air: BiquadFilterNode };
type ThunderVoice = { source: AudioBufferSourceNode; gain: GainNode };

export class WeatherSound {
  private rain?: RainVoice;
  private thunder?: ThunderVoice;
  private heard = -Infinity;
  private world?: KingdomWorld;
  private buffer?: AudioBuffer;

  update(world: KingdomWorld, now: number) {
    if (this.world !== world) {
      this.dispose();
      this.world = world;
      this.heard = -Infinity;
    }
    const bus = synthBus("ambient");
    if (!bus || !world.me?.online) {
      this.dispose();
      return;
    }
    const { c, out } = bus;
    const clock = world.clockMs(now);
    const rain = rainStrength(world.weather, clock);
    const outside = world.myZone < 0;
    if (rain > 0.008 && outside && !this.rain) {
      const gain = c.createGain(), air = c.createBiquadFilter(), source = c.createBufferSource();
      gain.gain.value = 0;
      air.type = "bandpass";
      air.frequency.value = 1900;
      air.Q.value = 0.42;
      this.buffer ??= rainBuffer(c);
      source.buffer = this.buffer;
      source.loop = true;
      source.connect(air).connect(gain).connect(out);
      trackAmbientSource(source, air);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start();
      this.rain = { source, gain, air };
    }
    if (this.rain) {
      this.rain.gain.gain.setTargetAtTime(outside ? rain * 0.85 : 0, c.currentTime, 0.2);
      this.rain.air.frequency.setTargetAtTime(1600 + rain * 750, c.currentTime, 0.3);
      if (rain <= 0.008) this.stopRain();
    }
    if (this.thunder && !outside) this.thunder.gain.gain.setTargetAtTime(0, c.currentTime, 0.07);

    const variant = world.thunderVariant;
    const age = clock - world.lightningAt - (THUNDER_DELAY[variant] ?? THUNDER_DELAY[0]);
    if (this.heard === world.lightningAt || age < 0) return;
    this.heard = world.lightningAt;
    if (!outside || age > 850) return;
    const freq = THUNDER_FREQ[variant] ?? THUNDER_FREQ[0];
    const length = 3.4 + variant * 0.65;
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
    const data = b.getChannelData(0);
    const lp = 1 - Math.exp(-2 * Math.PI * freq / c.sampleRate);
    let bass = 0, rumble = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / c.sampleRate;
      bass += (Math.random() * 2 - 1 - bass) * lp;
      rumble += (bass - rumble) * lp * 0.65;
      const swell = (1 - Math.exp(-t * 17)) * Math.exp(-t * 1.1);
      data[i] = rumble * 9 * swell * (0.78 + 0.22 * Math.sin(t * (6 + variant)));
    }
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = b;
    gain.gain.value = 0.76;
    source.connect(gain).connect(out);
    trackAmbientSource(source);
    const voice = { source, gain };
    this.thunder = voice;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.thunder === voice) this.thunder = undefined;
    };
    source.start();
  }

  private stopRain() {
    const voice = this.rain;
    if (!voice) return;
    this.rain = undefined;
    const now = voice.gain.context.currentTime;
    voice.gain.gain.setTargetAtTime(0, now, 0.07);
    voice.source.stop(now + 0.35);
  }

  dispose() {
    this.stopRain();
    if (this.thunder) {
      this.thunder.source.stop();
      this.thunder = undefined;
    }
  }
}
