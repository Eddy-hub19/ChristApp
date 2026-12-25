import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { INTERIORS as SERVER_INTERIORS, TEMPLE_ZONE } from "../../../../backend/src/kingdom/kingdom.config";
import { KingdomRoom } from "../../../../backend/src/kingdom/kingdom.room";
import { INTERIORS } from "./kingdomMap";
import { zonePieces } from "./kingdomMine";
import { KingdomRenderer } from "./kingdomRender";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";

/** Пустой 2D-контекст: ничего не растеризует, но прогоняет весь код отрисовки. */
function fakeCtx(cv: unknown): CanvasRenderingContext2D {
  return new Proxy({} as Record<string, unknown>, {
    get(t, k: string) {
      if (k === "canvas") return cv;
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
      if (k === "createPattern") return () => ({ setTransform() {} });
      if (k === "measureText") return () => ({ width: 10 });
      if (k === "getImageData" || k === "createImageData") return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
      return k in t ? t[k] : () => undefined;
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}
const fakeCanvas = () => {
  const cv: { width: number; height: number; getContext: () => unknown } = { width: 300, height: 150, getContext: () => fakeCtx(cv) };
  return cv as unknown as HTMLCanvasElement;
};

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = { hidden: false, createElement: fakeCanvas };
  g.DOMMatrix = class {
    translate() { return this; }
    scale() { return this; }
  };
  g.Path2D = class {
    moveTo() {} lineTo() {} closePath() {} arc() {} ellipse() {} rect() {} quadraticCurveTo() {} bezierCurveTo() {} addPath() {}
  };
  g.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
});
afterAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  for (const k of ["document", "DOMMatrix", "Path2D", "window"]) delete g[k];
});

const ARCHIVE = SERVER_INTERIORS[3];
const temple = SERVER_INTERIORS[TEMPLE_ZONE];

function start() {
  const room = new KingdomRoom(4242, () => 0.3, "coop");
  room.addPlayer("a", "A", 0);
  room.addPlayer("b", "B", 1);
  room.setOnline("a", true);
  room.setOnline("b", true);
  room["setChapter"](31);
  room.anc.f = 3;
  return room;
}
const at = (room: KingdomRoom, uid: string, pos: { x: number; y: number }) => Object.assign(room.players[room.slotOf(uid)], { x: pos.x, y: pos.y, pw: 0 });
function enter(room: KingdomRoom, uid: string, ids: readonly number[]) {
  for (const id of ids) {
    at(room, uid, SERVER_INTERIORS[id].entrance);
    expect(room.zoneAct(uid, "enter", id)).toBe("ok");
  }
}
function pullLever(room: KingdomRoom, uid: string) {
  at(room, uid, ARCHIVE.points[1]);
  expect(room.zoneAct(uid, "inspect", 1)).toBe("ok");
}

const welcomeOf = (room: KingdomRoom, uid: string) => ({ ...room.welcome(uid), code: "TEST01" }) as unknown as WelcomeMsg;

function draw(world: KingdomWorld) {
  const r = new KingdomRenderer(fakeCanvas());
  r.resize(390, 700, 1);
  r.draw(world, 1000, { hint: true, dark: false });
  r.draw(world, 1016, { hint: true, dark: false });
}

describe("тайный архив (глава 31)", () => {
  it("после рычага кадр рисуется целиком у игрока в архиве и у напарника в храме", () => {
    const room = start();
    enter(room, "a", [TEMPLE_ZONE, ARCHIVE.id]);
    enter(room, "b", [TEMPLE_ZONE]);
    const a = new KingdomWorld(welcomeOf(room, "a"), 0);
    const b = new KingdomWorld(welcomeOf(room, "b"), 0);
    draw(a);
    draw(b);
    pullLever(room, "a");
    expect(room.zoneOpen(ARCHIVE.id, 1)).toBe(true);
    const snap = room.snapshot()!;
    a.applySnapshot(snap, 500);
    b.applySnapshot(snap, 500);
    expect([a.myZone, b.myZone]).toEqual([ARCHIVE.id, TEMPLE_ZONE]);
    expect(a.zoneOpen(ARCHIVE.id, 1)).toBe(true);
    expect(() => draw(a)).not.toThrow();
    expect(() => draw(b)).not.toThrow();
  });

  it("сохранение с открытой читальней грузится и рисуется после переподключения, прогресс на месте", () => {
    const room = start();
    enter(room, "a", [TEMPLE_ZONE, ARCHIVE.id]);
    pullLever(room, "a");
    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(room.serialize())), () => 0.3);
    restored.setOnline("a", true);
    expect(restored.zoneOpen(ARCHIVE.id, 1)).toBe(true);
    expect(restored.chapter).toBe(31);
    const world = new KingdomWorld(welcomeOf(restored, "a"), 0);
    expect(world.zoneOpen(ARCHIVE.id, 1)).toBe(true);
    expect(world.pointSeen(ARCHIVE.id, 1)).toBe(true);
    expect(() => draw(world)).not.toThrow();
  });

  it("кусочки каждой интерьерной зоны строятся при любом числе открытых участков", () => {
    const room = start();
    const world = new KingdomWorld(welcomeOf(room, "a"), 0);
    for (const def of INTERIORS) {
      for (let n = 1; n <= def.sections.length; n++) {
        world.zones[def.id] = [((1 << n) - 1) | 0, 0];
        expect(() => zonePieces(world, def), `${def.key}, открыто участков: ${n}`).not.toThrow();
      }
    }
    expect(temple.sections.length).toBeGreaterThan(ARCHIVE.sections.length);
  });

  it.each([4, 5, 6])("сюжетная зона %i рисуется в каждой точке при закрытых и открытых участках", (zone) => {
    const def = INTERIORS[zone];
    const room = start();
    room["setChapter"](def.chapter);
    for (const open of [1, (1 << def.sections.length) - 1]) {
      for (const pt of def.points) {
        at(room, "a", pt);
        const world = new KingdomWorld(welcomeOf(room, "a"), 0);
        world.zones[zone] = [open, open === 1 ? 0 : (1 << def.points.length) - 1];
        expect(world.myZone).toBe(zone);
        expect(() => draw(world), `${def.key}, точка ${pt.id}`).not.toThrow();
      }
    }
  });
});
