import { CHAT, KINGDOM } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
function setup() {
  const r = new KingdomRoom(5, () => 0.1, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  (r as any).nextWolfAt = 1e12;
  return r;
}
const drain = (r: KingdomRoom) => ((r as any).events.splice(0) as any[][]).filter((e) => e[0] === 'Ty');
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

describe('индикатор набора текста', () => {
  it('точки и живой текст: событие, обрезка по лимиту, мусор отклоняется', () => {
    const r = setup();
    expect(r.typing('a', 1)).toBe('ok');
    expect(drain(r)).toEqual([['Ty', 0, 1, '']]);
    run(r, 300);
    drain(r);
    expect(r.typing('a', 2, 'x'.repeat(400))).toBe('ok');
    expect((drain(r)[0][3] as string).length).toBe(CHAT.max);
    expect(r.typing('a', 7)).toBe('bad');
    expect(r.typing('a', 2, 123)).toBe('bad');
    expect(r.typing('zzz', 1)).toBe('bad');
  });

  it('частые обновления отбрасываются (не чаще раза в 200 мс)', () => {
    const r = setup();
    r.typing('a', 2, 'a');
    expect(r.typing('a', 2, 'ab')).toBe('cooldown');
    run(r, 300);
    expect(r.typing('a', 2, 'ab')).toBe('ok');
  });

  it('гаснет сам через 3.5 с, при отправке, очистке и отключении; черновик не в сохранении', () => {
    const r = setup();
    r.typing('a', 1);
    drain(r);
    run(r, CHAT.typingTtlMs + 200);
    expect(drain(r)).toEqual([['Ty', 0, 0, '']]);
    run(r, 300);
    r.typing('a', 2, 'привет');
    drain(r);
    r.chat('a', 'привет');
    expect(drain(r)).toEqual([['Ty', 0, 0, '']]);
    run(r, 800);
    r.typing('b', 2, 'abc');
    r.typing('b', 2, '');
    expect(drain(r).map((e) => e[2])).toEqual([2, 0]);
    run(r, 300);
    r.typing('b', 1);
    drain(r);
    r.setOnline('b', false);
    expect(drain(r)).toEqual([['Ty', 1, 0, '']]);
    expect(JSON.stringify(r.serialize())).not.toContain('Ty');
  });
});
