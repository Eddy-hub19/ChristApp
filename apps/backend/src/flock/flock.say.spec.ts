import { FLOCK_CONFIG } from './flock.config';
import { sanitizeSay } from './flock.say';

describe('sanitizeSay: ліміт довжини', () => {
  const max = FLOCK_CONFIG.phrases.customMaxLen;

  it('ліміт - 77 символів', () => {
    expect(max).toBe(77);
  });

  it('кирилиця: рівно 77 проходить, довше обрізається до 77', () => {
    const ok = sanitizeSay('я'.repeat(77));
    expect(ok.ok && [...ok.text].length).toBe(77);
    const cut = sanitizeSay('ї'.repeat(200));
    expect(cut.ok && [...cut.text].length).toBe(77);
  });

  it('суррогатні пари рахуються за один символ і не розрізаються', () => {
    const r = sanitizeSay('🐑'.repeat(100));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect([...r.text].length).toBe(77);
      expect(r.text).toBe('🐑'.repeat(77));
    }
  });
});
