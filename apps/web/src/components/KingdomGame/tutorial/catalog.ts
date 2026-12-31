import type { Category, Facts, Mentor, Step, Target, Text, Tutorial } from "./types";

const L = (ru: string, ua: string, en: string): Text => ({ ru, ua, en });
const keyed = (step: Step, keysText: Text): Step => ({ ...step, keysText });
/** Свои реплики шага для отдельных способов управления. */
const per = (step: Step, texts: Pick<Step, "keysText" | "touchText" | "padText">): Step => ({ ...step, ...texts });
const info = (text: Text, target?: Target): Step => ({ text, target });
const act = (text: Text, done: (f: Facts, base: Facts) => boolean, target?: Target, extra?: Partial<Step>): Step => ({ text, done, target, ...extra });
const T = (id: string, category: Category, mentor: Mentor, title: Text, unlock: (f: Facts) => boolean, ...steps: Step[]): Tutorial => ({ id, category, mentor, title, unlock, steps });

const ui = (key: string, site?: number): Target => ({ kind: "ui", key, site });
const node = (code: string): Target => ({ kind: "node", node: code === "s" ? "rock" : "tree" });
/** К стройке, а пока на неё не хватает и в рюкзаке есть место - к нужному ресурсу. */
const toBuild = (id: number) => (f: Facts): Target => (f.lacks[id]?.length && f.carried < f.cap ? node(f.lacks[id][0]) : site(id));
const site = (id: number): Target => ({ kind: "site", site: id });
const has = (f: Facts, id: number) => f.built.has(id);
const bag = (f: Facts, c: string) => f.bag[c] ?? 0;
/** Добыто с начала шага. Считается по добытому, а не по рюкзаку: ресурс может сразу уйти в стройку рядом. */
const gathered = (f: Facts, b: Facts, k: string) => (f.stats[k] ?? 0) - (b.stats[k] ?? 0);
const stat = (k: string) => (f: Facts, b: Facts) => (f.stats[k] ?? 0) > (b.stats[k] ?? 0);
const built = (id: number) => (f: Facts) => f.built.has(id);

/** Вводная «Глава 0»: идёт на отдельной учебной поляне до первой главы. */
export const INTRO_ID = "intro";

