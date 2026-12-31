import { TOTAL_SKINS } from "@/lib/rubies";

export type SkinKind = "sheep" | "lamb" | "ram" | "wolf" | "dog";

/** Прикраса поверх базового вигляду (платні скіни). */
export type SkinDeco = "wreath" | "bell" | "cloud" | "gold" | "wolfwool" | "stars" | "angel" | "rainbow" | "frost" | "sun" | "david" | "polar"
  // «особливі» (24..33), статичні
  | "crystal" | "cactus" | "mushroom" | "lava" | "galaxy" | "storm" | "robot" | "sushi" | "leaves" | "candy"
  // платные обычные (34, 35), статичные
  | "hearts" | "mint"
  // особливі 48, 49 (в кінці нумерації), статичні
  | "honey" | "sky"
  // особливі 53-55 і преміум 56 (комета, анімований)
  | "berry" | "winter" | "cocoa" | "comet"
  // преміум-ряд 2 (анімовані, шари-спрайти)
  | "phoenix" | "moon" | "bloom" | "newyear" | "butterfly" | "thunder"
  // «Вожак» (36): бот-босс, вне NUM_SKINS - игрок его выбрать не может
  | "alpha"
  // «Вожак» по картах: гай (50), мороз (51), вулкан (52)
  | "alphaGrove" | "alphaFrost" | "alphaVolcano"
  // «Лавове чудовисько» (47): орда карты «Вулкан», тоже вне NUM_SKINS
  | "magma"
  // «Пастух» (82): охоронець карти «Снежный Вифлеем», вне TOTAL_SKINS
  | "shepherd"
  // «Легендарні» (12 скінів у кінці нумерації), статичні; малюються в flockLegendaryDeco.ts
  | "lgShell" | "lgOrigami" | "lgPorcelain" | "lgMaple" | "lgAmethyst" | "lgGlass"
  | "lgAngel" | "lgSky" | "lgGate" | "lgRays" | "lgPrism" | "lgLily"
  // «Святкові» (69, 71-81), статичні; малюються в flockFestiveDeco.ts
  | "fvTree" | "fvGinger" | "fvCandy" | "fvGift" | "fvIce" | "fvHolly"
  | "fvDeer" | "fvStar" | "fvAngel" | "fvNight" | "fvWreath" | "fvSnow"
  // «Зимняя сказка 2027» (83-92), праздничные; рисуются в flockWinterSkins.ts
  | "wtSanta" | "wtPenguin" | "wtBear" | "wtFox" | "wtOwl" | "wtElf" | "wtSnegurochka" | "wtNutcracker" | "wtExplorer" | "wtFirework";

/** Легка анімація преміум-скіна: кілька готових кадрів шару-спрайта (без обчислень на кадр). */
export interface SkinAnim {
  /** Кількість кадрів (2-6). */
  frames: number;
  /** Кадрів за секунду. */
  fps: number;
}

export interface Skin {
  kind: SkinKind;
  deco?: SkinDeco;
  /** Анімація (лише преміум). */
  anim?: SkinAnim;
  /** Колір вовни для "вовка в овечій шкурі". */
  wool?: string;
  /** Основний колір шерсті/хутра. */
  fur: string;
  /** Світліший відблиск. */
  light: string;
  /** Колір мордочки. */
  face: string;
  /** Акцент (щічки, язик, ріг). */
  accent: string;
}

