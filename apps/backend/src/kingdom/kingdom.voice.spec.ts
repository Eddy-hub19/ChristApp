import { KingdomManager } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';
import { sanitizeVoiceSignal, voiceIceServers } from './kingdom.voice';

function make() {
  const sent: { to: string; ev: string; p: any }[] = [];
  const m = new KingdomManager({
    store: new MemStore(),
    send: (to, ev, p) => sent.push({ to, ev, p }),
    claimed: async () => [],
    nameOf: async (u) => `N-${u}`,
    reward: async () => ({ rubies: 0, balance: 0, duplicate: false }),
  });
  return { m, sent };
}
const OFFER = { k: 'd', t: 'offer', s: 'v=0\r\n' };

describe('голосовой чат: сигналинг', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('сигнал уходит только партнёру той же комнаты; чужой и одиночный не получают', async () => {
    const { m, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 1, { action: 'join', code: a.welcome.code });
    // посторонний игрок в другом королевстве
    const x: any = await m.enter('cx', 'X', 'X', 0, { action: 'create', mode: 'coop' });
    await m.enter('cy', 'Y', 'Y', 1, { action: 'join', code: x.welcome.code });
    sent.length = 0;
    expect(m.voice('ca', OFFER)).toBe(true);
    expect(sent).toEqual([{ to: 'cb', ev: 'vs', p: { f: 0, d: OFFER } }]);
    sent.length = 0;
    expect(m.voice('cy', { k: 'h' })).toBe(true);
    expect(sent).toEqual([{ to: 'cx', ev: 'vs', p: { f: 1, d: { k: 'h' } } }]);
    // неизвестное соединение (не в комнате) - нельзя
    expect(m.voice('nobody', OFFER)).toBe(false);
    sent.length = 0;
    // партнёр вышел: некому слать
    m.leave('cb');
    sent.length = 0;
    expect(m.voice('ca', OFFER)).toBe(false);
    expect(sent.filter((s) => s.ev === 'vs')).toHaveLength(0);
    await m.dispose();
  });

  it('одиночное королевство: голос не работает, welcome без voice; coop - с ICE', async () => {
    const { m } = make();
    const s: any = await m.enter('cs', 'S', 'S', 0, { action: 'create', mode: 'solo' });
    expect(s.welcome.voice).toBeUndefined();
    expect(m.voice('cs', OFFER)).toBe(false);
    const c: any = await m.enter('cc', 'C', 'C', 0, { action: 'create', mode: 'coop' });
    expect(c.welcome.voice.ice[0].urls.length).toBeGreaterThan(0);
    await m.dispose();
  });

  it('мусор отбрасывается, лишние поля вырезаются, слишком большой SDP не проходит, частота ограничена', async () => {
    expect(sanitizeVoiceSignal(null)).toBeNull();
    expect(sanitizeVoiceSignal({ k: 'x' })).toBeNull();
    expect(sanitizeVoiceSignal({ k: 'd', t: 'rollback', s: 'x' })).toBeNull();
    expect(sanitizeVoiceSignal({ k: 'd', t: 'offer', s: 'a'.repeat(20_000) })).toBeNull();
    expect(sanitizeVoiceSignal({ k: 'd', t: 'offer', s: 'v=0', evil: '<script>' })).toEqual({ k: 'd', t: 'offer', s: 'v=0' });
    expect(sanitizeVoiceSignal({ k: 'c', c: 'candidate:1', m: 0, i: 99 })).toEqual({ k: 'c', c: 'candidate:1', m: null, i: null });
    const { m, sent } = make();
    const a: any = await m.enter('ca', 'A', 'A', 0, { action: 'create', mode: 'coop' });
    await m.enter('cb', 'B', 'B', 1, { action: 'join', code: a.welcome.code });
    sent.length = 0;
    expect(m.voice('ca', { k: 'd', t: 'offer', s: 'a'.repeat(20_000) })).toBe(false);
    for (let i = 0; i < 200; i++) m.voice('ca', { k: 'c', c: 'candidate:1', m: '0', i: 0 });
    expect(sent.filter((s) => s.ev === 'vs').length).toBe(120);
    await m.dispose();
  });
});

describe('голосовой чат: ICE-серверы', () => {
  it('STUN по умолчанию, TURN только при настройке; временные логины подписаны секретом', () => {
    expect(voiceIceServers('u', {})).toHaveLength(1);
    const own = voiceIceServers('u', { KINGDOM_VOICE_STUN: 'stun:a:3478' });
    expect(own[0].urls).toEqual(['stun:a:3478']);
    const fixed = voiceIceServers('u', { KINGDOM_VOICE_TURN_URLS: 'turn:t:3478', KINGDOM_VOICE_TURN_USER: 'x', KINGDOM_VOICE_TURN_CREDENTIAL: 'y' });
    expect(fixed[1]).toEqual({ urls: ['turn:t:3478'], username: 'x', credential: 'y' });
    const t = voiceIceServers('u1', { KINGDOM_VOICE_TURN_URLS: 'turn:t:3478,turns:t:5349', KINGDOM_VOICE_TURN_SECRET: 's' }, 1_000_000);
    expect(t[1].username).toBe(`${1000 + 6 * 3600}:u1`);
    expect(t[1].credential).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(voiceIceServers('u', { KINGDOM_VOICE_TURN_URLS: 'turn:t' })).toHaveLength(1);
  });
});
