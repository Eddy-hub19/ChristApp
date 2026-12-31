import { KINGDOM, SPAWN, WOLF_WOOL } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;

function setup() {
  const r = new KingdomRoom(777, () => 0.1, 'coop');
  for (const uid of ['a', 'b']) {
    r.addPlayer(uid, uid, 0);
    r.setOnline(uid, true);
  }
  (r as any).nextWolfAt = 1e12;
  for (const p of r.players) Object.assign(p, { x: SPAWN.x + 400, y: SPAWN.y });
  return r;
}
const events = (r: KingdomRoom, type: string) => ((r as any).events as (string | number)[][]).filter((e) => e[0] === type);
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

describe('выпавшие предметы', () => {
  it('по истечении срока исчезают и на сервере, и у клиентов', () => {
    const r = setup();
    (r as any).dropLoot(WOLF_WOOL.code, SPAWN.x, SPAWN.y);
    const [drop] = (r as any).loot;
    run(r, WOLF_WOOL.dropMs + DT);
    expect((r as any).loot).toHaveLength(0);
    expect(events(r, 'Wt')).toContainEqual(['Wt', drop.id, -1]);
  });

  it('достаётся только одному из двух стоящих рядом игроков', () => {
    const r = setup();
    (r as any).dropLoot(WOLF_WOOL.code, SPAWN.x, SPAWN.y);
    const [drop] = (r as any).loot;
    for (const p of r.players) Object.assign(p, { x: drop.x, y: drop.y });
    r.step(DT);
    expect(r.players.flatMap((p) => p.carry).filter((c) => c === WOLF_WOOL.code)).toHaveLength(1);
  });
});
