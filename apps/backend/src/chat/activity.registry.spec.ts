import { ActivityRegistry } from './activity.registry';

describe('ActivityRegistry', () => {
  it('показывает занятие, пока жив хотя бы один сокет, и сообщает только об изменениях', () => {
    const r = new ActivityRegistry();
    const seen: unknown[] = [];
    r.onChange((c) => seen.push(c));
    r.add('u1', 's1', { kind: 'radio' });
    r.add('u1', 's2', { kind: 'radio' });
    expect(r.get('u1')).toEqual({ kind: 'radio' });
    expect(seen).toHaveLength(1);
    r.remove('u1', 's1', { kind: 'radio' });
    expect(r.get('u1')).toEqual({ kind: 'radio' });
    r.remove('u1', 's2', { kind: 'radio' });
    expect(r.get('u1')).toBeNull();
    expect(seen).toHaveLength(2);
  });

  it('приоритет: кино > игра > радио; при закрытии сокета снимаются все его занятия', () => {
    const r = new ActivityRegistry();
    r.add('u1', 's1', { kind: 'radio' });
    r.add('u1', 's1', { kind: 'game', game: 'flock' });
    expect(r.get('u1')).toEqual({ kind: 'game', game: 'flock' });
    r.add('u1', 's2', { kind: 'cinema' });
    expect(r.get('u1')).toEqual({ kind: 'cinema' });
    r.removeSocket('u1', 's2');
    expect(r.get('u1')).toEqual({ kind: 'game', game: 'flock' });
    r.removeSocket('u1', 's1');
    expect(r.snapshot()).toEqual({});
  });
});
