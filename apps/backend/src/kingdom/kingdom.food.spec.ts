import { prodCode, STORE_RES } from './kingdom.config';

describe('еда королевства', () => {
  it('пекарня даёт хлеб, ферма - пшеницу', () => {
    expect(prodCode('bakery', 'food', 0, 3)).toBe('r');
    expect(prodCode('farm', 'food', 0, 3)).toBe('f');
  });
  it('ягоды и хлеб открыты с главы 3 (кусты и пекарня)', () => {
    expect(STORE_RES.b.unlockChapter).toBe(3);
    expect(STORE_RES.r.unlockChapter).toBe(3);
  });
});
