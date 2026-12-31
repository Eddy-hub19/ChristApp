/**
 * Тексты экрана «Про гру» (кнопка «i» в лобби). Новый бонус/событие/вид еды = ДОПИСАТЬ одну запись в нужную секцию.
 * Числа не вписываются руками: в тексте `{name}`, а `params.name` указывает путь в flock.config.ts (config.game из /flock/me)
 * и формат: sec - мс в секунды, pct - доля в проценты, x - множитель, num - как есть, maps - список карт по названиям (flock.mapNames).
 * Путь `client.*` - числа из клиентского кода (число фраз, размер ленты чата, бесплатные скины), см. infoConfig.
 * Карты, события и режимы привязаны к реестру карт сервера: `show: "maps.<имя>"` / `"events.wind"` / `"modes.castles"` (config.game.maps/events/modes,
 * собирается из FLOCK_MAPS и конфигов режимов, flock.config.ts availableMaps). Запись видна, только когда это значение true; пока конфиг не загружен - скрыта.
 * icon: имя иконки из набора игры (как в «Що нового»), `bonus:<вид>` - иконка бонуса с карты, `artifact:<номер>` - артефакт.
 */
import { LOBBY_FREE_SKIN_ROWS } from "@/lib/rubies";
import { FEED_MAX } from "./flockFeedStore";
import { PHRASES } from "./flockPhrases";
import { FLOCK_KEY_LABELS } from "./flockKeys";
import type { WhatsNewIcon } from "./flockWhatsNewData";

export type InfoLang = "ua" | "ru" | "en";
export type L = Record<InfoLang, string>;
export type ParamFormat = "sec" | "pct" | "pct1" | "min" | "x" | "num" | "maps" | "key" | "flag";

export interface InfoParam {
  path: string;
  as?: ParamFormat;
  /** Для `as: "flag"`: слова для true / false по языкам. */
  words?: Record<InfoLang, [string, string]>;
}

export interface InfoEntry {
  id: string;
  icon: WhatsNewIcon | `bonus:${string}` | `artifact:${number}`;
  title: L;
  text: L;
  params?: Record<string, InfoParam>;
  /** Показывать запись, только если этот флаг из config.game строго true (карта/событие/режим сейчас есть в игре); пока конфиг не загружен - скрыта. */
  show?: string;
  /** Настоящая картинка карты в карточке (рисуется тем же кодом, что и игра). */
  picture?: "frostvalley";
  /** Показывать запись, только если это число/флаг из config.game не равен false (пока профиль не загружен - показываем). Нужно, чтобы выключенная в конфиге карта или бонус не описывались. */
  when?: string;
}

export interface InfoSection {
  id: string;
  title: L;
  /** Короткое вступление над записями (тоже с параметрами). */
  intro?: Pick<InfoEntry, "text" | "params">;
  /** Секция артефактов берёт названия и описания из переводов flock.artifacts.items. */
  artifacts?: boolean;
  entries: InfoEntry[];
}


