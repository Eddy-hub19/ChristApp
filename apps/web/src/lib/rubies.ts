/** Рубіни й платні скіни «Отари»: константи, дзеркальні до backend/src/flock/flock.config.ts. */
/** Перший номер платних скінів у старій нумерації (безкоштовні задає FREE_SKIN_ROWS). */
export const FREE_SKINS = 12;
/** Скіни з номерами >= PREMIUM_FROM - преміум (дорожчі, з анімацією). */
export const PREMIUM_FROM = 18;
/** Скіни з номерами >= SPECIAL_FROM - «особливі» (статичні, окремий ряд у лобі). */
export const SPECIAL_FROM = 24;
/** Звичайні платні скіни, додані після особливих (34, 35): ціна skinPrice, в лобі в одному ряду з 12..17. */
export const EXTRA_PAID_FROM = 34;
/** Скін «Вожака» (36): зарезервований, не продається й не обирається. */
export const BOSS_SKIN_ID = 36;
/** Усього номерів (у межах - і зарезервований «Вожак»). */
export const TOTAL_SKINS = 93;
/** Скін тигра-боса «Арени» (70): зарезервований, поза вибором і продажу; номер лишається порожнім у нумерації (дзеркало coliseum.tigerSkin на сервері). */
export const TIGER_SKIN_ID = 70;
/** «Святкові» скіни (12 штук, статичні, за рубіни): ряди лобі по 6. Набір 69, 71-81 (70 - тигр). Дзеркало FESTIVE_SKIN_IDS на сервері. */
export const FESTIVE_SKIN_ROWS: readonly (readonly number[])[] = [
  [69, 71, 72, 73, 74, 75],
  [76, 77, 78, 79, 80, 81],
  // «Зимняя сказка 2027»
  [83, 84, 85, 86, 87],
  [88, 89, 90, 91, 92],
];
/** «Зимняя сказка 2027»: праздничные, цену и продажу задаёт админка (зеркало flock.winter-skins.ts на сервере). */
export const WINTER_SKIN_IDS: readonly number[] = [83, 84, 85, 86, 87, 88, 89, 90, 91, 92];
export const isWinterSkin = (id: number) => WINTER_SKIN_IDS.includes(id);
/** Номер «Пастуха»: внутри нумерации, но игроку недоступен. */
export const SHEPHERD_SKIN_ID = 82;
export const FESTIVE_SKIN_IDS: readonly number[] = FESTIVE_SKIN_ROWS.flat();
export const isFestiveSkin = (id: number) => FESTIVE_SKIN_IDS.includes(id);
/** Скін «Лавового чудовиська» (47): зарезервований (дзеркало MONSTER_SKIN на сервері). */
export const MONSTER_SKIN_ID = 47;
/** Скіни «Вожака» за картою арени (36 луг, 50 гай, 51 мороз, 52 вулкан): зарезервовані, поза TOTAL_SKINS. */
export const BOSS_SKIN_IDS: readonly number[] = [BOSS_SKIN_ID, 50, 51, 52];
/** Нові «особливі» скіни в кінці нумерації: 48 «Медова овечка», 49 «Небесна овечка». */
export const NEW_SPECIAL_SKIN_IDS: readonly number[] = [48, 49, 53, 54, 55];
/** Безкоштовні скіни рядами лобі: 6 овечок і 6 вовків (старі 8, 9 і нові 37-40). Явний список. */
export const FREE_SKIN_ROWS: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5],
  /* базовые цвета: 7 чёрная, 10 коричневая, 11 оранжевая */
  [7, 10, 11],
  [8, 9, 37, 38, 39, 40],
];
/** Прибрані з гри скіни (6 - червона овечка); дзеркало REMOVED_SKINS на сервері. */
export const REMOVED_SKIN_IDS: readonly number[] = [6];
export const FREE_SKIN_IDS: readonly number[] = FREE_SKIN_ROWS.flat();
/** Безкоштовні вовки, схованi з вибору лобі (дзеркало LOBBY_HIDDEN_SKINS на сервері): лише боти й «Замки». Лишаються в FREE_SKIN_IDS, щоб не вважатись платними. */
export const LOBBY_HIDDEN_SKIN_IDS: readonly number[] = [8, 9, 37, 38, 39, 40];
/** Безкоштовні ряди лобі без схованих скінів і без порожніх рядів. */
export const LOBBY_FREE_SKIN_ROWS: readonly (readonly number[])[] = FREE_SKIN_ROWS.map((row) => row.filter((id) => !LOBBY_HIDDEN_SKIN_IDS.includes(id))).filter((row) => row.length > 0);
/** Скін, який можна обрати (не «Вожак», у межах нумерації). */
export const isSelectableSkin = (id: number) =>
  Number.isInteger(id) && id >= 0 && id < TOTAL_SKINS && id !== MONSTER_SKIN_ID && id !== TIGER_SKIN_ID && id !== SHEPHERD_SKIN_ID && !BOSS_SKIN_IDS.includes(id) && !REMOVED_SKIN_IDS.includes(id);
/** Скін, який гравець може обрати у звичайних аренах (без схованих у лобі вовків). */
export const isLobbySelectableSkin = (id: number) => isSelectableSkin(id) && !LOBBY_HIDDEN_SKIN_IDS.includes(id);
export const isPaidSkin = (id: number) => isSelectableSkin(id) && !FREE_SKIN_IDS.includes(id);
/** Преміум-скіни рядами лобі (ряд = шість скінів з анімацією). */
export const PREMIUM_SKIN_ROWS: readonly (readonly number[])[] = [
  [18, 19, 20, 21, 22, 23],
  [41, 42, 43, 44, 45, 46],
  [56],
];
export const PREMIUM_SKIN_IDS: readonly number[] = PREMIUM_SKIN_ROWS.flat();
/** «Легендарні» скіни рядами лобі (два ряди по 6, після «Преміум»): дзеркало LEGENDARY_SKIN_IDS на сервері. */
export const LEGENDARY_SKIN_ROWS: readonly (readonly number[])[] = [
  [57, 58, 59, 60, 61, 62],
  [63, 64, 65, 66, 67, 68],
];
export const LEGENDARY_SKIN_IDS: readonly number[] = LEGENDARY_SKIN_ROWS.flat();
export const isLegendarySkin = (id: number) => LEGENDARY_SKIN_IDS.includes(id);
export const isPremiumSkin = (id: number) => PREMIUM_SKIN_IDS.includes(id);
export const isSpecialSkin = (id: number) => (id >= SPECIAL_FROM && id < EXTRA_PAID_FROM) || NEW_SPECIAL_SKIN_IDS.includes(id);
/** Зняті з продажу (зеркало HIDDEN_SKINS на сервері): потрібні, поки профіль не завантажено й сервер ще не прислав config.hiddenSkins. */
export const HIDDEN_SKIN_IDS: readonly number[] = [13, 16, 22, 23, 24, 26, 30, 31];
export const PAID_SKIN_IDS = [
  ...Array.from({ length: PREMIUM_FROM - FREE_SKINS }, (_, i) => FREE_SKINS + i),
  ...Array.from({ length: BOSS_SKIN_ID - EXTRA_PAID_FROM }, (_, i) => EXTRA_PAID_FROM + i),
];
export const SPECIAL_SKIN_IDS = [...Array.from({ length: EXTRA_PAID_FROM - SPECIAL_FROM }, (_, i) => SPECIAL_FROM + i), ...NEW_SPECIAL_SKIN_IDS];
