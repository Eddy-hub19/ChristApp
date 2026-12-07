/**
 * Тексты экрана «Про гру» (кнопка «i» в лобби). Новый бонус/событие/вид еды = ДОПИСАТЬ одну запись в нужную секцию.
 * Числа не вписываются руками: в тексте `{name}`, а `params.name` указывает путь в flock.config.ts (config.game из /flock/me)
 * и формат: sec - мс в секунды, pct - доля в проценты, x - множитель, num - как есть.
 * icon: имя иконки из набора игры (как в «Що нового»), `bonus:<вид>` - иконка бонуса с карты, `artifact:<номер>` - артефакт.
 */
import type { WhatsNewIcon } from "./flockWhatsNewData";

export type InfoLang = "ua" | "ru" | "en";
export type L = Record<InfoLang, string>;
export type ParamFormat = "sec" | "pct" | "pct1" | "min" | "x" | "num";

export interface InfoParam {
  path: string;
  as?: ParamFormat;
}

export interface InfoEntry {
  id: string;
  icon: WhatsNewIcon | `bonus:${string}` | `artifact:${number}`;
  title: L;
  text: L;
  params?: Record<string, InfoParam>;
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

const sec = (path: string): InfoParam => ({ path, as: "sec" });
const pct = (path: string): InfoParam => ({ path, as: "pct" });
const num = (path: string): InfoParam => ({ path });
/** Доля с одним знаком после запятой (1.5%), мс в минуты. */
const pct1 = (path: string): InfoParam => ({ path, as: "pct1" });
const min = (path: string): InfoParam => ({ path, as: "min" });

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
          ua: "Їж траву й тих, хто менший за тебе, щоб рости. З'їсти можна того, хто принаймні у {ratio} раза менший. Не дай собі потрапити до більшого.",
          ru: "Ешь траву и тех, кто меньше тебя, чтобы расти. Съесть можно того, кто минимум в {ratio} раза меньше. Не дай съесть себя тому, кто больше.",
          en: "Eat grass and anyone smaller than you to grow. You can eat someone at least {ratio}x smaller. Don't let a bigger player catch you.",
        },
        params: { ratio: num("eatRatio") },
      },
      {
        id: "controls",
        icon: "boost",
        title: { ua: "Керування", ru: "Управление", en: "Controls" },
        text: {
          ua: "На ПК овечка біжить за мишею, на телефоні керуй джойстиком. «Розділитися» ділить овечку навпіл для різкого ривка; частини зливаються назад через {merge} с. «Кинути» викидає шматок маси ({throw}).",
          ru: "На ПК овечка бежит за мышью, на телефоне управляй джойстиком. «Разделиться» делит овечку пополам для рывка; части сливаются обратно через {merge} с. «Бросить» выбрасывает кусок массы ({throw}).",
          en: "On desktop your sheep follows the mouse; on phone use the joystick. “Split” halves your sheep for a quick dash; the parts merge back after {merge} s. “Throw” tosses a chunk of mass ({throw}).",
        },
        params: { merge: sec("mergeDelayMs"), throw: num("throwMass") },
      },
      {
        id: "sprint",
        icon: "boost",
        title: { ua: "Прискорення", ru: "Ускорение", en: "Sprint" },
        text: {
          ua: "Кнопка «Прискорення» (на ПК — Shift): поки тримаєш, швидкість +{pct}%, але щосекунди згорає {burn}% маси (вона зникає, не залишається їжею). Працює від маси {min}, нижче стартової маси не спалює. З іншими бонусами швидкість не росте безмежно: є стеля у {cap} рази від звичайної.",
          ru: "Кнопка «Ускорение» (на ПК — Shift): пока держишь, скорость +{pct}%, но каждую секунду сгорает {burn}% массы (она исчезает, едой не остаётся). Работает от массы {min}, ниже стартовой массы не сжигает. С другими бонусами скорость не растёт бесконечно: есть потолок в {cap} раза от обычной.",
          en: "The Sprint button (Shift on desktop): while held you're {pct}% faster, but {burn}% of your mass burns every second (it vanishes and doesn't turn into food). Works from {min} mass and never burns below the starting mass. With other bonuses speed doesn't stack endlessly: there's a cap of {cap}x normal speed.",
        },
        params: { pct: pct("sprint.speedBonus"), burn: pct1("sprint.burnPerSec"), min: num("sprint.minTotalMass"), cap: num("sprint.maxSpeedMultiplier") },
      },
      {
        id: "phrases",
        icon: "names",
        title: { ua: "Швидкі фрази", ru: "Быстрые фразы", en: "Quick phrases" },
        text: {
          ua: "Кнопка 💬 зліва внизу (на ПК ще клавіша T) відкриває 12 готових фраз, а внизу панелі є поле «Написати своє»: до {len} символів, Enter або кнопка надсилають. Над твоєю овечкою зʼявиться хмаринка. Її бачать ті, хто бачить тебе, вона висить до {sec} с і тане наприкінці; нове повідомлення замінює старе. Готові фрази: не частіше однієї за {cd} с. Свій текст: не частіше 1 разу за {ccd} с і не більше {cpm} за хвилину; посилання, пошту, номери телефонів і лайку сервер не пропускає, а адміністратор може тимчасово заглушити порушника. Чужі фрази й тексти можна сховати перемикачем у панелі. Усі повідомлення арени (і ті, що від далеких гравців) також видно в згорнутій плашці «Чат» зліва під індикаторами: нік, текст і час, останні 30; чужі в ній ховає перемикач «Ховати чужі фрази».",
          ru: "Кнопка 💬 слева внизу (на ПК ещё клавиша T) открывает 12 готовых фраз, а внизу панели есть поле «Написать своё»: до {len} символов, Enter или кнопка отправляют. Над твоей овечкой появится облачко. Его видят те, кто видит тебя, оно висит до {sec} с и тает в конце; новое сообщение заменяет старое. Готовые фразы: не чаще одной за {cd} с. Свой текст: не чаще 1 раза за {ccd} с и не больше {cpm} в минуту; ссылки, почту, номера телефонов и брань сервер не пропускает, а администратор может временно заглушить нарушителя. Чужие фразы и тексты можно скрыть переключателем в панели. Все сообщения арены (и от далёких игроков) также видны в сворачиваемой плашке «Чат» слева под индикаторами: ник, текст и время, последние 30; чужие в ней скрывает переключатель «Скрывать чужие фразы».",
          en: "The 💬 button at the bottom left (or the T key on desktop) opens 12 ready-made phrases, and at the bottom of the panel there is a “Write your own” field: up to {len} characters, Enter or the button sends. A speech bubble appears over your sheep. Everyone who can see you sees it; it stays up to {sec} s and fades at the end; a new message replaces the old one. Ready phrases: one per {cd} s at most. Your own text: once per {ccd} s at most and no more than {cpm} a minute; the server blocks links, e-mails, phone numbers and swearing, and an admin can mute an offender for a while. You can hide others' phrases and texts with the switch in the panel. Every message in the arena (even from distant players) also shows in the collapsible “Chat” tile at the left under the indicators: name, text and time, the last 30; the “Hide others’ phrases” switch hides other players’ messages there.",
        },
        params: {
          sec: sec("phrases.durationMs"),
          cd: sec("phrases.cooldownMs"),
          len: num("phrases.customMaxLen"),
          ccd: sec("phrases.customCooldownMs"),
          cpm: num("phrases.customPerMinute"),
        },
      },
      {
        id: "sound",
        icon: "sound",
        title: { ua: "Звуки", ru: "Звуки", en: "Sounds" },
        text: {
          ua: "У грі є м'які звуки: поїдання, бонуси, події арени. Вимкнути їх або зробити тихіше можна кнопкою з динаміком (у лобі поруч з «i», у грі внизу ліворуч): там же перемикач «Фонові звуки» (вітер, дощ).",
          ru: "В игре есть мягкие звуки: поедание, бонусы, события арены. Выключить их или сделать тише можно кнопкой с динамиком (в лобби рядом с «i», в игре внизу слева): там же переключатель «Фоновые звуки» (ветер, дождь).",
          en: "The game has soft sounds: eating, bonuses and arena events. Mute them or turn them down with the speaker button (next to “i” in the lobby, bottom left in a game); the “Background sounds” switch (wind, rain) is there too.",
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
          ua: "Займи 1-ше місце в «Топ-10» з масою від {mass}: {reward} рубінів, один раз за життя. Не більше {limit} рубінів на арені за добу (за часом Києва). Вожак і боти не рахуються. Ще: {entry} рубінів за перший вхід у гру й {boss} за перемогу над Вожаком (не більше {bossLimit} за добу). Усі ігрові джерела разом (арена, Вожак, «Замки») дають не більше {cap} рубінів за добу; щоденні завдання сюди не входять.",
          ru: "Займи 1-е место в «Топ-10» с массой от {mass}: {reward} рубинов, один раз за жизнь. Не больше {limit} рубинов на арене в сутки (по времени Киева). Вожак и боты не считаются. Ещё: {entry} рубинов за первый вход в игру и {boss} за победу над Вожаком (не больше {bossLimit} в сутки). Все игровые источники вместе (арена, Вожак, «Замки») дают не больше {cap} рубинов в сутки; ежедневные задания сюда не входят.",
          en: "Finish 1st in the Top 10 with a mass of {mass}+: {reward} rubies, once per life. Up to {limit} rubies a day on the arena (Kyiv time). The Alpha and bots don't count. Also: {entry} rubies for your first visit and {boss} for defeating the Alpha (up to {bossLimit} a day). All in-game sources together (arena, the Alpha, Castles) pay at most {cap} rubies a day; daily quests are not counted in it.",
        },
        params: {
          mass: num("rubies.top1MassThreshold"),
          reward: num("rubies.top1Reward"),
          limit: num("rubies.dailyLimit"),
          entry: num("rubies.entryBonus"),
          boss: num("rubies.bossKillReward"),
          bossLimit: num("rubies.bossKillDailyLimit"),
          cap: num("rubies.dailyEarnCap"),
        },
      },
      {
        id: "daily",
        icon: "trophy",
        title: { ua: "Рекорди дня й серія", ru: "Рекорды дня и серия", en: "Daily records & streak" },
        text: {
          ua: "У лобі — таблиця «Рекорди дня»: топ-{top} за найбільшою масою за добу (за часом Києва), скидається опівночі. Боти й Вожак не рахуються. Кожну закриту добу поспіль на 1-му місці за день (з масою від {mass}) ти отримуєш рубіни, і нагорода росте: від {first} за 1-й день до {last} за {cycle}-й, поза добовим лімітом арени. Після {cycle}-го дня серія починається заново з {first}; якщо пропустити добу або наступного дня 1-ше місце візьме хтось інший, серія обривається. Хто тримає серію, у «Топ-10» на арені має корону й число днів, а в лобі біля №1 написано «Серія: N дн.».",
          ru: "В лобби — таблица «Рекорды дня»: топ-{top} по наибольшей массе за сутки (по времени Киева), сбрасывается в полночь. Боты и Вожак не считаются. За каждые закрытые сутки подряд на 1-м месте за день (с массой от {mass}) ты получаешь рубины, и награда растёт: от {first} за 1-й день до {last} за {cycle}-й, вне суточного лимита арены. После {cycle}-го дня серия начинается заново с {first}; если пропустить сутки или на следующий день 1-е место займёт кто-то другой, серия обрывается. У того, кто держит серию, в «Топ-10» на арене есть корона и число дней, а в лобби рядом с №1 написано «Серия: N дн.».",
          en: "The lobby shows a “Daily records” table: top {top} by biggest mass of the day (Kyiv time), reset at midnight. Bots and the Alpha don't count. For every closed day in a row that you finish 1st (with a mass of {mass}+) you earn rubies, and the reward grows: from {first} on day 1 up to {last} on day {cycle}, outside the arena's daily limit. After day {cycle} the streak starts over from {first}; if you skip a day or someone else takes 1st the next day, the streak breaks. Whoever holds the streak gets a crown and the number of days in the arena's Top 10, and the lobby shows “Streak: N d” next to #1.",
        },
        params: { top: num("dailyRecords.topSize"), cycle: num("dailyRecords.streakDays"), first: num("dailyRecords.streakFirstReward"), last: num("dailyRecords.streakLastReward"), mass: num("dailyRecords.minMass") },
      },
      {
        id: "spend",
        icon: "skins",
        title: { ua: "На що витратити", ru: "На что потратить", en: "What to spend on" },
        text: {
          ua: "Скіни: звичайні — {skin}, преміум — {premium}, особливі — {special} рубінів. Артефакти — по {artifact} рубінів.",
          ru: "Скины: обычные — {skin}, премиум — {premium}, особенные — {special} рубинов. Артефакты — по {artifact} рубинов.",
          en: "Skins: regular {skin}, premium {premium}, special {special} rubies. Artifacts cost {artifact} rubies each.",
        },
        params: {
          skin: num("rubies.skinPrice"),
          premium: num("rubies.premiumSkinPrice"),
          special: num("rubies.specialSkinPrice"),
          artifact: num("artifactPrice"),
        },
      },
      {
        id: "legendary",
        icon: "skins",
        title: { ua: "«Легендарні» скіни", ru: "«Легендарные» скины", en: "“Legendary” skins" },
        text: {
          ua: "Скоро з'явиться нова категорія скінів «Легендарні»: 12 статичних скінів без бонусів, лише вигляд (перлинна мушля, вітраж, ангельська, райські врата, сяйво, призма, орігамі, порцелянова, кленова, аметист, небесна синь, лілії). Вони вже видно в лобі після «Преміум». Купуватимуться лише за смарагди ({price} кожен), за рубіни — ні; поки що продаж закрито.",
          ru: "Скоро появится новая категория скинов «Легендарные»: 12 статичных скинов без бонусов, только внешний вид (жемчужная раковина, витраж, ангельская, райские врата, сияние, призма, оригами, фарфоровая, кленовая, аметист, небесная синь, лилии). Они уже видны в лобби после «Премиум». Покупаться будут только за изумруды ({price} каждый), за рубины — нет; пока что продажа закрыта.",
          en: "A new “Legendary” skin category is coming soon: 12 static skins with no bonuses, looks only (pearl shell, stained glass, angelic, heavenly gate, radiance, prism, origami, porcelain, maple, amethyst, sky blue, lilies). They are already visible in the lobby after Premium. They will be bought with emeralds only ({price} each), not rubies; sales are closed for now.",
        },
        params: { price: num("emeralds.legendaryEmeraldPrice") },
      },
      {
        id: "skins",
        icon: "skins",
        title: { ua: "Скіни", ru: "Скины", en: "Skins" },
        text: {
          ua: "Безкоштовних скінів шість, усі овечки. За рубіни відкриваються звичайні, «Преміум» (з анімацією) й «Особливі» скіни. Куплений скін лишається в тебе назавжди.",
          ru: "Бесплатных скинов шесть, все овечки. За рубины открываются обычные, «Премиум» (с анимацией) и «Особенные» скины. Купленный скин остаётся у тебя навсегда.",
          en: "There are six free skins, all sheep. Rubies unlock regular, Premium (animated) and Special skins. A skin you bought is yours for good.",
        },
      },
      {
        id: "collection",
        icon: "ruby",
        title: { ua: "Колекція преміум", ru: "Коллекция премиум", en: "Premium collection" },
        text: {
          ua: "Купи ВСІ преміум-скіни, що зараз у продажу, і один раз отримаєш {reward} рубінів. Нагорода не входить у добовий ліміт арени й нараховується сервером разово.",
          ru: "Купи ВСЕ премиум-скины, которые сейчас в продаже, и один раз получишь {reward} рубинов. Награда не входит в суточный лимит арены и начисляется сервером один раз.",
          en: "Buy ALL premium skins currently on sale and get {reward} rubies once. The reward is outside the arena's daily limit and is granted by the server a single time.",
        },
        params: { reward: num("rubies.premiumCollectionReward") },
      },
      {
        id: "perks",
        icon: "star",
        title: { ua: "Бонуси особливих скінів", ru: "Бонусы особенных скинов", en: "Special skin bonuses" },
        text: {
          ua: "Особливі скіни дають невеликий бонус (працює й у тих, хто купив скін раніше; на ботів не діє): Кришталева: радіус підбору їжі +{crystal}%. Кактус: маса тане на {cactus}% повільніше. Лавова: швидкість +{lava}%. Галактична: бонуси на карті діють на {galaxy}% довше. Грозова: розгін на старті +{stormPp} п.п. і довший на {stormSec} с. Осіння: +{autumn}% маси від їжі. Цукерка: +{candy}% маси від трави й квітів. Медова: радіус підбору +{honeyReach}% і маса тане на {honeyDecay}% повільніше. Небесна: щит після входу й відродження довший на {skySec} с. Ягідна: «Прискорення» горить на {berry}% менше. Зимова: заморозка на тебе на {winter}% коротша. Какао: калюжі «Дощу» сповільнюють на {cocoa}% менше. Швидкість з усіма бонусами не перевищує звичайної стелі.",
          ru: "Особенные скины дают небольшой бонус (работает и у тех, кто купил скин раньше; на ботов не действует): Кристальная: радиус подбора еды +{crystal}%. Кактус: масса тает на {cactus}% медленнее. Лавовая: скорость +{lava}%. Галактическая: бонусы на карте действуют на {galaxy}% дольше. Грозовая: разгон на старте +{stormPp} п.п. и дольше на {stormSec} с. Осенняя: +{autumn}% массы от еды. Конфетка: +{candy}% массы от травы и цветов. Медовая: радиус подбора +{honeyReach}% и масса тает на {honeyDecay}% медленнее. Небесная: защита после входа и возрождения дольше на {skySec} с. Ягодная: «Ускорение» сгорает на {berry}% меньше. Зимняя: заморозка на тебя на {winter}% короче. Какао: лужи «Дождя» замедляют на {cocoa}% слабее. Скорость со всеми бонусами не превышает обычного потолка.",
          en: "Special skins give a small bonus (it works for players who bought the skin earlier too; bots don't get it): Crystal: food pickup radius +{crystal}%. Cactus: mass melts {cactus}% slower. Lava: speed +{lava}%. Galactic: pickups on the map last {galaxy}% longer. Storm: spawn boost +{stormPp} pp and {stormSec} s longer. Autumn: +{autumn}% mass from food. Candy: +{candy}% mass from grass and flowers. Honey: pickup radius +{honeyReach}% and mass melts {honeyDecay}% slower. Sky: shield after joining and respawning {skySec} s longer. Berry: Sprint burns {berry}% less. Winter: freeze on you is {winter}% shorter. Cocoa: rain puddles slow you {cocoa}% less. Speed with all bonuses never exceeds the usual cap.",
        },
        params: {
          crystal: pct("skinPerks.24.foodReach"),
          cactus: pct("skinPerks.25.decaySlow"),
          lava: pct("skinPerks.27.speed"),
          galaxy: pct("skinPerks.28.bonusDuration"),
          stormPp: pct("skinPerks.29.spawnBoostBonus"),
          stormSec: sec("skinPerks.29.spawnBoostMs"),
          autumn: pct("skinPerks.32.foodMass"),
          candy: pct("skinPerks.33.grassFlowerMass"),
          honeyReach: pct("skinPerks.48.foodReach"),
          honeyDecay: pct("skinPerks.48.decaySlow"),
          skySec: sec("skinPerks.49.shieldBonusMs"),
          berry: pct("skinPerks.53.sprintBurnLess"),
          winter: pct("skinPerks.54.freezeLess"),
          cocoa: pct("skinPerks.55.puddleLess"),
        },
      },
    ],
  },
  {
    id: "boss",
    title: { ua: "Вожак", ru: "Вожак", en: "The Alpha" },
    entries: [
      {
        id: "who",
        icon: "alpha",
        title: { ua: "Хто це", ru: "Кто это", en: "Who is it" },
        text: {
          ua: "Сильний темний вовк із золотою короною. З'являється з масою лідера ×{mult} (не менше {start}), завжди більший за найкращого живого гравця, але не росте понад лідер ×{ceil} і понад {max}. Полює на великих гравців, заганяє їх до краю карти, ховається в кущах і тікає від груп. Якщо він з'їв лідера таблиці, усі на арені бачать повідомлення.",
          ru: "Сильный тёмный волк с золотой короной. Появляется с массой лидера ×{mult} (не меньше {start}), всегда больше лучшего живого игрока, но не растёт выше лидер ×{ceil} и выше {max}. Охотится на крупных игроков, загоняет их к краю карты, прячется в кустах и убегает от групп. Если он съел лидера таблицы, все на арене видят сообщение.",
          en: "A strong dark wolf with a golden crown. It appears at the leader's mass ×{mult} (at least {start}), always bigger than the best live player, but never grows past leader ×{ceil} or {max}. It hunts big players, herds them to the edge of the map, hides in bushes and runs from groups. If it eats the table leader, everyone on the arena sees a message.",
        },
        params: {
          start: num("boss.startMass"),
          max: num("boss.maxMass"),
          mult: num("boss.leaderSpawnMultiplier"),
          ceil: num("boss.leaderCeilMultiplier"),
        },
      },
      {
        id: "spawn",
        icon: "star",
        title: { ua: "Коли з'являється", ru: "Когда появляется", en: "When it appears" },
        text: {
          ua: "Через {from}–{to} с після старту арени, якщо є живі гравці. Після поразки повертається за {rfrom}–{rto} с.",
          ru: "Через {from}–{to} с после старта арены, если есть живые игроки. После поражения возвращается через {rfrom}–{rto} с.",
          en: "{from}–{to} s after the arena starts, if there are live players. After a defeat it returns in {rfrom}–{rto} s.",
        },
        params: {
          from: sec("boss.firstSpawnMinMs"),
          to: sec("boss.firstSpawnMaxMs"),
          rfrom: sec("boss.respawnMinMs"),
          rto: sec("boss.respawnMaxMs"),
        },
      },
      {
        id: "defeat",
        icon: "shield",
        title: { ua: "Його можна перемогти", ru: "Его можно победить", en: "He can be beaten" },
        text: {
          ua: "З'їсти Вожака може гравець більший за нього або група. Переможець отримує його масу й {boss} рубінів. Новачків (перші {grace} с на арені), гравців під щитом і на паузі Вожак не чіпає.",
          ru: "Съесть Вожака может игрок больше него или группа. Победитель получает его массу и {boss} рубинов. Новичков (первые {grace} с на арене), игроков под щитом и на паузе Вожак не трогает.",
          en: "The Alpha can be eaten by a bigger player or by a group. The winner gets its mass and {boss} rubies. It never attacks newcomers (first {grace} s on the arena), shielded or paused players.",
        },
        params: { boss: num("rubies.bossKillReward"), grace: sec("botGraceMs") },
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
        text: { ua: "Швидкість ×{mul} на {sec} с.", ru: "Скорость ×{mul} на {sec} с.", en: "Speed ×{mul} for {sec} s." },
        params: { mul: { path: "speedMultiplier", as: "x" }, sec: sec("bonusDurations.speed") },
      },
      {
        id: "magnet",
        icon: "bonus:magnet",
        title: { ua: "Магніт", ru: "Магнит", en: "Magnet" },
        text: { ua: "Притягує їжу навколо тебе {sec} с.", ru: "Притягивает еду вокруг тебя {sec} с.", en: "Pulls food towards you for {sec} s." },
        params: { sec: sec("bonusDurations.magnet") },
      },
      {
        id: "shield",
        icon: "bonus:shield",
        title: { ua: "Щит", ru: "Щит", en: "Shield" },
        text: { ua: "Тебе не можна з'їсти {sec} с.", ru: "Тебя нельзя съесть {sec} с.", en: "You can't be eaten for {sec} s." },
        params: { sec: sec("bonusDurations.shield") },
      },
      {
        id: "ghost",
        icon: "bonus:ghost",
        title: { ua: "Привид", ru: "Привидение", en: "Ghost" },
        text: {
          ua: "{sec} с проходиш крізь усіх: тебе не з'їдять, але й ти нікого й нічого не з'їси.",
          ru: "{sec} с проходишь сквозь всех: тебя не съедят, но и ты никого и ничего не съешь.",
          en: "For {sec} s you pass through everyone: nobody can eat you, but you can't eat anything either.",
        },
        params: { sec: sec("bonusDurations.ghost") },
      },
      {
        id: "double",
        icon: "bonus:double",
        title: { ua: "Подвійна маса", ru: "Двойная масса", en: "Double mass" },
        text: { ua: "Їжа дає вдвічі більше маси {sec} с.", ru: "Еда даёт вдвое больше массы {sec} с.", en: "Food gives twice the mass for {sec} s." },
        params: { sec: sec("bonusDurations.double") },
      },
      {
        id: "freeze",
        icon: "bonus:freeze",
        title: { ua: "Заморожування", ru: "Заморозка", en: "Freeze" },
        text: {
          ua: "Заморожує до {n} найближчих гравців на {sec} с. Тебе це не зачіпає.",
          ru: "Замораживает до {n} ближайших игроков на {sec} с. Тебя это не касается.",
          en: "Freezes up to {n} nearest players for {sec} s. You are not affected.",
        },
        params: { n: num("freezeMaxTargets"), sec: sec("bonusDurations.freeze") },
      },
      {
        id: "golden",
        icon: "bonus:golden",
        title: { ua: "Золоте руно", ru: "Золотое руно", en: "Golden fleece" },
        text: {
          ua: "Одразу додає {pct}% маси твоєї найбільшої частини (не менше {min}).",
          ru: "Сразу добавляет {pct}% массы твоей самой большой части (не меньше {min}).",
          en: "Instantly adds {pct}% of your biggest part's mass (at least {min}).",
        },
        params: { pct: pct("goldenMassFraction"), min: num("goldenMinMass") },
      },
      {
        id: "scissors",
        icon: "scissors",
        title: { ua: "Ножиці", ru: "Ножницы", en: "Scissors" },
        text: {
          ua: "Рідкісний. Стрижуть усіх навколо, у кого маса понад {mass}: кожен втрачає {pct}% маси (нижче {min} не опускають). Уся зрізана маса переходить тому, хто взяв ножиці, але за раз він отримує не більше, ніж має сам. Новачків, гравців під щитом і на паузі не чіпають.",
          ru: "Редкий. Стригут всех вокруг, у кого масса больше {mass}: каждый теряет {pct}% массы (ниже {min} не опускают). Вся срезанная масса переходит тому, кто взял ножницы, но за раз он получает не больше, чем имеет сам. Новичков, игроков под щитом и на паузе не трогают.",
          en: "Rare. Shears everyone around with more than {mass} mass: each loses {pct}% of their mass (never below {min}). All the sheared mass goes to whoever took the scissors, but they gain at most as much as they already have. Newcomers, shielded and paused players are safe.",
        },
        params: { mass: num("scissors.massThreshold"), pct: pct("scissors.cutFraction"), min: num("scissors.minMassAfter") },
      },
      {
        id: "eagle",
        icon: "bonus:eagle",
        title: { ua: "Орлиний зір", ru: "Орлиный взор", en: "Eagle eye" },
        text: {
          ua: "{sec} с камера віддаляється приблизно на {pct}%, і ти бачиш більше карти (сервер надсилає тобі ширшу область). Боти цього не отримують.",
          ru: "{sec} с камера отдаляется примерно на {pct}%, и ты видишь больше карты (сервер присылает тебе более широкую область). Боты этого не получают.",
          en: "For {sec} s the camera pulls back by about {pct}% so you see more of the map (the server sends you a wider area). Bots don't get this.",
        },
        params: { sec: sec("bonusDurations.eagle"), pct: num("eagle.zoomPct") },
      },
      {
        id: "pipe",
        icon: "bonus:pipe",
        title: { ua: "Сопілка пастуха", ru: "Свирель пастуха", en: "Shepherd's pipe" },
        text: {
          ua: "Рідкісний, на полі не більше одного. {sec} с усі гравці й боти, що менші за тебе і знаходяться в радіусі ~{radius} твоїх радіусів, плавно тягнуться до тебе. Сила тяги — {pull}% їхньої швидкості, тому той, хто активно тікає, може вирватись. Не діє на більших і рівних, на новачків під щитом, гравців на паузі, «Вожака», лавових чудовиськ і біля лави. Якщо ти розділився, кожна частина тягне окремо.",
          ru: "Редкий, на поле не больше одного. {sec} с все игроки и боты, что меньше тебя и находятся в радиусе ~{radius} твоих радиусов, плавно тянутся к тебе. Сила тяги — {pull}% их скорости, поэтому тот, кто активно убегает, может вырваться. Не действует на больших и равных, на новичков под щитом, игроков на паузе, «Вожака», лавовых чудовищ и у лавы. Если ты разделился, каждая часть тянет отдельно.",
          en: "Rare, at most one on the field. For {sec} s every player and bot smaller than you within ~{radius} of your radii is gently pulled towards you. The pull is {pull}% of their speed, so anyone running hard can break free. It does not affect bigger or equal cells, shielded newcomers, paused players, the Alpha, lava monsters or cells near lava. If you split, each part pulls on its own.",
        },
        params: { sec: sec("bonusDurations.pipe"), radius: num("pipe.radiusCells"), pull: { path: "pipe.pullFraction", as: "pct" } },
      },
      {
        id: "lantern",
        when: "night.enabled",
        icon: "bonus:lantern",
        title: { ua: "Ліхтарик", ru: "Фонарик", en: "Flashlight" },
        text: {
          ua: "Лише на карті «Ніч», рідкісний, на полі не більше одного. {sec} с твій радіус світла збільшується приблизно у {mul} раза (плавно при вмиканні й вимиканні); світло лише в тебе. Таймер на паузі не йде. Не складається з «Пляшкою зі світлячками» — діє сильніший.",
          ru: "Только на карте «Ночь», редкий, на поле не больше одного. {sec} с твой радиус света увеличивается примерно в {mul} раза (плавно при включении и выключении); свет только у тебя. Таймер на паузе не идёт. Не складывается с «Банкой со светлячками» — действует сильнейший.",
          en: "Only on the “Night” map, rare, at most one on the field. For {sec} s your light radius grows about {mul}x (smoothly on and off); the light is yours only. The timer stops while paused. It does not stack with the Jar of fireflies — the stronger one applies.",
        },
        params: { sec: sec("night.lanternSec"), mul: { path: "night.lanternMul", as: "x" } },
      },
      {
        id: "heart",
        icon: "bonus:heart",
        title: { ua: "Серце", ru: "Сердце", en: "Heart" },
        text: {
          ua: "Рідкісний, на полі не більше одного. Одноразовий «другий шанс»: тримається до першої смерті. Якщо тебе з'їли, ти одразу оживаєш на тому ж місці з {pct}% маси й коротким щитом ({shield} с), а серце зникає. Ботам не дістається.",
          ru: "Редкий, на поле не больше одного. Одноразовый «второй шанс»: держится до первой смерти. Если тебя съели, ты сразу оживаешь на том же месте с {pct}% массы и коротким щитом ({shield} с), а сердце пропадает. Ботам не достаётся.",
          en: "Rare, at most one on the field. A one-time second chance that lasts until your first death. If you get eaten, you instantly respawn on the same spot with {pct}% of your mass and a short shield ({shield} s), and the heart is used up. Bots can't get it.",
        },
        params: { pct: num("heart.revivePct"), shield: num("heart.shieldSec") },
      },
      {
        id: "gift",
        icon: "bonus:gift",
        title: { ua: "Подарунок", ru: "Подарок", en: "Gift" },
        text: {
          ua: "Рідкісний, на полі не більше одного. Святкова коробка: при підборі дає випадковий ефект з інших бонусів (прискорення, магніт, щит, привид, ×2, заморозка, золоте руно, серце чи льодяники). Ботам не дістається.",
          ru: "Редкий, на поле не больше одного. Праздничная коробка: при подборе даёт случайный эффект из других бонусов (ускорение, магнит, щит, призрак, ×2, заморозка, золотое руно, сердце или леденцы). Ботам не достаётся.",
          en: "Rare, at most one on the field. A festive box: picking it up gives a random effect from the other bonuses (speed, magnet, shield, ghost, x2, freeze, golden fleece, heart or lollipops). Bots can't get it.",
        },
      },
      {
        id: "candy",
        icon: "bonus:candy",
        title: { ua: "Льодяник", ru: "Леденец", en: "Lollipop" },
        text: {
          ua: "Біло-червона цукерка, рідкісна, на полі не більше однієї. Коли береш її, з неба навколо падає {count} льодяників; кожен, якого з'їси, дає {mass} маси (разом до {total}). Льодяники може підібрати й хтось інший, тож поспішай. Ботам цукерка не дістається.",
          ru: "Бело-красная конфета, редкая, на поле не больше одной. Когда берёшь её, с неба вокруг падают {count} леденцов; каждый, которого съешь, даёт {mass} массы (всего до {total}). Леденцы может подобрать и кто-то другой, так что спеши. Ботам конфета не достаётся.",
          en: "A red-and-white candy, rare, at most one on the field. When you take it, {count} lollipops fall from the sky around you; each one you eat gives {mass} mass (up to {total} in total). Others can grab them too, so hurry. Bots can't take the candy.",
        },
        params: { count: num("lollipop.count"), mass: num("lollipop.mass"), total: num("lollipop.total") },
      },
      {
        id: "wings",
        icon: "bonus:wings",
        title: { ua: "Крильця", ru: "Крылышки", en: "Wings" },
        text: {
          ua: "Лише на карті «Небо», рідкісний, на полі не більше одного. {sec} с твоя клітина летить: не падає над просвітами й біжить на {pct}% швидше; під нею тінь, за останні 2 с крильця мигають. Якщо час вийшов над просвітом, тебе м'яко повертає на хмару. Таймер на паузі не йде. Ботам не дістається, «Сопілка» не затягує в просвіт.",
          ru: "Только на карте «Небо», редкий, на поле не больше одного. {sec} с твоя клетка летит: не падает над просветами и бежит на {pct}% быстрее; под ней тень, за последние 2 с крылышки мигают. Если время вышло над просветом, тебя мягко возвращает на облако. Таймер на паузе не идёт. Ботам не достаётся, «Сопілка» не затягивает в просвет.",
          en: "Only on the “Sky” map, rare, at most one on the field. For {sec} s your cell flies: it doesn't fall over gaps and runs {pct}% faster; it casts a shadow and the wings blink for the last 2 s. If time runs out over a gap, you are gently returned to a cloud. The timer stops while paused. Bots can't get it, and the Pipe can't pull you into a gap.",
        },
        params: { sec: sec("sky.wingsSec"), pct: num("sky.wingsSpeedPct") },
      },
      {
        id: "jar",
        when: "night.enabled",
        icon: "bonus:jar",
        title: { ua: "Пляшка зі світлячками", ru: "Банка со светлячками", en: "Jar of fireflies" },
        text: {
          ua: "Лише на карті «Ніч», рідкісна, на полі не більше однієї. {sec} с радіус світла більший приблизно на {pct}% (слабше за «Ліхтарик»), навколо тебе літають світлячки. Не складається з «Ліхтариком», але складається із зарядом світла від їжі в межах спільної стелі радіуса.",
          ru: "Только на карте «Ночь», редкая, на поле не больше одной. {sec} с радиус света больше примерно на {pct}% (слабее «Фонарика»), вокруг тебя летают светлячки. Не складывается с «Фонариком», но складывается с зарядом света от еды в пределах общего потолка радиуса.",
          en: "Only on the “Night” map, rare, at most one on the field. For {sec} s your light radius is about {pct}% larger (weaker than the Flashlight) and fireflies fly around you. It does not stack with the Flashlight, but it stacks with the food light charge up to the shared radius cap.",
        },
        params: { sec: sec("night.jarSec"), pct: num("night.jarPct") },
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
          ua: "Коли жива людина досягає маси {mass}, приблизно {sec} с з неба падають зірки (один гравець може запустити зорепад не більше {times} разів за життя). Кожна зірка дає {star} маси. Падають подалі від лідера (найкращого живого гравця) і ближче до менших.",
          ru: "Когда живой человек достигает массы {mass}, примерно {sec} с с неба падают звёзды (один игрок может запустить звездопад не больше {times} раз за жизнь). Каждая звезда даёт {star} массы. Падают подальше от лидера (лучшего живого игрока) и ближе к меньшим.",
          en: "When a live player reaches {mass} mass, stars fall from the sky for about {sec} s (one player can trigger it at most {times} times per life). Each star gives {star} mass. They land away from the leader (the best live player) and closer to smaller ones.",
        },
        params: {
          mass: num("zorepad.triggerMass"),
          sec: sec("zorepad.durationMs"),
          times: num("zorepad.maxPerPlayerLife"),
          star: num("zorepad.starMass"),
        },
      },
      {
        id: "rain",
        icon: "rain",
        title: { ua: "Дощ і калюжі", ru: "Дождь и лужи", en: "Rain and puddles" },
        text: {
          ua: "На осінній карті «Гай» раз на {minEvery}–{maxEvery} хв іде дощ ({minDur}–{maxDur} с): карта темнішає, з'являється {minPuddles}–{maxPuddles} калюж. Калюжа уповільнює на {slow}%. Коли дощ скінчився, калюжі підсихають ще {dry} с. Дощ не збігається із «Зорепадом»: зорепад чекає кінця дощу.",
          ru: "На осенней карте «Гай» раз в {minEvery}–{maxEvery} мин идёт дождь ({minDur}–{maxDur} с): карта темнеет, появляется {minPuddles}–{maxPuddles} луж. Лужа замедляет на {slow}%. Когда дождь закончился, лужи подсыхают ещё {dry} с. Дождь не совпадает со «Зорепадом»: зорепад ждёт конца дождя.",
          en: "On the autumn map “Grove” it rains every {minEvery}–{maxEvery} min ({minDur}–{maxDur} s): the map darkens and {minPuddles}–{maxPuddles} puddles appear. A puddle slows you by {slow}%. After the rain the puddles dry out for another {dry} s. Rain never overlaps Starfall: Starfall waits for the rain to end.",
        },
        params: {
          minEvery: min("rain.intervalMinMs"),
          maxEvery: min("rain.intervalMaxMs"),
          minDur: sec("rain.durationMinMs"),
          maxDur: sec("rain.durationMaxMs"),
          minPuddles: num("rain.puddlesMin"),
          maxPuddles: num("rain.puddlesMax"),
          slow: pct("rain.slowFraction"),
          dry: sec("rain.dryMs"),
        },
      },
      {
        id: "wind",
        icon: "wind",
        title: { ua: "Вітер", ru: "Ветер", en: "Wind" },
        text: {
          ua: "На картах «Літній луг», «Осінній гай» і «Зимовий мороз» раз на {minEvery}–{maxEvery} хв дме вітер ({minDur}–{maxDur} с). За 3 с з'являється попередження «Вітер!» зі стрілкою напрямку. Вітер зносить усіх (гравців, ботів) в один бік приблизно на {pct}% базової швидкості; великі клітини зносить трохи слабше. Не зносить усередині куща, гравців на паузі й новачків під стартовим щитом; біля краю карти упирається в межу. Їжа й бонуси не рухаються. На «Вулкані» вітру немає, і він не збігається із «Зорепадом».",
          ru: "На картах «Летний луг», «Осенняя роща» и «Зимний мороз» раз в {minEvery}–{maxEvery} мин дует ветер ({minDur}–{maxDur} с). За 3 с появляется предупреждение «Ветер!» со стрелкой направления. Ветер сносит всех (игроков, ботов) в одну сторону примерно на {pct}% базовой скорости; крупные клетки сносит чуть слабее. Не сносит внутри куста, игроков на паузе и новичков под стартовым щитом; у края карты упирается в границу. Еда и бонусы не двигаются. На «Вулкане» ветра нет, и он не совпадает со «Зорепадом».",
          en: "On the “Summer meadow”, “Autumn grove” and “Winter frost” maps a wind blows every {minEvery}–{maxEvery} min ({minDur}–{maxDur} s). A “Wind!” warning with a direction arrow shows 3 s ahead. The wind pushes everyone (players and bots) one way at about {pct}% of base speed; big cells are pushed a little less. It does not move cells inside a bush, paused players or newcomers under the start shield, and stops at the map edge. Food and bonuses stay put. There is no wind on the “Volcano”, and it never overlaps Starfall.",
        },
        params: {
          minEvery: min("wind.intervalMinMs"),
          maxEvery: min("wind.intervalMaxMs"),
          minDur: sec("wind.durationMinMs"),
          maxDur: sec("wind.durationMaxMs"),
          pct: num("wind.strengthPct"),
        },
      },
      {
        id: "maps",
        icon: "leaf",
        title: { ua: "Зміна карт", ru: "Смена карт", en: "Map rotation" },
        text: {
          ua: "Нова арена бере іншу карту, ніж попередня: «Літній луг», «Осінній гай», «Зимовий мороз», «Вулкан» або «Цукеркова країна». Арена, що йде довше {rotate} хв, нових гравців не приймає: вони потрапляють на нову карту, а тих, хто вже грає, ніхто не викидає.",
          ru: "Новая арена берёт другую карту, чем предыдущая: «Летний луг», «Осенняя роща», «Зимний мороз», «Вулкан» или «Конфетная страна». Арена, идущая дольше {rotate} мин, новых игроков не принимает: они попадают на новую карту, а тех, кто уже играет, никто не выкидывает.",
          en: "A new arena picks a different map than the previous one: “Summer meadow”, “Autumn grove”, “Winter frost”, “Volcano” or “Candy Land”. An arena running longer than {rotate} min stops taking new players: they join a new map, and nobody who is already playing gets kicked.",
        },
        params: { rotate: num("mapRotation.rotateMin") },
      },
      {
        id: "monsters",
        icon: "lava",
        title: { ua: "Лавові чудовиська", ru: "Лавовые чудовища", en: "Lava monsters" },
        text: {
          ua: "Лише на карті «Вулкан»: орда з {min}–{max} темних істот «Магма» з вогняними тріщинами нападає на найближчого гравця. Вони швидші на {pct}%, мають невелику масу ({massMin}–{massMax}), не вміють ділитися й не бояться лави. Їх можна з'їсти, якщо ти більший (звичайна маса, рубінів немає). Вбиті відроджуються в лаві через {respawn} с. Не чіпають новачків, гравців під щитом і на паузі. Коли гравців {humans} чи більше, їх не більше {cap}; при високому навантаженні сервер прибирає їх першими.",
          ru: "Только на карте «Вулкан»: орда из {min}–{max} тёмных существ «Магма» с огненными трещинами нападает на ближайшего игрока. Они быстрее на {pct}%, имеют небольшую массу ({massMin}–{massMax}), не умеют делиться и не боятся лавы. Их можно съесть, если ты больше (обычная масса, рубинов нет). Убитые возрождаются в лаве через {respawn} с. Не трогают новичков, игроков под щитом и на паузе. Когда игроков {humans} и больше, их не больше {cap}; при высокой нагрузке сервер убирает их первыми.",
          en: "Only on the “Volcano” map: a horde of {min}–{max} dark “Magma” creatures with fiery cracks hunts the nearest player. They are {pct}% faster, have small mass ({massMin}–{massMax}), can't split and don't fear lava. You can eat one if you're bigger (regular mass, no rubies). Killed ones respawn in the lava after {respawn} s. They leave newcomers, shielded and paused players alone. With {humans}+ players there are at most {cap}; under heavy load the server removes them first.",
        },
        params: {
          min: num("monsters.min"),
          max: num("monsters.max"),
          pct: num("monsters.speedPct"),
          massMin: num("monsters.massMin"),
          massMax: num("monsters.massMax"),
          respawn: sec("monsters.respawnMs"),
          humans: num("monsters.capFromHumans"),
          cap: num("monsters.capHumans6"),
        },
      },
      {
        id: "castles",
        icon: "trophy",
        title: { ua: "Режим «Замки»", ru: "Режим «Замки»", en: "“Castles” mode" },
        text: {
          ua: "Командний режим на окремій арені (лобі → «Режими»): Вівці проти Вовків, {size} на {size} (до {max} на {max}), матч до {minutes} хв. Спершу обираєш сторону (видно, скільки людей на кожній; сервер не дає зайняти сторону, де людей на 2+ більше), потім безкоштовний скін своєї сторони. Матч стартує через {wait} с після підключення гравців; вільні місця займають боти. У кожного замку {hp} HP і кристал. Підійди до ворожого сховища й постій {hold} с, щоб украсти камінь; з каменем ти повільніший на {carry}%, і тебе видно всім (на мінікарті теж). Доставка на свою базу: замку ворога −{damage} HP, команді +1 очко; {win} доставок руйнують замок і виграють матч, а за таймером перемагає команда з більшим уроном (рівно — нічия). Захисник, що торкнувся вора на території своєї команди, змушує його впустити камінь (він лежить і сам повертається через {ret} с), а вор відроджується в замку через {respawn} с. У воді повільніше на {water}%, мостами швидше; кущі ховають гравця, поки ворог не підійде близько. Камера ближча на {zoom}%, над кожним гравцем і ботом — нік кольору команди (свій золотий). Поїдання, поділ, кидок маси, платні й особливі скіни та артефакти в режимі вимкнені. Нагорода: кожен живий гравець переможної команди — {reward} рубінів (не більше {dailyLimit} перемог на добу; за ігри проти самих ботів — лише перші {botLimit}); ботам рубіни не йдуть, при нічиї їх нема.",
          ru: "Командный режим на отдельной арене (лобби → «Режимы»): Овцы против Волков, {size} на {size} (до {max} на {max}), матч до {minutes} мин. Сначала выбираешь сторону (видно, сколько людей на каждой; сервер не даёт занять сторону, где людей на 2+ больше), затем бесплатный скин своей стороны. Матч стартует через {wait} с после подключения игроков; свободные места занимают боты. У каждого замка {hp} HP и кристалл. Подойди к вражескому хранилищу и постой {hold} с, чтобы украсть камень; с камнем ты медленнее на {carry}%, и тебя видно всем (на миникарте тоже). Доставка на свою базу: замку врага −{damage} HP, команде +1 очко; {win} доставок разрушают замок и выигрывают матч, а по таймеру побеждает команда с большим уроном (поровну — ничья). Защитник, коснувшийся вора на территории своей команды, заставляет его уронить камень (он лежит и сам возвращается через {ret} с), а вор возрождается в замке через {respawn} с. В воде медленнее на {water}%, по мостам быстрее; кусты скрывают игрока, пока враг не подойдёт близко. Камера ближе на {zoom}%, над каждым игроком и ботом — ник цвета команды (свой золотой). Поедание, деление, бросок массы, платные и особые скины и артефакты в режиме отключены. Награда: каждый живой игрок победившей команды — {reward} рубинов (не больше {dailyLimit} побед в сутки; за игры против одних ботов — только первые {botLimit}); боты рубины не получают, при ничьей их нет.",
          en: "A team mode on a separate arena (lobby → “Modes”): Sheep versus Wolves, {size} vs {size} (up to {max} vs {max}), a match lasts up to {minutes} min. First pick a side (you see how many players each has; the server won't let you join a side that has 2+ more players), then a free skin of that side. The match starts {wait} s after players connect; bots fill empty slots. Each castle has {hp} HP and a crystal. Walk up to the enemy storage and hold for {hold} s to steal a stone; carrying it slows you by {carry}% and shows you to everyone (on the minimap too). Deliver it to your base: the enemy castle loses {damage} HP and your team scores 1; {win} deliveries destroy the castle and win the match, and on the timer the team that dealt more damage wins (equal is a draw). A defender touching a thief in their team's territory makes the thief drop the stone (it lies there and returns by itself after {ret} s) and the thief respawns in the castle after {respawn} s. Water slows you by {water}%, bridges are faster; bushes hide you until an enemy gets close. The camera is {zoom}% closer, and every player and bot has a team-coloured name above it (yours is gold). Eating, splitting, throwing mass, paid and special skins and artifacts are disabled. Reward: every live player of the winning team earns {reward} rubies (at most {dailyLimit} wins a day; against bots only — the first {botLimit}); bots get no rubies, and a draw pays nothing.",
        },
        params: {
          size: num("castles.teamSize"),
          max: num("castles.maxTeamSize"),
          minutes: min("castles.matchMs"),
          wait: sec("castles.countdownMs"),
          hp: num("castles.hp"),
          hold: sec("castles.stealHoldMs"),
          carry: num("castles.carrySlowPct"),
          damage: num("castles.damage"),
          win: num("castles.deliverToWin"),
          ret: sec("castles.lyingReturnMs"),
          respawn: sec("castles.respawnMs"),
          water: num("castles.waterSlowPct"),
          zoom: num("castles.zoomPct"),
          reward: num("castles.reward"),
          dailyLimit: num("castles.dailyWinLimit"),
          botLimit: num("castles.botOnlyRewardLimit"),
        },
      },
      {
        id: "snowfight",
        icon: "trophy",
        title: { ua: "Режим «Сніжки»", ru: "Режим «Снежки»", en: "“Snowballs” mode" },
        text: {
          ua: "Снігова битва {size} на {size} на окремій арені (лобі → «Режими»). Кидай сніжки у ворогів (кнопка «Кинути», на ПК — F або W): {hits} влучання вибивають вівцю — з кожним вона меншає, а потім відроджується у своєму замку. У кожної команди крижаний замок із {pieces} шматків; щоразу, коли вибито вівцю команди, замок руйнується на один шматок. Шматків нема — команда програла, за таймером перемагає та, де шматків більше. Боти теж кидають сніжки, вільні місця займають вони. На полі випадково зʼявляються бонуси: швидкі кидки, швидкість, потрійний сніжок, щит, лікування; ялинки закривають від сніжків.",
          ru: "Снежная битва {size} на {size} на отдельной арене (лобби → «Режимы»). Бросай снежки во врагов (кнопка «Бросить», на ПК — F или W): {hits} попадания выбивают овечку — с каждым она уменьшается, а потом возрождается в своём замке. У каждой команды ледяной замок из {pieces} кусочков; каждый раз, когда выбита овечка команды, замок разрушается на один кусочек. Кусочков нет — команда проиграла, по таймеру побеждает та, где кусочков больше. Боты тоже бросают снежки, свободные места занимают они. На поле случайно появляются бонусы: быстрые броски, скорость, тройной снежок, щит, лечение; ёлки закрывают от снежков.",
          en: "A snowball battle, {size} vs {size}, on a separate arena (lobby → “Modes”). Throw snowballs at enemies (the “Throw” button, F or W on PC): {hits} hits knock a sheep out — it shrinks with each hit, then respawns in its castle. Each team has an ice castle of {pieces} pieces; every time a sheep of the team is knocked out, the castle loses one piece. No pieces left — the team loses; on the timer the team with more pieces wins. Bots throw snowballs too and fill empty slots. Bonuses appear at random: rapid throws, speed, triple snowball, shield, heal; fir trees shield you from snowballs.",
        },
        params: { size: num("snowfight.teamSize"), hits: num("snowfight.hits"), pieces: num("snowfight.pieces") },
      },
      {
        id: "maze",
        icon: "trophy",
        title: { ua: "Режим «Лабіринт»", ru: "Режим «Лабиринт»", en: "“Maze” mode" },
        text: {
          ua: "Гонка на окремій арені (лобі → «Режими»): до {max} гравців, раунди йдуть підряд (раунд до {sec} с). Знайди вихід: пройди три факели по порядку й першим торкнись кристала. Збирай їжу в тупиках, щоб стати більшим, але повільнішим; більшого за себе можна зʼїсти, тебе теж. Зʼїдений відроджується на старті, а чекпоінти скидаються. Ривок (пробіл) прискорює на мить, перезарядка {dash} с. Бонуси й артефакти вимкнені, скіни будь-які. Переможець — {reward} рубінів (не більше {limit} перемог на добу в усіх гонках разом; потрібно щонайменше 2 живих гравці); боти рубінів не отримують.",
          ru: "Гонка на отдельной арене (лобби → «Режимы»): до {max} игроков, раунды идут подряд (раунд до {sec} с). Найди выход: пройди три факела по порядку и первым коснись кристалла. Собирай еду в тупиках, чтобы стать больше, но медленнее; тех, кто меньше, можно съесть, тебя тоже. Съеденный возрождается на старте, а чекпоинты сбрасываются. Рывок (пробел) на миг ускоряет, перезарядка {dash} с. Бонусы и артефакты отключены, скины любые. Победитель — {reward} рубинов (не больше {limit} побед в сутки во всех гонках вместе; нужно минимум 2 живых игрока); боты рубины не получают.",
          en: "A race on a separate arena (lobby → “Modes”): up to {max} players, rounds run back to back (up to {sec} s). Find the exit: pass three torches in order and be the first to touch the crystal. Collect food in dead ends to grow bigger but slower; smaller cells can be eaten, and so can you. An eaten cell respawns at the start and checkpoints reset. Dash (Space) gives a short burst, cooldown {dash} s. Bonuses and artifacts are disabled, any skin works. The winner earns {reward} rubies (at most {limit} wins a day across all race modes together; at least 2 live players are needed); bots get no rubies.",
        },
        params: { max: num("race.maxParticipants"), sec: sec("maze.maxDurationMs"), dash: sec("race.dash.cooldownMs"), reward: num("race.reward.rubies"), limit: num("race.reward.dailyWinLimit") },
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
          ua: "Друга карта режиму «Замки», яку обираєш у лобі «Замків» (поки матчу нема; якщо матч уже йде, ти грає на його карті). Острови висять у небі й з'єднані дощатими мостами; замки Овець (внизу) і Вовків (вгорі) стоять на крайніх островах. Клітина, що вийшла за край острова або моста й {fall} с висить над порожнечею, падає: камінь, що вона несла, лишається лежати на найближчому острові, а гравець відроджується у своєму замку (як спійманий злодій). Боти в порожнечу не потрапляють, а в паузах і під щитом тебе м'яко повертає на острів. Команди — до {max} на {max}, вільні місця займають боти, які вміють діяти хвилями: збираються на плацдармі, вирушають разом, обходять захисників і по-різному несуть камінь додому, а захисники розходяться по постах і не женуться всі за одним.",
          ru: "Вторая карта режима «Замки», которую выбираешь в лобби «Замков» (пока матча нет; если матч уже идёт, ты играешь на его карте). Острова висят в небе и соединены дощатыми мостами; замки Овец (внизу) и Волков (вверху) стоят на крайних островах. Клетка, вышедшая за край острова или моста и {fall} с висящая над пустотой, падает: камень, который она несла, остаётся лежать на ближайшем острове, а игрок возрождается в своём замке (как пойманный вор). Боты в пустоту не попадают, а в паузах и под щитом тебя мягко возвращает на остров. Команды — до {max} на {max}, свободные места занимают боты, которые действуют волнами: собираются на плацдарме, выступают вместе, обходят защитников и по-разному несут камень домой, а защитники расходятся по постам и не гонятся все за одним.",
          en: "The second “Castles” map, picked in the Castles lobby (while no match is running; if a match is on, you play its map). Islands hang in the sky and are linked by plank bridges; the Sheep castle (bottom) and the Wolf castle (top) stand on the end islands. A cell that leaves an island or bridge and hangs over the void for {fall} s falls: the stone it carried stays on the nearest island and the player respawns in their castle (like a caught thief). Bots never end up in the void, and during pauses and under a shield you are softly returned to the island. Teams are up to {max} vs {max}, empty slots are filled by bots that act in waves: they gather at a staging point, move out together, bypass defenders and take different routes home with the stone, while defenders spread over posts and do not all chase one thief.",
        },
        params: { fall: sec("castles.fallMs"), max: num("castles.maxTeamSize") },
      },
      {
        id: "swamp",
        icon: "leaf",
        title: { ua: "«Кристальні болота» (Замки)", ru: "«Кристальные болота» (Замки)", en: "“Crystal Swamps” (Castles)" },
        text: {
          ua: "Третя карта режиму «Замки», яку обираєш у лобі (поки матчу нема). Острови з кристалами й дощаті мости-проходи серед трясовини; до центру ведуть кілька шляхів, а мости між островами дозволяють обійти ворога. Поза островами й мостами — трясовина: клітина йде на {mud}% повільніше й тоне; якщо пробула в багнюці довше {sink} с, тоне остаточно: камінь, що вона несла, лишається на найближчій суші, а гравець відроджується у замку. Вийшла на твердь — занурення скидається. Боти в трясовину не заходять. Команди — до {max} на {max}, вільні місця займають боти.",
          ru: "Третья карта режима «Замки», которую выбираешь в лобби (пока матча нет). Острова с кристаллами и дощатые мосты-проходы среди трясины; к центру ведут несколько путей, а мосты между островами позволяют обойти врага. Вне островов и мостов — трясина: клетка идёт на {mud}% медленнее и тонет; если пробыла в грязи дольше {sink} с, тонет окончательно: камень, который она несла, остаётся на ближайшей суше, а игрок возрождается в замке. Вышла на твёрдое — погружение сбрасывается. Боты в трясину не заходят. Команды — до {max} на {max}, свободные места занимают боты.",
          en: "The third “Castles” map, picked in the lobby (while no match is running). Islands with crystals and plank bridges across a bog; several routes lead to the centre and the cross bridges let you bypass an enemy. Anything outside islands and bridges is bog: a cell moves {mud}% slower and sinks; if it stays in the mud longer than {sink} s it sinks for good: the stone it carried stays on the nearest dry ground and the player respawns in their castle. Reaching solid ground resets the sinking. Bots never enter the bog. Teams are up to {max} vs {max}, empty slots are filled by bots.",
        },
        params: { mud: num("castles.mudSlowPct"), sink: sec("castles.swampSinkMs"), max: num("castles.maxTeamSize") },
      },
      {
        id: "grass",
        icon: "leaf",
        title: { ua: "Трава", ru: "Трава", en: "Grass" },
        text: { ua: "Звичайна їжа: {mass} маси за пучок.", ru: "Обычная еда: {mass} массы за пучок.", en: "Regular food: {mass} mass per tuft." },
        params: { mass: num("foodMass") },
      },
      {
        id: "leaves",
        icon: "leaf",
        title: { ua: "Листочки (карта «Гай»)", ru: "Листочки (карта «Гай»)", en: "Leaves (“Grove” map)" },
        text: {
          ua: "На осінній карті їжа — червоні й бордові листочки, щоб не губилися на золотій землі. Цінність така сама: {mass} маси.",
          ru: "На осенней карте еда — красные и бордовые листочки, чтобы не терялись на золотой земле. Ценность та же: {mass} массы.",
          en: "On the autumn map food is red and burgundy leaves so it stands out against the golden ground. Same value: {mass} mass.",
        },
        params: { mass: num("foodMass") },
      },
      {
        id: "thrown",
        icon: "boost",
        title: { ua: "Кинута маса", ru: "Брошенная масса", en: "Thrown mass" },
        text: {
          ua: "Шматки, які гравці кидають кнопкою «Кинути»: підібрати можна, щоб повернути чи забрати масу.",
          ru: "Куски, которые игроки бросают кнопкой «Бросить»: их можно подобрать, чтобы вернуть или забрать массу.",
          en: "Chunks players toss with “Throw”: pick them up to get the mass back or take it from others.",
        },
      },
      {
        id: "star",
        icon: "star",
        title: { ua: "Зірка", ru: "Звезда", en: "Star" },
        text: { ua: "Падає під час «Зорепаду»: {mass} маси.", ru: "Падает во время «Зорепада»: {mass} массы.", en: "Falls during Starfall: {mass} mass." },
        params: { mass: num("zorepad.starMass") },
      },
    ],
  },
  {
    id: "emeralds",
    title: { ua: "Смарагди й завдання", ru: "Изумруды и задания", en: "Emeralds & quests" },
    entries: [
      {
        id: "emerald",
        icon: "emerald",
        title: { ua: "Смарагди", ru: "Изумруды", en: "Emeralds" },
        text: {
          ua: "Друга, дуже рідкісна валюта. Здобути її важко: вона видається лише сервером і лише за складні досягнення (див. нижче), передавати її іншим гравцям не можна. Накопичити можна не більше {cap}. Баланс — поруч із рубінами в лобі. На смарагди купуються артефакт «Щит» ({shield}) і «Легендарні» скіни ({legendary} кожен, коли їх відкриють у продажу).",
          ru: "Вторая, очень редкая валюта. Добыть её трудно: она выдаётся только сервером и только за сложные достижения (см. ниже), передавать её другим игрокам нельзя. Накопить можно не больше {cap}. Баланс — рядом с рубинами в лобби. За изумруды покупаются артефакт «Щит» ({shield}) и «Легендарные» скины ({legendary} каждый, когда их откроют в продажу).",
          en: "A second, very rare currency. It is hard to get: only the server hands it out, only for the hard achievements (see below), and it can't be given to other players. You can hold at most {cap}. Your balance sits next to rubies in the lobby. Emeralds buy the Shield artifact ({shield}) and Legendary skins ({legendary} each, once they go on sale).",
        },
        params: { cap: num("emeralds.cap"), shield: num("emeralds.shieldPrice"), legendary: num("emeralds.legendaryEmeraldPrice") },
      },
      {
        id: "quests",
        icon: "quest",
        title: { ua: "Щоденні завдання", ru: "Ежедневные задания", en: "Daily quests" },
        text: {
          ua: "Щодня — два легкі завдання за рубіни: перше дає {r1}, друге {r2}. Кнопка зі сувоєм поруч із «i»: там видно прогрес і таймер до нових завдань (опівночі за Києвом). Невзяте не копичиться. Прогрес рахується лише в живої овечки, що рухається, не на паузі й не в режимі «Замки». Нагороду забираєш кнопкою «Забрати». Рубіни за завдання не входять у добовий ліміт ігрових джерел.",
          ru: "Каждый день — два лёгких задания за рубины: первое даёт {r1}, второе {r2}. Кнопка со свитком рядом с «i»: там виден прогресс и таймер до новых заданий (в полночь по Киеву). Невзятое не копится. Прогресс считается только у живой овечки, которая движется, не на паузе и не в режиме «Замки». Награду забираешь кнопкой «Забрати». Рубины за задания не входят в суточный лимит игровых источников.",
          en: "Every day there are two easy quests rewarded with rubies: the first pays {r1}, the second {r2}. The scroll button next to “i” shows progress and the timer to new quests (Kyiv midnight). Unclaimed rewards don't pile up. Progress counts only for a living, moving sheep that isn't paused, and not in Castles. Press Claim to collect. Quest rubies are outside the daily limit on in-game sources.",
        },
        params: { r1: num("quests.simpleRubies.0"), r2: num("quests.simpleRubies.1") },
      },
      {
        id: "achievements",
        icon: "emerald",
        title: { ua: "Складні досягнення", ru: "Сложные достижения", en: "Hard achievements" },
        text: {
          ua: "Єдине джерело смарагдів — три складні досягнення (у вікні завдань, блок «Складні досягнення»; нагороду забираєш кнопкою «Забрати»). 1) Грай не менше {min} хв на добу {days} днів поспіль (доба за Києвом; рахується жива гра в русі, без паузи й AFK; пропущена доба обнуляє серію; після нагороди нове коло з нуля): {streakEm} смарагди. 2) Набери масу {mass} за одне життя (разово): {massEm} смарагди. 3) Купи самотужки за рубіни всі особливі скіни, що зараз у продажу (зняті з продажу не рахуються; видача й нагороди не рахуються; разово, новий особливий скін нагороду вдруге не дає): {spEm} смарагди. Серія й повторювані джерела дають не більше {dayCap} смарагдів на добу, разові досягнення в цей ліміт не входять.",
          ru: "Единственный источник изумрудов — три сложных достижения (в окне заданий, блок «Сложные достижения»; награду забираешь кнопкой «Забрати»). 1) Играй не меньше {min} мин в сутки {days} дней подряд (сутки по Киеву; считается живая игра в движении, без паузы и AFK; пропущенные сутки обнуляют серию; после награды новый круг с нуля): {streakEm} изумруда. 2) Набери массу {mass} за одну жизнь (разово): {massEm} изумруда. 3) Купи сам за рубины все особенные скины, которые сейчас в продаже (снятые с продажи не считаются; выдача и награды не считаются; разово, новый особенный скин награду повторно не даёт): {spEm} изумруда. Серия и повторяющиеся источники дают не больше {dayCap} изумрудов в сутки, разовые достижения в этот лимит не входят.",
          en: "The only source of emeralds is three hard achievements (in the quests window, the “Hard achievements” block; press Claim to collect). 1) Play at least {min} min a day {days} days in a row (Kyiv day; live play while moving counts, no pause or AFK; a missed day resets the streak; after the reward a new cycle starts from zero): {streakEm} emeralds. 2) Reach a mass of {mass} in one life (one-off): {massEm} emeralds. 3) Buy, yourself with rubies, every Special skin currently on sale (withdrawn skins don't count; admin grants and rewards don't count; one-off, a new Special skin doesn't pay again): {spEm} emeralds. The streak and repeatable sources give at most {dayCap} emeralds a day; one-off achievements are outside that limit.",
        },
        params: {
          min: num("achievements.streakMinutes"),
          days: num("achievements.streakDays"),
          streakEm: num("achievements.streakEmeralds"),
          mass: num("achievements.massTarget"),
          massEm: num("achievements.massEmeralds"),
          spEm: num("achievements.specialsEmeralds"),
          dayCap: num("quests.emeraldDailyCap"),
        },
      },
    ],
  },
  {
    id: "artifacts",
    title: { ua: "Артефакти", ru: "Артефакты", en: "Artifacts" },
    artifacts: true,
    intro: {
      text: {
        ua: "Надягаються поверх скіна, діє один. Купуються за {price} рубінів, а «Щит» — за {shield} смарагдів. Знайти їх можна в лобі: кнопка з іконкою артефакта поруч із «i».",
        ru: "Надеваются поверх скина, действует один. Покупаются за {price} рубинов, а «Щит» — за {shield} изумрудов. Найти их можно в лобби: кнопка с иконкой артефакта рядом с «i».",
        en: "Worn over a skin, one at a time. Cost {price} rubies each, except the Shield, which costs {shield} emeralds. Find them in the lobby: the artifact button next to “i”.",
      },
      params: { price: num("artifactPrice"), shield: num("emeralds.shieldPrice") },
    },
    entries: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
      id: `a${n}`,
      icon: `artifact:${n}` as const,
      title: { ua: "", ru: "", en: "" },
      text: { ua: "", ru: "", en: "" },
    })),
  },
  {
    id: "maps",
    title: { ua: "Карти й кущі", ru: "Карты и кусты", en: "Maps and bushes" },
    entries: [
      {
        id: "maps",
        icon: "leaf",
        title: { ua: "Карти", ru: "Карты", en: "Maps" },
        text: {
          ua: "Арена випадково отримує одну з карт з рівною ймовірністю: звичайний луг, «Гай» (золоте листя на бурій землі), «Мороз» (сніг, ялинки, ягоди горобини й шишки) або «Вулкан» (темна земля з жаром, обгорілі кущі й іскри замість трави). Усюди їжа має ту саму цінність, а вигляд карти однаковий в усіх гравців арени. Правила змінюють «Вулкан» (лава) і «Небо» (хмари над порожнечею, див. окрему картку).",
          ru: "Арена случайно получает одну из карт с равной вероятностью: обычный луг, «Роща» (золотая листва на бурой земле), «Мороз» (снег, ёлки, ягоды рябины и шишки) или «Вулкан» (тёмная земля с жаром, обгорелые кусты и искры вместо травы). Везде еда имеет ту же ценность, а вид карты одинаков у всех игроков арены. Правила меняют «Вулкан» (лава) и «Небо» (облака над пустотой, см. отдельную карточку).",
          en: "Each arena gets a random map with equal probability: the regular meadow, Grove (golden leaves on brown soil), Frost (snow, firs, rowan berries and cones) or Volcano (dark ground with embers, charred bushes and sparks instead of grass). Food is worth the same everywhere, and the map looks the same to everyone on the arena. Volcano (lava) and Sky (clouds over a void, see its own card) change the rules.",
        },
      },
      {
        id: "night",
        when: "night.enabled",
        icon: "bonus:lantern",
        title: { ua: "Карта «Ніч»", ru: "Карта «Ночь»", en: "“Night” map" },
        text: {
          ua: "Нічна карта доступна лише з {from}:00 до {to}:00 за Києвом і в цей час випадає частіше (вага ×{weight}); карта змінюється лише на новій арені. Скрізь темно: видно лише в радіусі світла навколо тебе (від {minR} до {maxR}, залежить від маси м'яко, коренем), інших гравців, ботів, їжу й бонуси поза ним сервер тобі не надсилає. «Зорепад» працює, зірки видно всім. «Вожак» має слабкий червоний ореол. Дощу й вітру тут немає. Їжа дає масу й «заряд світла» (до +{food}% радіуса, цвіти й колоски дають більше, ніж трава), що поступово згасає (шкала «Світло»). Рідкісні бонуси — «Ліхтарик» і «Пляшка зі світлячками».",
          ru: "Ночная карта доступна только с {from}:00 до {to}:00 по Киеву и в это время выпадает чаще (вес ×{weight}); карта меняется только на новой арене. Везде темно: видно только в радиусе света вокруг тебя (от {minR} до {maxR}, зависит от массы мягко, корнем), других игроков, ботов, еду и бонусы вне него сервер тебе не присылает. «Звездопад» работает, звёзды видны всем. У «Вожака» слабое красное свечение. Дождя и ветра здесь нет. Еда даёт массу и «заряд света» (до +{food}% радиуса, цветы и колоски дают больше, чем трава), который постепенно угасает (шкала «Свет»). Редкие бонусы — «Фонарик» и «Банка со светлячками».",
          en: "The night map is available only from {from}:00 to {to}:00 Kyiv time and appears more often then (weight ×{weight}); the map changes only on a new arena. It is dark everywhere: you only see inside the light radius around you ({minR} to {maxR}, depending softly on mass, by square root); other players, bots, food and bonuses outside it are not sent to you. Starfall works and its stars are visible to all. The Alpha has a faint red halo. No rain or wind here. Food gives mass and a “light charge” (up to +{food}% radius; flowers and ears give more than grass) that fades over time (the “Light” bar). Rare bonuses: the Flashlight and the Jar of fireflies.",
        },
        params: { from: num("night.fromHour"), to: num("night.toHour"), weight: num("night.weightMul"), minR: num("night.minR"), maxR: num("night.maxR"), food: num("night.foodBonusPct") },
      },
      {
        id: "sky",
        icon: "bonus:wings",
        title: { ua: "Карта «Небо»", ru: "Карта «Небо»", en: "“Sky” map" },
        text: {
          ua: "Небо з {clouds} пухнастими хмарами-платформами, що плавно пливуть над порожнечею (хмари не перетинаються й не залишають поле). Ходити можна лише по хмарах: якщо центр клітини довго над просвітом, вона падає й гине, а її маса нікому не дістається. Новачок на стартовому щиті й гравець на паузі не падають, їх м'яко повертає на хмару. Боти й «Вожак» ходять лише по хмарах. Їжа, кущі й бонуси ростуть лише на хмарах; «Зорепад» працює, вітру й дощу немає. Тут росте «Веселка»: цінна їжа з масою як кілька звичайних і зарядом прискорення на {boost} с (не більше {max} одночасно).",
          ru: "Небо с {clouds} пушистыми облаками-платформами, плавно плывущими над пустотой (облака не пересекаются и не покидают поле). Ходить можно только по облакам: если центр клетки долго над просветом, она падает и погибает, а её масса никому не достаётся. Новичок на стартовом щите и игрок на паузе не падают, их мягко возвращает на облако. Боты и «Вожак» ходят только по облакам. Еда, кусты и бонусы растут только на облаках; «Звездопад» работает, ветра и дождя нет. Здесь растёт «Радуга»: ценная еда с массой как несколько обычных и зарядом ускорения на {boost} с (не больше {max} одновременно).",
          en: "A sky with {clouds} fluffy cloud platforms drifting over the void (clouds never overlap or leave the field). You can walk only on clouds: if a cell's center stays over a gap too long, it falls and dies, and its mass goes to nobody. A newcomer on the start shield and a paused player don't fall; they are gently returned to a cloud. Bots and the Alpha walk only on clouds. Food, bushes and bonuses grow only on clouds; Starfall works, no wind or rain. The Rainbow grows here: valuable food worth the mass of several regular ones plus a {boost} s speed charge (at most {max} at a time).",
        },
        params: { clouds: num("sky.clouds"), boost: num("sky.rainbowBoostSec"), max: num("sky.rainbowMax") },
      },
      {
        id: "coliseum",
        icon: "trophy",
        title: { ua: "Карта «Арена»", ru: "Карта «Арена»", en: "“Colosseum” map" },
        text: {
          ua: "Круглий колізей зі стіною, трибунами й чотирма воротами. Усі гравці — овечки однієї команди: вони не їдять одна одну (маса при дотику не передається), ділити й кидати масу можна. Із воріт виходять хвилі вовків (вони сильнішають і множаться від хвилі до хвилі й залежно від числа гравців), між хвилями пауза {pause} с. Після {waves} хвиль з'являється тигр-бос. Тигра не з'їсти: збирай стріли з землі (до {carry}; їх також лишають вовки) і стріляй клавішею F або кнопкою «Стріла». Тигра повалено, коли він отримав усі влучання. Нагорода: {rubies} рубінів (до {limit} засчитаних перемог на добу) — лише тим, хто влучив у тигра щонайменше {hits} рази, не AFK і був на арені потрібний час (до {minPresence} с). Раунд без перемоги скидається без нагород через {timeout} хв. Кожні {per} засчитаних перемог — один випадковий скін із другого ряду «Легендарних» (якщо всі вже є — {fbRubies} рубінів). Вожака, «Зорепаду», вітру, дощу й першого місця тут нема. Стріла розколює вовка на {parts} рівні частини (маса ділиться порівну): осколки не полюють, тікають від овець, не їдять і за {frag} с розчиняються; легкий осколок вівця може з'їсти. Влучання по вовках і осколках у «{hits} влучання» для приза не рахуються.",
          ru: "Круглый колизей со стеной, трибунами и четырьмя воротами. Все игроки — овечки одной команды: они не едят друг друга (масса при касании не передаётся), делить и бросать массу можно. Из ворот выходят волны волков (они сильнее и многочисленнее от волны к волне и зависят от числа игроков), между волнами пауза {pause} с. После {waves} волн появляется тигр-босс. Тигра не съесть: собирай стрелы с земли (до {carry}; их также роняют волки) и стреляй клавишей F или кнопкой «Стріла». Тигр повержен, когда получил все попадания. Награда: {rubies} рубинов (до {limit} засчитанных побед в сутки) — только тем, кто попал в тигра минимум {hits} раза, не AFK и был на арене нужное время (до {minPresence} с). Раунд без победы сбрасывается без наград через {timeout} мин. Каждые {per} засчитанных побед — один случайный скин из второго ряда «Легендарных» (если все уже есть — {fbRubies} рубинов). Вожака, «Звездопада», ветра, дождя и первого места здесь нет. Стрела раскалывает волка на {parts} равные части (масса делится поровну): осколки не охотятся, убегают от овец, не едят и через {frag} с растворяются; лёгкий осколок овца может съесть. Попадания по волкам и осколкам в «{hits} попадания» для приза не считаются.",
          en: "A round colosseum with a wall, tribunes and four gates. All players are sheep on one team: they don't eat each other (no mass is transferred on touch); you can split and throw mass. Waves of wolves come out of the gates (stronger and more numerous each wave, and scaled by the number of players), with a {pause} s pause between waves. After {waves} waves the Tiger boss appears. The Tiger can't be eaten: pick up arrows from the ground (up to {carry}; wolves also drop them) and shoot with F or the Arrow button. The Tiger falls once it has taken all its hits. Reward: {rubies} rubies (up to {limit} counted wins a day), only for players who hit the Tiger at least {hits} times, are not AFK and spent the required time on the arena (up to {minPresence} s). A round without a win resets with no rewards after {timeout} min. Every {per} counted wins give one random skin from the second Legendary row (if you own them all: {fbRubies} rubies). No Alpha, Starfall, wind, rain or 1st-place reward here. An arrow splits a wolf into {parts} equal parts (the mass is shared equally): fragments don't hunt, run away from sheep, eat nothing and dissolve after {frag} s; a sheep can eat a light fragment. Hits on wolves and fragments don't count towards the {hits} hits for the prize.",
        },
        params: {
          pause: num("coliseum.wavePauseSec"),
          waves: num("coliseum.wavesBeforeTiger"),
          carry: num("coliseum.arrowMaxCarry"),
          rubies: num("coliseum.rubies"),
          limit: num("coliseum.dailyWinLimit"),
          hits: num("coliseum.arrowHitsRequired"),
          parts: num("coliseum.arrowSplitParts"),
          frag: num("coliseum.fragmentLifetimeSec"),
          minPresence: num("coliseum.minPresenceSec"),
          timeout: num("coliseum.roundTimeoutMin"),
          per: num("coliseum.winsPerSkin"),
          fbRubies: num("coliseum.fallbackRubies"),
        },
      },
      {
        id: "lava",
        icon: "lava",
        title: { ua: "Лава («Вулкан»)", ru: "Лава («Вулкан»)", en: "Lava (Volcano)" },
        text: {
          ua: "Посеред карти тече річка лави на всю ширину (близько {pct}% висоти), через неї є {bmin}–{bmax} мостів. Клітина, чий центр опинився в лаві поза мостом, згорає: її маса нікому не дістається, кожна частина гине окремо, а коли згоріла остання, ти програв. Новачка на стартовому щиті й гравця на паузі лава не вбиває, їх виштовхує на берег. «Привид» і бонус «Щит» від лави не рятують. Боти й Вожак лаву обходять мостами. Коли підпливаєш близько, навколо клітини мигає червоне кільце, а край екрана червоніє.",
          ru: "Посреди карты течёт река лавы на всю ширину (около {pct}% высоты), через неё есть {bmin}–{bmax} мостов. Клетка, чей центр оказался в лаве вне моста, сгорает: её масса никому не достаётся, каждая часть гибнет отдельно, а когда сгорела последняя, ты проиграл. Новичка на стартовом щите и игрока на паузе лава не убивает, их выталкивает на берег. «Привидение» и бонус «Щит» от лавы не спасают. Боты и Вожак лаву обходят по мостам. Когда подходишь близко, вокруг клетки мигает красное кольцо, а край экрана краснеет.",
          en: "A river of lava runs across the middle of the map (about {pct}% of its height) with {bmin}–{bmax} bridges. A cell whose center ends up in the lava off a bridge burns: its mass goes to nobody, each part dies separately, and when the last one burns you lose. A newcomer on the start shield and a paused player are not killed, they are pushed to the shore. The Ghost and the Shield bonus do not save you from lava. Bots and the Alpha use the bridges. When you get close, a red ring flashes around your cell and the screen edge turns red.",
        },
        params: { pct: pct("lava.riverFraction"), bmin: num("lava.bridgesMin"), bmax: num("lava.bridgesMax") },
      },
      {
        id: "treasure",
        icon: "leaf",
        title: { ua: "Острів скарбів", ru: "Остров сокровищ", en: "Treasure Island" },
        text: {
          ua: "Круглий острів: поза берегом вода, а посередині річка завширшки {rw}. Вода непрохідна: клітину виштовхує на берег. Переправа — двома мостами: міст витримує клітину масою до {max}; важча на нього не заходить («Міст не витримає»), а легші частини після поділу переходять вільно. Їжа, бонуси, пальми-укриття й зорі розкладені на обох берегах порівну (пальма працює як кущ: хто менший — ховається, більша клітина рветься). До {chests} скринь зі скарбом одночасно лежать по {life} с: маса зі скринь іде в рекорд і топ, але не в завдання «з'їсти їжу», рекорди дня й серію першого місця; рубінів і смарагдів за них нема.",
          ru: "Круглый остров: за берегом вода, а посередине река шириной {rw}. Вода непроходима: клетку выталкивает на берег. Переправа — двумя мостами: мост выдерживает клетку массой до {max}; более тяжёлая на него не заходит («Мост не выдержит»), а лёгкие части после деления переходят свободно. Еда, бонусы, пальмы-укрытия и звёзды разложены на обоих берегах поровну (пальма работает как куст: кто меньше — прячется, клетка больше рвётся). До {chests} сундуков с сокровищами лежат одновременно по {life} с: масса из сундуков идёт в рекорд и топ, но не в задания «съесть еду», рекорды дня и серию первого места; рубинов и изумрудов за них нет.",
          en: "A round island: water beyond the shore and a river {rw} wide in the middle. The water is impassable: a cell is pushed back to the shore. You cross by two bridges: a bridge holds a cell of up to {max} mass; a heavier one cannot step on it (“The bridge won't hold”), while lighter pieces after a split cross freely. Food, bonuses, palm-tree hideouts and stars are spread over both shores equally (a palm works like a bush: anything smaller hides, a bigger cell bursts). Up to {chests} treasure chests lie at once for {life} s each: their mass counts for your record and the top, but not for “eat food” quests, daily records or the 1st-place streak; no rubies or emeralds for them.",
        },
        params: { rw: num("treasure.riverWidth"), max: num("treasure.bridgeMaxMass"), chests: num("treasure.chestsMax"), life: num("treasure.chestLifetimeSec") },
      },
      {
        id: "bethlehem",
        icon: "leaf",
        title: { ua: "Засніжений Вифлеєм", ru: "Снежный Вифлеем", en: "Snowy Bethlehem" },
        text: {
          ua: "Різдвяна нічна карта: бачиш лише поблизу себе. Замість трави по карті розкидані «вогники» — збирай їх, щоб рости й світити яскравіше. Будиночки вздовж вуличок працюють як кущі: усе менше ховається, більша клітина розривається. У центрі — печера з яслями, над нею сяє Зірка. Навколо печери стоять {n} пастухів-охоронців: щойно підійдеш занадто близько до поста, пастух кинеться за тобою, але далеко від поста не піде. Пастуха можна з'їсти, якщо ти більший; нагород і місця в топі в нього нема.",
          ru: "Рождественская ночная карта: видно только рядом с собой. Вместо травы по карте разбросаны «огоньки» — собирай их, чтобы расти и светить ярче. Домики вдоль улочек работают как кусты: всё меньшее прячется, большая клетка разрывается. В центре — пещера с яслями, над ней сияет Звезда. Вокруг пещеры стоят {n} пастухов-охранников: стоит подойти слишком близко к посту, и пастух бросится за тобой, но далеко от поста не уйдёт. Пастуха можно съесть, если ты больше; наград и места в топе у него нет.",
          en: "A Christmas night map: you only see close around you. Instead of grass, little “lights” are scattered around: collect them to grow and glow brighter. Cottages along the streets work like bushes: anything smaller hides, a bigger cell bursts. In the centre is a cave with a manger and a Star shining above it. {n} shepherds guard the cave: come too close to a post and the shepherd chases you, but never strays far from it. A shepherd can be eaten if you are bigger; it has no rewards and no place in the top.",
        },
        params: { n: num("bethlehem.shepherds") },
      },
      {
        id: "snowvillage",
        icon: "leaf",
        title: { ua: "Засніжене село", ru: "Снежная деревня", en: "Snow Village" },
        text: {
          ua: "Усю карту засипано глибоким снігом. Будиночки працюють як кущі: усе менше ховається, більша клітина розривається. По карті лежить багато сніжків: торкнись, щоб підібрати (до {carry} у кишені), і кинь кнопкою «Сніжок» або клавішею F. Сніжок летить у найближчого ворога біля курсора, влучання забирає {damage}% маси цілі (мінімум {dmin}; більша вівця втрачає більше, не нижче мінімальної маси), кидальник маси не отримує. Будиночок зупиняє сніжок, щит і привид відбивають його; пауза між кидками — {cd} с.",
          ru: "Вся карта засыпана глубоким снегом. Домики работают как кусты: всё меньшее прячется, большая клетка разрывается. По карте лежит много снежков: коснись, чтобы подобрать (до {carry} в кармане), и брось кнопкой «Снежок» или клавишей F. Снежок летит в ближайшего врага у курсора, попадание отнимает {damage}% массы цели (минимум {dmin}; большая овечка теряет больше, не ниже минимальной массы), бросающий массу не получает. Домик останавливает снежок, щит и призрак отражают его; пауза между бросками — {cd} с.",
          en: "The whole map is buried in deep snow. Cottages work like bushes: anything smaller hides, a bigger cell bursts. Lots of snowballs lie around: touch one to pick it up (up to {carry} in your pocket) and throw it with the Snowball button or the F key. It flies at the nearest enemy near your cursor; a hit takes {damage}% of the target's mass (at least {dmin}; bigger sheep lose more, never below the minimum mass) and the thrower gains none. A cottage stops a snowball, Shield and Ghost deflect it; throws are {cd} s apart.",
        },
        params: { carry: num("snow.carry"), damage: num("snow.damagePct"), dmin: num("snow.damageMin"), cd: sec("snow.cooldownMs") },
      },
      {
        id: "candy",
        icon: "leaf",
        title: { ua: "Карамель і мармелад («Цукеркова країна»)", ru: "Карамель и мармелад («Конфетная страна»)", en: "Caramel and jelly (Candy Land)" },
        text: {
          ua: "На карті {pmin}–{pmax} карамельних калюж сповільнюють на {pslow}%, а {smin}–{smax} зон липкої карамелі — на {sslow}%. Вони нічого не вбивають і не міняються до кінця арени. Їжа, бонуси й відродження не потрапляють у липку карамель, боти її об'їжджають. Мармеладні зарості ({bmin}–{bmax}) працюють як кущі: хто менший — ховається, більша клітина рветься. Шоколадна річка (завширшки {rw}) зносить усіх уздовж берега зі швидкістю до {rs}% стартової; на печеньках-плотах течії нема — по них можна переправитися. Там, де русло впирається в край світу, загорожі нема: течія виносить за межу, і клітина, що її віднесло, гине. Вітру, дощу, лави й падінь тут нема.",
          ru: "На карте {pmin}–{pmax} карамельных луж замедляют на {pslow}%, а {smin}–{smax} зон липкой карамели — на {sslow}%. Они ничего не убивают и не меняются до конца арены. Еда, бонусы и возрождение не попадают в липкую карамель, боты её объезжают. Мармеладные заросли ({bmin}–{bmax}) работают как кусты: кто меньше — прячется, клетка больше рвётся. Шоколадная река (шириной {rw}) сносит всех вдоль берега со скоростью до {rs}% стартовой; на печеньках-плотах течения нет — по ним можно переправиться. Там, где русло упирается в край мира, ограды нет: течение выносит за границу, и унесённая клетка погибает. Раз в {rain} мин вместо «Звездопада» идёт конфетный дождь: за {warn} с на земле подсвечиваются места, куда упадут огромные конфеты, а удар разбрасывает овечек поблизости (никого не убивает). Ветра, дождя, лавы и падений здесь нет.",
          en: "The map has {pmin}–{pmax} caramel puddles that slow you by {pslow}% and {smin}–{smax} sticky caramel patches that slow you by {sslow}%. They kill nothing and stay put until the arena ends. Food, bonuses and respawns never land in sticky caramel, and bots steer around it. Jelly thickets ({bmin}–{bmax}) work like bushes: anything smaller hides inside, a bigger cell bursts. A chocolate river ({rw} wide) sweeps everyone along at up to {rs}% of start speed; floating cookies are free of the current, so you can cross on them. Where the riverbed meets the edge of the world there is no fence: the current carries cells out, and a swept-away cell dies. Every {rain} min a candy rain replaces the star fall: {warn} s ahead, the ground lights up where huge candies will land, and the impact scatters nearby sheep (it kills nothing). No wind, rain, lava or falls here.",
        },
        params: {
          rain: num("candy.rainEveryMin"),
          warn: num("candy.rainWarnSec"),
          rw: num("candy.riverWidth"),
          rs: num("candy.riverStrengthPct"),
          pmin: num("candy.puddlesMin"),
          pmax: num("candy.puddlesMax"),
          pslow: num("candy.puddleSlowPct"),
          smin: num("candy.stickyMin"),
          smax: num("candy.stickyMax"),
          sslow: num("candy.stickySlowPct"),
          bmin: num("candy.bushesMin"),
          bmax: num("candy.bushesMax"),
        },
      },
      {
        id: "fence",
        icon: "fence",
        title: { ua: "Загорожа", ru: "Ограда", en: "Fence" },
        text: {
          ua: "Арена обнесена загоном у стилі карти: дерево, сніг, сухе дерево, пряник із глазур'ю. Це край світу: далі йти не можна. На мінікарті межа показана тонкою рамкою.",
          ru: "Арена обнесена загоном в стиле карты: дерево, снег, сухое дерево, пряник с глазурью. Это край мира: дальше идти нельзя. На миникарте граница показана тонкой рамкой.",
          en: "The arena is enclosed by a pen in the map's style: wood, snow, dry wood, gingerbread with icing. It is the edge of the world; you can't go past it. The minimap shows the border as a thin frame.",
        },
      },
      {
        id: "bushes",
        icon: "shield",
        title: { ua: "Кущі", ru: "Кусты", en: "Bushes" },
        text: {
          ua: "Хто менший за кущ — ховається всередині й у безпеці. Клітина більша за кущ (від маси {pop}) рветься на частини, торкнувшись його. Так само й Вожак.",
          ru: "Кто меньше куста — прячется внутри и в безопасности. Клетка больше куста (от массы {pop}) рвётся на части, коснувшись его. Так же и Вожак.",
          en: "Anything smaller than a bush can hide inside and stay safe. A cell bigger than the bush (from {pop} mass) bursts into pieces when it touches it. The Alpha too.",
        },
        params: { pop: num("thornPopMass") },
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
          en: "After joining or respawning you can't be eaten for {sec} s. Bots and the Alpha leave newcomers alone for the first {grace} s.",
        },
        params: { sec: sec("spawnShieldMs"), grace: sec("botGraceMs") },
      },
      {
        id: "boost",
        icon: "boost",
        title: { ua: "Розгін", ru: "Разгон", en: "Speed boost" },
        text: {
          ua: "Перші {sec} с швидкість до +{pct}% (поступово слабшає), поки маса менша за {mass}.",
          ru: "Первые {sec} с скорость до +{pct}% (постепенно слабеет), пока масса меньше {mass}.",
          en: "For the first {sec} s you're up to {pct}% faster (fading out) while your mass is below {mass}.",
        },
        params: { sec: sec("spawnBoost.durationMs"), pct: pct("spawnBoost.speedBonus"), mass: num("spawnBoost.massLimit") },
      },
      {
        id: "resume",
        icon: "names",
        title: { ua: "«Овечка чекає»", ru: "«Овечка ждёт»", en: "“Sheep is waiting”" },
        text: {
          ua: "Якщо зв'язок обірвався, овечка {sec} с стоїть на паузі й її не можна з'їсти. Повернись, і ще {shield} с буде щит.",
          ru: "Если связь оборвалась, овечка {sec} с стоит на паузе и её нельзя съесть. Вернись, и ещё {shield} с будет щит.",
          en: "If you get disconnected, your sheep waits paused for {sec} s and can't be eaten. Come back and you get a {shield} s shield.",
        },
        params: { sec: sec("resumePauseMs"), shield: sec("resumeShieldMs") },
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

function format(value: number, as: ParamFormat | undefined): string {
  const round = (n: number) => String(Math.round(n * 100) / 100);
  switch (as) {
    case "sec":
      return round(value / 1000);
    case "pct":
      return String(Math.round(value * 100));
    case "pct1":
      return String(Math.round(value * 1000) / 10);
    case "min":
      return round(value / 60_000);
    case "x":
      return round(value);
    default:
      return round(value);
  }
}

/** Числа для описаний артефактов (flock.artifacts.items.N.desc): из config.game, пока профиль не загружен - «…». */
export function artifactDescParams(game: Record<string, unknown> | undefined): Record<string, string> {
  const get = (path: string, as?: ParamFormat) => {
    const v = configValue(game, path);
    return v === undefined ? "…" : format(v, as);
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
  };
}

/** Запись скрыта, если её `when` в config.game явно false (выключено в конфиге). */
export function isInfoEntryVisible(e: Pick<InfoEntry, "when">, game: Record<string, unknown> | undefined): boolean {
  if (!e.when) return true;
  let cur: unknown = game;
  for (const key of e.when.split(".")) {
    if (cur === null || typeof cur !== "object") return true;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur !== false;
}

/** Подставляет числа в текст; если клиенту число не прислали (ещё грузится профиль) - «…». */
export function fillInfoText(text: string, params: Record<string, InfoParam> | undefined, game: Record<string, unknown> | undefined): string {
  return text.replace(/\{(\w+)\}/g, (_m, name: string) => {
    const spec = params?.[name];
    if (!spec) return "…";
    const v = configValue(game, spec.path);
    return v === undefined ? "…" : format(v, spec.as);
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
    hint: { ua: "Дощ, вітер, режими", ru: "Дождь, ветер, режимы", en: "Rain, wind, modes" },
  },
  food: {
    icon: "leaf",
    hint: { ua: "Трава, листя, зорі", ru: "Трава, листья, звёзды", en: "Grass, leaves, stars" },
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
    hint: { ua: "Усі карти арени та кущі", ru: "Все карты арены и кусты", en: "All arena maps and bushes" },
  },
  newbies: {
    icon: "eye",
    hint: { ua: "Поради для першої гри", ru: "Советы для первой игры", en: "Tips for your first game" },
  },
};
