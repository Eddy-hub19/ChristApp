import {
  FLOCK_CONFIG as C,
  FREE_SKINS,
  FREE_SKIN_IDS,
  BOSS_SKIN,
  MONSTER_SKIN,
  isSelectableSkin,
  EXTRA_PAID_FROM,
  FESTIVE_SKIN_IDS,
  isFestiveSkin,
  LEGENDARY_SKIN_IDS,
  NUM_SKINS,
  PREMIUM_FROM,
  SPECIAL_FROM,
  isHiddenSkin,
  isSpecialSkin,
  isPaidSkin,
  isPremiumSkin,
  skinPriceOf,
} from './flock.config';
import { decodeState, encodeState } from './protocol';

describe('скіни: ціни й діапазони', () => {
  it('безкоштовні - явний список FREE_SKIN_IDS, 12..17 платні по 50, 18..23 преміум по 200', () => {
    expect(FREE_SKINS).toBe(12);
    expect(PREMIUM_FROM).toBe(18);
    expect(SPECIAL_FROM).toBe(24);
    expect(NUM_SKINS).toBe(93);
    // «Легендарні» 57..68: платні, окрема ціна, продаж закрито
    expect(LEGENDARY_SKIN_IDS).toEqual([57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68]);
    for (const id of LEGENDARY_SKIN_IDS) {
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(isSpecialSkin(id)).toBe(false);
      expect(isHiddenSkin(id)).toBe(false);
      expect(skinPriceOf(id)).toBe(C.emeralds.legendaryEmeraldPrice);
    }
    expect(C.rubies.legendaryForSale).toBe(false);
    expect(C.emeralds.legendaryEmeraldSale).toBe(false);
    expect(C.emeralds.legendaryEmeraldPrice).toBe(80);
    for (let id = 41; id < MONSTER_SKIN; id++) {
      expect(isPremiumSkin(id)).toBe(true);
      expect(isPaidSkin(id)).toBe(true);
      expect(skinPriceOf(id)).toBe(C.rubies.premiumSkinPrice);
    }
    expect([...FREE_SKIN_IDS].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 37, 38, 39, 40,
    ]);
    for (const id of FREE_SKIN_IDS) {
      expect(isPaidSkin(id)).toBe(false);
      expect(isPremiumSkin(id)).toBe(false);
    }
    for (let id = FREE_SKINS; id < PREMIUM_FROM; id++) {
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(skinPriceOf(id)).toBe(C.rubies.skinPrice);
    }
    for (let id = PREMIUM_FROM; id < SPECIAL_FROM; id++) {
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(true);
      expect(isSpecialSkin(id)).toBe(false);
      expect(skinPriceOf(id)).toBe(C.rubies.premiumSkinPrice);
    }
    for (let id = SPECIAL_FROM; id < EXTRA_PAID_FROM; id++) {
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(isSpecialSkin(id)).toBe(true);
      expect(skinPriceOf(id)).toBe(C.rubies.specialSkinPrice);
    }
    for (let id = EXTRA_PAID_FROM; id < BOSS_SKIN; id++) {
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(isSpecialSkin(id)).toBe(false);
      expect(isHiddenSkin(id)).toBe(false);
      expect(skinPriceOf(id)).toBe(C.rubies.skinPrice);
    }
    // «Вожак» зарезервований: не продається і не обирається
    expect(isPaidSkin(BOSS_SKIN)).toBe(false);
    expect(isSelectableSkin(BOSS_SKIN)).toBe(false);
    expect(C.rubies.specialSkinPrice).toBe(150);
    expect(C.rubies.skinPrice).toBe(50);
    expect(C.rubies.premiumSkinPrice).toBe(200);
    expect(isPaidSkin(NUM_SKINS)).toBe(false);
  });

  it('«Святкові» 69, 71-81: 12 платних скінів: 100 рубінів або 5 смарагдів на вибір, 70 (тигр «Арени») не обирається й не продається', () => {
    expect(FESTIVE_SKIN_IDS).toEqual([69, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92]);
    expect(FESTIVE_SKIN_IDS).toHaveLength(22);
    expect(C.festive.rubyPrice).toBe(100);
    expect(C.festive.emeraldPrice).toBe(5);
    for (const id of FESTIVE_SKIN_IDS) {
      expect(isFestiveSkin(id)).toBe(true);
      expect(id).toBeLessThan(NUM_SKINS);
      expect(isSelectableSkin(id)).toBe(true);
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(isSpecialSkin(id)).toBe(false);
      expect(isHiddenSkin(id)).toBe(false);
      // у «Зимней сказки» (83-92) свои цены
      if (id < 83) expect(skinPriceOf(id)).toBe(C.festive.rubyPrice);
    }
    // номер тигра зарезервований: у категорію не входить, обрати чи купити його не можна
    expect(C.coliseum.tigerSkin).toBe(70);
    expect(isFestiveSkin(70)).toBe(false);
    expect(isSelectableSkin(70)).toBe(false);
    expect(isPaidSkin(70)).toBe(false);
    // решта цін не змінилась
    expect(skinPriceOf(FREE_SKINS)).toBe(C.rubies.skinPrice);
    expect(skinPriceOf(SPECIAL_FROM)).toBe(C.rubies.specialSkinPrice);
  });

  it('зняті з продажу скіни: дзвіночок, вовк в шкурі, Давид, полярний вовк, кришталева, грибок, лава, робот, суші', () => {
    const hidden = Array.from({ length: NUM_SKINS }, (_, i) => i).filter(isHiddenSkin);
    expect(hidden).toEqual([13, 16, 22, 23, 24, 26, 30, 31]);
  });

  it('номер скіна по мережі - u8: усі 36 (і до 255) проходять кодек без змін формату', () => {
    const ids = Array.from({ length: NUM_SKINS }, (_, i) => i).concat(255);
    const buf = encodeState({
      tick: 1,
      alive: true,
      total: 10,
      selfPid: 0,
      effects: [],
      forgetChunks: [],
      chunks: [],
      foodEvents: [],
      players: ids.map((skin, pid) => ({ pid, skin, bot: false, name: 'x' })),
      cells: [],
      thorns: [],
      blobs: [],
      bonuses: [],
      paused: [],
    });
    expect(decodeState(buf).players.map((p) => p.skin)).toEqual(ids);
  });
});
