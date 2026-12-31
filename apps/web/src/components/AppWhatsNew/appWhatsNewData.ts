/**
 * Новшества приложения (не игр). Для нового обновления достаточно ДОПИСАТЬ запись в конец `APP_WHATS_NEW`
 * (version - целое, больше предыдущей). Иконка `icon` - ключ из UPDATE_ICONS (components/AppUpdates/UpdateIcon.tsx), по смыслу строки; нужной нет - нарисовать новую там же. Тексты - минимально: «Добавлены звонки», «Добавлена новая карта» (одна короткая строка на язык, без подробностей). Только то, что изменилось по виду и что добавилось; админку, исправления ошибок и внутреннее не пишем.
 */
import type { UpdateIconName } from "@/components/AppUpdates/UpdateIcon";

export type AppWhatsNewLang = "ua" | "ru" | "en";

/** Одна строка обновления: тексты на трёх языках и ключ иконки из UPDATE_ICONS (необязателен: без него показывается DEFAULT_ICON). */
export type AppWhatsNewItem = Record<AppWhatsNewLang, string> & { icon?: UpdateIconName };

export const DEFAULT_ICON: UpdateIconName = "sparkle";

export interface AppWhatsNewEntry {
  version: number;
  /** YYYY-MM-DD, только для справки. */
  date: string;
  items: AppWhatsNewItem[];
}

