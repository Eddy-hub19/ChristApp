/**
 * Блок 2 кампании: глава 10 «За горизонтом» (внутренние главы 31-40). Данные и настройки; логика - в kingdom.expedition.ts.
 * Блок опубликован для всех (реестр в kingdom.campaign.ts); закрытый список (kingdom.preview.ts) нужен только для будущих `staged`-блоков.
 */
import { BIGPIER_SITE, SHIPSTORE_SITE, SHIPYARD_SITE, type ChapterDef, type GoalDef } from './kingdom.config';


/** Вехи главы 10 (биты `ms`). */
export const MS = { temple: 1, mapFound: 2, mapGiven: 3, studied: 4, mentions: 5, site: 6, plan: 7, helm: 8, trial: 9, back: 10, fix1: 11, fix2: 12, farewell: 13, gate: 14, voyage: 15 } as const;
/** Сколько упоминаний островов нужно найти на карте (маска битов 0..2). */
export const MENTIONS_MASK = 7;
/** Места для порта на карте: допустимо только место `BAY_SITE`. */
export const PORT_SITES = 3;
export const BAY_SITE = 1;

/** Ратуша: карта сдаётся и изучается рядом с ней (не дальше этого от площадки). */
export const TOWNHALL_REACH = 150;

// ---------------------------------------------------------------------------------------------- верфь (10.3-10.4)

/** Корабельные материалы: коды предметов (в рюкзаке и складе верфи). Свободные коды проверяет тест уникальности. */
export const SHIP_CODES = ['P', 'F', 'R', 'S'] as const;
export type ShipCode = (typeof SHIP_CODES)[number];

/** Рецепты верфи: из чего (коды общего склада), сколько единиц даёт партия, время одной партии на базовой скорости. */
export interface YardRecipe {
  id: number;
  code: ShipCode;
  /** Сырьё на одну партию: код общего склада -> сколько. */
  inp: Record<string, number>;
  out: number;
  ms: number;
}
export const YARD_RECIPES: readonly YardRecipe[] = [
  { id: 0, code: 'P', inp: { w: 2 }, out: 1, ms: 3000 },
  { id: 1, code: 'F', inp: { i: 1 }, out: 4, ms: 4000 },
  { id: 2, code: 'R', inp: { l: 2 }, out: 1, ms: 6000 },
  { id: 3, code: 'S', inp: { l: 3 }, out: 1, ms: 8000 },
];

/**
 * Верфь и склад корабельных материалов. Очередь работает в фоне по игровому времени комнаты; корабелы (профессия 9) ускоряют её и сами
 * переносят готовое на склад верфи: `speedPerCrew` - добавка скорости за единицу веса бригады, `haulPerCrew` - предметов в секунду за единицу веса.
 */
export const YARD = {
  /** Больше партий в очереди не принимается. */
  queueMax: 40,
  /** Готовое у верфи (ещё не на складе): сколько влезает. */
  readyMax: 60,
  /** Вместимость склада корабельных материалов (все коды вместе). */
  depotCap: 260,
  maxBatch: 20,
  speedPerCrew: 0.4,
  haulPerCrew: 0.35,
} as const;

/**
 * Постройка корабля на стапеле: 9 этапов (киль, каркас, обшивка, палуба, каюта и трюм, мачты, паруса и канаты, штурвал и якорь,
 * фонари и отделка). Материалы приносит в рюкзаке сама овечка: стоя в `SHIP.site`, она сдаёт их по одному, и они сразу встают на место.
 * Этап закрывается, когда сдано всё его `need`. Сумма материалов равна `SHIP_NEEDS`.
 */
