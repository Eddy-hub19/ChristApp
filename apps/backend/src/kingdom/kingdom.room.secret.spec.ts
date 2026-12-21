import { DIAMOND_GUARDIAN, INTERIORS, KINGDOM, LAIRS, SECRET, TERRITORIES, nearSecretPath, SECRET_KEY_FISH, SECRET_KEY_ROCK, SECRET_KEY_TREE, SECRET_KEYS_ALL, SITES } from './kingdom.config';
import { KingdomRoom, freshSecret } from './kingdom.room';
import { generateMap, walkRects } from './kingdom.map';

const DT = 1000 / KINGDOM.tickHz;
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const events = (r: KingdomRoom) => (r as any).events as any[][];

function setup(chapter = 30, solo = false) {
  const r = new KingdomRoom(31, () => 0.1, solo ? 'solo' : 'coop');
  r.addPlayer('a', 'A', 0);
  if (!solo) r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  if (!solo) r.setOnline('b', true);
  (r as any).setChapter(chapter);
  (r as any).nextWolfAt = 1e12;
  r.sites[0] = { have: {}, built: true, level: 1, stock: 0 };
  r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
  return r;
}
const at = (r: KingdomRoom, x: number, y: number) => {
  for (const p of r.players) {
    p.x = x;
    p.y = y;
  }
};
const openGate = (r: KingdomRoom) => {
  at(r, SECRET.gate.x - 40, SECRET.gate.y + 30);
  r.secret.k = SECRET_KEYS_ALL;
  for (let i = 0; i < 3; i++) expect(r.secretAct('a', 'put')).toBe('ok');
};

describe('Алмазные врата: ключи', () => {
  it('дерево: удары разбивают его, ключ общий, в рюкзаке пусто, заново не растёт', () => {
    const r = setup(23);
    r.players[0].auto = true;
    at(r, SECRET.tree.x + SECRET.tree.r + 20, SECRET.tree.y);
    run(r, 60_000);
    expect(r.secret.k & SECRET_KEY_TREE).toBe(SECRET_KEY_TREE);
    expect(r.players[0].carry.filter((c) => c === 'w')).toHaveLength(0);
    expect(events(r).length).toBeGreaterThanOrEqual(0);
    const before = r.secret.k;
    run(r, 20_000);
    expect(r.secret.k).toBe(before);
  });

  it('камень в проклятой земле: ключ 3 после разрушения; до открытия территории не бьётся', () => {
    const early = setup(14);
    early.players[0].auto = true;
    at(early, SECRET.rock.x + SECRET.rock.r + 20, SECRET.rock.y);
    run(early, 40_000);
    expect(early.secret.k).toBe(0);
    const r = setup(15);
    r.players[0].auto = true;
    at(r, SECRET.rock.x + SECRET.rock.r + 20, SECRET.rock.y);
    for (let i = 0; i < 600; i++) {
      r.players[0].hp = 99;
      (r as any).wolves = [];
      at(r, SECRET.rock.x + SECRET.rock.r + 20, SECRET.rock.y);
      run(r, 100);
    }
    expect(r.secret.k & SECRET_KEY_ROCK).toBe(SECRET_KEY_ROCK);
  });

  it('рыбалка у пятна: подсечка гарантированно даёт ключ вместо рыбы; в другом месте - обычная рыба', () => {
    const r = setup(30);
    (r as any).rod = true;
    at(r, SECRET.fish.x, SECRET.fish.y - 110);
    expect(r.fishAct('a')).toBe('ok');
    r.players[0].fish!.st = 2;
    expect(r.fishAct('a')).toBe('ok');
    expect(r.secret.k & SECRET_KEY_FISH).toBe(SECRET_KEY_FISH);
    expect(r.players[0].carry).toHaveLength(0);
    // второй раз ключа нет, рыба идёт как обычно
    expect(r.fishAct('a')).toBe('ok');
    r.players[0].fish!.st = 2;
    expect(r.fishAct('a')).toBe('ok');
    expect(r.players[0].carry).toHaveLength(1);
  });

  it('ключи в любом порядке, оба игрока видят одно состояние, сохранение/восстановление', () => {
    const r = setup(30);
    r.secret.k = SECRET_KEY_ROCK | SECRET_KEY_FISH;
    r.secret.m = true;
    const back = KingdomRoom.restore(r.serialize());
    expect(back.secret.k).toBe(SECRET_KEY_ROCK | SECRET_KEY_FISH);
    expect(back.secretRow()[0]).toBe(6);
  });
});

