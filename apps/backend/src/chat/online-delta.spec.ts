import { OnlineDeltaBuffer } from './online-delta';

/** Клиентская модель протокола: снимок + дельты с проверкой seq (то же правило, что на веб-клиенте). */
function client() {
  let ids: Set<string> | null = null;
  let seq: number | null = null;
  return {
    snapshot(list: string[], s: number) {
      ids = new Set(list);
      seq = s;
    },
    delta(d: { seq: number; added: string[]; removed: string[] }): 'applied' | 'ignored' | 'resync' {
      if (seq === null || ids === null) return 'ignored';
      if (d.seq <= seq) return 'ignored';
      if (d.seq !== seq + 1) {
        seq = null;
        return 'resync';
      }
      for (const a of d.added) ids.add(a);
      for (const r of d.removed) ids.delete(r);
      seq = d.seq;
      return 'applied';
    },
    get ids() {
      return ids ? [...ids].sort() : null;
    },
  };
}

describe('OnlineDeltaBuffer', () => {
  it('нет изменений — нет дельты и seq не растёт', () => {
    const b = new OnlineDeltaBuffer();
    expect(b.take()).toBeNull();
    expect(b.seq).toBe(0);
  });

  it('копит изменения окна и отдаёт одним пакетом, seq +1', () => {
    const b = new OnlineDeltaBuffer();
    b.record('a', true);
    b.record('b', true);
    b.record('c', false);
    expect(b.take()).toEqual({ seq: 1, added: ['a', 'b'], removed: ['c'] });
    expect(b.take()).toBeNull();
    b.record('a', false);
    expect(b.take()).toEqual({ seq: 2, added: [], removed: ['a'] });
  });

  it('последнее действие по id побеждает (вошёл и вышел в одном окне -> removed)', () => {
    const b = new OnlineDeltaBuffer();
    b.record('x', true);
    b.record('x', false);
    expect(b.take()).toEqual({ seq: 1, added: [], removed: ['x'] });
  });

  it('снимок посреди окна + последующие дельты сходятся с истиной (идемпотентность)', () => {
    const truth = new Set<string>(['a']);
    const b = new OnlineDeltaBuffer();
    const flush = () => b.take();
    const change = (id: string, on: boolean) => {
      on ? truth.add(id) : truth.delete(id);
      b.record(id, on);
    };
    change('b', true); // ещё не разослано
    const c = client();
    c.snapshot([...truth], b.seq); // снимок уже содержит b, seq = 0
    change('b', false); // b вышел до флаша
    change('d', true);
    expect(c.delta(flush()!)).toBe('applied');
    expect(c.ids).toEqual([...truth].sort());
  });

  it('пропущенная дельта обнаруживается по seq и требует полного снимка', () => {
    const b = new OnlineDeltaBuffer();
    const c = client();
    c.snapshot([], b.seq);
    b.record('a', true);
    const d1 = b.take()!;
    b.record('b', true);
    const d2 = b.take()!;
    expect(c.delta(d2)).toBe('resync'); // d1 потеряна
    expect(c.delta(d1)).toBe('ignored'); // пока нет базы — игнор
    c.snapshot(['a', 'b'], b.seq);
    b.record('c', true);
    expect(c.delta(b.take()!)).toBe('applied');
    expect(c.ids).toEqual(['a', 'b', 'c']);
  });

  it('дельты до первого снимка игнорируются (нет базы)', () => {
    const b = new OnlineDeltaBuffer();
    const c = client();
    b.record('a', true);
    expect(c.delta(b.take()!)).toBe('ignored');
  });
});