export const INTRO: Tutorial = T(
  INTRO_ID, "start", "elder", L("Первые шаги", "Перші кроки", "First steps"), () => true,
  info(L("Здравствуй, овечка. Я покажу, как здесь живут. Всё пробуем на деле.", "Вітаю, овечко. Я покажу, як тут живуть. Усе пробуємо на ділі.", "Welcome, little sheep. I will show you how we live here. We learn by doing.")),
  keyed(per(act(
    L("Пройдись: клавиши WASD или стрелки.", "Пройдися: клавіші WASD або стрілки.", "Take a walk: WASD or the arrow keys."),
    (f, b) => Math.hypot(f.x - b.x, f.y - b.y) > 110,
    undefined,
    { touchText: L("Пройдись: веди пальцем по экрану, как джойстиком.", "Пройдися: веди пальцем по екрану, як джойстиком.", "Take a walk: drag your finger on the screen like a joystick."), goal: L("Пройтись по поляне", "Пройтися галявиною", "Walk around the meadow") },
  ), { padText: L("Пройдись: веди овечку левым стиком.", "Пройдися: веди овечку лівим стіком.", "Take a walk with the left stick.") }), L("Пройдись: {move}.", "Пройдися: {move}.", "Take a walk: {move}.")),
  act(
    L("Подойди к дереву и добудь 5 дерева. Оно само попадёт в рюкзак.", "Підійди до дерева й здобудь 5 дерева. Воно саме потрапить у рюкзак.", "Walk to a tree and gather 5 wood. It goes into your backpack by itself."),
    (f, b) => gathered(f, b, "w") >= 5 || bag(f, "w") >= 5 || has(f, 0),
    { kind: "node", node: "tree" },
    { goal: L("Добыть дерево", "Здобути дерево", "Gather wood"), again: { done: (f, b) => gathered(f, b, "w") >= 5, count: (f, b) => [Math.min(5, gathered(f, b, "w")), 5] }, count: (f, b) => [Math.min(5, Math.max(gathered(f, b, "w"), bag(f, "w"))), 5] },
  ),
  act(
    L("Теперь камень: добудь 3 камня у валуна. Если рядом стройка, ресурсы сами уйдут в неё.", "Тепер камінь: здобудь 3 камені біля брили. Якщо поруч будова, ресурси самі підуть у неї.", "Now stone: gather 3 stones from a rock. If a building plot is near, resources go into it."),
    (f, b) => gathered(f, b, "s") >= 3 || bag(f, "s") >= 3 || has(f, 1),
    { kind: "node", node: "rock" },
    { goal: L("Добыть камень", "Здобути камінь", "Gather stone"), again: { done: (f, b) => gathered(f, b, "s") >= 3, count: (f, b) => [Math.min(3, gathered(f, b, "s")), 3] }, count: (f, b) => [Math.min(3, Math.max(gathered(f, b, "s"), bag(f, "s"))), 3] },
  ),
  act(L("Открой рюкзак и посмотри, что собрано.", "Відкрий рюкзак і подивися, що зібрано.", "Open your backpack and see what you have."), (f) => f.bagOpen, ui("bag"), { goal: L("Открыть рюкзак", "Відкрити рюкзак", "Open the backpack") }),
  act(
    L("Построй первый дом: подойди к площадке, и дерево пойдёт в стройку. Не хватает - добудь ещё.", "Збудуй перший дім: підійди до майданчика, і дерево піде в будову. Бракує - здобудь ще.", "Build your first house: stand by the plot and your wood goes into it. Gather more if short."),
    built(0),
    site(0),
    { goal: L("Построить дом", "Збудувати дім", "Build a house"), point: toBuild(0) },
  ),
  keyed(per(act(L("Здание можно открыть. Нажми кнопку рядом с домом.", "Будівлю можна відкрити. Натисни кнопку біля дому.", "Buildings can be opened. Press the button next to the house."), (f) => f.panel !== null, site(0), { goal: L("Открыть дом", "Відкрити дім", "Open the house"), point: () => ui("panel", 0) }), { padText: L("Здание можно открыть: встань у дома и нажми {confirm}.", "Будівлю можна відкрити: стань біля дому й натисни {confirm}.", "Buildings can be opened: stand by the house and press {confirm}.") }), L("Здание можно открыть: встань у дома и нажми {interact}.", "Будівлю можна відкрити: стань біля дому й натисни {interact}.", "Buildings can be opened: stand by the house and press {interact}.")),
  act(
    L("Построим склад: ему нужны дерево и камень.", "Збудуємо склад: йому потрібні дерево й камінь.", "Let's build storage: it needs wood and stone."),
    built(1),
    site(1),
    { goal: L("Построить склад", "Збудувати склад", "Build the storage"), point: toBuild(1) },
  ),
  act(
    L("Добудь что-нибудь и отнеси на склад: открой его и сдай.", "Здобудь щось і віднеси на склад: відкрий його та здай.", "Gather something and deposit it: open the storage and hand it in."),
    (f, b) => f.stored > b.stored,
    site(1),
    {
      goal: L("Сдать ресурсы на склад", "Здати ресурси на склад", "Deposit into storage"),
      point: (f) => (!f.carried ? node("w") : f.panel === 1 ? ui("deposit") : ui("panel", 1)),
    },
  ),
  keyed(per(act(
    L("Достань меч и взмахни им (пробел или кнопка с мечами).", "Дістань меч і змахни ним (пробіл або кнопка з мечами).", "Draw your sword and swing it (space or the swords button)."),
    (f, b) => f.armed && f.swingAt > b.swingAt,
    ui("attack"),
    { goal: L("Достать меч и взмахнуть", "Дістати меч і змахнути", "Draw the sword and swing"), point: (f) => ui(f.armed ? "attack" : "draw") },
  ), { touchText: L("Достань меч кнопкой с мечами и взмахни им.", "Дістань меч кнопкою з мечами й змахни ним.", "Draw your sword with the swords button and swing it."), padText: L("Достань меч ({sword}) и взмахни им ({attack}).", "Дістань меч ({sword}) і змахни ним ({attack}).", "Draw your sword ({sword}) and swing it ({attack}).") }), L("Достань меч ({weapon}) и взмахни им ({attack}).", "Дістань меч ({weapon}) і змахни ним ({attack}).", "Draw your sword ({weapon}) and swing it ({attack}).")),
  act(L("Это чат: здесь можно позвать напарника и поговорить с ним. Открой его.", "Це чат: тут можна покликати напарника й поговорити з ним. Відкрий його.", "This is the chat: call your partner and talk here. Open it."), (f) => f.chatOpen, ui("chat"), { goal: L("Открыть чат", "Відкрити чат", "Open the chat") }),
  act(L("А здесь все уроки и вступление. Открой и загляни.", "А тут усі уроки та вступ. Відкрий і зазирни.", "All lessons and the intro live here. Open it and take a look."), (f) => f.helpOpen, ui("help"), { goal: L("Открыть справочник", "Відкрити довідник", "Open the guide") }),
  info(L("Ты готова. Королевство ждёт: начинается первая глава.", "Ти готова. Королівство чекає: починається перша глава.", "You are ready. The kingdom awaits: chapter one begins.")),
);

