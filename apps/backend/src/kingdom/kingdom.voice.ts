import { createHmac } from 'node:crypto';

/**
 * Голосовой чат королевства: сервер только пересылает сигнальные сообщения WebRTC (SDP, ICE) партнёру той же комнаты.
 * Аудио идёт напрямую между браузерами (peer-to-peer, Opus), через сервер не проходит и нигде не хранится.
 */
export type VoiceSignal =
  | { k: 'd'; t: 'offer' | 'answer'; s: string }
  | { k: 'c'; c: string; m: string | null; i: number | null }
  | { k: 'h' }
  | { k: 'b' };

const SDP_MAX = 16_000;
const CAND_MAX = 1_000;

/** Оставляем только известные поля известного вида и размера; всё остальное отбрасывается. */
export function sanitizeVoiceSignal(raw: unknown): VoiceSignal | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  switch (o.k) {
    case 'd':
      if ((o.t !== 'offer' && o.t !== 'answer') || typeof o.s !== 'string' || o.s.length === 0 || o.s.length > SDP_MAX) return null;
      return { k: 'd', t: o.t, s: o.s };
    case 'c': {
      if (typeof o.c !== 'string' || o.c.length > CAND_MAX) return null;
      const m = typeof o.m === 'string' && o.m.length <= 64 ? o.m : null;
      const i = typeof o.i === 'number' && Number.isInteger(o.i) && o.i >= 0 && o.i < 16 ? o.i : null;
      return { k: 'c', c: o.c, m, i };
    }
    case 'h':
      return { k: 'h' };
    case 'b':
      return { k: 'b' };
    default:
      return null;
  }
}

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const list = (v: string | undefined): string[] => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);

/**
 * STUN из KINGDOM_VOICE_STUN (по умолчанию публичные серверы Google). TURN необязателен:
 * KINGDOM_VOICE_TURN_URLS + либо KINGDOM_VOICE_TURN_SECRET (временные логины, coturn `use-auth-secret`), либо KINGDOM_VOICE_TURN_USER/CREDENTIAL.
 */
export function voiceIceServers(uid: string, env: NodeJS.ProcessEnv = process.env, nowMs = Date.now()): IceServer[] {
  const stun = list(env.KINGDOM_VOICE_STUN);
  const out: IceServer[] = [{ urls: stun.length ? stun : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const turn = list(env.KINGDOM_VOICE_TURN_URLS);
  if (turn.length) {
    const secret = env.KINGDOM_VOICE_TURN_SECRET;
    if (secret) {
      const username = `${Math.floor(nowMs / 1000) + 6 * 3600}:${uid}`;
      out.push({ urls: turn, username, credential: createHmac('sha1', secret).update(username).digest('base64') });
    } else if (env.KINGDOM_VOICE_TURN_USER && env.KINGDOM_VOICE_TURN_CREDENTIAL) {
      out.push({ urls: turn, username: env.KINGDOM_VOICE_TURN_USER, credential: env.KINGDOM_VOICE_TURN_CREDENTIAL });
    }
  }
  return out;
}
