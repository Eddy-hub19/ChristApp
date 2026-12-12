import { FESTIVE_SKIN_IDS, skinPerkOf } from './flock.config';

describe('бонусы «праздничных» скинов', () => {
  it('у каждого из 12 скинов есть бонус', () => {
    expect(FESTIVE_SKIN_IDS).toHaveLength(12);
    for (const id of FESTIVE_SKIN_IDS) expect(Object.keys(skinPerkOf(id) ?? {}).length).toBeGreaterThan(0);
  });
  it('значения разумные: доли 0..0.6, время щита/разгона до 5 с', () => {
    for (const id of FESTIVE_SKIN_IDS) {
      for (const [k, v] of Object.entries(skinPerkOf(id) ?? {})) {
        if (k === 'snowCarry') expect(v).toBeLessThanOrEqual(5);
        else if (k.endsWith('Ms')) expect(v).toBeLessThanOrEqual(5000);
        else expect(v).toBeLessThanOrEqual(0.6);
        expect(v).toBeGreaterThan(0);
      }
    }
  });
});