/** Порядок = номер скіна на сервері (NUM_SKINS = 47: 41-46 преміум-ряд 2, 0-11 безкоштовні (+ 37-40 нові вовки), 12-17 платні, 18-23 преміум, 24-33 особливі, 34-35 платні (звичайні, у тому ж ряду лобі, що й 12-17)). Назви - у перекладах flock.skins.<id>. */
export const SKINS: Skin[] = [
  { kind: "sheep", fur: "#f6f1e7", light: "#ffffff", face: "#3b3532", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#f7c6d3", light: "#ffe4ec", face: "#4a3440", accent: "#f08aa4" },
  { kind: "sheep", fur: "#bcd8f5", light: "#e3f1ff", face: "#33404f", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#fbe69a", light: "#fff6cf", face: "#4a4128", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#bfeacb", light: "#e5f9ea", face: "#2f4a3b", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#d9c8f2", light: "#efe6fb", face: "#413552", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#e25555", light: "#ff8f86", face: "#4a2626", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#45424a", light: "#66626d", face: "#1c1a1f", accent: "#f2a7b3" },
  { kind: "wolf", fur: "#8c929c", light: "#b4bac4", face: "#d3d6db", accent: "#f3d65c" },
  { kind: "wolf", fur: "#3a3d45", light: "#5a5e68", face: "#7b7f89", accent: "#f0a43a" },
  { kind: "sheep", fur: "#9c6b42", light: "#c29067", face: "#3a271a", accent: "#f2a7b3" },
  { kind: "sheep", fur: "#f7953d", light: "#ffc287", face: "#4a3018", accent: "#f2a7b3" },
  // --- платні (12..17), по 20 рубінів ---
  { kind: "sheep", deco: "wreath", fur: "#f6f1e7", light: "#ffffff", face: "#3b3532", accent: "#f2a7b3" },
  { kind: "ram", deco: "bell", fur: "#f3e8d2", light: "#fff8e8", face: "#4b3a30", accent: "#c79a5b" },
  { kind: "lamb", deco: "cloud", fur: "#dcecff", light: "#ffffff", face: "#8aa3c4", accent: "#ff9fb0" },
  { kind: "sheep", deco: "gold", fur: "#f2c344", light: "#fff0a8", face: "#5a3d12", accent: "#ffd86b" },
  { kind: "wolf", deco: "wolfwool", wool: "#f6f1e7", fur: "#6f7580", light: "#9aa0ab", face: "#cfd3d9", accent: "#f3d65c" },
  { kind: "sheep", deco: "stars", fur: "#27305e", light: "#4a57a0", face: "#c9cdf2", accent: "#ffd86b" },
  // --- преміум (18..23), по 60 рубінів, з легкою анімацією ---
  { kind: "lamb", deco: "angel", anim: { frames: 4, fps: 6 }, fur: "#fffaf0", light: "#ffffff", face: "#e8b9a0", accent: "#ffb3c0" },
  { kind: "sheep", deco: "rainbow", anim: { frames: 8, fps: 5 }, fur: "#fbf6f0", light: "#ffffff", face: "#3e3a45", accent: "#f2a7b3" },
  { kind: "sheep", deco: "frost", anim: { frames: 4, fps: 3 }, fur: "#cfe6fb", light: "#f3faff", face: "#3d5a78", accent: "#ffb6c5" },
  { kind: "ram", deco: "sun", anim: { frames: 4, fps: 5 }, fur: "#f7e3a6", light: "#fff6d2", face: "#5a3d12", accent: "#e0a41f" },
  { kind: "lamb", deco: "david", anim: { frames: 2, fps: 3 }, fur: "#fff1d6", light: "#ffffff", face: "#d9a58a", accent: "#ffa3a8" },
  { kind: "wolf", deco: "polar", anim: { frames: 3, fps: 3 }, fur: "#e3ebf4", light: "#ffffff", face: "#c3d5e8", accent: "#5cd6ff" },
  // --- особливі (24..33), по 40 рубінів, статичні ---
  { kind: "sheep", deco: "crystal", fur: "#eceaf6", light: "#ffffff", face: "#2b2326", accent: "#f6a9c0" },
  { kind: "sheep", deco: "cactus", fur: "#86b48a", light: "#b5d9b3", face: "#1f2a23", accent: "#f6a9c0" },
  { kind: "sheep", deco: "mushroom", fur: "#f6ead8", light: "#ffffff", face: "#3a2620", accent: "#f2a0a8" },
  { kind: "sheep", deco: "lava", fur: "#4b3532", light: "#7a5242", face: "#17110f", accent: "#f6a9a0" },
  { kind: "sheep", deco: "galaxy", fur: "#2a2c80", light: "#4d54b8", face: "#d8d4f5", accent: "#f6a9d0" },
  { kind: "sheep", deco: "storm", fur: "#e9ecf2", light: "#ffffff", face: "#232630", accent: "#f6a9c0" },
  { kind: "sheep", deco: "robot", fur: "#e4dfd2", light: "#ffffff", face: "#1d2030", accent: "#ff9db0" },
  { kind: "sheep", deco: "sushi", fur: "#f8f5ea", light: "#ffffff", face: "#2c2321", accent: "#f6a9b0" },
  { kind: "sheep", deco: "leaves", fur: "#f1d9a8", light: "#fff0cc", face: "#3a2618", accent: "#f0a070" },
  { kind: "sheep", deco: "candy", fur: "#fff1f4", light: "#ffffff", face: "#17151a", accent: "#ff8fb0" },
  // --- платні звичайні (34, 35), по 20 рубінів, статичні; в лобі стоять у ряду з 12..17 ---
  { kind: "sheep", deco: "hearts", fur: "#2b2326", light: "#40343a", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "mint", fur: "#bfe6dc", light: "#e4f6f1", face: "#1f2c2b", accent: "#f6a6b8" },
  // --- «Вожак» (36): тёмный волк с золотой короной, красные глаза ---
  { kind: "wolf", deco: "alpha", fur: "#24262e", light: "#454958", face: "#6c707c", accent: "#ff3b3b" },
  // --- нові безкоштовні вовки (37..40), статичні ---
  { kind: "wolf", fur: "#8a5a3b", light: "#b07a54", face: "#e3cdb2", accent: "#f3d65c" },
  { kind: "wolf", fur: "#eceff3", light: "#ffffff", face: "#d4dae2", accent: "#8fc9f2" },
  { kind: "wolf", fur: "#c4642b", light: "#e68b50", face: "#f1d9bd", accent: "#f3d65c" },
  { kind: "wolf", fur: "#6f8aa8", light: "#9fb6cf", face: "#cfdbe8", accent: "#f3d65c" },
  // --- преміум-ряд 2 (41..46), по 60 рубінів, з анімацією ---
  { kind: "sheep", deco: "phoenix", anim: { frames: 4, fps: 6 }, fur: "#ffe7c4", light: "#fff6e3", face: "#4a2616", accent: "#ff8a3d" },
  { kind: "sheep", deco: "moon", anim: { frames: 4, fps: 3 }, fur: "#dfe6fb", light: "#ffffff", face: "#2b2f55", accent: "#ffe27a" },
  { kind: "sheep", deco: "bloom", anim: { frames: 6, fps: 4 }, fur: "#fff3f7", light: "#ffffff", face: "#4a3140", accent: "#f48fb1" },
  { kind: "sheep", deco: "newyear", anim: { frames: 4, fps: 3 }, fur: "#eef5ff", light: "#ffffff", face: "#2a3a4f", accent: "#ff6b6b" },
  { kind: "sheep", deco: "butterfly", anim: { frames: 4, fps: 6 }, fur: "#f3ecff", light: "#ffffff", face: "#3b2f52", accent: "#ff9ad5" },
  { kind: "ram", deco: "thunder", anim: { frames: 4, fps: 5 }, fur: "#8e9ab4", light: "#c7d0e4", face: "#262b3a", accent: "#ffd23f" },
  // --- «Лавове чудовисько» (47): тёмный камень с огненными трещинами; игрок его выбрать не может ---
  { kind: "wolf", deco: "magma", fur: "#2a1c19", light: "#4a2f27", face: "#120a08", accent: "#ff6a1a" },
  // --- особливі (48, 49), по 40 рубінів, статичні ---
  { kind: "sheep", deco: "honey", fur: "#f7dd8a", light: "#fff0b8", face: "#4a3310", accent: "#f2a03a" },
  { kind: "sheep", deco: "sky", fur: "#cfe8fb", light: "#ffffff", face: "#2c3f5a", accent: "#f6a9c0" },
  // --- «Вожак» по картах: 50 гай (рыже-золотая грива из листьев), 51 мороз (белый ледяной, синие глаза), 52 вулкан (обугленный, лава) ---
  { kind: "wolf", deco: "alphaGrove", fur: "#4a3a2c", light: "#7a5a3a", face: "#a58a64", accent: "#ffb62e" },
  { kind: "wolf", deco: "alphaFrost", fur: "#e6f2fb", light: "#ffffff", face: "#c3dcef", accent: "#2f8dff" },
  { kind: "wolf", deco: "alphaVolcano", fur: "#241a18", light: "#3f2a24", face: "#4a3a36", accent: "#ff7a1a" },
  // --- особливі (53 ягідна, 54 зимова, 55 какао), по 150 рубінів, статичні ---
  { kind: "sheep", deco: "berry", fur: "#fbdfe6", light: "#fff3f6", face: "#4a2230", accent: "#e8466e" },
  { kind: "sheep", deco: "winter", fur: "#eef5fb", light: "#ffffff", face: "#34425a", accent: "#e0443e" },
  { kind: "sheep", deco: "cocoa", fur: "#a06f4b", light: "#c78f66", face: "#3a2415", accent: "#f4b9a0" },
  // --- преміум (56 комета), 200 рубінів, з анімацією ---
  { kind: "sheep", deco: "comet", anim: { frames: 4, fps: 5 }, fur: "#c9d3ff", light: "#f1f3ff", face: "#25285a", accent: "#ffd95a" },
  // --- «Легендарні» (57-68), по 250 рубінів (продаж закрито), статичні, без бонусів ---
  { kind: "sheep", deco: "lgShell", fur: "#d7c4f0", light: "#f7e8d8", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgGlass", fur: "#d92f3b", light: "#43cf8b", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgAngel", fur: "#fdf1dc", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgGate", fur: "#b496e0", light: "#e4d6f7", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgRays", fur: "#f7cf68", light: "#fff0b8", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgPrism", fur: "#a9d8f4", light: "#f7c8ea", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgOrigami", fur: "#fffaf0", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgPorcelain", fur: "#f5f7ff", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgMaple", fur: "#d2382a", light: "#f6a763", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgAmethyst", fur: "#7a559f", light: "#c8a6f2", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgSky", fur: "#1d6fd8", light: "#fbf4e6", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "lgLily", fur: "#6a9be6", light: "#fff8ea", face: "#17110f", accent: "#f6a6b8" },
  // --- «Святкові» (69, 71-81), по 60 рубінів, статичні; 70 - тигр «Арени» (малюється окремо), тут запасне місце ---
  { kind: "sheep", deco: "fvTree", fur: "#3f9a4a", light: "#7ccf83", face: "#17110f", accent: "#f6a6b8" },
  { kind: "wolf", fur: "#f08a24", light: "#ffb355", face: "#fff1d9", accent: "#ffd23a" },
  { kind: "sheep", deco: "fvGinger", fur: "#c98a4b", light: "#e5b27a", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvCandy", fur: "#f4e6dc", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvGift", fur: "#d93a2f", light: "#f26b5c", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvIce", fur: "#bfe0f7", light: "#f1f9ff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvHolly", fur: "#f4cf45", light: "#ffe98a", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvDeer", fur: "#a8683a", light: "#cf9361", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvStar", fur: "#fff1d9", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvAngel", fur: "#ffffff", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvNight", fur: "#27337a", light: "#4350a8", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvWreath", fur: "#3c8f45", light: "#6cc072", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "fvSnow", fur: "#eaf3fb", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  // 82 - «Пастух» (рисуется по SHEPHERD_DEF, здесь только место в нумерации)
  { kind: "sheep", fur: "#8a5a34", light: "#b98152", face: "#2b1a10", accent: "#e8c07a" },
  // --- «Зимняя сказка 2027» (83-92) ---
  { kind: "sheep", deco: "wtSanta", fur: "#d92b30", light: "#ff6a5c", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtPenguin", fur: "#232c52", light: "#4a5686", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtBear", fur: "#f1f5fb", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtFox", fur: "#e8f2ff", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtOwl", fur: "#eef4fd", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtElf", fur: "#f4f1ea", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtSnegurochka", fur: "#eef7ff", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtNutcracker", fur: "#f6f3ee", light: "#ffffff", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtExplorer", fur: "#efdcb8", light: "#fff6e3", face: "#17110f", accent: "#f6a6b8" },
  { kind: "sheep", deco: "wtFirework", fur: "#b46af0", light: "#f3c4ff", face: "#17110f", accent: "#f6a6b8" },
];

export const SKIN_COUNT = SKINS.length;
const TIGER_SKIN_ID = 70;
/** Скин «Вожака» (бот-босс); в лобби его нет. */
export const BOSS_SKIN = 36;
/** Скин «Лавового чудовиська» (орда карты «Вулкан»); в лобби его нет (дзеркало MONSTER_SKIN на сервере). */
export const MONSTER_SKIN = 47;
/** Скины «Вожака» по картам арены: 36 луг, 50 гай, 51 мороз, 52 вулкан (дзеркало BOSS_SKINS на сервере); в лобби их нет. */
export const BOSS_SKINS: readonly number[] = [BOSS_SKIN, 50, 51, 52];
export const isBossSkin = (id: number) => BOSS_SKINS.includes(id);

/** Скін тигра-боса «Арени» (70, поза нумерацією SKINS): малюється окремо (flockTiger.ts); тут лише запасні кольори. */
/** Скин «Пастуха» (карта «Снежный Вифлеем»); дзеркало SHEPHERD_SKIN на сервере, в лобби его нет. */
export const SHEPHERD_SKIN = 82;
const SHEPHERD_DEF: Skin = { kind: "sheep", deco: "shepherd", fur: "#8a5a34", light: "#b98152", face: "#2b1a10", accent: "#e8c07a" };
const TIGER_DEF: Skin = { kind: "wolf", fur: "#f08a24", light: "#ffb355", face: "#fff1d9", accent: "#ffd23a" };

const warnedSkins = new Set<number>();
const isDev = typeof process !== "undefined" && process.env.NODE_ENV !== "production";

// у dev-режимі перевіряємо, що список спрайтів збігається з нумерацією сервера (TOTAL_SKINS = NUM_SKINS)
if (isDev && SKINS.length !== TOTAL_SKINS) console.error(`[flock] SKINS.length (${SKINS.length}) != TOTAL_SKINS (${TOTAL_SKINS}): списки скінів клієнта розійшлися`);

/** Скін за номером. Номер без спрайта: запасний скін 0 і одне dev-попередження на номер (раніше брався id % довжина: чужий вигляд мовчки). */
export function skinOf(id: number): Skin {
  if (id === TIGER_SKIN_ID) return TIGER_DEF;
  if (id === SHEPHERD_SKIN) return SHEPHERD_DEF;
  const skin = Number.isInteger(id) ? SKINS[id] : undefined;
  if (skin) return skin;
  if (isDev && !warnedSkins.has(id)) {
    warnedSkins.add(id);
    console.warn(`[flock] немає спрайта для скіна ${id}: запасний скін 0`);
  }
  return SKINS[0];
}

/** Менший за цей екранний радіус (px) персонаж малюється без анімації: різницю не видно, а кеш і CPU економляться. */
export const ANIM_MIN_PX = 14;

/**
 * Номер кадру анімації у момент `time` (секунди). Без анімації - 0: у скіна її нема, увімкнено «зменшити рух»
 * або персонаж замалий. Кадри циклічні, тож цикл безшовний.
 */
export function animFrame(skin: Skin, time: number, opts: { reduceMotion?: boolean; rPx?: number } = {}): number {
  const a = skin.anim;
  if (!a || opts.reduceMotion) return 0;
  if (opts.rPx !== undefined && opts.rPx < ANIM_MIN_PX) return 0;
  return Math.floor(Math.max(0, time) * a.fps) % a.frames;
}