export const APP_WHATS_NEW: AppWhatsNewEntry[] = [
  {
    version: 1,
    date: "2026-10-22",
    items: [{ icon: "bubbles", ua: "Стилі повідомлень", ru: "Стили сообщений", en: "Message styles" }],
  },
  {
    version: 2,
    date: "2026-11-18",
    items: [{ icon: "globe", ua: "Новий сайт і домен", ru: "Новый сайт и домен", en: "New site and domain" }],
  },
  {
    version: 3,
    date: "2026-11-19",
    items: [
      { icon: "palette", ua: "Новий дизайн", ru: "Новый дизайн", en: "New design" },
      { icon: "forest", ua: "Фон «Зелений ліс» за замовчуванням", ru: "Фон «Зелёный лес» по умолчанию", en: "“Green forest” default background" },
      { icon: "sun", ua: "Світла тема для фонів", ru: "Светлая тема для фонов", en: "Light theme for backgrounds" },
      { icon: "sparkle", ua: "Нова заставка", ru: "Новая заставка", en: "New splash screen" },
    ],
  },
  {
    version: 5,
    date: "2026-11-21",
    items: [
      { icon: "pin", ua: "Закріплені повідомлення", ru: "Закреплённые сообщения", en: "Pinned messages" },
      { icon: "smile", ua: "Нові реакції", ru: "Новые реакции", en: "New reactions" },
      { icon: "ticks", ua: "Галочки прочитання у списку чатів", ru: "Галочки прочтения в списке чатов", en: "Read ticks in the chat list" },
      { icon: "sticker", ua: "Стікери без бульбашки", ru: "Стикеры без пузыря", en: "Stickers without a bubble" },
      { icon: "medal", ua: "Срібний роздільник «Нещодавні»", ru: "Серебряный разделитель «Недавние»", en: "Silver “Recent” divider" },
    ],
  },
  {
    version: 6,
    date: "2026-11-21",
    items: [
      { icon: "candy", ua: "Додано нову карту «Цукеркова країна»", ru: "Добавлена новая карта «Конфетная страна»", en: "Added the new “Candy Land” map" },
      { icon: "wave", ua: "Шоколадна ріка і печеньки", ru: "Шоколадная река и печеньки", en: "Chocolate river and cookies" },
      { icon: "rain", ua: "Цукерковий дощ", ru: "Конфетный дождь", en: "Candy rain" },
      { icon: "target", ua: "Вожака виділено на мінікарті", ru: "Вожак выделен на миникарте", en: "Boss is highlighted on the minimap" },
    ],
  },
  {
    version: 7,
    date: "2026-11-21",
    items: [
      { icon: "phone", ua: "Додано дзвінки", ru: "Добавлены звонки", en: "Added calls" },
      { icon: "bell", ua: "Мелодії та push про дзвінки", ru: "Мелодии и push о звонках", en: "Ringtones and call push" },
      { icon: "missed", ua: "Пропущені дзвінки в чаті", ru: "Пропущенные звонки в чате", en: "Missed calls in chat" },
      { icon: "gear", ua: "Налаштування дзвінків у профілі", ru: "Настройки звонков в профиле", en: "Call settings in Profile" },
      { icon: "list", ua: "Список оновлень", ru: "Список обновлений", en: "Updates list" },
    ],
  },
  {
    version: 8,
    date: "2026-11-21",
    items: [{ icon: "gift", ua: "Бонуси в Отарі більші", ru: "Бонусы в Отаре крупнее", en: "Bigger bonuses in Flock" }],
  },
  {
    version: 9,
    date: "2026-11-22",
    items: [{ icon: "island", ua: "Додано нову карту «Острів скарбів»", ru: "Добавлена новая карта «Остров сокровищ»", en: "Added the new “Treasure Island” map" }],
  },
  {
    version: 10,
    date: "2026-11-22",
    items: [{ icon: "cloud", ua: "«Замки»: нова карта «Небесні тераси», 8 на 8", ru: "«Замки»: новая карта «Небесные террасы», 8 на 8", en: "“Castles”: new map “Sky Terraces”, 8 vs 8" }],
  },
  {
    version: 11,
    date: "2026-11-22",
    items: [{ icon: "linkplay", ua: "Звук із посилань YouTube в чаті", ru: "Звук из ссылок YouTube в чате", en: "Audio from YouTube links in chat" }],
  },
  {
    version: 12,
    date: "2026-11-28",
    items: [
      { icon: "radio", ua: "Додано Christ Radio", ru: "Добавлено Christ Radio", en: "Added Christ Radio" },
      { icon: "headphones", ua: "Вкладка «Музика» і плеєр", ru: "Вкладка «Музыка» и плеер", en: "Music tab and player" },
      { icon: "music", ua: "Музика на картах Отари", ru: "Музыка на картах Отары", en: "Music on Flock maps" },
    ],
  },
  {
    version: 13,
    date: "2026-11-29",
    items: [
      { icon: "playlist", ua: "Імпорт плейлістів із YouTube", ru: "Импорт плейлистов из YouTube", en: "Import YouTube playlists" },
      { icon: "videonote", ua: "Круглі відео-овечки в чаті", ru: "Круглые видео-овечки в чате", en: "Round video sheep in chat" },
    ],
  },
  {
    version: 14,
    date: "2026-11-29",
    items: [{ icon: "crystal", ua: "Нова карта «Кришталеві болота» в «Замках»", ru: "Новая карта «Кристальные болота» в «Замках»", en: "New “Crystal Swamps” map in “Castles”" }],
  },
  {
    version: 15,
    date: "2026-11-30",
    items: [{ icon: "snow", ua: "Нова карта «Засніжене село»", ru: "Новая карта «Снежная деревня»", en: "New “Snow Village” map" }],
  },
  {
    version: 16,
    date: "2026-11-30",
    items: [
      { icon: "snow", ua: "Сніг по всьому застосунку", ru: "Снег по всему приложению", en: "Snow across the app" },
      { icon: "house", ua: "Фон «Хатинка під снігом» за замовчуванням", ru: "Фон «Хижина под снегом» по умолчанию", en: "“Snowy cabin” default background" },
      { icon: "sun", ua: "Регулювання яскравості фону", ru: "Регулировка яркости фона", en: "Background brightness" },
      { icon: "candy", ua: "Нові види повідомлень: «Цукерка» і «Гірлянда»", ru: "Новые виды сообщений: «Конфета» и «Гирлянда»", en: "New message styles: Candy cane and Garland" },
      { icon: "bubbles", ua: "Новорічне оформлення чатів і входу", ru: "Новогоднее оформление чатов и входа", en: "New Year look for chats and sign-in" },
      { icon: "radio", ua: "Christ Radio на головному екрані", ru: "Christ Radio на главном экране", en: "Christ Radio on the home screen" },
      { icon: "bell", ua: "Підключення сповіщень при вході", ru: "Подключение уведомлений при входе", en: "Notifications prompt on sign-in" },
      { icon: "phone", ua: "Дзвінки прибрано", ru: "Звонки убраны", en: "Calls removed" },
    ],
  },
  {
    version: 17,
    date: "2026-12-01",
    items: [{ icon: "palette", ua: "Фони за смарагди", ru: "Фоны за смарагды", en: "Backgrounds for emeralds" }],
  },
  {
    version: 18,
    date: "2026-12-05",
    items: [
      { icon: "sparkle", ua: "Нова Біблія: зручніше читати", ru: "Новая Библия: удобнее читать", en: "New Bible: easier reading" },
      { icon: "list", ua: "Вибір перекладу", ru: "Выбор перевода", en: "Translation picker" },
      { icon: "pin", ua: "Закладки та нотатки до віршів", ru: "Закладки и заметки к стихам", en: "Verse bookmarks and notes" },
      { icon: "palette", ua: "Виділення віршів кольором", ru: "Выделение стихов цветом", en: "Verse highlights" },
      { icon: "bubbles", ua: "Тлумачення Лопухіна до кожного вірша", ru: "Толкования Лопухина к каждому стиху", en: "Lopukhin commentary for each verse" },
      { icon: "gift", ua: "Біблія на головному екрані, святкові вівці", ru: "Библия на главном экране, праздничные овечки", en: "Bible on the home screen, festive sheep" },
    ],
  },
  {
    version: 19,
    date: "2026-12-05",
    items: [
      { icon: "gift", ua: "Нові бонуси в Отарі: Серце, Подарунок, Льодяник", ru: "Новые бонусы в Отаре: Сердце, Подарок, Леденец", en: "New Flock bonuses: Heart, Gift, Lollipop" },
      { icon: "snow", ua: "Сніжки б'ють залежно від маси", ru: "Снежки бьют в зависимости от массы", en: "Snowballs hit by mass share" },
      { icon: "bubbles", ua: "Овечку не з'їдять, поки вона пише в чат Отари", ru: "Овечку не съедят, пока она пишет в чат Отары", en: "Sheep can't be eaten while typing in Flock chat" },
      { icon: "palette", ua: "Нові кольорові іконки", ru: "Новые цветные иконки", en: "New colourful icons" },
    ],
  },  {
    version: 20,
    date: "2026-12-06",
    items: [
      { icon: "smile", ua: "Друзі", ru: "Друзья", en: "Friends" },
      { icon: "target", ua: "Друг на карті Отари і стрілка «Я тут»", ru: "Друг на карте Отары и стрелка «Я тут»", en: "Friend on the Flock map and an “I'm here” arrow" },
    ],
  },  {
    version: 21,
    date: "2026-12-07",
    items: [
      { icon: "bell", ua: "Мережа й статус видно лише друзям", ru: "Сеть и статус видны только друзьям", en: "Online and status visible to friends only" },
      { icon: "smile", ua: "Овечки-лайки в чаті", ru: "Овечки-лайки в чате", en: "Like sheep in chat" },
    ],
  },
  {
    version: 22,
    date: "2026-12-07",
    items: [
      { icon: "target", ua: "Вікторина з другом на швидкість і складні запитання", ru: "Викторина с другом на скорость и сложные вопросы", en: "Quiz race with a friend and hard questions" },
    ],
  },
  {
    version: 23,
    date: "2026-12-08",
    items: [
      { icon: "target", ua: "Дудл: одна карта з другом, пружини, рубіни, рівні", ru: "Дудл: одна карта с другом, пружины, рубины, уровни", en: "Doodle: shared map with a friend, springs, rubies, levels" },
      { icon: "sparkle", ua: "Нова гра Сніжки в Отарі", ru: "Новая игра Снежки в Отаре", en: "New Snowballs mode in Flock" },
    ],
  },
  {
    version: 24,
    date: "2026-12-10",
    items: [{ icon: "target", ua: "У вікторині нова гра «Знайди пару»", ru: "В викторине новая игра «Найди пару»", en: "New “Match the pair” game in the quiz" }],
  },
  {
    version: 25,
    date: "2026-12-12",
    items: [
      { icon: "snow", ua: "Нові зимові артефакти в Отарі", ru: "Новые зимние артефакты в Отаре", en: "New winter artifacts in Flock" },
      { icon: "gift", ua: "Бонуси для святкових скінів", ru: "Бонусы для праздничных скинов", en: "Perks for festive skins" },
      { icon: "music", ua: "Різдвяна музика на зимових картах", ru: "Рождественская музыка на зимних картах", en: "Christmas music on winter maps" },
    ],
  },
  {
    version: 26,
    date: "2026-12-13",
    items: [
      { icon: "sticker", ua: "Свій пак стікерів", ru: "Свой пак стикеров", en: "Your own sticker pack" },
      { icon: "bubbles", ua: "Нові новорічні стилі повідомлень", ru: "Новые новогодние стили сообщений", en: "New New Year message styles" },
      { icon: "smile", ua: "Емодзі без фону і більші", ru: "Эмодзи без фона и крупнее", en: "Bigger emoji without a bubble" },
    ],
  },
  {
    version: 27,
    date: "2026-12-15",
    items: [
      { icon: "castle", ua: "Нова гра «Королівство отари»", ru: "Новая игра «Королевство отары»", en: "New game: Sheep Kingdom" },
      { icon: "island", ua: "Магазин у Королівстві", ru: "Магазин в Королевстве", en: "Kingdom shop" },
      { icon: "sparkle", ua: "Вкладка «Ігри» в меню", ru: "Вкладка «Игры» в меню", en: "Games tab in the menu" },
      { icon: "palette", ua: "Новий вигляд нижнього меню", ru: "Новый вид нижнего меню", en: "New bottom menu look" },
    ],
  },
  {
    version: 28,
    date: "2026-12-21",
    items: [
      { icon: "castle", ua: "Королівство: новий город і ділянки", ru: "Королевство: новый огород и участки", en: "Kingdom: new garden and plots" },
      { icon: "ticks", ua: "Час проходження в Королівстві", ru: "Время прохождения в Королевстве", en: "Kingdom playtime" },
      { icon: "gear", ua: "Режим тестувальника", ru: "Режим тестировщика", en: "Tester mode" },
    ],
  },
  {
    version: 29,
    date: "2026-12-28",
    items: [
      { icon: "house", ua: "Нові фони: «Нічна хатинка» та «Місячне озеро»", ru: "Новые фоны: «Ночная хижина» и «Лунное озеро»", en: "New backgrounds: Night Cabin and Moonlit Lake" },
      { icon: "sparkle", ua: "Матове скло в профілі", ru: "Матовое стекло в профиле", en: "Frosted glass in Profile" },
      { icon: "list", ua: "Налаштування згортаються", ru: "Настройки сворачиваются", en: "Collapsible settings" },
      { icon: "ticks", ua: "Вкладка «Вивчення» в Біблії", ru: "Вкладка «Изучение» в Библии", en: "Study tab in the Bible" },
      { icon: "linkplay", ua: "Біблійні ігри прямо в Біблії", ru: "Библейские игры прямо в Библии", en: "Bible games inside the Bible" },
      { icon: "target", ua: "Нові питання вікторини", ru: "Новые вопросы викторины", en: "New quiz questions" },
      { icon: "palette", ua: "Оновлене лобі Отари", ru: "Обновлённое лобби Отары", en: "Redesigned Flock lobby" },
      { icon: "medal", ua: "Нові завдання дня", ru: "Новые задания дня", en: "New daily quests" },
      { icon: "crystal", ua: "Магазин (скоро)", ru: "Магазин (скоро)", en: "Shop (coming soon)" },
      { icon: "castle", ua: "Нове «Як грати» в Королівстві", ru: "Новое «Как играть» в Королевстве", en: "New Kingdom how-to-play" },
    ],
  },
  {
    version: 30,
    date: "2026-12-29",
    items: [
      { icon: "linkplay", ua: "Біблія: «Відкрий Писання»", ru: "Библия: «Открой Писание»", en: "Bible: “Open Scripture”" },
      { icon: "smile", ua: "Біблія: «Біблійні особистості»", ru: "Библия: «Библейские личности»", en: "Bible: “Bible people”" },
      { icon: "castle", ua: "Королівство: уроки «Перші кроки»", ru: "Королевство: уроки «Первые шаги»", en: "Kingdom: “First steps” lessons" },
      { icon: "bubbles", ua: "Нова картка запрошення в Королівство", ru: "Новая карточка приглашения в Королевство", en: "New Kingdom invite card" },
      { icon: "sparkle", ua: "Новий профіль", ru: "Новый профиль", en: "New profile" },
    ],
  },
  {
    version: 31,
    date: "2026-12-31",
    items: [
      { icon: "list", ua: "Канали з публікаціями, коментарями та опитуваннями", ru: "Каналы с публикациями, комментариями и опросами", en: "Channels with posts, comments and polls" },
      { icon: "music", ua: "Пісні з акордами в каналах", ru: "Песни с аккордами в каналах", en: "Songs with chords in channels" },
      { icon: "headphones", ua: "Режим музиканта і вкладка «Пісні»", ru: "Режим музыканта и вкладка «Песни»", en: "Musician mode and a Songs tab" },
      { icon: "linkplay", ua: "Пересилання каналів і публікацій у чати", ru: "Пересылка каналов и публикаций в чаты", en: "Share channels and posts to chats" },
      { icon: "bubbles", ua: "Вкладки чатів і «Часті»", ru: "Вкладки чатов и «Частые»", en: "Chat tabs and “Frequent”" },
      { icon: "sticker", ua: "Фото з підписами та альбоми", ru: "Фото с подписями и альбомы", en: "Photo captions and albums" },
      { icon: "gear", ua: "Приховування чатів", ru: "Скрытие чатов", en: "Hide chats" },
      { icon: "smile", ua: "Овечка реакцій у шапці чату", ru: "Овечка реакций в шапке чата", en: "Reaction sheep in the chat header" },
      { icon: "playlist", ua: "Плеєр згортається в овечку", ru: "Плеер сворачивается в овечку", en: "Player folds into a sheep" },
      { icon: "sparkle", ua: "Нове знайомство із застосунком", ru: "Новое знакомство с приложением", en: "New app introduction" },
      { icon: "globe", ua: "Гарні картки посилань", ru: "Красивые карточки ссылок", en: "Nicer link cards" },
      { icon: "crystal", ua: "VIP: живі ефекти фону й каналу", ru: "VIP: живые эффекты фона и канала", en: "VIP: live background and channel effects" },
      { icon: "castle", ua: "Королівство: швидша овечка і звуки погоди", ru: "Королевство: овечка быстрее и звуки погоды", en: "Kingdom: faster sheep and weather sounds" },
    ],
  },
  {
    version: 32,
    date: "2026-12-31",
    items: [{ icon: "snow", ua: "Зима в Королівстві", ru: "Зима в Королевстве", en: "Winter in the Kingdom" }],
  },
];

