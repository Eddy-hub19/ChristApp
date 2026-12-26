import { EMPTY_TUTORIAL, sanitizeProgress } from './tutorial.progress';

describe('прогресс обучения', () => {
  it('мусор от клиента превращается в безопасные значения', () => {
    expect(sanitizeProgress(null)).toEqual(EMPTY_TUTORIAL);
    expect(sanitizeProgress({ done: ['forge', 'forge', 'DROP TABLE', 5], active: '<x>', step: 3, hints: 'no', rubies: 999 })).toEqual({
      ...EMPTY_TUTORIAL,
      done: ['forge'],
    });
  });

  it('сохраняет этап и настройку подсказок', () => {
    expect(sanitizeProgress({ active: 'intro', step: 4, hints: false, skipped: ['market'] })).toEqual({
      ...EMPTY_TUTORIAL,
      active: 'intro',
      step: 4,
      hints: false,
      skipped: ['market'],
    });
    expect(sanitizeProgress({ active: 'intro', step: 1e9 }).step).toBe(50);
  });
});
