import { PROMO_DEFAULT, isValidPromoCards, normalizePromoCards } from './promo-cards';

describe('promo-cards', () => {
  it('нормализация выбрасывает чужие id и дубли', () => {
    expect(normalizePromoCards({ left: ['snow', 'snow', 'treasure'], right: ['music', 5] })).toEqual({
      left: ['snow'],
      right: ['music'],
    });
  });
  it('пустое или битое - значения по умолчанию', () => {
    expect(normalizePromoCards(null)).toEqual(PROMO_DEFAULT);
    expect(normalizePromoCards({ left: [], right: 'x' })).toEqual(PROMO_DEFAULT);
  });
  it('валидация из админки строгая', () => {
    expect(isValidPromoCards({ left: ['kingdom'], right: ['cinema', 'bible'] })).toBe(true);
    expect(isValidPromoCards({ left: [], right: ['cinema'] })).toBe(false);
    expect(isValidPromoCards({ left: ['treasure'], right: ['cinema'] })).toBe(false);
    expect(isValidPromoCards('x')).toBe(false);
  });
});