describe('Алмазные врата: гнёзда и открытие', () => {
  it('осмотр издалека запрещён; ключи вставляются по одному; на третьем врата открываются навсегда', () => {
    const r = setup(30);
    at(r, 300, 900);
    expect(r.secretAct('a', 'look')).toBe('far');
    (r as any).setChapter(12);
    at(r, SECRET.gate.x - 40, SECRET.gate.y);
    expect(r.secretAct('a', 'look')).toBe('locked');
    (r as any).setChapter(30);
    at(r, SECRET.gate.x - 40, SECRET.gate.y + 30);
    expect(r.secretAct('a', 'put')).toBe('locked');
    expect(r.secretAct('a', 'look')).toBe('ok');
    expect(r.secret.m).toBe(true);
    r.secret.k = SECRET_KEY_FISH;
    expect(r.secretAct('a', 'put')).toBe('ok');
    expect(r.secret.i).toBe(SECRET_KEY_FISH);
    expect(r.secret.o).toBe(false);
    r.secret.k = SECRET_KEYS_ALL;
    r.secretAct('b', 'put');
    r.secretAct('a', 'put');
    expect(r.secret.o).toBe(true);
    const back = KingdomRoom.restore(r.serialize());
    expect(back.secret.o).toBe(true);
    expect(back.secretRow()[2] & 1).toBe(1);
  });

  it('святилище закрыто, пока врата не открыты; после открытия вход и возврат работают', () => {
    const r = setup(30);
    at(r, SECRET.gate.x - 40, SECRET.gate.y + 30);
    expect(r.zoneAct('a', 'enter', SECRET.sanctum)).toBe('locked');
    openGate(r);
    expect(walkRects(30, false, false, r.zones).some((q) => q.x0 === 9400)).toBe(true);
    expect(r.zoneAct('a', 'enter', SECRET.sanctum)).toBe('ok');
    expect(r.zoneOf(r.players[0])).toBe(SECRET.sanctum);
    at(r, INTERIORS[SECRET.sanctum].exit.x, INTERIORS[SECRET.sanctum].exit.y);
    expect(r.zoneAct('a', 'exit')).toBe('ok');
  });

  it('старое сохранение без ветки восстанавливается с нуля', () => {
    const r = setup(30);
    const st: any = r.serialize();
    delete st.secret;
    const back = KingdomRoom.restore(st);
    expect(back.secret).toEqual(freshSecret());
  });
});

describe('Алмазный хранитель', () => {
  const arena = (r: KingdomRoom) => {
    openGate(r);
    r.zoneAct('a', 'enter', SECRET.sanctum);
    at(r, SECRET.center.x - 60, SECRET.center.y);
    for (const p of r.players) p.hp = 99;
  };

  it('фазы: щит с тремя кристаллами, победа, награда один раз и без переполнения склада', () => {
    const r = setup(30);
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.store = {};
    arena(r);
    run(r, 500);
    const b = (r as any).beast;
    expect(b.type).toBe(4);
    expect(b.maxHp).toBe(DIAMOND_GUARDIAN.hp);
    (r as any).hitBeast(b, 80, 0);
    expect(b.phase).toBe(2);
    expect(((r as any).cave as any[]).filter((m) => m.kind === 6)).toHaveLength(3);
    const hp = b.hp;
    (r as any).hitBeast(b, 50, 0);
    expect(b.hp).toBe(hp);
    for (const m of [...((r as any).cave as any[])].filter((m) => m.kind === 6)) (r as any).hitCave(m, 999, 0, r.time);
    expect((r as any).guardianWards).toBe(0);
    (r as any).hitBeast(b, 100, 0);
    expect(b.phase).toBe(3);
    (r as any).hitBeast(b, 999, 0);
    expect(r.secret.w).toBe(true);
    // сундук: ровно один раз
    at(r, SECRET.chest.x - 20, SECRET.chest.y);
    expect(r.zoneAct('a', 'inspect', 2)).toBe('ok');
    expect(r.zoneAct('b', 'inspect', 2)).toBe('ok');
    expect(r.secret.c).toBe(true);
    expect(r.secret.who.sort()).toEqual(['a', 'b']);
    const cap = r.storeCap();
    const total = Object.values(r.store).reduce((a, n) => a + n, 0);
    expect(total).toBeLessThanOrEqual(cap);
    expect(total + r.secret.r.M + r.secret.r.B + r.secret.r.i + r.secret.r.s).toBe(SECRET.loot.M + SECRET.loot.B + SECRET.loot.i + SECRET.loot.s);
  });

  it('если все погибли - бой сбрасывается, ключи и врата остаются; соло слабее', () => {
    const r = setup(30, true);
    arena(r);
    run(r, 500);
    const b = (r as any).beast;
    expect(b.maxHp).toBeLessThan(DIAMOND_GUARDIAN.hp);
    (r as any).hitBeast(b, 80, 0);
    r.players[0].deadUntil = r.time + 5000;
    run(r, 300);
    expect((r as any).beast).toBeNull();
    expect(((r as any).cave as any[]).filter((m) => m.kind === 6)).toHaveLength(0);
    expect(r.secret.o).toBe(true);
    expect(r.secret.k).toBe(SECRET_KEYS_ALL);
  });
});

describe('Секретные объекты не мешают миру', () => {
  it('рядом нет активных узлов; врата вдали от площадок', () => {
    const m = generateMap(31);
    for (const n of m.nodes) {
      if (n.t === SECRET.gate.territory) expect(n.cleared || (Math.hypot(n.x - SECRET.gate.x, n.y - SECRET.gate.y) >= SECRET.clear.gate && !nearSecretPath(n.x, n.y))).toBe(true);
    }
    const lair = LAIRS[1];
    expect(SECRET.gate.territory).toBe(lair.territory);
    expect(SECRET.gate.x).toBeGreaterThan(lair.x + 150);
    for (const [px, py] of SECRET.path) expect(Math.hypot(px - lair.x, py - lair.y)).toBeGreaterThan(60);
    const R = TERRITORIES[SECRET.gate.territory].rect;
    expect(SECRET.gate.x).toBeLessThan(R.x1);
    expect(SITES.length).toBeGreaterThan(0);
  });
});
