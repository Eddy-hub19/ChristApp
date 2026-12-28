import { PROMO_DEFAULT, isValidPromoCards, normalizePromoCards } from './promo-cards';

describe('promo-cards', () => {
  it('нормализация выбрасывает чужие id и дубли', () => {
    expect(normalizePromoCards({ left: ['snow', 'snow', 'treasure'], right: ['music', 5] })).toEqual({
      left: ['snow'],
      right: ['music'],
      top: 'day',
    });
  });
  it('пустое или битое - значения по умолчанию', () => {
    expect(normalizePromoCards(null)).toEqual(PROMO_DEFAULT);
    expect(normalizePromoCards({ left: [], right: 'x' })).toEqual(PROMO_DEFAULT);
  });
  it('широкая плашка: выбранная сохраняется, чужая заменяется на дневную', () => {
    expect(normalizePromoCards({ top: 'night' }).top).toBe('night');
    expect(normalizePromoCards({ top: 'none' }).top).toBe('none');
    expect(normalizePromoCards({ top: 'x' }).top).toBe('day');
    expect(isValidPromoCards({ left: ['kingdom'], right: ['cinema'], top: 'x' })).toBe(false);
  });
  it('игры можно ставить и справа', () => {
    expect(isValidPromoCards({ left: ['kingdom'], right: ['cinema', 'snow', 'kingdom'] })).toBe(true);
    expect(isValidPromoCards({ left: ['cinema'], right: ['cinema'] })).toBe(false);
  });
  it('валидация из админки строгая', () => {
    expect(isValidPromoCards({ left: ['kingdom'], right: ['cinema', 'bible'] })).toBe(true);
    expect(isValidPromoCards({ left: [], right: ['cinema'] })).toBe(false);
    expect(isValidPromoCards({ left: ['treasure'], right: ['cinema'] })).toBe(false);
    expect(isValidPromoCards('x')).toBe(false);
  });
});
