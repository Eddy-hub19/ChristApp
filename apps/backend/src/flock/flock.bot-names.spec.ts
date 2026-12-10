import { BOT_NAMES, normalizeBotName } from './flock.bot-names';
import { BOT_NAMES as REEXPORTED, pickBotName } from './flock.bots';

describe('імена ботів', () => {
  it('реекспорт із flock.bots - той самий список', () => {
    expect(REEXPORTED).toBe(BOT_NAMES);
  });

  it('не менше 60 різних імен, без повторів рядків', () => {
    expect(new Set(BOT_NAMES.map((n) => n.toLowerCase())).size).toBe(
      BOT_NAMES.length,
    );
    expect(new Set(BOT_NAMES.map(normalizeBotName)).size).toBeGreaterThanOrEqual(60);
  });

  it('імена кирилицею (рос. та укр.), до 18 символів, старих англійських немає', () => {
    for (const name of BOT_NAMES) {
      expect(name).toMatch(/^[А-Яа-яЁёІіЇїЄєҐґ]+$/);
      expect(name.length).toBeLessThanOrEqual(18);
    }
    expect(BOT_NAMES.some((n) => /^[A-Za-z]/.test(n))).toBe(false);
  });

  it('є і російські, і українські варіанти', () => {
    expect(BOT_NAMES).toEqual(expect.arrayContaining(['Эмма', 'Емма', 'Оливия', 'Олівія']));
  });

  it('нормалізація: регістр, и/і, е/э/є', () => {
    expect(normalizeBotName('ЭММА')).toBe(normalizeBotName('емма'));
    expect(normalizeBotName('Софи')).toBe(normalizeBotName('Софі'));
    expect(normalizeBotName('Эшли')).toBe(normalizeBotName('Ешлі'));
  });

  it('бот не бере імʼя живого гравця (і його варіант)', () => {
    for (let i = 0; i < 300; i += 1) {
      const n = pickBotName(Math.random, ['эмма', 'Олівія', 'СОФИ']);
      expect(['эмма', 'емма', 'оливия', 'олівія', 'софи', 'софі']).not.toContain(
        n.toLowerCase(),
      );
    }
  });

  it('нічого грубого, двозначного чи про алкоголь', () => {
    const banned =
      /бодун|пьян|пьяниц|водк|пив[оа]|вин[оа]\b|самогон|кабак|хмел|ликёр|дурак|тупо|глуп|жирн|толст|грозн|убий|кров|смерт|чёрт|черт|бес\b/i;
    for (const name of BOT_NAMES) expect(name).not.toMatch(banned);
  });

  it('на арені з 40 ботами імена не повторюються', () => {
    const taken: string[] = [];
    for (let i = 0; i < 40; i += 1) taken.push(pickBotName(Math.random, taken));
    expect(new Set(taken.map(normalizeBotName)).size).toBe(40);
    for (const n of taken) expect(n).toMatch(/^\S+$/);
  });

  it('номер додається лише коли вільні імена скінчилися', () => {
    const full = pickBotName(() => 0, BOT_NAMES);
    expect(full).toBe(`${BOT_NAMES[0]}2`);
    expect(pickBotName(() => 0, [...BOT_NAMES, full])).toBe(
      `${BOT_NAMES[0]}3`,
    );
  });
});
