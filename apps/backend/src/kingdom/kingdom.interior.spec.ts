import { INTERIORS } from './kingdom.config';
import { fullMasks, interiorAt, interiorWalk, sectionAt } from './kingdom.interior';

/** Везде, где можно ходить внутри зоны, игра должна считать игрока внутри неё (иначе рисуется небо и дождь). */
describe('интерьерные зоны: вся проходимая площадь принадлежит зоне', () => {
  const zones = INTERIORS.map((d) => fullMasks(d));

  it.each(INTERIORS.map((d) => [d.key, d] as const))('%s', (_key, def) => {
    for (const s of def.sections) {
      for (const r of [...s.walk, ...(s.gates ?? []).map((g) => g.rect)]) {
        for (let x = r.x0; x <= r.x1; x += 4) {
          for (let y = r.y0; y <= r.y1; y += 4) {
            expect(interiorAt(x, y)).toBe(def.id);
            expect(sectionAt(def, x, y)).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
    expect(interiorWalk(99, zones).every((r) => interiorAt((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2) >= 0)).toBe(true);
  });

  it('точки из отчётов игроков лежат в подземном храме', () => {
    expect(interiorAt(8242, 879)).toBe(1);
    expect(interiorAt(6279, 936)).toBe(1);
  });
});