/** С этой даты идёт «новый сайт»: при первом запуске один раз показываем все записи с неё (INTRO_VERSION и новее окно не открывает). */
export const MIGRATION_DATE = "2026-11-18";
/** Последняя версия, вошедшая в стартовое окно: при первом входе пользователь один раз видит всё, что новее его просмотренного. Записи больше этой версии видны только в списке обновлений, окно из-за них не всплывает (поднять число - показать окно снова). */
export const INTRO_VERSION = 13;

export const APP_WHATS_NEW_TEXT: Record<AppWhatsNewLang, { title: string; ok: string; introTitle: string; listTitle: string; open: string; close: string }> = {
  ua: { title: "Що нового", ok: "Зрозуміло", introTitle: "Що змінилося на новому сайті", listTitle: "Оновлення", open: "Оновлення", close: "Закрити" },
  ru: { title: "Что нового", ok: "Понятно", introTitle: "Что изменилось на новом сайте", listTitle: "Обновления", open: "Обновления", close: "Закрыть" },
  en: { title: "What's new", ok: "Got it", introTitle: "What changed on the new site", listTitle: "Updates", open: "Updates", close: "Close" },
};

export const latestAppVersion = (entries: AppWhatsNewEntry[] = APP_WHATS_NEW) =>
  entries.reduce((m, e) => Math.max(m, e.version), 0);
