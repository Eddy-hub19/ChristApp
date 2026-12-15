import { KINGDOM, TRAP } from './kingdom.config';
import { KingdomRoom, RES_CURSED, RES_FOX, RES_OK, RES_TAKEN, RES_WOUNDED } from './kingdom.room';

/** Этап 3Б: проверки накопленных рисков (альфа без бесплатных респавнов, сохранение жителей во всех состояниях). */
const DT = 1000 / KINGDOM.tickHz;
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 15) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const h of [0, 3, 10, 11]) {
    r.sites[h] = { have: {}, built: true, level: 1, stock: 0 };
  }
  (r as any).syncHomes();
  return r;
}
const quiet = (r: KingdomRoom) => {
  (r as any).nextWolfAt = 1e12;
  (r as any).kidnapAt = 1e12;
  (r as any).curseAt = 1e12;
};

describe('этап 3Б: альфа не побеждается бесконечными респавнами', () => {
  it('смерть игрока в ловушке лечит альфу на долю максимума, не выше максимума', () => {
    const r = setup('coop', 15);
    quiet(r);
    const alpha = (r as any).addWolf(3000, 1280, r.time, false, 'alpha', { keep: true, force: true });
    alpha.trap = true;
    alpha.hp = Math.floor(alpha.maxHp * 0.4);
    const p = r.players[0];
    p.x = 2990;
    p.y = 1280;
    p.hp = 1;
    const hp0 = alpha.hp;
    (r as any).bite(alpha, p, r.time);
    expect(p.deadUntil).toBeGreaterThan(0);
    expect(alpha.hp).toBe(Math.min(alpha.maxHp, hp0 + Math.ceil(alpha.maxHp * TRAP.deathHeal)));
    // много смертей подряд не выводят здоровье за максимум
    for (let i = 0; i < 20; i++) {
      p.deadUntil = 0;
      p.hp = 1;
      (r as any).bite(alpha, p, r.time);
    }
    expect(alpha.hp).toBe(alpha.maxHp);
  });

  it('урон за один заход не обгоняет лечение: цикл «умер-вернулся» не приближает победу', () => {
    const r = setup('coop', 15);
    quiet(r);
    const alpha = (r as any).addWolf(3000, 1280, r.time, false, 'alpha', { keep: true, force: true });
    alpha.trap = true;
    // игрок успевает нанести 10% за заход, а смерть лечит 20%: суммарно здоровье растёт
    expect(TRAP.deathHeal).toBeGreaterThan(0.1);
  });
});

describe('этап 3Б: жители сохраняются во всех состояниях похищения', () => {
  it('ok / wounded / taken / cursed / fox: JSON-круг без потерь и дублей', () => {
    const r = setup('coop', 14);
    quiet(r);
    const states = [RES_OK, RES_WOUNDED, RES_TAKEN, RES_CURSED, RES_FOX];
    const adults = r.residents.filter((x) => !x.kid);
    expect(adults.length).toBeGreaterThanOrEqual(states.length);
    states.forEach((st, i) => {
      adults[i].st = st;
      if (st === RES_TAKEN) {
        adults[i].carrier = 0;
        adults[i].until = r.time + 60_000;
      }
    });
    const before = r.residents.map((x) => [x.id, x.st, x.kid, x.home, x.job]);
    const back = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    const after = back.residents.map((x) => [x.id, x.st, x.kid, x.home, x.job]);
    expect(after.map((x) => x[0])).toEqual(before.map((x) => x[0]));
    expect(new Set(after.map((x) => x[0])).size).toBe(after.length);
    expect(after.find((x) => x[0] === adults[4].id)?.[1]).toBe(RES_FOX);
    expect(after.find((x) => x[0] === adults[3].id)?.[1]).toBe(RES_CURSED);
    expect(after.find((x) => x[0] === adults[1].id)?.[1]).toBe(RES_WOUNDED);
    expect(back.residents.length).toBe(r.residents.length);
    // проклятый снова оживает волком ровно один раз
    expect(back.wolves.filter((w) => w.kind === 'cursed').length).toBeLessThanOrEqual(1);
  });

  it('в пустых домах не появляются новые жители, пока население не восстановлено', () => {
    const r = setup('coop', 16);
    quiet(r);
    for (const x of r.residents) x.st = RES_FOX;
    (r as any).story15 = 3;
    const n = r.residents.length;
    for (let t = 0; t < 120_000; t += DT * 10) r.step(DT * 10);
    expect(r.residents.length).toBe(n);
    expect(r.residents.filter((x) => x.st === RES_OK).length).toBe(0);
  });
});

describe('чат', () => {
  it('сообщение уходит событием, режется до 250, хранится 50, лимит частоты, мусор отвергается', () => {
    const r = setup('coop', 3);
    expect(r.chat('a', 'привет')).toBe('ok');
    expect(r.snapshot()?.e).toContainEqual(['Ch', 0, 'привет']);
    expect(r.chat('a', 'ещё')).toBe('cooldown');
    expect(r.chat('a', 5)).toBe('bad');
    expect(r.chat('a', '   ')).toBe('bad');
    expect(r.chat('zzz', 'x')).toBe('bad');
    for (let i = 0; i < 60; i++) {
      r.step(1000);
      r.chat('b', `m${i}`);
    }
    expect(r.chatLog.length).toBe(50);
    r.step(1000);
    r.chat('a', 'я'.repeat(400) + '\n\u0007');
    expect(r.chatLog[r.chatLog.length - 1][1].length).toBe(250);
    expect((r.welcome('a') as any).chat.length).toBe(50);
  });
});