export const INFO_SECTIONS: InfoSection[] = [
  {
    id: "how",
    title: { ua: "Як грати", ru: "Как играть", en: "How to play" },
    entries: [
      {
        id: "eat",
        icon: "leaf",
        title: { ua: "Рости", ru: "Расти", en: "Grow" },
        text: {
          ua: "Їж траву й тих, хто менший за тебе: потрібно бути щонайменше у {ratio} раза більшим. Більших обходь.",
          ru: "Ешь траву и тех, кто меньше тебя: нужно быть минимум в {ratio} раза больше. Тех, кто больше, обходи.",
          en: "Eat grass and anyone at least {ratio}x smaller than you. Avoid bigger players.",
        },
        params: { ratio: { path: "eatRatio" } },
      },
      {
        id: "controls",
        icon: "boost",
        title: { ua: "Керування", ru: "Управление", en: "Controls" },
        text: {
          ua: "ПК: овечка біжить за мишею, телефон: джойстик. Кнопка «Розділитися» (на ПК {kSplit}) ділить овечку навпіл для ривка, частини зливаються через {merge} с. Кнопка «Кинути» (на ПК {kThrow}) викидає шматок маси ({throw}).",
          ru: "ПК: овечка бежит за мышью, телефон: джойстик. Кнопка «Разделиться» (на ПК {kSplit}) делит овечку пополам для рывка, части сливаются через {merge} с. Кнопка «Бросить» (на ПК {kThrow}) выбрасывает кусок массы ({throw}).",
          en: "Desktop: the sheep follows the mouse; phone: joystick. Button “Split” (desktop {kSplit}) halves your sheep for a dash; parts merge after {merge} s. Button “Throw” (desktop {kThrow}) tosses a chunk of mass ({throw}).",
        },
        params: { kSplit: { path: "client.keys.split", as: "key" }, kThrow: { path: "client.keys.throw", as: "key" }, merge: { path: "mergeDelayMs", as: "sec" }, throw: { path: "throwMass" } },
      },
      {
        id: "sprint",
        icon: "boost",
        title: { ua: "Прискорення", ru: "Ускорение", en: "Sprint" },
        text: {
          ua: "Кнопка «Прискорення» (на ПК {kSprint}): поки тримаєш, швидкість +{pct}%, але щосекунди згорає {burn}% маси. Працює від маси {min}. Стеля швидкості з будь-якими бонусами ×{cap}.",
          ru: "Кнопка «Ускорение» (на ПК {kSprint}): пока держишь, скорость +{pct}%, но каждую секунду сгорает {burn}% массы. Работает от массы {min}. Потолок скорости с любыми бонусами ×{cap}.",
          en: "Button “Sprint” (desktop {kSprint}): while held, speed +{pct}%, but {burn}% of your mass burns every second. Works from mass {min}. Speed cap with any bonuses is ×{cap}.",
        },
        params: { kSprint: { path: "client.keys.sprint", as: "key" }, pct: { path: "sprint.speedBonus", as: "pct" }, burn: { path: "sprint.burnPerSec", as: "pct1" }, min: { path: "sprint.minTotalMass" }, cap: { path: "sprint.maxSpeedMultiplier" } },
      },
      {
        id: "phrases",
        icon: "names",
        title: { ua: "Швидкі фрази", ru: "Быстрые фразы", en: "Quick phrases" },
        text: {
          ua: "Кнопка чату ліворуч унизу (на ПК {kChat}): {phrases} готових фраз або своя до {len} символів. Хмаринка над овечкою {sec} с. Готова фраза раз на {cd} с, своя раз на {ccd} с і не більше {cpm} на хвилину. Посилання, пошта, телефони й лайка блокуються. Чужі фрази можна сховати. Повідомлення арени (останні {feed}) — у плашці «Чат».",
          ru: "Кнопка чата слева внизу (на ПК {kChat}): {phrases} готовых фраз или своя до {len} символов. Облачко над овечкой видно {sec} с. Готовая фраза раз в {cd} с, своя раз в {ccd} с и не больше {cpm} в минуту. Ссылки, почта, телефоны и брань блокируются. Чужие фразы можно скрыть. Сообщения арены (последние {feed}) — в плашке «Чат».",
          en: "Chat button bottom left (desktop {kChat}): {phrases} ready phrases or your own up to {len} characters. Bubble shows {sec} s. Ready phrase every {cd} s, your own every {ccd} s, max {cpm} a minute. Links, emails, phones and profanity are blocked. Others' phrases can be hidden. Arena messages (last {feed}) are in the “Chat” panel.",
        },
        params: { kChat: { path: "client.keys.chat", as: "key" }, phrases: { path: "client.phrases" }, len: { path: "phrases.customMaxLen" }, sec: { path: "phrases.durationMs", as: "sec" }, cd: { path: "phrases.cooldownMs", as: "sec" }, ccd: { path: "phrases.customCooldownMs", as: "sec" }, cpm: { path: "phrases.customPerMinute" }, feed: { path: "client.feed" } },
      },
      {
        id: "sound",
        icon: "sound",
        title: { ua: "Звуки", ru: "Звуки", en: "Sounds" },
        text: {
          ua: "Кнопка з динаміком (в лобі поруч з «i», в грі внизу ліворуч): звуки вкл/викл, гучність і «Фонові звуки».",
          ru: "Кнопка с динамиком (в лобби рядом с «i», в игре внизу слева): звуки вкл/выкл, громкость и «Фоновые звуки».",
          en: "Speaker button (next to “i” in the lobby, bottom left in game): sounds on/off, volume and “Background sounds”.",
        },
      },
    ],
  },
  {
    id: "rubies",
    title: { ua: "Рубіни", ru: "Рубины", en: "Rubies" },
    entries: [
      {
        id: "earn",
        icon: "ruby",
        title: { ua: "Як отримати", ru: "Как получить", en: "How to earn" },
        text: {
          ua: "«Топ-10»: 1-ше місце з масою від {mass} дає {reward} рубінів, раз за життя й до {limit} на добу (Київ). Перший вхід у гру: {entry}. Перемога над Вожаком: {boss}, до {bossLimit} на добу. Усі ігрові джерела разом не більше {cap} на добу, завдання не входять.",
          ru: "«Топ-10»: 1-е место с массой от {mass} даёт {reward} рубинов, раз за жизнь и до {limit} в сутки (Киев). Первый вход в игру: {entry}. Победа над Вожаком: {boss}, до {bossLimit} в сутки. Все игровые источники вместе не больше {cap} в сутки, задания не входят.",
          en: "“Top 10”: 1st place with mass from {mass} gives {reward} rubies, once per life and up to {limit} a day (Kyiv time). First entry to the game: {entry}. Beating the Alpha: {boss}, up to {bossLimit} a day. All game sources together max {cap} a day; quests don't count.",
        },
        params: { mass: { path: "rubies.top1MassThreshold" }, reward: { path: "rubies.top1Reward" }, limit: { path: "rubies.dailyLimit" }, entry: { path: "rubies.entryBonus" }, boss: { path: "rubies.bossKillReward" }, bossLimit: { path: "rubies.bossKillDailyLimit" }, cap: { path: "rubies.dailyEarnCap" } },
      },
      {
        id: "daily",
        icon: "trophy",
        title: { ua: "Рекорди дня й серія", ru: "Рекорды дня и серия", en: "Daily records & streak" },
        text: {
          ua: "Таблиця «Рекорди дня» в лобі: топ-{top} за масою на добу, боти не рахуються. Кожна доба поспіль на 1-му місці (маса від {mass}) дає рубіни: від {first} до {last} за {cycle}-й день, потім знову. Пропуск або чуже 1-ше місце обривають серію.",
          ru: "Таблица «Рекорды дня» в лобби: топ-{top} по массе за сутки, боты не считаются. Каждые сутки подряд на 1-м месте (масса от {mass}) дают рубины: от {first} до {last} за {cycle}-й день, потом заново. Пропуск или чужое 1-е место обрывают серию.",
          en: "“Daily records” table in the lobby: top {top} by mass per day, bots don't count. Each day in a row at 1st place (mass from {mass}) gives rubies: from {first} to {last} on day {cycle}, then it restarts. Missing a day or losing 1st place breaks the streak.",
        },
        params: { top: { path: "dailyRecords.topSize" }, cycle: { path: "dailyRecords.streakDays" }, first: { path: "dailyRecords.streakFirstReward" }, last: { path: "dailyRecords.streakLastReward" }, mass: { path: "dailyRecords.minMass" } },
      },
      {
        id: "spend",
        icon: "skins",
        title: { ua: "На що витратити", ru: "На что потратить", en: "What to spend on" },
        text: {
          ua: "Скіни: звичайні {skin}, преміум {premium}, особливі {special} рубінів. Артефакти по {artifact}.",
          ru: "Скины: обычные {skin}, премиум {premium}, особые {special} рубинов. Артефакты по {artifact}.",
          en: "Skins: regular {skin}, premium {premium}, special {special} rubies. Artifacts {artifact} each.",
        },
        params: { skin: { path: "rubies.skinPrice" }, premium: { path: "rubies.premiumSkinPrice" }, special: { path: "rubies.specialSkinPrice" }, artifact: { path: "artifactPrice" } },
      },
      {
        id: "legendary",
        icon: "skins",
        title: { ua: "«Легендарні» скіни", ru: "«Легендарные» скины", en: "“Legendary” skins" },
        text: {
          ua: "12 скінів без бонусів, лише вигляд. За смарагди ({price}): {em}. За рубіни: {rub}.",
          ru: "12 скинов без бонусов, только внешний вид. За изумруды ({price}): {em}. За рубины: {rub}.",
          en: "12 skins with no bonuses, looks only. For emeralds ({price}): {em}. For rubies: {rub}.",
        },
        params: {
          price: { path: "emeralds.legendaryEmeraldPrice" },
          em: { path: "emeralds.legendaryEmeraldSale", as: "flag", words: { ua: ["продаються", "продаж поки закритий"], ru: ["продаются", "продажа пока закрыта"], en: ["on sale", "sale is closed for now"] } },
          rub: { path: "rubies.legendaryForSale", as: "flag", words: { ua: ["продаються", "не продаються"], ru: ["продаются", "не продаются"], en: ["on sale", "not for sale"] } },
        },
      },
      {
        id: "skins",
        icon: "skins",
        title: { ua: "Скіни", ru: "Скины", en: "Skins" },
        text: {
          ua: "Безкоштовних скінів {free}. За рубіни відкриваються звичайні, «Преміум» (з анімацією) й «Особливі». Куплений скін лишається назавжди.",
          ru: "Бесплатных скинов {free}. За рубины открываются обычные, «Премиум» (с анимацией) и «Особые». Купленный скин остаётся навсегда.",
          en: "{free} skins are free. Rubies unlock regular, “Premium” (animated) and “Special” skins. A bought skin is yours forever.",
        },
        params: { free: { path: "client.freeSkins" } },
      },
      {
        id: "collection",
        icon: "ruby",
        title: { ua: "Колекція преміум", ru: "Коллекция премиум", en: "Premium collection" },
        text: {
          ua: "Купи всі преміум-скіни, що зараз у продажу, і один раз отримаєш {reward} рубінів (поза добовим лімітом).",
          ru: "Купи все премиум-скины, что сейчас в продаже, и один раз получишь {reward} рубинов (вне суточного лимита).",
          en: "Buy every premium skin currently on sale and get {reward} rubies once (outside the daily limit).",
        },
        params: { reward: { path: "rubies.premiumCollectionReward" } },
      },
      {
        id: "perks",
        icon: "star",
        title: { ua: "Бонуси особливих скінів", ru: "Бонусы особенных скинов", en: "Special skin bonuses" },
        text: {
          ua: "Працює й у тих, хто купив раніше; ботам ні. Кришталева: збір їжі +{crystal}%. Кактус: маса тане на {cactus}% повільніше. Лавова: швидкість +{lava}%. Осіння: +{autumn}% маси від їжі. Цукерка: +{candy}% від трави й квітів. Медова: збір +{honeyReach}%, маса тане на {honeyDecay}% повільніше.",
          ru: "Работает и у купивших раньше; у ботов нет. Кристальная: подбор еды +{crystal}%. Кактус: масса тает на {cactus}% медленнее. Лавовая: скорость +{lava}%. Осенняя: +{autumn}% массы от еды. Конфетка: +{candy}% от травы и цветов. Медовая: подбор +{honeyReach}%, масса тает на {honeyDecay}% медленнее.",
          en: "Works for earlier buyers too; bots don't get it. Crystal: pickup radius +{crystal}%. Cactus: mass decays {cactus}% slower. Lava: speed +{lava}%. Autumn: +{autumn}% mass from food. Candy: +{candy}% from grass and flowers. Honey: pickup +{honeyReach}%, decay {honeyDecay}% slower.",
        },
        params: { crystal: { path: "skinPerks.24.foodReach", as: "pct" }, cactus: { path: "skinPerks.25.decaySlow", as: "pct" }, lava: { path: "skinPerks.27.speed", as: "pct" }, autumn: { path: "skinPerks.32.foodMass", as: "pct" }, candy: { path: "skinPerks.33.grassFlowerMass", as: "pct" }, honeyReach: { path: "skinPerks.48.foodReach", as: "pct" }, honeyDecay: { path: "skinPerks.48.decaySlow", as: "pct" } },
      },
      {
        id: "perks2",
        icon: "star",
        title: { ua: "Бонуси особливих скінів: ще", ru: "Бонусы особенных скинов: ещё", en: "Special skin bonuses: more" },
        text: {
          ua: "Галактична: бонуси довше на {galaxy}%. Грозова: розгін на старті +{stormPp} п.п. і на {stormSec} с довше. Небесна: захист на старті +{skySec} с. Ягідна: «Прискорення» згорає на {berry}% менше. Зимова: заморозка коротша на {winter}%.",
          ru: "Галактическая: бонусы дольше на {galaxy}%. Грозовая: разгон на старте +{stormPp} п.п. и на {stormSec} с дольше. Небесная: защита на старте +{skySec} с. Ягодная: «Ускорение» сгорает на {berry}% меньше. Зимняя: заморозка короче на {winter}%.",
          en: "Galaxy: bonuses last {galaxy}% longer. Storm: start boost +{stormPp} pp and {stormSec} s longer. Sky: start protection +{skySec} s. Berry: Sprint burns {berry}% less. Winter: freeze is {winter}% shorter.",
        },
        params: { galaxy: { path: "skinPerks.28.bonusDuration", as: "pct" }, stormPp: { path: "skinPerks.29.spawnBoostBonus", as: "pct" }, stormSec: { path: "skinPerks.29.spawnBoostMs", as: "sec" }, skySec: { path: "skinPerks.49.shieldBonusMs", as: "sec" }, berry: { path: "skinPerks.53.sprintBurnLess", as: "pct" }, winter: { path: "skinPerks.54.freezeLess", as: "pct" } },
      },
    ],
  },
  {
    id: "boss",
    title: { ua: "Вожак", ru: "Вожак", en: "Alpha" },
    entries: [
      {
        id: "who",
        icon: "alpha",
        title: { ua: "Хто це", ru: "Кто это", en: "Who is it" },
        text: {
          ua: "Темний вовк із золотою короною, маса від лідера ×{mult} (не менше {start}), стеля ×{ceil} лідера й {max}. Полює на великих, ховається в кущах, тікає від груп. Перша поява через {from}–{to} с після старту арени, після поразки через {rfrom}–{rto} с.",
          ru: "Тёмный волк с золотой короной, масса от лидера ×{mult} (не меньше {start}), потолок ×{ceil} лидера и {max}. Охотится на крупных, прячется в кустах, бежит от групп. Первое появление через {from}–{to} с после старта арены, после поражения через {rfrom}–{rto} с.",
          en: "A dark wolf with a golden crown, mass from leader ×{mult} (at least {start}), capped at leader ×{ceil} and {max}. Hunts big players, hides in bushes, flees from groups. First appears {from}–{to} s after the arena starts, after defeat {rfrom}–{rto} s.",
        },
        params: { start: { path: "boss.startMass" }, max: { path: "boss.maxMass" }, mult: { path: "boss.leaderSpawnMultiplier" }, ceil: { path: "boss.leaderCeilMultiplier" }, from: { path: "boss.firstSpawnMinMs", as: "sec" }, to: { path: "boss.firstSpawnMaxMs", as: "sec" }, rfrom: { path: "boss.respawnMinMs", as: "sec" }, rto: { path: "boss.respawnMaxMs", as: "sec" } },
      },
      {
        id: "defeat",
        icon: "shield",
        title: { ua: "Його можна перемогти", ru: "Его можно победить", en: "He can be beaten" },
        text: {
          ua: "З'їсти Вожака може гравець більший за нього або група: переможець отримує його масу й {boss} рубінів. Новачків (перші {grace} с на арені), гравців під щитом і на паузі Вожак не чіпає.",
          ru: "Съесть Вожака может игрок больше него или группа: победитель получает его массу и {boss} рубинов. Новичков (первые {grace} с на арене), игроков под щитом и на паузе Вожак не трогает.",
          en: "A player bigger than the Alpha, or a group, can eat it: the winner gets its mass and {boss} rubies. It ignores newcomers (first {grace} s on the arena), shielded and paused players.",
        },
        params: { boss: { path: "rubies.bossKillReward" }, grace: { path: "botGraceMs", as: "sec" } },
      },
    ],
  },
  {
    id: "bonuses",
    title: { ua: "Бонуси на карті", ru: "Бонусы на карте", en: "Map bonuses" },
    entries: [
      {
        id: "speed",
        icon: "bonus:speed",
        title: { ua: "Прискорення", ru: "Ускорение", en: "Speed" },
        text: {
          ua: "Швидкість ×{mul} на {sec} с.",
          ru: "Скорость ×{mul} на {sec} с.",
          en: "Speed ×{mul} for {sec} s.",
        },
        params: { mul: { path: "speedMultiplier", as: "x" }, sec: { path: "bonusDurations.speed", as: "sec" } },
      },
      {
        id: "magnet",
        icon: "bonus:magnet",
        title: { ua: "Магніт", ru: "Магнит", en: "Magnet" },
        text: {
          ua: "Притягує їжу навколо тебе {sec} с.",
          ru: "Притягивает еду вокруг тебя {sec} с.",
          en: "Pulls food toward you for {sec} s.",
        },
        params: { sec: { path: "bonusDurations.magnet", as: "sec" } },
      },
      {
        id: "shield",
        icon: "bonus:shield",
        title: { ua: "Щит", ru: "Щит", en: "Shield" },
        text: {
          ua: "Тебе не можна з'їсти {sec} с.",
          ru: "Тебя нельзя съесть {sec} с.",
          en: "You can't be eaten for {sec} s.",
        },
        params: { sec: { path: "bonusDurations.shield", as: "sec" } },
      },
      {
        id: "ghost",
        icon: "bonus:ghost",
        title: { ua: "Привид", ru: "Привидение", en: "Ghost" },
        text: {
          ua: "{sec} с проходиш крізь усіх: тебе не з'їдять, але й ти нікого не з'їси.",
          ru: "{sec} с проходишь сквозь всех: тебя не съедят, но и ты никого не съешь.",
          en: "For {sec} s you pass through everyone: nobody eats you, and you eat nobody.",
        },
        params: { sec: { path: "bonusDurations.ghost", as: "sec" } },
      },
      {
        id: "double",
        icon: "bonus:double",
        title: { ua: "Подвійна маса", ru: "Двойная масса", en: "Double mass" },
        text: {
          ua: "Їжа дає вдвічі більше маси {sec} с.",
          ru: "Еда даёт вдвое больше массы {sec} с.",
          en: "Food gives double mass for {sec} s.",
        },
        params: { sec: { path: "bonusDurations.double", as: "sec" } },
      },
      {
        id: "freeze",
        icon: "bonus:freeze",
        title: { ua: "Заморожування", ru: "Заморозка", en: "Freeze" },
        text: {
          ua: "Заморожує до {n} найближчих гравців на {sec} с. Тебе не стосується.",
          ru: "Замораживает до {n} ближайших игроков на {sec} с. Тебя не касается.",
          en: "Freezes up to {n} nearest players for {sec} s. You're not affected.",
        },
        params: { n: { path: "freezeMaxTargets" }, sec: { path: "bonusDurations.freeze", as: "sec" } },
      },
      {
        id: "golden",
        icon: "bonus:golden",
        title: { ua: "Золоте руно", ru: "Золотое руно", en: "Golden fleece" },
        text: {
          ua: "Одразу +{pct}% маси твоєї найбільшої частини (не менше {min}).",
          ru: "Сразу +{pct}% массы твоей самой большой части (не меньше {min}).",
          en: "Instantly +{pct}% of your biggest part's mass (at least {min}).",
        },
        params: { pct: { path: "goldenMassFraction", as: "pct" }, min: { path: "goldenMinMass" } },
      },
      {
        id: "scissors",
        icon: "scissors",
        title: { ua: "Ножиці", ru: "Ножницы", en: "Scissors" },
        text: {
          ua: "Рідкісний. Стрижуть усіх навколо з масою понад {mass}: кожен втрачає {pct}% (нижче {min} не опускається). Зрізане забираєш ти, але не більше своєї маси за раз. Новачків, щит і паузу не чіпають.",
          ru: "Редкий. Стригут всех вокруг с массой больше {mass}: каждый теряет {pct}% (ниже {min} не опускается). Срезанное забираешь ты, но не больше своей массы за раз. Новичков, щит и паузу не трогают.",
          en: "Rare. Shears everyone around with mass above {mass}: each loses {pct}% (never below {min}). You take the cut mass, but at most your own mass at a time. Newcomers, shielded and paused players are safe.",
        },
        params: { mass: { path: "scissors.massThreshold" }, pct: { path: "scissors.cutFraction", as: "pct" }, min: { path: "scissors.minMassAfter" } },
      },
      {
        id: "eagle",
        icon: "bonus:eagle",
        title: { ua: "Орлиний зір", ru: "Орлиный взор", en: "Eagle eye" },
        text: {
          ua: "{sec} с камера віддаляється на ~{pct}%, ти бачиш більше карти. Ботам не дістається.",
          ru: "{sec} с камера отдаляется на ~{pct}%, ты видишь больше карты. Ботам не достаётся.",
          en: "For {sec} s the camera zooms out ~{pct}% so you see more of the map. Bots don't get it.",
        },
        params: { sec: { path: "bonusDurations.eagle", as: "sec" }, pct: { path: "eagle.zoomPct" } },
      },
      {
        id: "pipe",
        icon: "bonus:pipe",
        title: { ua: "Сопілка пастуха", ru: "Свирель пастуха", en: "Shepherd's pipe" },
        text: {
          ua: "Рідкісна, на полі не більше однієї. {sec} с усі менші гравці й боти в радіусі ~{radius} твоїх радіусів тягнуться до тебе: тяга {pull}% їхньої швидкості, той хто тікає, може вирватись. Не діє на більших і рівних, новачків, паузу, Вожака й біля лави.",
          ru: "Редкая, на поле не больше одной. {sec} с все меньшие игроки и боты в радиусе ~{radius} твоих радиусов тянутся к тебе: тяга {pull}% их скорости, убегающий может вырваться. Не действует на больших и равных, новичков, паузу, Вожака и у лавы.",
          en: "Rare, max one on the map. For {sec} s smaller players and bots within ~{radius} of your radii are pulled to you: pull is {pull}% of their speed, so a runner can break free. Doesn't affect bigger or equal players, newcomers, paused players, the Alpha, or near lava.",
        },
        params: { sec: { path: "bonusDurations.pipe", as: "sec" }, radius: { path: "pipe.radiusCells" }, pull: { path: "pipe.pullFraction", as: "pct" } },
      },
      {
        id: "lantern",
        icon: "bonus:lantern",
        title: { ua: "Ліхтарик", ru: "Фонарик", en: "Flashlight" },
        text: {
          ua: "Лише на карті «Ніч». {sec} с радіус світла більший приблизно в {mul} раза, світло лише в тебе. З «Банкою зі світлячками» не складається: діє найсильніший.",
          ru: "Только на карте «Ночь». {sec} с радиус света больше примерно в {mul} раза, свет только у тебя. С «Банкой со светлячками» не складывается: действует сильнейший.",
          en: "Only on the “Night” map. For {sec} s your light radius is ~{mul}x bigger, light is yours only. Doesn't stack with the Firefly Jar: the stronger one applies.",
        },
        params: { sec: { path: "night.lanternSec" }, mul: { path: "night.lanternMul", as: "x" } },
        show: "maps.night",
      },
      {
        id: "heart",
        icon: "bonus:heart",
        title: { ua: "Серце", ru: "Сердце", en: "Heart" },
        text: {
          ua: "Рідкісне, на полі не більше одного. Тримається до першої смерті: тебе оживляє на місці з {pct}% маси й щитом {shield} с. Ботам не дістається.",
          ru: "Редкое, на поле не больше одного. Держится до первой смерти: тебя оживляет на месте с {pct}% массы и щитом {shield} с. Ботам не достаётся.",
          en: "Rare, max one on the map. Lasts until your first death: you revive on the spot with {pct}% mass and a {shield} s shield. Bots don't get it.",
        },
        params: { pct: { path: "heart.revivePct" }, shield: { path: "heart.shieldSec" } },
      },
      {
        id: "gift",
        icon: "bonus:gift",
        title: { ua: "Подарунок", ru: "Подарок", en: "Gift" },
        text: {
          ua: "Рідкісний, на полі не більше одного. При підборі дає випадковий ефект з інших бонусів. Ботам не дістається.",
          ru: "Редкий, на поле не больше одного. При подборе даёт случайный эффект из других бонусов. Ботам не достаётся.",
          en: "Rare, max one on the map. Gives a random effect from the other bonuses. Bots don't get it.",
        },
      },
      {
        id: "candy",
        icon: "bonus:candy",
        title: { ua: "Льодяник", ru: "Леденец", en: "Lollipop" },
        text: {
          ua: "Рідкісний, на полі не більше одного. Береш його, і навколо падають {count} льодяників по {mass} маси (всього {total}); їх може підібрати й інший. Ботам не дістається.",
          ru: "Редкий, на поле не больше одного. Берёшь его, и вокруг падают {count} леденцов по {mass} массы (всего {total}); их может подобрать и другой. Ботам не достаётся.",
          en: "Rare, max one on the map. Take it and {count} lollipops of {mass} mass each fall around you ({total} total); anyone can grab them. Bots don't get it.",
        },
        params: { count: { path: "lollipop.count" }, mass: { path: "lollipop.mass" }, total: { path: "lollipop.total" } },
      },
      {
        id: "wings",
        icon: "bonus:wings",
        title: { ua: "Крильця", ru: "Крылышки", en: "Wings" },
        text: {
          ua: "Лише на карті «Небо», рідкісні. {sec} с клітина летить і не падає над просвітами, швидкість +{pct}%. Ботам не дістаються.",
          ru: "Только на карте «Небо», редкие. {sec} с клетка летит и не падает над просветами, скорость +{pct}%. Ботам не достаётся.",
          en: "Only on the “Sky” map, rare. For {sec} s your cell flies and doesn't fall over gaps, speed +{pct}%. Bots don't get it.",
        },
        params: { sec: { path: "sky.wingsSec" }, pct: { path: "sky.wingsSpeedPct" } },
        show: "maps.sky",
      },
      {
        id: "jar",
        icon: "bonus:jar",
        title: { ua: "Пляшка зі світлячками", ru: "Банка со светлячками", en: "Jar of fireflies" },
        text: {
          ua: "Лише на карті «Ніч», рідкісна. {sec} с радіус світла більший приблизно на {pct}% (слабше за «Ліхтарик»). Не складається з «Ліхтариком».",
          ru: "Только на карте «Ночь», редкая. {sec} с радиус света больше примерно на {pct}% (слабее «Фонарика»). Не складывается с «Фонариком».",
          en: "Only on the “Night” map, rare. For {sec} s your light radius is ~{pct}% bigger (weaker than the Lantern). Doesn't stack with the Lantern.",
        },
        params: { sec: { path: "night.jarSec" }, pct: { path: "night.jarPct" } },
        show: "maps.night",
      },
    ],
  },
  {
    id: "events",
    title: { ua: "Події арени", ru: "События арены", en: "Arena events" },
    entries: [
      {
        id: "zorepad",
        icon: "starfall",
        title: { ua: "Зорепад", ru: "Зорепад", en: "Starfall" },
        text: {
          ua: "Коли живий гравець набирає масу {mass}, приблизно {sec} с падають зорі по {star} маси, далі від лідера й ближче до менших. Один гравець запускає його не більше {times} разів за життя.",
          ru: "Когда живой игрок набирает массу {mass}, примерно {sec} с падают звёзды по {star} массы, дальше от лидера и ближе к меньшим. Один игрок запускает его не больше {times} раз за жизнь.",
          en: "When a live player reaches mass {mass}, stars of {star} mass each fall for ~{sec} s, farther from the leader and closer to smaller players. One player can trigger it at most {times} times per life.",
        },
        params: { mass: { path: "zorepad.triggerMass" }, sec: { path: "zorepad.durationMs", as: "sec" }, times: { path: "zorepad.maxPerPlayerLife" }, star: { path: "zorepad.starMass" } },
      },
      {
        id: "rain",
        icon: "rain",
        title: { ua: "Дощ і калюжі", ru: "Дождь и лужи", en: "Rain and puddles" },
        text: {
          ua: "На картах {maps} раз на {minEvery}–{maxEvery} хв іде дощ ({minDur}–{maxDur} с): з'являються {minPuddles}–{maxPuddles} калюж, кожна уповільнює на {slow}% і підсихає ще {dry} с. Зорепад чекає кінця дощу.",
          ru: "На картах {maps} раз в {minEvery}–{maxEvery} мин идёт дождь ({minDur}–{maxDur} с): появляются {minPuddles}–{maxPuddles} луж, каждая замедляет на {slow}% и подсыхает ещё {dry} с. Зорепад ждёт конца дождя.",
          en: "On {maps} it rains every {minEvery}–{maxEvery} min ({minDur}–{maxDur} s): {minPuddles}–{maxPuddles} puddles appear, each slows you by {slow}% and dries for {dry} s more. Starfall waits for the rain to end.",
        },
        params: { maps: { path: "events.rainMaps", as: "maps" }, minEvery: { path: "rain.intervalMinMs", as: "min" }, maxEvery: { path: "rain.intervalMaxMs", as: "min" }, minDur: { path: "rain.durationMinMs", as: "sec" }, maxDur: { path: "rain.durationMaxMs", as: "sec" }, minPuddles: { path: "rain.puddlesMin" }, maxPuddles: { path: "rain.puddlesMax" }, slow: { path: "rain.slowFraction", as: "pct" }, dry: { path: "rain.dryMs", as: "sec" } },
        show: "events.rain",
      },
      {
        id: "wind",
        icon: "wind",
        title: { ua: "Вітер", ru: "Ветер", en: "Wind" },
        text: {
          ua: "На картах {maps} раз на {minEvery}–{maxEvery} хв дме вітер ({minDur}–{maxDur} с), за {warn} с видно «Вітер!» зі стрілкою. Зносить усіх в один бік приблизно на {pct}% базової швидкості, великих слабше. Не зносить у кущах, на паузі й новачків. Зорепад із вітром не збігається.",
          ru: "На картах {maps} раз в {minEvery}–{maxEvery} мин дует ветер ({minDur}–{maxDur} с), за {warn} с видно «Ветер!» со стрелкой. Сносит всех в одну сторону примерно на {pct}% базовой скорости, крупных слабее. Не сносит в кустах, на паузе и новичков. Зорепад с ветром не совпадает.",
          en: "On {maps} wind blows every {minEvery}–{maxEvery} min ({minDur}–{maxDur} s), with a “Wind!” arrow warning {warn} s ahead. It pushes everyone one way by ~{pct}% of base speed, big cells less. Not in bushes, for paused players or newcomers. Never together with Starfall.",
        },
        params: { maps: { path: "events.windMaps", as: "maps" }, minEvery: { path: "wind.intervalMinMs", as: "min" }, maxEvery: { path: "wind.intervalMaxMs", as: "min" }, minDur: { path: "wind.durationMinMs", as: "sec" }, maxDur: { path: "wind.durationMaxMs", as: "sec" }, warn: { path: "wind.warnMs", as: "sec" }, pct: { path: "wind.strengthPct" } },
        show: "events.wind",
      },
      {
        id: "monsters",
        icon: "lava",
        title: { ua: "Лавові чудовиська", ru: "Лавовые чудовища", en: "Lava monsters" },
        text: {
          ua: "Лише на карті «Вулкан»: {min}–{max} істот «Магма» нападають на найближчого гравця. Швидші на {pct}%, маса {massMin}–{massMax}, не діляться, лави не бояться. З'їси їх, якщо більший (рубінів нема): відроджуються через {respawn} с. Новачків, щит і паузу не чіпають.",
          ru: "Только на карте «Вулкан»: {min}–{max} существ «Магма» нападают на ближайшего игрока. Быстрее на {pct}%, масса {massMin}–{massMax}, не делятся, лавы не боятся. Съешь их, если больше (рубинов нет): возрождаются через {respawn} с. Новичков, щит и паузу не трогают.",
          en: "Only on the “Volcano” map: {min}–{max} “Magma” creatures attack the nearest player. {pct}% faster, mass {massMin}–{massMax}, can't split, unafraid of lava. Eat them if you're bigger (no rubies); they respawn after {respawn} s. Newcomers, shielded and paused players are safe.",
        },
        params: { min: { path: "monsters.min" }, max: { path: "monsters.max" }, pct: { path: "monsters.speedPct" }, massMin: { path: "monsters.massMin" }, massMax: { path: "monsters.massMax" }, respawn: { path: "monsters.respawnMs", as: "sec" } },
        show: "maps.volcano",
      },
      {
        id: "castles",
        icon: "trophy",
        title: { ua: "Режим «Замки»", ru: "Режим «Замки»", en: "“Castles” mode" },
        text: {
          ua: "Лобі → «Режими». Вівці проти Вовків, {size} на {size} (до {max}), матч до {minutes} хв, боти добирають склад. У замку {hp} HP. Постій {hold} с біля чужого сховища й вкради камінь (повільніше на {carry}%). Доставка: замку −{damage} HP; {win} доставок або більша шкода до таймера виграють. Перемога: {reward} рубінів (до {dailyLimit} на добу, проти ботів {botLimit}).",
          ru: "Лобби → «Режимы». Овцы против Волков, {size} на {size} (до {max}), матч до {minutes} мин, боты добирают состав. У замка {hp} HP. Постой {hold} с у чужого хранилища и укради камень (медленнее на {carry}%). Доставка: замку −{damage} HP; {win} доставок или больший урон к таймеру выигрывают. Победа: {reward} рубинов (до {dailyLimit} в сутки, против ботов {botLimit}).",
          en: "Lobby → “Modes”. Sheep vs Wolves, {size} vs {size} (up to {max}), up to {minutes} min, bots fill teams. A castle has {hp} HP. Stand {hold} s at the enemy vault to steal the stone ({carry}% slower). Delivery: castle −{damage} HP; {win} deliveries or more damage at the timer wins. Win: {reward} rubies (up to {dailyLimit} a day, {botLimit} vs bots).",
        },
        params: { size: { path: "castles.teamSize" }, max: { path: "castles.maxTeamSize" }, minutes: { path: "castles.matchMs", as: "min" }, hp: { path: "castles.hp" }, hold: { path: "castles.stealHoldMs", as: "sec" }, carry: { path: "castles.carrySlowPct" }, damage: { path: "castles.damage" }, win: { path: "castles.deliverToWin" }, reward: { path: "castles.reward" }, dailyLimit: { path: "castles.dailyWinLimit" }, botLimit: { path: "castles.botOnlyRewardLimit" } },
        show: "modes.castles",
      },
      {
        id: "snowfight",
        icon: "trophy",
        title: { ua: "Режим «Сніжки»", ru: "Режим «Снежки»", en: "“Snowballs” mode" },
        text: {
          ua: "Лобі → «Режими». Снігова битва {size} на {size}. Кидай сніжки у ворогів (кнопка «Кинути», на ПК {kSnow} або {kThrow}): {hits} влучання вибивають овечку. У команди крижаний замок з {pieces} шматочків: вибили овечку — мінус шматочок. Немає шматочків — поразка, за таймером перемагає команда з більшою кількістю. Ялинки захищають від сніжок.",
          ru: "Лобби → «Режимы». Снежная битва {size} на {size}. Бросай снежки во врагов (кнопка «Бросить», на ПК {kSnow} или {kThrow}): {hits} попадания выбивают овечку. У команды ледяной замок из {pieces} кусочков: выбили овечку — минус кусочек. Нет кусочков — проигрыш, по таймеру побеждает команда с большим числом. Ёлки защищают от снежков.",
          en: "Lobby → “Modes”. Snow battle {size} vs {size}. Throw snowballs at enemies (button “Throw”, desktop {kSnow} or {kThrow}): {hits} hits knock a sheep out. Each team has an ice castle of {pieces} pieces: a knocked-out sheep costs one. No pieces left is defeat; at the timer the team with more wins. Fir trees block snowballs.",
        },
        params: { kSnow: { path: "client.keys.snow", as: "key" }, kThrow: { path: "client.keys.throw", as: "key" }, size: { path: "snowfight.teamSize" }, hits: { path: "snowfight.hits" }, pieces: { path: "snowfight.pieces" } },
        show: "modes.snowfight",
      },
      {
        id: "maze",
        icon: "trophy",
        title: { ua: "Режим «Лабіринт»", ru: "Режим «Лабиринт»", en: "“Maze” mode" },
        text: {
          ua: "Лобі → «Режими». Перегони до {max} гравців, раунд до {sec} с: пройди {cp} смолоскипи по порядку й першим торкнись кристала. Їжа в глухих кутах робить більшим, але повільнішим; менших можна з'їсти. Ривок ({kSplit}) раз на {dash} с. Без бонусів і артефактів. Перемога: {reward} рубінів (до {limit} на добу, потрібно 2+ живих гравці).",
          ru: "Лобби → «Режимы». Гонка до {max} игроков, раунд до {sec} с: пройди {cp} факела по порядку и первым коснись кристалла. Еда в тупиках делает больше, но медленнее; меньших можно съесть. Рывок ({kSplit}) раз в {dash} с. Без бонусов и артефактов. Победа: {reward} рубинов (до {limit} в сутки, нужно 2+ живых игрока).",
          en: "Lobby → “Modes”. Race for up to {max} players, round up to {sec} s: pass {cp} torches in order and touch the crystal first. Food in dead ends makes you bigger but slower; smaller players can be eaten. Dash ({kSplit}) every {dash} s. No bonuses or artifacts. Win: {reward} rubies (up to {limit} a day, needs 2+ live players).",
        },
        params: { kSplit: { path: "client.keys.split", as: "key" }, max: { path: "race.maxParticipants" }, sec: { path: "maze.maxDurationMs", as: "sec" }, cp: { path: "maze.checkpoints" }, dash: { path: "race.dash.cooldownMs", as: "sec" }, reward: { path: "race.reward.rubies" }, limit: { path: "race.reward.dailyWinLimit" } },
        show: "modes.maze",
      },
    ],
  },
  {
    id: "food",
    title: { ua: "Їжа", ru: "Еда", en: "Food" },
    entries: [
      {
        id: "terraces",
        icon: "leaf",
        title: { ua: "«Небесні тераси» (Замки)", ru: "«Небесные террасы» (Замки)", en: "“Sky Terraces” (Castles)" },
        text: {
          ua: "Карта режиму «Замки»: острови в небі, з'єднані мостами. Клітина над порожнечею довше {fall} с падає, камінь лишається на найближчому острові, а гравець відроджується в замку. Боти в порожнечу не потрапляють.",
          ru: "Карта режима «Замки»: острова в небе, соединённые мостами. Клетка над пустотой дольше {fall} с падает, камень остаётся на ближайшем острове, а игрок возрождается в замке. Боты в пустоту не попадают.",
          en: "A “Castles” mode map: sky islands linked by bridges. A cell over the void for more than {fall} s falls, its stone stays on the nearest island and the player respawns in the castle. Bots never fall.",
        },
        params: { fall: { path: "castles.fallMs", as: "sec" } },
        show: "maps.terraces",
      },
      {
        id: "swamp",
        icon: "leaf",
        title: { ua: "«Кристальні болота» (Замки)", ru: "«Кристальные болота» (Замки)", en: "“Crystal Swamps” (Castles)" },
        text: {
          ua: "Карта режиму «Замки»: острови й мости серед драговини. У драговині на {mud}% повільніше; довше {sink} с тонеш, камінь лишається на суші, ти відроджуєшся в замку. Боти в драговину не заходять.",
          ru: "Карта режима «Замки»: острова и мосты среди трясины. В трясине на {mud}% медленнее; дольше {sink} с тонешь, камень остаётся на суше, ты возрождаешься в замке. Боты в трясину не заходят.",
          en: "A “Castles” mode map: islands and bridges amid swamp. In the swamp you're {mud}% slower; after {sink} s you sink, the stone stays on land and you respawn in the castle. Bots stay out of the swamp.",
        },
        params: { mud: { path: "castles.mudSlowPct" }, sink: { path: "castles.swampSinkMs", as: "sec" } },
        show: "maps.swamp",
      },
      {
        id: "grass",
        icon: "leaf",
        title: { ua: "Трава", ru: "Трава", en: "Grass" },
        text: {
          ua: "Звичайна їжа: {mass} маси за пучок.",
          ru: "Обычная еда: {mass} массы за пучок.",
          en: "Basic food: {mass} mass per tuft.",
        },
        params: { mass: { path: "foodMass" } },
      },
      {
        id: "leaves",
        icon: "leaf",
        title: { ua: "Листочки (карта «Гай»)", ru: "Листочки (карта «Гай»)", en: "Leaves (“Grove” map)" },
        text: {
          ua: "Червоні й бордові листочки замість трави, {mass} маси за кожен.",
          ru: "Красные и бордовые листочки вместо травы, {mass} массы за каждый.",
          en: "Red and maroon leaves instead of grass, {mass} mass each.",
        },
        params: { mass: { path: "foodMass" } },
        show: "maps.grove",
      },
      {
        id: "thrown",
        icon: "boost",
        title: { ua: "Кинута маса", ru: "Брошенная масса", en: "Thrown mass" },
        text: {
          ua: "Шматки, які гравці кидають кнопкою «Кинути»: підбери, щоб повернути або забрати масу.",
          ru: "Куски, которые игроки бросают кнопкой «Бросить»: подбери, чтобы вернуть или забрать массу.",
          en: "Chunks players throw with the “Throw” button: pick them up to regain or take mass.",
        },
      },
      {
        id: "star",
        icon: "star",
        title: { ua: "Зірка", ru: "Звезда", en: "Star" },
        text: {
          ua: "Падає під час «Зорепаду»: {mass} маси.",
          ru: "Падает во время «Зорепада»: {mass} массы.",
          en: "Falls during Starfall: {mass} mass.",
        },
        params: { mass: { path: "zorepad.starMass" } },
      },
    ],
  },
  {
    id: "emeralds",
    title: { ua: "Смарагди та завдання", ru: "Изумруды и задания", en: "Emeralds and quests" },
    entries: [
      {
        id: "emerald",
        icon: "emerald",
        title: { ua: "Смарагди", ru: "Изумруды", en: "Emeralds" },
        text: {
          ua: "Друга рідкісна валюта: дається лише за складні досягнення, передавати не можна, накопичується до {cap}. Баланс поруч з рубінами в лобі. Покупки: артефакт «Щит» ({shield}) і «Легендарні» скіни ({legendary} кожен).",
          ru: "Вторая редкая валюта: даётся только за сложные достижения, передавать нельзя, копится до {cap}. Баланс рядом с рубинами в лобби. Покупки: артефакт «Щит» ({shield}) и «Легендарные» скины ({legendary} каждый).",
          en: "A second, rare currency: earned only for hard achievements, can't be transferred, capped at {cap}. Balance is next to rubies in the lobby. Buys the “Shield” artifact ({shield}) and “Legendary” skins ({legendary} each).",
        },
        params: { cap: { path: "emeralds.cap" }, shield: { path: "emeralds.shieldPrice" }, legendary: { path: "emeralds.legendaryEmeraldPrice" } },
      },
      {
        id: "quests",
        icon: "quest",
        title: { ua: "Щоденні завдання", ru: "Ежедневные задания", en: "Daily quests" },
        text: {
          ua: "Три випадкові завдання на день за рубіни: {r1}, {r2} і {r3}. Кнопка зі сувоєм поруч з «i» показує прогрес і таймер (північ за Києвом). Рахується жива овечка в русі, не на паузі й не в «Замках». Нагороду забираєш кнопкою, в добовий ліміт вона не входить.",
          ru: "Три случайных задания в день за рубины: {r1}, {r2} и {r3}. Кнопка со свитком рядом с «i» показывает прогресс и таймер (полночь по Киеву). Считается живая овечка в движении, не на паузе и не в «Замках». Награду забираешь кнопкой, в суточный лимит она не входит.",
          en: "Three random quests a day for rubies: {r1}, {r2} and {r3}. The scroll button next to “i” shows progress and a timer (midnight Kyiv time). Counts a live, moving sheep, not paused and not in “Castles”. Claim with the button; it's outside the daily limit.",
        },
        params: { r1: { path: "quests.simpleRubies.0" }, r2: { path: "quests.simpleRubies.1" }, r3: { path: "quests.simpleRubies.2" } },
      },
      {
        id: "achievements",
        icon: "emerald",
        title: { ua: "Складні досягнення", ru: "Сложные достижения", en: "Hard achievements" },
        text: {
          ua: "Єдине джерело смарагдів, у вікні завдань. 1) Грай {min} хв на добу {days} днів поспіль: {streakEm}. 2) Набери масу {mass} за одне життя (разово): {massEm}. 3) Купи за рубіни всі особливі скіни в продажу (разово): {spEm}. Джерела, що повторюються, дають не більше {dayCap} смарагдів на добу.",
          ru: "Единственный источник изумрудов, в окне заданий. 1) Играй {min} мин в сутки {days} дней подряд: {streakEm}. 2) Набери массу {mass} за одну жизнь (разово): {massEm}. 3) Купи за рубины все особые скины в продаже (разово): {spEm}. Повторяющиеся источники дают не больше {dayCap} изумрудов в сутки.",
          en: "The only source of emeralds, in the quests window. 1) Play {min} min a day for {days} days in a row: {streakEm}. 2) Reach mass {mass} in one life (one-time): {massEm}. 3) Buy all special skins on sale with rubies (one-time): {spEm}. Repeating sources give at most {dayCap} emeralds a day.",
        },
        params: { min: { path: "achievements.streakMinutes" }, days: { path: "achievements.streakDays" }, streakEm: { path: "achievements.streakEmeralds" }, mass: { path: "achievements.massTarget" }, massEm: { path: "achievements.massEmeralds" }, spEm: { path: "achievements.specialsEmeralds" }, dayCap: { path: "quests.emeraldDailyCap" } },
      },
    ],
  },
  {
    id: "artifacts",
    title: { ua: "Артефакти", ru: "Артефакты", en: "Artifacts" },
    intro: {
      text: {
        ua: "Надягаються поверх скіна, діє один. За {price} рубінів, «Щит» за {shield} смарагдів. Кнопка з іконкою артефакта поруч з «i» в лобі.",
        ru: "Надеваются поверх скина, действует один. За {price} рубинов, «Щит» за {shield} изумрудов. Кнопка с иконкой артефакта рядом с «i» в лобби.",
        en: "Worn over a skin, one works at a time. {price} rubies each, “Shield” costs {shield} emeralds. Artifact button next to “i” in the lobby.",
      },
      params: { price: { path: "artifactPrice" }, shield: { path: "emeralds.shieldPrice" } },
    },
    artifacts: true,
    entries: [
      { id: "a1", icon: "artifact:1", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a2", icon: "artifact:2", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a3", icon: "artifact:3", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a4", icon: "artifact:4", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a5", icon: "artifact:5", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a6", icon: "artifact:6", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a7", icon: "artifact:7", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
      { id: "a8", icon: "artifact:8", title: { ua: "", ru: "", en: "" }, text: { ua: "", ru: "", en: "" } },
    ],
  },
  {
    id: "maps",
    title: { ua: "Карти і кущі", ru: "Карты и кусты", en: "Maps and bushes" },
    entries: [
      {
        id: "maps",
        icon: "leaf",
        title: { ua: "Карти", ru: "Карты", en: "Maps" },
        text: {
          ua: "Нова арена бере випадкову карту з {maps}, але не ту саму, що минула. Арена старша за {rotate} хв нових гравців не приймає, тих, хто грає, не викидає.",
          ru: "Новая арена берёт случайную карту из {maps}, но не ту же, что прошлая. Арена старше {rotate} мин новых игроков не принимает, играющих не выкидывает.",
          en: "A new arena picks a random map from {maps}, never the same as the last one. An arena older than {rotate} min stops admitting new players; current players stay.",
        },
        params: { maps: { path: "regularMaps", as: "maps" }, rotate: { path: "mapRotation.rotateMin" } },
      },
      {
        id: "night",
        icon: "bonus:lantern",
        title: { ua: "Карта «Ніч»", ru: "Карта «Ночь»", en: "“Night” map" },
        text: {
          ua: "Доступна з {from}:00 до {to}:00 за Києвом, випадає частіше (×{weight}). Темно: видно в радіусі світла ({minR}–{maxR}), решту сервер не надсилає. Їжа дає «заряд світла» до +{food}% радіуса (шкала «Світло»). Рідкісні бонуси: «Ліхтарик» і «Банка зі світлячками». Дощу й вітру нема.",
          ru: "Доступна с {from}:00 до {to}:00 по Киеву, выпадает чаще (×{weight}). Темно: видно в радиусе света ({minR}–{maxR}), остальное сервер не присылает. Еда даёт «заряд света» до +{food}% радиуса (шкала «Свет»). Редкие бонусы: «Фонарик» и «Банка со светлячками». Дождя и ветра нет.",
          en: "Available {from}:00–{to}:00 Kyiv time, picked more often (×{weight}). It's dark: you see only within your light radius ({minR}–{maxR}); the rest isn't sent. Food gives a “light charge” up to +{food}% radius (“Light” bar). Rare bonuses: Lantern and Firefly Jar. No rain or wind.",
        },
        params: { from: { path: "night.fromHour" }, to: { path: "night.toHour" }, weight: { path: "night.weightMul", as: "x" }, minR: { path: "night.minR" }, maxR: { path: "night.maxR" }, food: { path: "night.foodBonusPct" } },
        show: "maps.night",
      },
      {
        id: "sky",
        icon: "bonus:wings",
        title: { ua: "Карта «Небо»", ru: "Карта «Небо»", en: "“Sky” map" },
        text: {
          ua: "{clouds} хмар-платформ над порожнечею. Центр клітини довго над просвітом — падаєш і гинеш, маса нікому не дістається. Їжа, кущі й бонуси лише на хмарах. «Веселка»: цінна їжа із зарядом прискорення {boost} с (до {max} одночасно).",
          ru: "{clouds} облаков-платформ над пустотой. Центр клетки долго над просветом — падаешь и погибаешь, масса никому не достаётся. Еда, кусты и бонусы только на облаках. «Радуга»: ценная еда с зарядом ускорения {boost} с (до {max} сразу).",
          en: "{clouds} cloud platforms over the void. If your cell's center stays over a gap you fall and die; the mass goes to nobody. Food, bushes and bonuses are on clouds only. “Rainbow”: valuable food with a {boost} s speed charge (up to {max} at once).",
        },
        params: { clouds: { path: "sky.clouds" }, boost: { path: "sky.rainbowBoostSec" }, max: { path: "sky.rainbowMax" } },
        show: "maps.sky",
      },
      {
        id: "coliseum",
        icon: "trophy",
        title: { ua: "Карта «Арена»", ru: "Карта «Арена»", en: "“Colosseum” map" },
        text: {
          ua: "Усі гравці — одна команда. З воріт ідуть хвилі вовків (пауза {pause} с), після {waves} хвиль виходить тигр. Підбирай стріли (до {carry}), стріляй ({kSnow} або «Стріла»). Нагорода: {rubies} рубінів (до {limit} на добу) за щонайменше {hits} влучання в тигра. Кожні {per} перемог скін, а якщо всі є — {fbRubies} рубінів.",
          ru: "Все игроки — одна команда. Из ворот идут волны волков (пауза {pause} с), после {waves} волн выходит тигр. Подбирай стрелы (до {carry}), стреляй ({kSnow} или «Стрела»). Награда: {rubies} рубинов (до {limit} в сутки) за минимум {hits} попадания в тигра. Каждые {per} побед скин, а если все есть — {fbRubies} рубинов.",
          en: "All players are one team. Wolf waves come from the gates ({pause} s between), a tiger appears after {waves} waves. Pick up arrows (up to {carry}) and shoot ({kSnow} or “Arrow”). Reward: {rubies} rubies (up to {limit} a day) for at least {hits} tiger hits. Every {per} wins a skin, or {fbRubies} rubies if you own them all.",
        },
        params: { kSnow: { path: "client.keys.snow", as: "key" }, pause: { path: "coliseum.wavePauseSec" }, waves: { path: "coliseum.wavesBeforeTiger" }, carry: { path: "coliseum.arrowMaxCarry" }, rubies: { path: "coliseum.rubies" }, limit: { path: "coliseum.dailyWinLimit" }, hits: { path: "coliseum.arrowHitsRequired" }, per: { path: "coliseum.winsPerSkin" }, fbRubies: { path: "coliseum.fallbackRubies" } },
        show: "maps.coliseum",
      },
      {
        id: "lava",
        icon: "lava",
        title: { ua: "Лава («Вулкан»)", ru: "Лава («Вулкан»)", en: "Lava (Volcano)" },
        text: {
          ua: "Через карту тече ріка лави (~{pct}% висоти), мостів {bmin}–{bmax}. Клітина, чий центр у лаві поза мостом, згоряє: маса нікому не дістається. Новачків і паузу виштовхує на берег, «Привид» і «Щит» не рятують. Поруч з лавою блимає червоне кільце.",
          ru: "Через карту течёт река лавы (~{pct}% высоты), мостов {bmin}–{bmax}. Клетка, чей центр в лаве вне моста, сгорает: масса никому не достаётся. Новичков и паузу выталкивает на берег, «Привидение» и «Щит» не спасают. Рядом с лавой мигает красное кольцо.",
          en: "A lava river crosses the map (~{pct}% of its height) with {bmin}–{bmax} bridges. A cell whose center is in lava off a bridge burns: its mass goes to nobody. Newcomers and paused players are pushed to the shore; Ghost and Shield don't help. A red ring blinks near lava.",
        },
        params: { pct: { path: "lava.riverFraction" }, bmin: { path: "lava.bridgesMin" }, bmax: { path: "lava.bridgesMax" } },
        show: "maps.volcano",
      },
      {
        id: "treasure",
        icon: "leaf",
        title: { ua: "Острів скарбів", ru: "Остров сокровищ", en: "Treasure Island" },
        text: {
          ua: "Круглий острів із річкою {rw} посередині, перехід двома мостами: клітина важча за {max} не пройде, легкі частини після ділення проходять. Пальми як кущі. До {chests} скринь лежать по {life} с: маса йде в рекорд і топ, але не в завдання, рекорди дня й серію.",
          ru: "Круглый остров с рекой {rw} посередине, переход двумя мостами: клетка тяжелее {max} не пройдёт, лёгкие части после деления проходят. Пальмы как кусты. До {chests} сундуков лежат по {life} с: масса идёт в рекорд и топ, но не в задания, рекорды дня и серию.",
          en: "A round island with a river {rw} wide; two bridges: a cell heavier than {max} can't cross, light parts after a split can. Palms act as bushes. Up to {chests} chests lie for {life} s: their mass counts for the record and top, not for quests, daily records or the streak.",
        },
        params: { rw: { path: "treasure.riverWidth" }, max: { path: "treasure.bridgeMaxMass" }, chests: { path: "treasure.chestsMax" }, life: { path: "treasure.chestLifetimeSec" } },
        show: "maps.treasure",
      },
      {
        id: "bethlehem",
        icon: "leaf",
        title: { ua: "Засніжений Вифлеєм", ru: "Снежный Вифлеем", en: "Snowy Bethlehem" },
        text: {
          ua: "Різдвяна ніч, видно лише поруч. Замість трави «вогники»: збирай, щоб рости й світити яскравіше. Будиночки як кущі. У центрі печера з яслами й Зірка, навколо {n} пастухів-охоронців: підійдеш близько — кинеться за тобою. Його можна з'їсти, якщо ти більший.",
          ru: "Рождественская ночь, видно только рядом. Вместо травы «огоньки»: собирай, чтобы расти и светить ярче. Домики как кусты. В центре пещера с яслями и Звезда, вокруг {n} пастухов-охранников: подойдёшь близко — бросится за тобой. Его можно съесть, если ты больше.",
          en: "Christmas night, you see only nearby. “Lights” replace grass: collect them to grow and shine brighter. Cottages act as bushes. A cave with a manger and a Star are in the center, guarded by {n} shepherds: get close and one chases you. You can eat a shepherd if you're bigger.",
        },
        params: { n: { path: "bethlehem.shepherds" } },
        show: "maps.bethlehem",
      },
      {
        id: "frostvalley",
        icon: "leaf",
        picture: "frostvalley",
        title: { ua: "Морозна долина", ru: "Морозная долина", en: "Frost Valley" },
        text: {
          ua: "Різдвяне село в горах під північним сяйвом. Замерзле озеро ковзає: розганяйся й гальмуй заздалегідь, мостами - без ковзання. Ялинка, будиночки та скелі непрохідні, ялинки-кущі ховають. Замість трави - мандарини, пряники й цукерки.",
          ru: "Рождественская деревня в горах под северным сиянием. Замёрзшее озеро скользит: разгоняйся и тормози заранее, по мостам - без скольжения. Ёлка, домики и скалы непроходимы, ели-кусты прячут. Вместо травы - мандарины, пряники и конфеты.",
          en: "A Christmas village in the mountains under the northern lights. The frozen lake is slippery: speed up and brake early; bridges don't slide. The great tree, houses and rocks are solid, fir bushes hide you. Food: tangerines, gingerbread and sweets.",
        },
        show: "maps.frostvalley",
      },
      {
        id: "snowvillage",
        icon: "leaf",
        title: { ua: "Засніжене село", ru: "Снежная деревня", en: "Snow Village" },
        text: {
          ua: "Глибокий сніг і будиночки-кущі. Сніжки лежать на карті: торкнись, щоб узяти (до {carry}), кинь кнопкою «Сніжок» або {kSnow}. Влучання забирає {damage}% маси цілі (мінімум {dmin}), тобі вона не дістається. Будиночок зупиняє сніжок, щит і привид відбивають. Пауза {cd} с.",
          ru: "Глубокий снег и домики-кусты. Снежки лежат на карте: коснись, чтобы взять (до {carry}), брось кнопкой «Снежок» или {kSnow}. Попадание отнимает {damage}% массы цели (минимум {dmin}), тебе она не достаётся. Домик останавливает снежок, щит и призрак отражают. Пауза {cd} с.",
          en: "Deep snow and cottage bushes. Snowballs lie around: touch to pick up (up to {carry}), throw with “Snowball” or {kSnow}. A hit takes {damage}% of the target's mass (at least {dmin}); you don't get it. A cottage stops a snowball; Shield and Ghost reflect it. {cd} s between throws.",
        },
        params: { kSnow: { path: "client.keys.snow", as: "key" }, carry: { path: "snow.carry" }, damage: { path: "snow.damagePct" }, dmin: { path: "snow.damageMin" }, cd: { path: "snow.cooldownMs", as: "sec" } },
        show: "maps.snowvillage",
      },
      {
        id: "candy",
        icon: "leaf",
        title: { ua: "Карамель і мармелад («Цукеркова країна»)", ru: "Карамель и мармелад («Конфетная страна»)", en: "Caramel and jelly (Candy Land)" },
        text: {
          ua: "{pmin}–{pmax} калюж карамелі уповільнюють на {pslow}%, {smin}–{smax} зон липкої карамелі на {sslow}%. Мармеладні зарості ({bmin}–{bmax}) як кущі. Шоколадна ріка ({rw}) зносить до {rs}% швидкості, на печивках-плотах течії нема. Раз на {rain} хв цукерковий дощ: за {warn} с видно, куди впадуть цукерки.",
          ru: "{pmin}–{pmax} луж карамели замедляют на {pslow}%, {smin}–{smax} зон липкой карамели на {sslow}%. Мармеладные заросли ({bmin}–{bmax}) как кусты. Шоколадная река ({rw}) сносит до {rs}% скорости, на печеньках-плотах течения нет. Раз в {rain} мин конфетный дождь: за {warn} с видно, куда упадут конфеты.",
          en: "{pmin}–{pmax} caramel puddles slow you by {pslow}%, {smin}–{smax} sticky zones by {sslow}%. Marmalade thickets ({bmin}–{bmax}) act as bushes. The chocolate river ({rw}) pushes up to {rs}% of speed; cookie rafts have no current. Every {rain} min a candy rain: {warn} s ahead you see where candies land.",
        },
        params: { rain: { path: "candy.rainEveryMin" }, warn: { path: "candy.rainWarnSec" }, rw: { path: "candy.riverWidth" }, rs: { path: "candy.riverStrengthPct" }, pmin: { path: "candy.puddlesMin" }, pmax: { path: "candy.puddlesMax" }, pslow: { path: "candy.puddleSlowPct" }, smin: { path: "candy.stickyMin" }, smax: { path: "candy.stickyMax" }, sslow: { path: "candy.stickySlowPct" }, bmin: { path: "candy.bushesMin" }, bmax: { path: "candy.bushesMax" } },
        show: "maps.candy",
      },
      {
        id: "fence",
        icon: "fence",
        title: { ua: "Загорожа", ru: "Ограда", en: "Fence" },
        text: {
          ua: "Арена обнесена загоном: це край світу, далі йти не можна. На мінікарті межа показана рамкою.",
          ru: "Арена обнесена загоном: это край мира, дальше идти нельзя. На миникарте граница показана рамкой.",
          en: "The arena is fenced: that's the edge of the world. The minimap shows the border as a frame.",
        },
      },
      {
        id: "bushes",
        icon: "shield",
        title: { ua: "Кущі", ru: "Кусты", en: "Bushes" },
        text: {
          ua: "Хто менший за кущ, ховається всередині. Клітина більша за кущ (від маси {pop}) рветься на частини. Так само й Вожак.",
          ru: "Кто меньше куста, прячется внутри. Клетка больше куста (от массы {pop}) рвётся на части. Так же и Вожак.",
          en: "Anyone smaller than a bush hides inside. A cell bigger than the bush (from mass {pop}) bursts into pieces. The Alpha too.",
        },
        params: { pop: { path: "thornPopMass" } },
      },
    ],
  },
  {
    id: "newbies",
    title: { ua: "Для новачків", ru: "Для новичков", en: "For newcomers" },
    entries: [
      {
        id: "shield",
        icon: "shield",
        title: { ua: "Щит на старті", ru: "Щит на старте", en: "Spawn shield" },
        text: {
          ua: "Після входу й відродження тебе не можна з'їсти {sec} с. Боти й Вожак не чіпають новачків перші {grace} с.",
          ru: "После входа и возрождения тебя нельзя съесть {sec} с. Боты и Вожак не трогают новичков первые {grace} с.",
          en: "After joining or respawning you can't be eaten for {sec} s. Bots and the Alpha ignore newcomers for the first {grace} s.",
        },
        params: { sec: { path: "spawnShieldMs", as: "sec" }, grace: { path: "botGraceMs", as: "sec" } },
      },
      {
        id: "boost",
        icon: "boost",
        title: { ua: "Розгін", ru: "Разгон", en: "Speed boost" },
        text: {
          ua: "Перші {sec} с швидкість до +{pct}% (слабшає), поки маса менша за {mass}.",
          ru: "Первые {sec} с скорость до +{pct}% (слабеет), пока масса меньше {mass}.",
          en: "For the first {sec} s speed up to +{pct}% (fading) while mass is below {mass}.",
        },
        params: { sec: { path: "spawnBoost.durationMs", as: "sec" }, pct: { path: "spawnBoost.speedBonus", as: "pct" }, mass: { path: "spawnBoost.massLimit" } },
      },
      {
        id: "resume",
        icon: "names",
        title: { ua: "«Овечка чекає»", ru: "«Овечка ждёт»", en: "“Sheep is waiting”" },
        text: {
          ua: "Якщо зв'язок урвався, овечка {sec} с стоїть на паузі й її не з'їсти. Повернись, і ще {shield} с буде щит.",
          ru: "Если связь оборвалась, овечка {sec} с стоит на паузе и её не съесть. Вернись, и ещё {shield} с будет щит.",
          en: "If your connection drops, the sheep waits paused for {sec} s and can't be eaten. Come back and a shield lasts {shield} s more.",
        },
        params: { sec: { path: "resumePauseMs", as: "sec" }, shield: { path: "resumeShieldMs", as: "sec" } },
      },
    ],
  },
];

/** Значение по пути `a.b.c` из config.game; undefined - клиенту его не прислали. */
export function configValue(game: Record<string, unknown> | undefined, path: string): number | undefined {
  let cur: unknown = game;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return typeof cur === "number" && Number.isFinite(cur) ? cur : undefined;
}

/** Дробные числа по локали: в ru и ua запятая («1,25»), в en точка. */
function localize(n: number, lang: InfoLang): string {
  const s = String(n);
  return lang === "en" ? s : s.replace(".", ",");
}

function format(value: number, as: ParamFormat | undefined, lang: InfoLang = "ru"): string {
  const round = (n: number) => localize(Math.round(n * 100) / 100, lang);
  switch (as) {
    case "sec":
      return round(value / 1000);
    case "pct":
      return String(Math.round(value * 100));
    case "pct1":
      return localize(Math.round(value * 1000) / 10, lang);
    case "min":
      return round(value / 60_000);
    case "x":
      return round(value);
    default:
      return round(value);
  }
}

/** Числа для описаний артефактов (flock.artifacts.items.N.desc): из config.game, пока профиль не загружен - «…». */
export function artifactDescParams(game: Record<string, unknown> | undefined, lang: InfoLang = "ru"): Record<string, string> {
  const get = (path: string, as?: ParamFormat) => {
    const v = configValue(game, path);
    return v === undefined ? "…" : format(v, as, lang);
  };
  return {
    hatFree: get("artifacts.priestHatFreeMs", "sec"),
    hatPeriod: (() => {
      const v = configValue(game, "artifacts.priestHatPeriodMs");
      return v === undefined ? "…" : String(Math.round((v / 60_000) * 100) / 100);
    })(),
    magnetPct: get("artifacts.magnetPullBonus", "pct"),
    revivePct: get("artifacts.reviveMassFraction", "pct"),
    censerRadius: get("artifacts.censerRadius"),
    shoesPct: get("artifacts.shoesSpeedBonus", "pct"),
    crownPct: get("artifacts.crownFoodBonus", "pct"),
    hourglassPct: get("artifacts.hourglassDurationBonus", "pct"),
    santaMin: get("artifacts.santaPeriodMs", "min"),
    cleatsPct: get("artifacts.cleatsSpeedBonus", "pct"),
    cleatsSnow: get("artifacts.cleatsSnowCarry"),
    giftSec: get("artifacts.giftPeriodMs", "sec"),
    snowflakePct: get("artifacts.snowflakeSlow", "pct"),
    starPct: get("artifacts.starDurationBonus", "pct"),
  };
}

/** Значение флага/числа по пути `a.b.c` из config.game (undefined - не прислали). */
function rawValue(game: Record<string, unknown> | undefined, path: string): unknown {
  let cur: unknown = game;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/**
 * Запись видна, если: `show` (карта/событие/режим есть в игре сейчас) строго true; `when` в config.game не false.
 * Без конфига записи с `show` скрыты (не описываем то, чего может не быть), записи только с `when` показываются.
 */
export function isInfoEntryVisible(e: Pick<InfoEntry, "when" | "show">, game: Record<string, unknown> | undefined): boolean {
  if (e.show && rawValue(game, e.show) !== true) return false;
  if (!e.when) return true;
  const v = rawValue(game, e.when);
  return v === undefined ? true : v !== false;
}

/** Список строк по пути (карты и т.п.); undefined - не прислали. */
export function configList(game: Record<string, unknown> | undefined, path: string): string[] | undefined {
  const cur = rawValue(game, path);
  return Array.isArray(cur) && cur.every((x) => typeof x === "string") ? (cur as string[]) : undefined;
}

/** Конфиг для экрана: config.game сервера + клиентские числа (`client.*`), чтобы тексты брали их из кода, а не из головы. */
export function infoConfig(game: Record<string, unknown> | undefined): Record<string, unknown> {
  return {
    ...(game ?? {}),
    client: {
      /** Готовые фразы в панели быстрых фраз (flockPhrases). */
      phrases: PHRASES.length,
      /** Сколько последних сообщений хранит плашка «Чат» (flockFeedStore). */
      feed: FEED_MAX,
      /** Клавиши ПК для подсказок (flockKeys). */
      keys: FLOCK_KEY_LABELS,
      /** Бесплатные скины, видимые в лобби. */
      freeSkins: LOBBY_FREE_SKIN_ROWS.flat().length,
    },
  };
}

/**
 * Подставляет числа в текст; если клиенту число не прислали (ещё грузится профиль) - «…».
 * `mapName` превращает имя карты реестра в название на языке интерфейса (flock.mapNames) для параметров формата "maps".
 */
export function fillInfoText(
  text: string,
  params: Record<string, InfoParam> | undefined,
  game: Record<string, unknown> | undefined,
  mapName: (name: string) => string = (n) => n,
  lang: InfoLang = "ru",
): string {
  return text.replace(/\{(\w+)\}/g, (_m, name: string) => {
    const spec = params?.[name];
    if (!spec) return "…";
    if (spec.as === "maps") {
      const list = configList(game, spec.path);
      return list && list.length ? list.map((n) => `«${mapName(n)}»`).join(", ") : "…";
    }
    if (spec.as === "key") {
      const k = rawValue(game, spec.path) as Partial<Record<InfoLang, string>> | undefined;
      return k?.[lang] ?? "…";
    }
    if (spec.as === "flag") {
      const f = rawValue(game, spec.path);
      return typeof f === "boolean" && spec.words ? spec.words[lang][f ? 0 : 1] : "…";
    }
    const v = configValue(game, spec.path);
    return v === undefined ? "…" : format(v, spec.as, lang);
  });
}

/** Плитка темы на главном экране «Про гру»: иконка и короткая подсказка (что внутри). Новая секция без записи здесь получает иконку по умолчанию и пустую подсказку. */
export const INFO_SECTION_META: Record<string, { icon: WhatsNewIcon; hint: L }> = {
  how: {
    icon: "boost",
    hint: { ua: "Ріст, керування, прискорення", ru: "Рост, управление, ускорение", en: "Growing, controls, sprint" },
  },
  rubies: {
    icon: "ruby",
    hint: { ua: "Як отримати й на що витратити", ru: "Как получить и на что потратить", en: "How to earn and spend" },
  },
  boss: {
    icon: "alpha",
    hint: { ua: "Хто це і як його перемогти", ru: "Кто это и как его победить", en: "Who it is and how to beat it" },
  },
  bonuses: {
    icon: "star",
    hint: { ua: "Що підбирати на карті", ru: "Что подбирать на карте", en: "What to pick up on the map" },
  },
  events: {
    icon: "wind",
    hint: { ua: "Зорепад, режими, події карт", ru: "Зорепад, режимы, события карт", en: "Starfall, modes, map events" },
  },
  food: {
    icon: "leaf",
    hint: { ua: "Трава, зорі, брошена маса", ru: "Трава, звёзды, брошенная масса", en: "Grass, stars, thrown mass" },
  },
  emeralds: {
    icon: "emerald",
    hint: { ua: "Нагороди й щоденні цілі", ru: "Награды и ежедневные цели", en: "Rewards and daily goals" },
  },
  artifacts: {
    icon: "artifactShield",
    hint: { ua: "Особливі предмети", ru: "Особые предметы", en: "Special items" },
  },
  maps: {
    icon: "lava",
    hint: { ua: "Карти арени та кущі", ru: "Карты арены и кусты", en: "Arena maps and bushes" },
  },
  newbies: {
    icon: "eye",
    hint: { ua: "Поради для першої гри", ru: "Советы для первой игры", en: "Tips for your first game" },
  },
};