export interface ShipStage {
  need: Partial<Record<ShipCode, number>>;
}
export const SHIP_STAGES: readonly ShipStage[] = [
  { need: { P: 10, F: 8 } },
  { need: { P: 14, F: 12, R: 1 } },
  { need: { P: 16, F: 12, R: 2 } },
  { need: { P: 24, F: 16 } },
  { need: { P: 10, F: 6 } },
  { need: { P: 6, F: 6, R: 4 } },
  { need: { S: 6, R: 5 } },
  { need: { P: 4, F: 4, R: 4 } },
  { need: { P: 2, F: 2 } },
];
export const SHIP = {
  /** Длина и ширина корпуса, ед. мира (ось корпуса - вдоль y, нос к морю). */
  len: 460,
  beam: 156,
  /** Корпус на стапеле: ось x и корма y; нос смотрит к морю (+y). */
  slip: { cx: -440, y0: 2110 },
  /** Строительная зона у восточного борта стапеля: здесь овечка сдаёт материалы; `dropMs` - пауза между предметами. */
  site: { x0: -360, x1: -270, y0: 2180, y1: 2450 },
  dropMs: 150,
  /** Корпус у большого причала: ось x (борт к настилу) и корма y. */
  berth: { cx: -252, y0: 2630 },
  /** Бригада с весом `crewRef` строит с обычной скоростью. */
  crewRef: 5,
  /** Спуск со стапеля на воду (ход события), мс. */
  launchMs: 9000,
  /** Палуба у причала (проходимая часть): полуширина по длине с шагом `step` от кормы, препятствия (v0,u0,v1,u1) и трап к настилу причала. */
  deck: {
    step: 20,
    half: [37.4, 40.6, 43.3, 45.3, 47, 48.5, 49.7, 50.7, 51.3, 51.5, 51.3, 50.5, 49.1, 47.3, 44.8, 41.8, 38.2, 34, 29.2, 23.5, 16.6, 8.1, 0, 0],
    blocks: [[-50, 16, 50, 118], [-10, 174, 10, 194], [-10, 307, 10, 327], [-9, 118, 9, 140], [-26, 236, 26, 290], [-14, 350, 14, 378]],
    ramp: { u: 146, hw: 12, x0: -204, x1: -135 },
  },
  /** Ход корабля: скорость (ед. мира/с), разгон, торможение, повороты, время работы якоря, парусов и трапа (мс), швартовка. */
  nav: {
    vMax: 64,
    accel: 13,
    brake: 26,
    coast: 11,
    anchorBrake: 42,
    turnMax: 0.5,
    turnAccel: 0.9,
    turnRef: 24,
    turnMin: 0.4,
    anchorMs: 3200,
    sailMs: 3800,
    gwMs: 1400,
    dockRange: 150,
    dockAng: 0.6,
    dockSpeed: 34,
    dockMs: 3600,
    /** Полуавтоматическая швартовка: с какого расстояния от места причала предлагается, на каком расстоянии от причала корабль ждёт перед тем, как его подтянут швартовами. */
    dockReach: 560,
    stageOff: 130,
    /** Скорость подхода, ед./с: крейсерская, минимальная в повороте, разгон и торможение автопилота, предельная угловая скорость. */
    apprV: 24,
    apprMin: 6,
    apprAccel: 9,
    apprBrake: 14,
    apprTurn: 0.2,
    /** Выбор швартовами последних метров к причалу, мс; пауза после подъёма трапа перед отдачей концов. */
    linesMs: 3200,
    castWaitMs: 700,
    /** Малый ход на вёслах (паруса убраны, якорь поднят): вперёд и назад, ед./с, разгон, торможение, поворот (рад/с). */
    manV: 13,
    manBack: 8,
    manAccel: 3,
    manBrake: 5,
    manTurn: 0.16,
    helmReach: 56,
    helm: { v: 0, u: 150 },
  },
} as const;

// ---------------------------------------------------------------------------------------------- трюм, плавание, финал (10.7-10.10)

/** Трюм: четыре вида припасов. Грузятся с общего склада у корабля одним действием (`load`), в трюме лежат отдельно от склада. */
export const HOLD_KEYS = ['f', 'q', 'm', 'k'] as const;
export type HoldKey = (typeof HOLD_KEYS)[number];
/** Сколько нужно (кооператив; в одиночной игре через `scaled`): еда, вода, лекарства, ремнаборы. */
export const HOLD_NEEDS: Record<HoldKey, number> = { f: 60, q: 40, m: 6, k: 4 };
/** Ремнабор делается из общего склада: дерево и железо на штуку. */
export const KIT_COST = { w: 4, i: 1 } as const;
/** Лекарства: любые коды аптеки (бинт, отвар, аптечка). */
export const MED_CODES = ['Y', 'D', 'K'] as const;

/** Контрольные буи первого плавания (центр корабля должен подойти ближе `BUOY_R`) и ворота горизонта (глава 40). Все в воде бухты. */
export const TRIAL = {
  buoys: [
    { x: -420, y: 3050 },
    { x: -700, y: 2980 },
    { x: -600, y: 2790 },
    { x: -300, y: 2900 },
  ] as readonly { x: number; y: number }[],
  r: 120,
  gate: { x: -760, y: 3040, r: 110 },
} as const;

