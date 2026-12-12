import { MEMORIZE_CONFIG as C } from './memorize.config';
import { applyAnswer, dayKey, MAX_LEVEL, nextStreak, rangesOverlap, startOfDayPlus, validateRef, type VerseState } from './memorize.logic';

const fresh = (over: Partial<VerseState> = {}): VerseState => ({ level: 0, successes: 0, failures: 0, learnedAt: null, dueAt: null, ...over });
const NOW = new Date('2026-12-13T10:00:00Z');

describe('applyAnswer (интервальное повторение)', () => {
  it('верные ответы поднимают ступень и ставят срок по интервалам конфига', () => {
    let s = fresh();
    let at = NOW;
    for (let i = 0; i < MAX_LEVEL; i++) {
      const r = applyAnswer(s, true, at);
      expect(r.level).toBe(i + 1);
      expect(r.dueAt?.toISOString()).toBe(startOfDayPlus(at, C.intervalsDays[i]).toISOString());
      expect(r.learnedAt).toBeNull();
      s = r;
      at = r.dueAt as Date;
    }
    expect(s.level).toBe(MAX_LEVEL);
  });

  it('граница «выучен»: верный ответ на последней ступени завершает заучивание', () => {
    const r = applyAnswer(fresh({ level: MAX_LEVEL, successes: 6 }), true, NOW);
    expect(r.becameLearned).toBe(true);
    expect(r.learnedAt).toEqual(NOW);
    expect(r.dueAt).toBeNull();
    // выученный стих дальше не двигается
    const again = applyAnswer(r, false, NOW);
    expect(again.becameLearned).toBe(false);
    expect(again.level).toBe(MAX_LEVEL);
    expect(again.learnedAt).toEqual(NOW);
  });

  it('ошибка понижает ступень (на 1 или 2 по конфигу) и возвращает стих в очередь на сегодня', () => {
    const low = applyAnswer(fresh({ level: 2, successes: 2 }), false, NOW);
    expect(low.level).toBe(2 - C.failDrop[2]);
    expect(low.dueAt).toEqual(NOW);
    expect(low.failures).toBe(1);
    const high = applyAnswer(fresh({ level: 5 }), false, NOW);
    expect(high.level).toBe(5 - C.failDrop[5]);
    expect(high.level).toBeLessThan(4);
    const brandNew = applyAnswer(fresh(), false, NOW);
    expect(brandNew.level).toBe(0);
  });

  it('уровень не уходит ниже нуля', () => {
    expect(applyAnswer(fresh({ level: 1 }), false, NOW).level).toBe(0);
  });
});

describe('часовой пояс', () => {
  it('срок - местная полночь: в Киеве (UTC+2) ответ в 23:30 UTC уже следующего дня', () => {
    const at = new Date('2026-12-13T23:30:00Z'); // 01:30 14 декабря в Киеве
    expect(dayKey(at, 'Europe/Kyiv')).toBe('2026-12-14');
    expect(dayKey(at, 'UTC')).toBe('2026-12-13');
    // «завтра» в Киеве = 15 декабря 00:00 местного = 14 декабря 22:00 UTC
    expect(startOfDayPlus(at, 1, 'Europe/Kyiv').toISOString()).toBe('2026-12-14T22:00:00.000Z');
    expect(startOfDayPlus(at, 1, 'UTC').toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });
  it('переход на летнее время считается верно, невалидный пояс - UTC', () => {
    const at = new Date('2026-03-28T12:00:00Z'); // за день до перехода Киева на летнее время (29 марта)
    expect(startOfDayPlus(at, 2, 'Europe/Kyiv').toISOString()).toBe('2026-03-29T21:00:00.000Z'); // 30 марта 00:00 при UTC+3
    expect(startOfDayPlus(NOW, 1, 'Nope/Zone').toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });
});

describe('серия дней', () => {
  it('тот же день не меняет, вчера - продолжает, пропуск - с единицы', () => {
    const base = { streak: 3, bestStreak: 5, lastDay: '2026-12-12' };
    expect(nextStreak(base, '2026-12-12')).toBe(base);
    expect(nextStreak(base, '2026-12-13')).toEqual({ streak: 4, bestStreak: 5, lastDay: '2026-12-13' });
    expect(nextStreak(base, '2026-12-15')).toEqual({ streak: 1, bestStreak: 5, lastDay: '2026-12-15' });
    expect(nextStreak({ streak: 0, bestStreak: 0, lastDay: null }, '2026-12-13').streak).toBe(1);
    expect(nextStreak({ streak: 5, bestStreak: 5, lastDay: '2026-12-31' }, '2027-01-01').streak).toBe(6);
  });
});

describe('validateRef', () => {
  const ok = { translation: 'SYNOD', bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 16 };
  it('принимает один стих и диапазон до 5', () => {
    expect(validateRef(ok)).toBeNull();
    expect(validateRef({ ...ok, verseEnd: 20 })).toBeNull();
  });
  it('отклоняет лишнее', () => {
    expect(validateRef({ ...ok, verseEnd: 21 })).toBe('range_too_long');
    expect(validateRef({ ...ok, verseEnd: 15 })).toBe('invalid_verse');
    expect(validateRef({ ...ok, bookId: 'XXX' })).toBe('invalid_book');
    expect(validateRef({ ...ok, translation: 'FAKE' })).toBe('invalid_translation');
    expect(validateRef({ ...ok, chapter: 0 })).toBe('invalid_chapter');
    expect(validateRef({ ...ok, chapter: 151 })).toBe('invalid_chapter');
    expect(validateRef({ ...ok, verseStart: 0 })).toBe('invalid_verse');
    expect(validateRef({ ...ok, verseEnd: 177 })).toBe('invalid_verse');
    expect(validateRef({ ...ok, verseStart: 1.5 as number })).toBe('invalid_verse');
  });
  it('пересечение диапазонов', () => {
    expect(rangesOverlap({ verseStart: 3, verseEnd: 5 }, { verseStart: 5, verseEnd: 7 })).toBe(true);
    expect(rangesOverlap({ verseStart: 3, verseEnd: 4 }, { verseStart: 5, verseEnd: 7 })).toBe(false);
  });
});