export const TUTORIALS: readonly Tutorial[] = [
  INTRO,

  // --- Напарник первым: в кооперативе он нужен с самого начала
  T("partner", "character", "elder", L("Вместе с напарником", "Разом з напарником", "Playing together"), (f) => f.coop && f.partner,
    info(L("Напарник рядом! Вдвоём добывать, строить и защищаться быстрее.", "Напарник поруч! Удвох здобувати, будувати й боронитися швидше.", "Your partner is here! Together you gather, build and defend faster."), { kind: "partner" }),
    act(L("Напиши напарнику в чат.", "Напиши напарнику в чат.", "Send your partner a chat message."), (f, b) => f.chatMine > b.chatMine || f.emoteAt > b.emoteAt, ui("chat"))),

  // --- Королевство
  T("build", "kingdom", "elder", L("Строительство и улучшения", "Будівництво та покращення", "Building and upgrades"), (f) => f.chapter >= 2,
    info(L("Подходи к площадке с ресурсами - они уходят в стройку. Готовое здание можно улучшать: открой его.", "Підходь до майданчика з ресурсами - вони йдуть у будову. Готову будівлю можна покращувати: відкрий її.", "Bring resources to a plot and they go into construction. Finished buildings can be upgraded: open them."))),
  T("housing", "kingdom", "elder", L("Дома и жители", "Домівки та мешканці", "Homes and residents"), (f) => f.chapter >= 8,
    info(L("Дома задают, сколько жителей вместит королевство. Больше домов и выше уровень - больше отара.", "Домівки визначають, скільки мешканців вмістить королівство. Більше домів і вищий рівень - більша отара.", "Houses set how many residents fit. More houses and higher levels mean a bigger flock."), site(10))),
  T("residents", "kingdom", "elder", L("Жители за работой", "Мешканці за роботою", "Residents at work"), (f) => f.residents > 0,
    info(L("Жители сами находят работу у зданий и помогают производить. Значок сверху показывает, сколько их и кто ранен.", "Мешканці самі знаходять роботу біля будівель і допомагають виробляти. Значок угорі показує, скільки їх і хто поранений.", "Residents find work at buildings on their own. The badge at the top shows how many there are and who is hurt."))),
  T("needs", "kingdom", "elder", L("Нужды жителей", "Потреби мешканців", "Residents' needs"), (f) => f.residents > 0 && f.chapter >= 9,
    info(L("Жителям нужны еда и вода. Держи запас на складе и колодец рабочим - голодный работает хуже.", "Мешканцям потрібні їжа й вода. Тримай запас на складі й колодязь у ладу - голодний працює гірше.", "Residents need food and water. Keep the storage stocked and the well working."), site(14))),
  T("storage", "kingdom", "elder", L("Склад", "Склад", "Storage"), built(1),
    info(L("Всё, что сдано на склад, общее для королевства. Стройки и мастерские берут ресурсы отсюда.", "Усе, що здано на склад, спільне для королівства. Будови й майстерні беруть ресурси звідси.", "Everything in storage belongs to the kingdom. Buildings and workshops draw from it."), site(1))),
  T("sawmill", "kingdom", "elder", L("Лесопилка", "Лісопилка", "Sawmill"), built(2),
    info(L("Лесопилка сама копит дерево. Заходи и забирай, пока запас не заполнился.", "Лісопилка сама накопичує дерево. Заходь і забирай, поки запас не заповнився.", "The sawmill piles up wood on its own. Collect it before it fills up."), site(2))),
  T("food", "kingdom", "elder", L("Ферма и пекарня", "Ферма й пекарня", "Farm and bakery"), (f) => has(f, 4) || has(f, 5),
    info(L("Ферма растит еду, пекарня печёт. Забирай запасы: еда лечит и кормит жителей.", "Ферма вирощує їжу, пекарня пече. Забирай запаси: їжа лікує й годує мешканців.", "The farm grows food and the bakery bakes. Collect it: food heals and feeds residents."), site(4))),
  T("forge", "kingdom", "elder", L("Кузница", "Кузня", "Forge"), built(6),
    info(L("Кузница улучшает инструменты и оружие: топор и кирка добывают быстрее, меч бьёт сильнее.", "Кузня покращує інструменти та зброю: сокира й кирка здобувають швидше, меч б'є сильніше.", "The forge upgrades tools and weapons: faster gathering, a harder-hitting sword."), site(6)),
    act(L("Подойди и открой кузницу.", "Підійди й відкрий кузню.", "Walk up and open the forge."), (f) => f.panel === 6, site(6))),
  T("market", "kingdom", "elder", L("Рынок и торговля", "Ринок і торгівля", "Market and trade"), built(12),
    info(L("Рынок открыт днём: меняй лишнее на нужное.", "Ринок відкритий удень: міняй зайве на потрібне.", "The market opens by day: swap surplus for what you lack."), site(12)),
    act(L("Соверши одну сделку.", "Зроби одну угоду.", "Make one trade."), stat("trade"), site(12))),
  T("well", "kingdom", "elder", L("Колодец", "Колодязь", "Well"), built(14),
    info(L("В колодце набирают воду для грядок и жителей.", "У колодязі набирають воду для грядок і мешканців.", "Draw water at the well for the beds and residents."), site(14))),
  T("garden", "kingdom", "elder", L("Огород и полив", "Город і полив", "Garden and watering"), built(16),
    info(L("Выбери инструмент у грядки: вскопать, посадить, полить, собрать. Воду бери в колодце.", "Обери інструмент біля грядки: скопати, посадити, полити, зібрати. Воду бери в колодязі.", "Pick a tool by the bed: dig, plant, water, harvest. Get water at the well."), site(16)),
    act(L("Полей грядку.", "Полий грядку.", "Water a bed."), stat("watered"), site(16))),
  T("fishing", "kingdom", "elder", L("Рыбалка", "Риболовля", "Fishing"), (f) => f.rod,
    info(L("У воды нажми «Забросить», дождись поклёвки и сразу подсеки.", "Біля води натисни «Закинути», дочекайся клювання й одразу підсічи.", "By the water press Cast, wait for a bite, then hook it at once."), site(15)),
    act(L("Поймай рыбу.", "Спіймай рибу.", "Catch a fish."), stat("fish"), site(15))),
  T("ore", "kingdom", "elder", L("Добыча руды", "Видобуток руди", "Mining ore"), built(6),
    info(L("Железо добывают из рудных камней. Оно нужно кузнице и башням.", "Залізо здобувають із рудних каменів. Воно потрібне кузні та вежам.", "Iron comes from ore rocks. The forge and towers need it."), { kind: "node", node: "ore" }),
    act(L("Добудь железную руду.", "Здобудь залізну руду.", "Mine some iron ore."), stat("i"), { kind: "node", node: "ore" })),
  T("smelting", "kingdom", "elder", L("Переработка: плавильня", "Переробка: плавильня", "Processing: smelter"), built(20),
    info(L("Плавильня делает из руды слитки. Поставь плавку и забери, когда готово.", "Плавильня робить з руди злитки. Постав плавку й забери, коли готово.", "The smelter turns ore into ingots. Queue a melt and collect it when ready."), site(20))),
  T("apothecary", "kingdom", "elder", L("Аптекарская лавка", "Аптека", "Apothecary"), built(18),
    info(L("Из трав и припасов здесь делают бинты, отвары и аптечки.", "Із трав і припасів тут роблять бинти, відвари й аптечки.", "Herbs and supplies become bandages, brews and first-aid kits."), site(18))),
  T("townhall", "kingdom", "elder", L("Великая ратуша", "Велика ратуша", "Great town hall"), built(19),
    info(L("Ратуша венчает королевство. Колокол на ней созывает жителей.", "Ратуша вінчає королівство. Дзвін на ній скликає мешканців.", "The town hall crowns the kingdom. Its bell calls the residents."), site(19))),

  // --- Персонаж
  T("backpack", "character", "elder", L("Рюкзак и его улучшения", "Рюкзак і його покращення", "Backpack and upgrades"), (f) => f.cap > 0 && f.carried >= f.cap,
    info(L("Рюкзак полон. Сдай всё на склад. Улучшение склада увеличивает рюкзак.", "Рюкзак повний. Здай усе на склад. Покращення складу збільшує рюкзак.", "Your backpack is full. Deposit at storage. Upgrading storage makes the backpack bigger."), ui("bag"))),
  T("gear", "character", "elder", L("Меч, лук и щит", "Меч, лук і щит", "Sword, bow and shield"), (f) => f.hasGear,
    keyed(per(info(L("Щит держат кнопкой рядом с мечом: он гасит удар спереди. Лук бьёт издалека, нужны стрелы.", "Щит тримають кнопкою поруч із мечем: він гасить удар спереду. Лук б'є здалеку, потрібні стріли.", "Hold the shield button to block hits from the front. The bow strikes from afar and needs arrows."), ui("attack")), { padText: L("Щит - {guard}: он гасит удар спереди. Лук бьёт издалека ({attack}), нужны стрелы.", "Щит - {guard}: він гасить удар спереду. Лук б'є здалеку ({attack}), потрібні стріли.", "{guard} raises the shield to block hits from the front. The bow strikes from afar ({attack}) and needs arrows.") }), L("Щит - клавиша {shield}: он гасит удар спереди. Лук бьёт издалека ({attack}), нужны стрелы.", "Щит - клавіша {shield}: він гасить удар спереду. Лук б'є здалеку ({attack}), потрібні стріли.", "{shield} raises the shield to block hits from the front. The bow strikes from afar ({attack}) and needs arrows."))),
  T("health", "character", "elder", L("Восстановление здоровья", "Відновлення здоров'я", "Healing"), (f) => f.hp > 0 && f.hp <= 6,
    keyed(info(L("Ты ранена. Съешь плод или возьми лекарство - кнопка появится рядом. Дом тоже даёт отдохнуть.", "Ти поранена. З'їж плід або візьми ліки - кнопка з'явиться поруч. Дім теж дає відпочити.", "You are hurt. Eat fruit or use medicine; the button appears nearby. Resting at home helps too."), ui("eat")), L("Ты ранена. Нажми {heal} - съешь плод или возьмёшь лекарство. Дом тоже даёт отдохнуть.", "Ти поранена. Натисни {heal} - з'їси плід або візьмеш ліки. Дім теж дає відпочити.", "You are hurt. Press {heal} to eat fruit or use medicine. Resting at home helps too."))),
  T("chest", "character", "elder", L("Переносной сундук", "Переносна скриня", "Portable chest"), (f) => f.chestNear,
    info(L("Сундук можно поднять, отнести и поставить. Пока несёшь, бить мечом нельзя.", "Скриню можна підняти, віднести й поставити. Поки несеш, мечем бити не можна.", "You can lift, carry and set down a chest. No sword while carrying it.")),
    act(L("Подними сундук.", "Підніми скриню.", "Pick up the chest."), (f, b) => f.chestCarried > b.chestCarried)),
  T("wings", "character", "elder", L("Крылья и полёт", "Крила та політ", "Wings and flight"), (f) => f.wings,
    info(L("С крыльями можно взлететь на время: вода и ямы не помеха. Потом крылья отдыхают.", "Із крилами можна злетіти на певний час: вода й ями не завада. Потім крила відпочивають.", "Wings let you fly for a while over water and pits. Then they need rest."), ui("wings")),
    act(L("Взлети.", "Злети.", "Take off."), (f) => f.flying, ui("wings"))),
  T("bell", "character", "elder", L("Колокольчик напарника", "Дзвіночок напарника", "Partner bell"), (f) => f.hasBell && f.coop,
    info(L("Позвони - напарник увидит, где ты. Так легко найтись даже на разных островах.", "Подзвони - напарник побачить, де ти. Так легко знайти одне одного навіть на різних островах.", "Ring it and your partner sees where you are, even across islands.")),
    act(L("Позвони в колокольчик.", "Подзвони у дзвіночок.", "Ring your bell."), (f, b) => f.bellCd > b.bellCd, ui("partner"), { when: (f) => f.partner })),
  T("parrot", "character", "parrot", L("Попугай и подсказки", "Папуга й підказки", "Parrot and voice hints"), (f) => f.parrot,
    info(L("Крр! Нажми на меня - подскажу, что делать. Голос выключается в настройках звука.", "Крр! Натисни на мене - підкажу, що робити. Голос вимикається в налаштуваннях звуку.", "Squawk! Tap me and I'll tell you what to do. My voice can be turned off in sound settings."))),
  T("shop", "character", "elder", L("Магазин: скины и улучшения", "Крамниця: скіни та покращення", "Shop: skins and upgrades"), (f) => f.chapter >= 3,
    info(L("В магазине - облики, скорость и телосложение. Заглядывать необязательно: обучение бесплатно.", "У крамниці - образи, швидкість і статура. Заглядати не обов'язково: навчання безкоштовне.", "The shop has looks, speed and body types. Visiting is optional: learning costs nothing."), ui("shop"))),
  T("camp", "survival", "elder", L("Костёр и отдых", "Вогнище й відпочинок", "Campfire and rest"), (f) => f.campCanBuild,
    keyed(per(info(L("Открой кнопку отдыха и разведи костёр. Подкидывай дрова, готовь в казане, грейся.", "Відкрий кнопку відпочинку та розпали вогнище. Підкидай дрова, готуй у казані, грійся.", "Open the rest button and build a campfire. Feed it wood, cook in the pot, warm up."), ui("rest")), { padText: L("Открой быстрое меню ({radial}), выбери «Привал» и разведи костёр. Подкидывай дрова, готовь в казане, грейся.", "Відкрий швидке меню ({radial}), обери «Привал» і розпали вогнище. Підкидай дрова, готуй у казані, грійся.", "Open the quick menu ({radial}), choose Rest and build a campfire. Feed it wood, cook in the pot, warm up.") }), L("Нажми {camp} и разведи костёр. Подкидывай дрова, готовь в казане, грейся.", "Натисни {camp} і розпали вогнище. Підкидай дрова, готуй у казані, грійся.", "Press {camp} and build a campfire. Feed it wood, cook in the pot, warm up.")),
    act(L("Разведи костёр.", "Розпали вогнище.", "Build a campfire."), (f, b) => f.camps > b.camps, ui("rest"))),

  // --- Бои
  T("wolves", "combat", "elder", L("Волки", "Вовки", "Wolves"), (f) => f.wolves > 0,
    info(L("Волки! Достань меч и бей, когда близко. Отходи, чтобы не укусили.", "Вовки! Дістань меч і бий, коли близько. Відходь, щоб не вкусили.", "Wolves! Draw your sword and strike up close. Step back to avoid bites."), { kind: "wolf" })),
  T("towers", "combat", "elder", L("Защитные башни", "Захисні вежі", "Defence towers"), (f) => f.chapter >= 5,
    info(L("Башни сами стреляют по волкам рядом. Ставь их на площадках и улучшай.", "Вежі самі стріляють по вовках поруч. Став їх на майданчиках і покращуй.", "Towers shoot nearby wolves by themselves. Build them on plots and upgrade."), site(7))),
  T("guards", "combat", "elder", L("Стражники", "Вартові", "Guards"), built(13),
    info(L("Казарма выставляет стражников. Они сами идут на врага; чем выше уровень, тем крепче.", "Казарма виставляє вартових. Вони самі йдуть на ворога; що вищий рівень, то міцніші.", "Barracks train guards who engage enemies on their own. Higher level, tougher guards."), site(13))),
  T("defense", "combat", "elder", L("Защита королевства", "Захист королівства", "Defending the kingdom"), (f) => f.siege,
    info(L("Осада идёт волнами. Держись у башен и домов, выручай раненых.", "Облога йде хвилями. Тримайся біля веж і домів, виручай поранених.", "The siege comes in waves. Stay near towers and homes and help the wounded."))),
  T("rescue", "combat", "elder", L("Спасение похищенных", "Порятунок викрадених", "Rescuing captives"), (f) => f.taken > 0,
    info(L("Жителя унесли! Стрелка сверху ведёт к нему. Успей до превращения и побеждай волка рядом.", "Мешканця забрали! Стрілка вгорі веде до нього. Встигни до перетворення й перемагай вовка поруч.", "A resident was taken! The arrow at the top leads there. Arrive before the change and beat the wolf."))),
  T("boss", "combat", "elder", L("Бой с боссом", "Бій із босом", "Boss fights"), (f) => f.boss,
    info(L("У босса своя полоса здоровья. Следи за замахом, отбегай, бей после удара.", "У боса своя смуга здоров'я. Стеж за замахом, відбігай, бий після удару.", "The boss has its own health bar. Watch the wind-up, dodge, strike after the blow."))),
  T("abilities", "combat", "elder", L("Особые враги", "Особливі вороги", "Special enemies"), (f) => ["armored", "shield", "kidnapper", "alpha", "cursed"].some((k) => f.wolfKinds.has(k)),
    info(L("Бронированные крепче, щитоносцы закрыты спереди - заходи сбоку, похитители бегут с жителем.", "Броньовані міцніші, щитоносці закриті спереду - заходь збоку, викрадачі тікають із мешканцем.", "Armoured wolves are tough, shield wolves must be flanked, kidnappers flee with residents."), { kind: "wolf" })),

  // --- Мир
  T("campaign", "world", "elder", L("Карта кампании", "Мапа кампанії", "Campaign map"), (f) => f.chapter >= 2,
    keyed(per(info(L("Кнопка с книгой открывает карту: видно пройденные главы и что впереди.", "Кнопка з книгою відкриває мапу: видно пройдені глави й що попереду.", "The book button opens the map: finished chapters and what's ahead."), ui("book")), { padText: L("{map} открывает карту: видно пройденные главы и что впереди.", "{map} відкриває мапу: видно пройдені глави й що попереду.", "{map} opens the map: finished chapters and what's ahead.") }), L("{map} открывает карту: видно пройденные главы и что впереди.", "{map} відкриває мапу: видно пройдені глави й що попереду.", "{map} opens the map: finished chapters and what's ahead.")),
    act(L("Открой карту.", "Відкрий мапу.", "Open the map."), (f) => f.mapOpen, ui("book"))),
  T("territories", "world", "elder", L("Новые земли", "Нові землі", "New territories"), (f) => f.chapter >= 2,
    info(L("С новой главой открываются новые острова: переходи по мостам и осматривайся.", "З новою главою відкриваються нові острови: переходь мостами й роздивляйся.", "New chapters open new islands: cross the bridges and look around."))),
  T("caves", "world", "elder", L("Пещеры и подземелья", "Печери та підземелля", "Caves and dungeons"), (f) => f.zone >= 0,
    keyed(per(info(L("Внутри свои правила: осматривай отмеченные точки кнопкой рядом. Выход - у входа.", "Усередині свої правила: оглядай позначені точки кнопкою поруч. Вихід - біля входу.", "Inside, inspect marked spots with the button that appears. The exit is by the entrance.")), { padText: L("Внутри свои правила: осматривай отмеченные точки кнопкой {confirm}. Выход - у входа.", "Усередині свої правила: оглядай позначені точки кнопкою {confirm}. Вихід - біля входу.", "Inside, inspect marked spots with {confirm}. The exit is by the entrance.") }), L("Внутри свои правила: осматривай отмеченные точки клавишей {interact}. Выход - у входа.", "Усередині свої правила: оглядай позначені точки клавішею {interact}. Вихід - біля входу.", "Inside, inspect marked spots with {interact}. The exit is by the entrance."))),
  T("secrets", "world", "elder", L("Тайные проходы", "Таємні проходи", "Secret passages"), (f) => f.gateNear,
    info(L("Эти врата просят ключи. Ищи их в мире и возвращайся.", "Ця брама просить ключі. Шукай їх у світі та повертайся.", "This gate asks for keys. Find them in the world and come back."))),
  T("mechanisms", "world", "elder", L("Древние механизмы и загадки", "Давні механізми та загадки", "Ancient mechanisms and puzzles"), (f) => f.ancient,
    keyed(per(info(L("Читай таблички, ищи шестерни, поворачивай диски. Кнопки действий появляются рядом.", "Читай таблички, шукай шестерні, крути диски. Кнопки дій з'являються поруч.", "Read tablets, find gears, turn discs. Action buttons appear when you're close.")), { padText: L("Читай таблички, ищи шестерни, поворачивай диски: подойди и нажми {confirm}.", "Читай таблички, шукай шестерні, крути диски: підійди й натисни {confirm}.", "Read tablets, find gears, turn discs: walk up and press {confirm}.") }), L("Читай таблички, ищи шестерни, поворачивай диски: подойди и нажми {interact}.", "Читай таблички, шукай шестерні, крути диски: підійди й натисни {interact}.", "Read tablets, find gears, turn discs: walk up and press {interact}."))),
  T("story-items", "world", "elder", L("Сюжетные находки", "Сюжетні знахідки", "Story items"), (f) => f.clues > 0,
    info(L("Следы и вещи хранятся сами: список заданий покажет, чего ещё не хватает.", "Сліди й речі зберігаються самі: список завдань покаже, чого ще бракує.", "Clues are kept for you: the task list shows what is still missing."))),

  // --- Море
  T("boat", "sea", "parrot", L("Лодка", "Човен", "Rowing boat"), (f) => f.boatBuilt,
    per(info(L("Подойди к лодке и садись. Правь тем же джойстиком или клавишами.", "Підійди до човна й сідай. Керуй тим самим джойстиком або клавішами.", "Walk to the boat and board. Steer with the same joystick or keys."), { kind: "boat" }), { keysText: L("Подойди к лодке и садись. Правь клавишами {move}.", "Підійди до човна й сідай. Керуй клавішами {move}.", "Walk to the boat and board. Steer with {move}."), touchText: L("Подойди к лодке и садись. Правь тем же джойстиком.", "Підійди до човна й сідай. Керуй тим самим джойстиком.", "Walk to the boat and board. Steer with the same joystick."), padText: L("Подойди к лодке и садись. Правь левым стиком.", "Підійди до човна й сідай. Керуй лівим стіком.", "Walk to the boat and board. Steer with the left stick.") }),
    act(L("Сядь в лодку.", "Сядь у човен.", "Board the boat."), (f) => f.inBoat, { kind: "boat" })),
  T("shipyard", "sea", "bosun", L("Постройка корабля", "Будівництво корабля", "Building the ship"), (f) => f.chapter >= 33,
    info(L("Корабль растёт на верфи: заготовь доски и припасы, складывай по этапам.", "Корабель росте на верфі: заготуй дошки та припаси, здавай етап за етапом.", "The ship grows at the shipyard: prepare materials and deliver them stage by stage."), site(22))),
  T("hold", "sea", "bosun", L("Трюм и корабельный склад", "Трюм і корабельний склад", "Ship stores and hold"), built(23),
    info(L("Припасы для плавания копят в корабельном складе и грузят в трюм.", "Припаси для плавання збирають у корабельному складі та вантажать у трюм.", "Voyage supplies gather in the ship store and load into the hold."), site(23))),
  T("helm", "sea", "bosun", L("Штурвал", "Штурвал", "The helm"), (f) => f.helmNear && f.shipLaunched,
    per(info(L("Встань к штурвалу. Колесо внизу поворачивает корабль.", "Стань біля штурвала. Колесо внизу повертає корабель.", "Take the helm. The wheel below turns the ship."), { kind: "helm" }), { keysText: L("Встань к штурвалу. Клавиши {move} поворачивают корабль.", "Стань біля штурвала. Клавіші {move} повертають корабель.", "Take the helm. {move} turn the ship."), padText: L("Встань к штурвалу. Левый стик поворачивает корабль.", "Стань біля штурвала. Лівий стік повертає корабель.", "Take the helm. The left stick turns the ship.") }),
    act(L("Возьми штурвал.", "Візьми штурвал.", "Take the helm."), (f) => f.helming, ui("helm"))),
  T("sails", "sea", "bosun", L("Паруса и якорь", "Вітрила та якір", "Sails and anchor"), (f) => f.helming,
    per(info(L("Подними якорь и поставь паруса - корабль пойдёт. С убранными парусами держи штурвал - пойдём на вёслах.", "Підніми якір і постав вітрила - корабель піде. Зі згорнутими вітрилами тримай штурвал - підемо на веслах.", "Raise the anchor and set sail. With sails furled, hold the wheel to row."), ui("helm")), { keysText: L("Якорь - {shield}, паруса - {attack}. С убранными парусами держи клавиши движения - пойдём на вёслах.", "Якір - {shield}, вітрила - {attack}. Зі згорнутими вітрилами тримай клавіші руху - підемо на веслах.", "{shield} is the anchor, {attack} the sails. With sails furled, hold the movement keys to row."), padText: L("Якорь - {gather}, паруса - {confirm}. С убранными парусами гребём курками: {attack} вперёд, {guard} назад.", "Якір - {gather}, вітрила - {confirm}. Зі згорнутими вітрилами гребемо курками: {attack} вперед, {guard} назад.", "{gather} is the anchor, {confirm} the sails. With sails furled, row with the triggers: {attack} forward, {guard} back.") }),
    act(L("Переключи паруса или якорь.", "Перемкни вітрила або якір.", "Toggle the sails or the anchor."), (f, b) => f.sail !== b.sail || f.anchor !== b.anchor, ui("helm"))),
  T("manoeuvre", "sea", "bosun", L("Маневры", "Маневри", "Manoeuvring"), (f) => f.helming && !f.moored,
    info(L("Корабль тяжёлый: сбавляй заранее. У берега есть режим маневрирования.", "Корабель важкий: скидай швидкість заздалегідь. Біля берега є режим маневрування.", "The ship is heavy: slow down early. Near shore use manoeuvre mode."), ui("helm"))),
  T("mooring", "sea", "bosun", L("Швартовка", "Швартування", "Mooring"), (f) => f.helming && f.canDock,
    keyed(per(info(L("Причал близко. Нажми «Пришвартоваться» и потом опусти трап.", "Причал близько. Натисни «Пришвартуватися», потім опусти трап.", "The pier is close. Press Dock, then lower the gangway."), ui("helm")), { padText: L("Причал близко. Нажми {bag}, чтобы пришвартоваться, потом опусти трап.", "Причал близько. Натисни {bag}, щоб пришвартуватися, потім опусти трап.", "The pier is close. Press {bag} to dock, then lower the gangway.") }), L("Причал близко. Нажми {weapon}, чтобы пришвартоваться, потом опусти трап.", "Причал близько. Натисни {weapon}, щоб пришвартуватися, потім опусти трап.", "The pier is close. Press {weapon} to dock, then lower the gangway.")),
    act(L("Пришвартуй корабль.", "Пришвартуй корабель.", "Dock the ship."), (f) => f.moored || f.docking, ui("helm"))),
  T("crew", "sea", "bosun", L("Экипаж", "Екіпаж", "Crew"), (f) => f.helming && f.coop && f.partner,
    info(L("Вас двое: один ведёт, другой следит за палубой. Штурвал можно передать.", "Вас двоє: один веде, другий пильнує палубу. Штурвал можна передати.", "There are two of you: one steers, one minds the deck. The helm can be passed."), ui("helm"))),
  T("expedition", "sea", "bosun", L("Курс экспедиции", "Курс експедиції", "Expedition course"), (f) => f.chapter >= 31,
    info(L("Кнопка с компасом открывает экспедицию и морскую карту: там выбирают, куда идти.", "Кнопка з компасом відкриває експедицію та морську мапу: там обирають, куди йти.", "The compass button opens the expedition and sea chart where you choose the course."), ui("expedition")),
    act(L("Открой экспедицию.", "Відкрий експедицію.", "Open the expedition."), (f) => f.expeditionOpen, ui("expedition"))),
  T("repair", "sea", "bosun", L("Ремонт корабля", "Ремонт корабля", "Ship repairs"), (f) => f.voyageFix,
    keyed(per(info(L("Течь не ждёт: подойди к кораблю и заделай её кнопкой внизу.", "Теча не чекає: підійди до корабля й залатай її кнопкою внизу.", "A leak won't wait: go to the ship and patch it with the button below."), ui("voyage")), { padText: L("Течь не ждёт: подойди к кораблю и нажми {confirm}.", "Теча не чекає: підійди до корабля й натисни {confirm}.", "A leak won't wait: go to the ship and press {confirm}.") }), L("Течь не ждёт: подойди к кораблю и нажми {interact}.", "Теча не чекає: підійди до корабля й натисни {interact}.", "A leak won't wait: go to the ship and press {interact}."))),
  T("storm", "sea", "bosun", L("Шторм", "Шторм", "Storm"), (f) => f.storm,
    info(L("Шторм! Берись за работы на палубе: течи, парус, груз. Вдвоём - разделитесь.", "Шторм! Берися за роботи на палубі: течі, вітрило, вантаж. Удвох - розділіться.", "Storm! Take the deck jobs: leaks, sail, cargo. With two of you, split up."))),

  // --- Выживание (остров после кораблекрушения)
  T("castaway", "survival", "parrot", L("После крушения", "Після аварії", "Shipwrecked"), (f) => f.zone === 4,
    info(L("Выжить поможет порядок: осмотри берег, разведи огонь, ищи своих. Маркер ведёт к цели.", "Вижити допоможе лад: оглянь берег, розпали вогонь, шукай своїх. Маркер веде до цілі.", "Survive step by step: search the beach, make fire, find your crew. The marker leads the way."))),
  T("find-partner", "survival", "parrot", L("Найти напарника", "Знайти напарника", "Finding your partner"), (f) => f.zone === 4 && f.coop,
    info(L("Потерялись? Позвони в колокольчик или напиши в чат.", "Загубилися? Подзвони у дзвіночок або напиши в чат.", "Lost each other? Ring the bell or use the chat."), { kind: "partner" })),
];

export const CATEGORIES: readonly { id: Category; title: Text }[] = [
  { id: "start", title: L("Начало", "Початок", "Basics") },
  { id: "kingdom", title: L("Королевство", "Королівство", "Kingdom") },
  { id: "character", title: L("Персонаж", "Персонаж", "Character") },
  { id: "combat", title: L("Бои", "Бої", "Combat") },
  { id: "world", title: L("Мир", "Світ", "World") },
  { id: "sea", title: L("Море", "Море", "Seafaring") },
  { id: "survival", title: L("Выживание", "Виживання", "Survival") },
];

export const MENTOR_NAME: Record<Mentor, Text> = {
  elder: L("Старый Варнава", "Старий Варнава", "Old Barnabas"),
  bosun: L("Боцман Иона", "Боцман Йона", "Bosun Jonah"),
  parrot: L("Попугай", "Папуга", "Parrot"),
};

const byId = new Map(TUTORIALS.map((t) => [t.id, t]));
export const tutorialById = (id: string | null | undefined) => (id ? byId.get(id) : undefined);