/** Вечер прощания: игроки должны быть не дальше от причала и корабля. */
export const FAREWELL_REACH = 460;
/** Корабль у трюма: грузить можно не дальше этого от корабля (с палубы или с причала). */
export const HOLD_REACH = 330;
/** Длительность сцены отплытия за горизонт, мс (клиент и сервер используют одну цифру). */
export const FINALE_MS = 20_000;

/** Профессия «корабел» (JOBS). */
export const SHIPWRIGHT_JOB = 9;
export const SHIPWRIGHTS_NEED = 2;

/** Сколько корабельных материалов нужно на корабль (кооператив; в одиночной игре через `scaled`). Расходуются на этапах 10.5-10.6. */
export const SHIP_NEEDS: Record<ShipCode, number> = { P: 86, F: 66, R: 16, S: 6 };

export const BLOCK2_CHAPTERS: readonly ChapterDef[] = [
  // 10.1 Послание древних
  { id: 31, goals: [{ kind: 'ms', id: MS.temple }, { kind: 'explore', zone: 3 }, { kind: 'ms', id: MS.mapFound }, { kind: 'ms', id: MS.mapGiven }] },
  // 10.2 Неизведанные земли: карта изучена в ратуше, открывается бухта корабелов (направление экспедиции выбирается позже, перед отплытием)
  { id: 32, goals: [{ kind: 'ms', id: MS.studied }] },
  // 10.3 Большой порт: территория «Бухта» открывается с главой; причал, верфь и склад строятся со склада
  { id: 33, goals: [{ kind: 'build', site: BIGPIER_SITE }, { kind: 'build', site: SHIPYARD_SITE }, { kind: 'build', site: SHIPSTORE_SITE }] },
  // 10.4 Корабельные мастера: два корабела, затем корабельные материалы на складе верфи
  { id: 34, goals: [{ kind: 'job', job: SHIPWRIGHT_JOB, need: SHIPWRIGHTS_NEED }, ...(SHIP_CODES.map((code) => ({ kind: 'depot', code, need: SHIP_NEEDS[code] })) as GoalDef[])] },
  // 10.5 Рождение корабля: киль, каркас, обшивка, палуба
  { id: 35, goals: [{ kind: 'ship', stage: 4 }] },
  // 10.6 Поднять паруса: каюта и трюм, мачты, паруса и канаты, штурвал и якорь, фонари и отделка
  { id: 36, goals: [{ kind: 'ship', stage: 9 }] },
  // 10.7 Запасы для путешествия: трюм (еда, вода, лекарства, ремнаборы)
  { id: 37, goals: [{ kind: 'hold', code: 'f', need: HOLD_NEEDS.f }, { kind: 'hold', code: 'q', need: HOLD_NEEDS.q }, { kind: 'hold', code: 'm', need: HOLD_NEEDS.m }, { kind: 'hold', code: 'k', need: HOLD_NEEDS.k }] },
  // 10.8 Первое плавание: штурвал, четыре буя, возвращение к причалу, два повреждения
  { id: 38, goals: [{ kind: 'ms', id: MS.helm }, { kind: 'ms', id: MS.trial }, { kind: 'ms', id: MS.back }, { kind: 'ms', id: MS.fix1 }, { kind: 'ms', id: MS.fix2 }] },
  // 10.9 Последний вечер дома: трюм на месте, морская карта (упоминания, направление, курс), вечер прощания (по готовности каждого)
  { id: 39, goals: [{ kind: 'hold', code: 'f', need: HOLD_NEEDS.f }, { kind: 'hold', code: 'q', need: HOLD_NEEDS.q }, { kind: 'hold', code: 'm', need: HOLD_NEEDS.m }, { kind: 'ms', id: MS.mentions }, { kind: 'ms', id: MS.site }, { kind: 'ms', id: MS.plan }, { kind: 'ms', id: MS.farewell }] },
  // 10.10 За горизонтом: выйти в ворота горизонта, сцена отплытия
  { id: 40, goals: [{ kind: 'ms', id: MS.gate }, { kind: 'ms', id: MS.voyage }] },
];
