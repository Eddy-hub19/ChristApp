# Sheep Kingdom («Королівство отари»): кооператив на двох

Нова кооперативна гра всередині Christ App. Два реальні гравці спільно розвивають королівство: добувають ресурси, носять їх на спині,
будують, борються з вовками. Це документ-архітектура MVP; решту глав додаємо після вимірів.

## Що перевикористано з «Отари» (нічого не дублюємо)

| Потрібно | Звідки |
| --- | --- |
| Мережа | socket.io, окремий namespace `/kingdom` (як `/flock`), без нового сервера |
| Авторизація | той самий JWT + `authUserCache` (код 1-в-1 як у `FlockGateway`) |
| Облики овечок | `skinOf` / `drawCreature` з `FlockMiniGame` на клієнті, перевірка `FlockRubiesService.canUseSkin` / `selectedSkinOf` на сервері |
| Рубіни/смарагди | `FlockRubiesService` (журнал `RubyTransaction`, `lockProfile`), нова причина `KINGDOM_CHAPTER` |
| Запрошення | посилання `/games/kingdom?room=<код>` + системне «Поділитися» / копіювання (`flockInviteShare`) |
| Відновлення | та сама ідея, що в «Отарі»: місце гравця в кімнаті живе, поки кімната в памʼяті; повернення по userId |

Окремого backend, мікросервісів, Redis, нової глобальної економіки **немає**.

## Модель

* Світ - квадрат у логічних координатах (1600 x 1600), **рендер на клієнті - ізометрична 2.5D на canvas** (`sx = (x-y)*0.8`, `sy = (x+y)*0.4`),
  ввід (джойстик / WASD) переводиться в світовий кут на клієнті. Три.js не потрібен: для двох овець і ~100 обʼєктів 2D-canvas
  дає стабільні 60 fps на слабких телефонах, а це головне для PWA.
* Карта - **детермінована за `seed`** (`kingdom.map.ts` на сервері і `kingdomMap.ts` на клієнті, ідентичний код, тест із золотим
  хешем на обох боках). У БД і в мережі йде тільки seed + **зміни відносно початкової карти** (стан вузлів ресурсів, будівельні майданчики).
* Будівельні майданчики фіксовані (`SITES`), деревʼя/каміння - за seed.
* Сервер авторитетний: позиція, швидкість, дальність добування/здачі/удару, місткість рюкзака, шкода рахує лише сервер.
  Клієнт шле тільки намір руху `[кут, сила]`.

## Кімната

`KingdomRoom` (чиста симуляція без IO, `kingdom.room.ts`) - 2 слоти (власник і гість), вузли ресурсів, майданчики, вовки (<= 8,
у MVP 3), рюкзаки (масив типів - стек, відображається на спині овечки). Тік **10 Hz**, `setInterval` існує тільки поки онлайн
хоч один гравець. Усе автоматично при наближенні: добування (50 од.), здача на майданчик (70 од.), удар по вовку (56 од.).

`KingdomManager` - життєвий цикл:

* кімната завантажується з БД при першому вході, живе в памʼяті, симуляція зупиняється, коли обоє офлайн;
* автозбереження кожні 60 с, якщо кімната змінилась; негайно - після побудови будівлі, завершення глави, при виході останнього гравця
  і при зупинці сервера;
* вивантаження з памʼяті через 30 с після виходу обох (захист від блимання мережі) і після збереження;
* ліміт одночасних кімнат (`maxRooms`) - далі `busy` (захист існуючих сервісів).

## Протокол (`/kingdom`)

Клієнт -> сервер: `kc` (створити/продовжити своє королівство), `kj {code}` (зайти за кодом), `i [кут, сила]`, `x` (вийти).
Сервер -> клієнт: `w` (welcome: seed, слот, гравці, зміни світу, чергові цілі), `pj` (гравець зайшов/вийшов), `s` (знімок 10 Hz: позиції
2 гравців, рюкзаки, вовки + список подій світу `e`), `r` (глобальна нагорода), `e` (помилка: `full`, `busy`, `notfound`, `skin`).

Снимок містить лише рухомі речі й **події змін** (вузол, майданчик, побудовано, вовк вбитий). Усю карту при кожному апдейті не шлемо.
Якщо ніхто не рухався й подій нема - знімок не шлеться (keepalive раз на 2 с). Клієнт інтерполює (рендер на 100 мс у минулому)
і передбачає рух власної овечки.

## БД

* `KingdomRoom` (`id` = код, `ownerId` унікальний, `guestId`, `seed`, `chapter`, `state` JSON) - одна таблиця, один рядок на королівство.
* `KingdomReward (userId, key)` - унікальний ключ нагороди: повторна видача неможлива навіть із нової кімнати.
* Позиції не пишуться в БД на тіку: лише знімок стану раз на 60 с / по подіях.

## Нагороди

* За завершення глави (MVP: глава 1 - перший дім) - рубіни кожному з двох гравців, один раз на (гравець, глава) глобально;
  транзакція: `lockProfile` -> вставка `KingdomReward` (унікальний ключ) -> `RubyTransaction`.
* За звичайне добування - **нічого**.

## Навантаження

Дивись `docs/sheep-kingdom-load.md` і `apps/backend/scripts/kingdom-load.ts`.

## Глави 1-6 (кампанія)

Дані живуть в `kingdom.config.ts` (сервер) і дзеркалі `kingdomMap.ts` (клієнт); тести звіряють обидві сторони.
Глава 7 = кампанія пройдена (вільна гра).

| Глава | Цілі | Нагорода | Нова територія / майданчики |
|---|---|---|---|
| 1 Нове начало | дім | 5 | база |
| 2 Лісове поселення | склад, лісопилка, другий дім | 8 | острів 1 (міст зі сходу бази) |
| 3 Родючі землі | ферма, пекарня, 10 їжі | 10 | острів 2 (міст з півдня) |
| 4 Кам'яна долина | кузня, 8 заліза | 12 | острів 3 (міст від острова 1) |
| 5 Вовча загроза | 2 вежі, 6 вовків | 15 | майданчики на базі |
| 6 Королівство отари | замок, вожак вовків | 25 | майданчик замку |

- Перехід: сервер сам перевіряє цілі, видає нагороду (ідемпотентно, `KingdomReward`), відкриває наступну главу, шле `C`; клієнт показує вікно завершення з нагородою.
- Прогрес спільний: лічильники й будівлі в стані кімнати, обидва гравці бачать те саме. Старі будівлі лишаються.
- Рівні 1-3: апгрейд доступний, коли поточна глава пізніша за главу майданчика (ресурси не відбираються в поточної будови). Склад +4 до рюкзака за рівень, кузня прискорює добування й додає шкоду, вежі стріляють у радіусі 280.
- Лісопилка, ферма, пекарня за таймерами сервера накопичують запас; овечка забирає, підійшовши. Жителі (до 10) лише візуальні, їхня кількість залежить від домів і замку.
- Вовки: до 3 (гл. 1-4), до 6 (гл. 5-6), жорсткий ліміт 8; вожак у главі 6 після замку.
- Рух обмежений прохідними прямокутниками відкритих островів і мостів; ресурси закритих територій недоступні.

### Сумісність зі збереженими королівствами

- `PersistedRoom` лишається `v:1`, нові поля необовʼязкові (`stats`, `level`, `stock` на майданчику). Старий стан читається без міграції БД.
- Ідентифікатори майданчиків 0 і 1 та перші 58 вузлів карти за seed незмінні (golden-хеші в обох спеках), нові вузли додаються окремими потоками RNG.
- Королівство в главі 2 просто отримує новий вміст; нікому не треба починати спочатку.

### Протокол (додано)

Welcome: `stats [w,s,f,i,kills,boss]`, `sites[].level/stock`, `chapter` 1-7, вовки `[id,x,y,hp,boss]`.
Події: `U [site,level]`, `P [site,stock]`, `T [slot,site,code]`, `S [w,s,f,i,kills,boss]` (не частіше 500 мс), `t [site,wolf,hp]` (постріл вежі), `C [chapter]` (2-7).

## Здоров'я

- 5 сердець = 10 половинок (`KINGDOM.player.maxHp`). Кожен укус вовка (і вожака) знімає `biteDamage` = 1 половинку, плюс як і раніше оглушення, відкидання і втрата частини ноші.
- На нулі: овечка гине, рюкзак порожній, через `respawnMs` (3 с) оживає на точці появи з повним здоров'ям. Мертву вовки не чіпають.
- Повільне відновлення: після 10 с без укусів +1 половинка кожні 15 с. Здоров'я не зберігається в БД (після входу повне). Подія `D`/`R`/`H`, hp у рядку гравця (індекс 9).

## Режими, кілька королівств, видалення

- **Режими:** `solo` (один гравець) і `coop` (двоє). Один рушій: різниця лише в `mode` кімнати. Соло: вартість будівель/покращень і цілей «збери/убий» ×0.6 (округлення вгору, мін. 1), менше вовків (макс. ×0.6, інтервал ×1.25), слабший вожак (hp ×0.65, 1 охоронець). Нагороди рубінів не масштабуються.
- **Кілька королівств:** `KingdomRoom` більше не унікальний за власником. Кожне має код, seed, назву, режим, учасників і свій стан. Ліміт `KINGDOM.maxKingdomsPerUser` (10, враховує власні й гостьові). Лобі читає список із БД (`GET /kingdom/list`); у памʼяті сервера світ є лише поки хтось у ньому грає (вивантаження через 30 с).
- **Видалення / скидання:** соло - власник одразу; кооп - потрібна згода обох (запит `pendingAction/pendingBy`, партнер погоджується або відхиляє в лобі). Скидання зберігає seed, назву й учасників, обнуляє стан і главу. Вихід з коопу: гість просто йде; власник при наявності гостя передає володіння. Активна кімната при цьому зупиняється, клієнти отримують `e {code:'closed', reason}`.
- **Нагороди:** `KingdomReward (userId, 'chapter:N')` глобальний на користувача й переживає видалення/скидання, тож створення нових світів не дає рубінів повторно. У `welcome.claimed` сервер повідомляє, які глави вже оплачені; вікно глави показує «нагороду вже отримано».
- **Міграція:** тільки додавання: прибрано унікальний індекс `ownerId`, додано `name`, `mode` (за замовчуванням `coop`), `pendingAction`, `pendingBy`. Існуючі королівства лишаються з усім прогресом.
- **Протокол входу:** `kc {skin,mode,name}` створити, `kk {skin,code}` продовжити, `kj {skin,code}` за запрошенням; помилки `limit`, `closed`.

## Меч

- Кнопка меча (або пробіл/J): змах по сектору ~120° радіусом 88 перед овечкою з автонаведенням на найближчого вовка; б'є всіх у секторі, перезарядка 450 мс (спільна з автоударом). Подія `z [slot, кут]`, вхідна команда `z`.
- Шкода як раніше (`damage()`): кузня +1, кузня 3 рівня ще +1. Клинок візуально: дерево -> сталь (кузня) -> золото (кузня 3 рівня).
- Меч можна прибрати/дістати (кнопка «Убрать меч», клавіша E; без меча кнопка меча дістає його). Без меча не б'є ні кнопкою, ні автоударом. Подія `q`, прапор `armed` у рядку гравця (індекс 8); не зберігається, при вході меч у руці.
- Клієнт показує свій змах одразу, сервер рахує влучання.

## Плавність руху (клієнт)

- Сервер 10 Hz не змінювався; клієнт малює на rAF (60 FPS, на 120 Hz через кадр) із `dt`.
- Власна овечка: рух за джойстиком одразу (передбачення). Серверну позицію завжди зберігаємо, але підтягуємось до неї лише коли сервер каже «стоїть» (після 700 мс пільги на запуск) і розбіжність > 40, або плавно після зупинки; жорстко (SNAP) лише від 220 (відкидання укусом).
- Чужі гравці й вовки: буфер знімків на шкалі часу сервера (`tick*100`), показ із затримкою тік + оцінений джиттер (110-320 мс), лінійна інтерполяція, екстраполяція ≤80 мс лише якщо рухався, легке згладжування 50 мс. Старі/дублікати знімків ігноруються.
- Ввід: старт/стоп одразу, зміна напрямку не частіше 50 мс (останнє значення не губиться).
- Джойстик малюється напряму в DOM, без перерендеру React на кожну подію пальця.
- Регресійний тест `kingdomSmooth.test.ts` імітує мережу 25-200 мс (+джиттер) і перевіряє стрибки та відкат.

## MVP і далі

Далі (після замірів): досягнення, картка запрошення в чаті (`[[kingdom-invite:код]]`) і статус «грає в ...».

## Большое обновление, этап 1: склад, кузница, подписи, взаимодействие

* **Бой.** Урон считает только сервер: `attackDamage + tools.sword` (уровни меча 0..3 в кузнице). Старые сохранения без `tools` получают меч от кузницы (1-2), урон не меняется. Событие попадания `['a', slot, wolfId, hpAfter, dmg]`: клиент рисует число урона, отдачу и полоску здоровья.
* **Общий склад.** `store` на комнату, вместимость суммарная `STORAGE_CAP = [60, 120, 200]` по уровню склада. Ресурсы открываются главами (`STORE_RES`). Автовыгрузки при проходе нет: действия клиента `u [siteId, op, a?, b?]` (`D` сложить всё, `d` сложить ресурс, `t` взять n, `f` заполнить рюкзак, `r` отдых в доме, `g` улучшить здание, `k` улучшить инструмент). Результат не `ok` приходит запросившему как `ue {c}`.
* **Инструменты** `[меч, топор, кирка, рюкзак]`, 3 уровня, оплата со склада, нужна кузница. Топор/кирка ускоряют добычу на 12% за уровень, рюкзак +4 за уровень.
* **Улучшение зданий** теперь оплачивается со склада (а не сдачей из рюкзака); башня получает дальность `280 + 30*(ур-1)`.
* **Подписи зданий.** Одна табличка у ближайшего здания, якорь по реальной верхней точке спрайта (скан непрозрачных пикселей), тот же перевод мир -> экран, что и у здания. Стройка: название, полоска, цены; готовое здание: название, уровень, подсказка.
* **Взаимодействие.** Рядом с готовым зданием появляется кнопка (клавиша F), меню само не открывается; панель закрывается, когда отходишь.
* Данные дублируются в `kingdomMap.ts`; тест сверяет зеркало с серверным конфигом.

## Большое обновление, этап 2: главы 7-10

Кампания теперь 10 глав; `CAMPAIGN_DONE = 11` (после десятой пока «все доступные главы пройдены», дальше будут главы 11-20). Королевства, где старая кампания была пройдена (глава 7 по старому счёту), продолжают как глава 7 без сброса; награды за 7-10 выдаются один раз на аккаунт (`chapter:N`).

| Глава | Цели |
| --- | --- |
| 7 Фруктовый остров | яблоки 8, груши 6, ягоды 6, сложить 12 плодов на склад, склад 2 уровня |
| 8 Большая семья | дома 10 и 11, население 12, 2 малыша выросли, дом 0 на 2 уровень |
| 9 Торговая площадь | рынок (площадка 12), 4 обмена, 40 предметов на складе |
| 10 Эпоха мастеров | кузница 2 ур., меч 2, топор 1, кирка 1, рюкзак 2 |

В соло количественные цели умножаются на 0.6 (как цены); цели «уровень» не меняются. Всё достижимо из возобновляемых ресурсов (плоды, еда, дерево, камень, руда).

* **Остров 4 (фруктовый)**: мост от острова 3, 8 яблонь, 7 груш, 9 ягодных кустов. Узлы дописаны в конец карты (индексы 121+), хеш первых 121 узла не изменился (тест). Плоды собираются автоматически без инструментов; урожай (`res`) исчерпывается, дерево остаётся, возвращается по метке времени `regenAt` (общий `regrow`, без таймеров на дерево; остаток переживает сохранение).
* **Плоды** хранятся на складе (`a`, `p`, `b`), считаются целью «сложено», лечат: клиент шлёт `y <код>`, сервер снимает плод из рюкзака и добавляет здоровье (яблоко и груша 1 сердце, ягода пол-сердца).
* **Жители** (`room.residents`: id, малыш?, дом, hp, состояние `st`). Состояние и hp зарезервированы под этап 3 (урон, похищение). Правила: дом уровня L даёт места `2 + L`, замок 2; каждый построенный дом сразу населён `1 + L` взрослыми, замок двумя (старая формула жителей сохранена, старые сохранения без `residents` получают тех же жителей). С главы 8 раз в 45 с, если есть место и на складе есть 2 единицы еды (еда, затем плоды), рождается малыш; он вырастает через 90 с по метке времени. События `N [id, kid, home]` и `Y [id]`; в welcome `residents` и `popCap`. Позиции клиент считает сам из id и времени (по сети не идут), показываются не больше 10 (малыши первыми).
* **Рынок** (`use [site, 'x', 'ws', lots]`): курсы фиксированные, партия 5 штук, возвращается 80% стоимости (ценности w1 s2 f2 i4 a1 p1 b1), 1-10 партий. Оплата и получение только через общий склад, одним тиком (двое игроков не продублируют), проверка расстояния, открытости ресурса, переполнения склада. Круговой обмен не даёт прибыли (тест). Рынок не улучшается.
* **Кузница**: показывает характеристику «сейчас → следующий уровень» для меча (урон), топора и кирки (% ускорения), рюкзака (+вместимость).
* **Баг якоря спрайтов.** Все спрайты рисовались со смещением на `ax/2` вправо и `ay/2` вниз (якорь умножался на масштаб канвы): отсюда «призрак» дома мимо площадки и плашки не над крышей. Теперь якорь `ax * zoom`, плашка берёт реальную верхнюю точку спрайта.
* Нагрузка: тик комнаты главы 9 (16 жителей, все здания, сбор плодов) 0.0087 мс против 0.0032 мс ранних глав, т.е. ~0.009% ядра на комнату. Симуляция по-прежнему 10 Hz, без таймеров на жителей/деревья, комнаты без игроков не тикают.

## Большое обновление, этап 3: главы 11-15 (волки, похищения, казарма, осада)

`CAMPAIGN_DONE = 16`. Сохранения формата `v:1` читаются как раньше (новые поля необязательные); миграций БД нет. Главы 16-20 ещё не начаты.

| Глава | Цели |
| --- | --- |
| 11 Исчезнувшие овечки | убить 3 похитителей, спасти 2 овечек |
| 12 Защитники отары | казарма (площадка 13), нанять 2 стражников, башня 7 до 2 ур. |
| 13 Волчье логово | тёмный лес (остров 5, мост от острова 1), спасти 3 овечек |
| 14 Ночная осада | пережить 3 волны осады, население 12 |
| 15 Проклятая отара | освободить 3 проклятых, победить альфа-волка (остров 6) |

В соло количественные цели ×0.6 (волны осады: 2 из 3, размеры волн ×0.6, один пленный одновременно).

* **Виды волков** (`WOLF_TYPES`: код по сети, hp, скорость, урон, укус, порядок целей `prefer`): normal, fast, kidnapper, armored, cursed, alpha. Строка волка в снимке `[id,x,y,hp,код]` (1 - вожак главы 6). Цель выбирает первая группа из `prefer` с кем-то в радиусе: игрок, житель, стражник, строение. Меч бьёт любого волка (тест на каждый вид).
* **Жители** никогда не гибнут: состояния `st` 0 дом, 1 ранен (критическое здоровье, 30 с, не цель), 2 унесён, 3 проклят. Регенерация после 8 с покоя. События `r [id,hp,dmg]`, `V`, `v`.
* **Похищение** (с главы 11): похититель хватает здорового жителя (`A [res,wolf,lair]`, оба игрока видят событие), несёт по маршруту через мосты в логово (логово 0 в северо-западном углу базового острова (300,300), вдали от жилья, огорода и причала, логово 1 на острове 5 с главы 13), `L [res,lair,ms]`. Убийство носильщика освобождает (`F [res,how,x,y]`). В логове 90 с (таймер идёт только пока в комнате есть игрок): игрок в радиусе 100 за 1.5 с освобождает; по таймеру пленник становится проклятым волком (`X`), победа над ним возвращает того же жителя. Id жителя сохраняется весь цикл, дублей нет (тесты). Пленные переживают рестарт (ждут в логове, таймер не меньше половины окна, проклятый появляется снова). Не больше 2 пленных (соло 1), пауза 40 с, нужно минимум 3 здоровых.
* **Обучающие события**: в главах 11 и 13 похититель по расписанию (45 с) появляется уже с добычей у ближайшего дома, пока цель спасения не выполнена; в главе 15 раз в 50 с проклятие; иначе похитители каждые 110 с. Прогресс не зависит от случая, жителей не нужно подставлять.
* **Казарма** (площадка 13, глава 12, +3 жилья): `u [13,'h']` нанимает стражника за 10 дерева, 6 камня, 3 железа со склада (в соло ×0.6), максимум 3, считаются в населении. Стражник патрулирует (позиция - чистая функция id и времени, по сети идёт только бой), бьёт волков в радиусе 280 (привязь 520), при ≤34% здоровья уходит лечиться (30/22/15 с по уровню), в здание возвращается целым. Убийства стражников не засчитываются в боевые цели глав.
* **Строения обороны** (башни, казарма) имеют здоровье `O [site,hp,max]`; сломанное не стреляет/не работает, чинится само в покое (оживает на 50%).
* **Осада** главы 14: готовность 20 с, волны 3/4/5, мир темнеет (`Q [волна,всего,осталось,ночь]`), волны идут подряд, периодические спавны выключены.
* **Лимиты**: 8 активных волков (включая проклятых), 10 показываемых жителей, 3 стражника, 2 пленных. Без игроков `step()` ничего не считает: время комнаты стоит, таймеры спасения/превращения/осады замирают.
* **Позиции жителей** теперь одна функция `residentPos(id, kid, дом, работа, T)` на сервере и клиенте (тест сверяет до последнего знака); в welcome есть `tick`, клиент считает серверное время из него.
* **Карта**: острова 5 и 6 (узлы дописаны в конец, индексы 145+; хеши первых 121 и 145 узлов не изменились, около логова деревьев нет).
* **Интерфейс**: плашка похищения в панели цели (номер овечки, у кого, таймер, стрелка и расстояние), счётчики здоровых/раненых/пленных/проклятых/стражников, индикатор волны осады, ночное затемнение, полоски здоровья строений, панель казармы, указатель к носильщику/логову, тёмная палитра островов 5-6. Тексты ru/ua/en.
* **Нагрузка** (50 комнат, `kingdom-stage3-bench.ts`): ранняя глава 0.0039 мс/комнату/тик, глава 9 0.0100, глава 14 (все здания 3 ур., 20 жителей, 3 стражника, 8 волков, пленные) 0.0146 мс (≈0.15% ядра на комнату), трафик 2.1 KiB/с на комнату в бою против 0.6 в покое. `kingdom-load.ts sim/net` совпадает с этапом 2 (CPU 5.0% на 25 комнат, ~860 Б/с на игрока, event loop p95 2 мс).

## Polish and release preparation

- **Natural abduction.** In goal chapters 11 and 13 a scripted kidnapper spawns ~380 px from a healthy resident, runs up and grabs it (the client shows a red "!" alarm and a hop onto the wolf). After two scripted kidnappers are killed before grabbing, the next one grabs instantly so the chapter can never stall.
- **Rescue and kill credit.** Every kill (player, tower or guard) counts toward `kills`/`kk`/`alpha`; every freeing counts once toward `resc` (the early return on a non-captive state blocks double counting).
- **Lifetime totals.** `life = {kills, resc, trades, grown, waves}` is persisted (optional field of `PersistedRoom` v1), sent in `welcome` and in the `C` event; the victory screen shows them.
- **Campaign end.** After chapter 15 the victory screen shows kingdom statistics and a "continue" button. Free mode keeps building, gathering, trade, growth, raids and rescues. New chapters are added by extending `CHAPTERS` (server) and `CAMPAIGN_DONE` (client; the mirror test enforces it) — progress is not reset.
- **Sound.** `kingdomSound.ts`: WebAudio-synthesised effects, per-sound throttling, on/off switch persisted in `localStorage` (`kingdom.sound`).
- **Flood protection.** Per-socket token bucket in the gateway (40 packets/s, burst 80); excess packets are dropped, sustained flooding disconnects.
- **Tools.** `scripts/kingdom-pg-check.ts` (real PostgreSQL checks), `KLOAD_LATE=1` for `kingdom-load.ts net` (late-chapter rooms: chapter 14, level-3 buildings, guards, captives, 8 wolves).
- **Audit numbers.** 25 rooms / 50 players through real Socket.IO: baseline 4.5% core, ~0.84 KB/s per player; late chapters 7.8% core, ~2.6 KB/s per player.

## 1.2, stage 1: storage, dropping, abduction balance, stronger alpha

- **Storage:** 5 levels, capacity 250 / 500 / 1000 / 2000 / 4000 (`STORAGE_CAP`, `maxLevelOf`). Levels 4-5 have their own prices; the backpack bonus still grows only up to level 3. Old saves keep their contents (the cap only grew). The panel is wider and grouped into categories (materials, food, plants, animals, rare; `STORE_CATEGORY`).
- **Dropping:** socket event `dr` `[code | '*', n?]` -> `KingdomRoom.drop`; resources simply disappear, the server checks everything.
- **Abduction:** a kidnapper stops next to the resident and shows "!" for 3 s (`J`/`j` events); a sword hit cancels it (the wolf retreats for 8 s). Chapters 11 and 13 count each kidnapper once, whether defeated by a player, tower, or guard, interrupted during a grab, or stopped by freeing the captive. Carrier speed -30%, 60 s immunity after rescue, last 3 abducted residents are skipped while others exist, longer cooldowns.
- **Alpha (chapter 15):** hp 44 (solo x0.65). Below 60%: summons helpers (3 co-op / 1 solo) and slams an area with a 1.3 s ground telegraph (`Z` event), the target is random so both players are threatened. Below 30%: rage (+25% speed, slams every 6 s).
- **Measured** (`kingdom-load.ts`): sim 50 rooms 0.254 ms/tick; net 25 rooms 5.1% core, 842 B/s per player; late chapters (`KLOAD_LATE=1`) 7.9% core, 2.6 KB/s per player.

## 1.2, stage 2: clock, living population, health, emotions

- **Clock**: day = 12 real minutes (`CLOCK.dayMs`), shared `clock()`, stops with no players online; market 08:00-23:00; residents sleep at night, guards patrol; lit windows. Old saves start at 07:00.
- **Needs** (`NEEDS`, one aggregated pass every 5 s, no per-resident timers): food/water 0..100, digest `Ns` every 8 s. Hunger or thirst below 25 halves work and stops kid growth; nobody dies of it.
- **Health only from food**: all free regeneration removed (players, residents, guards). Residents eat from storage on their own; players feed from the backpack/storage (`F`), water via the well or storage (`W`). House rest costs stored food.
- **Water**: well (site 14, chapter 2, goal of chapter 8) fills the backpack with 8 units (`w`); river comes in stage 3.
- **Professions** (`JOBS`: woodcutter, farmer, baker): `j` op in a house, slots = 1 + building level, weight 2.5 at the matching building by day. New professions unlock with their mechanics.
- **House panel**: per resident name, wool color (8, from id), age, hearts, food, water, mood, profession.
- **Emotions**: 16 ids, socket `em [id]` -> event `Em [slot, id]` (id only, 1.2 s rate limit per player, 2.6 s display). NPC emotions are derived on the client from needs/time (no network). Art: optional 4x4 sheet `public/kingdom/emotions.png` (cells in `EMOTE_NAMES` order); until it exists the client draws emoji glyphs.
- **Chapter 16 "Silence in the Kingdom"** is only a locked teaser; it opens after the chapter-15 story event (stage 3+). The old time-of-day chapter 16 is not implemented.

## 1.2, stage 3A: the Great Trap (chapter 15) and chapter 16

- Entering the cursed land past x=2680 springs the trap: fast wolves behind (bridge side), a huge alpha in front (120 hp, solo x0.65), shield wolves behind him. Shield wolves block hits from their front 120 degrees (`Bl` event), so attack from the side/back.
- Alpha phases by hp: 1 (>66%) bite + telegraphed dash (`Zd`); 2 (<=66%) + danger zones (`Z`, one per player + random) and reinforcements (fast + shield, `Ph`); 3 (<=33%) rage: faster, 3 zones, dash every 5 s, periodic reinforcements.
- Foxes raid the kingdom `foxStartMs` after the trap springs: one resident every 3.2 s becomes `RES_FOX` (id, age, hp, home, job, needs kept; they neither consume nor produce). Killing the alpha finishes the raid at once and clears the trap; chapter 15 can never end without the raid.
- Defeat: no living player on the cursed land for 8 s resets the fight (alpha back to full hp), the raid keeps going.
- Persistence: `story15` (2 raid running, 3 done). Wolves are not saved; the fight is re-created on re-entry. Welcome carries `story` for reconnects.
- Old kingdoms that already finished chapter 15 (chapter >= 16, no `story15`) get a short intro: the raid runs 6 s after the first player joins, no battle, no repeat rewards.
- Chapter 16 "Silence in the Kingdom" (gather 30 wood / 20 stone / 15 food by hand, no residents needed). `CAMPAIGN_TOTAL` = 25; until all chapters exist the finish screen says "to be continued".
- Emotion sheet `public/kingdom/emotions.png` (4x4, order = `EMOTE_NAMES`): joy, sad, anger, fear, hunger, thirst, sleep, wound, love, cheer, surprise, question, hello, laugh, ok, help.

## 1.2, stage 3B: river, fishing, dock, two-seat boat (chapters 16-18)

- **World:** water channel `NAV` (rect `x 1100..1740, y 1625..2690`); the client draws water (colour by time of day), waves, reeds, sand, lilies, jumping fish and the boat wake purely client-side. Fish are NOT server entities. Territory 7 (fox island, chapter 18) has no bridge and no nodes (the node hash is unchanged); it shows fox tracks, crates and a flag.
- **Dock:** SITES id 15 (chapter 17, wood 20 / stone 8). Ops via `use`: `R` makes the rod (wood 4), `B` builds the boat (chapter >= 18; wood 30 / stone 8 / food 6, scaled in solo). Max one boat per kingdom.
- **Fishing:** per-player state only. Socket `fs` casts / hooks / reels in. Events `Fc Fb Fg Fm Fx`. Species k (crucian) 60%, o (perch) 32%, g (golden) 8%. Allowed within 130 px of water (shore, dock, boat). Fish are storable, edible, sellable. Fisherman is job 4 at the dock.
- **Boat:** socket `bd` boards/leaves. Pilot (role 1) steers with the joystick, the hull turns toward the heading at 3.2 rad/s; passenger (role 2) sits behind and may fish/emote. Pilot disconnect hands the helm to the passenger. Position persists (`boat`, `boarded`); an invalid saved position falls back to the dock. Aboard players are not wolf targets. Snapshot player row index 10 = boat role; events `Bb Bm Bd`.
- **Story:** clues 0-8 (`Cl` event, bit mask in `clues`), chapter 16 (clues + supplies), 17 "Tracks by the River" (dock, rod, 3 fish, provisions), 18 "Sea Voyage" (boat, board, three crossing clues). `CAMPAIGN_DONE = 19`; the finale screen is shown only when all 25 exist. Chapters 19-25 are not started.
- **Alpha fix:** a player's death during the Great Trap heals the alpha by 20% of max HP (`TRAP.deathHeal`), so free respawns cannot grind it down.
- **Load (25 rooms, 50 players):** scenarios `KLOAD_SCENE=alpha|fish|boat node --expose-gc ... kingdom-load.ts net 25 20`; the script prints heap after GC before/after the window.

## Text chat

Socket `ch` (string, max 250 chars, control chars stripped, 700 ms cooldown) -> event `Ch [slot, text]`. The room keeps the last 50 messages in memory only (`chatLog`, sent in welcome as `chat`); nothing in PostgreSQL. The client shows a glass window, an unread badge on the 💬 button, 4 s bubbles over sheep, and ignores game hotkeys while an input is focused; the window rises above the mobile keyboard via `visualViewport`.

## 1.2, stage 3C: fox island, rescue, ferry, garden, wool (chapters 19-22)

- **Fox island (territory 7):** the settlement (houses, dock, market stalls, storages, towers, cages, locked fortress gate, red flags, lanterns, lit windows at night) is client-only scenery. Server-side hostile foxes: patrol (2), armed guard (3), prison guard (4); simulated only while a player is on the island, started at chapter >= 19. Traders and villagers are neutral decor (client). Zone guards defeated -> `foxCleared` bit (persisted).
- **Captives:** residents with `RES_FOX` get a persisted `cell` (1 market, 2 cages, 3 fortress, locked for now). Socket `fr` opens a cleared zone: residents -> `RES_WAIT` (5). Real resident ids are kept; name, wool colour (id), age, hp, job, home, food and water are untouched. New states: `RES_BOAT` (6), `RES_HOME` (7).
- **Ferry:** socket `ld` loads waiting residents near the island (cap `FERRY.cap` = 6) or, at the home dock, unloads them (they walk home for 9 s, then `RES_OK`). Passengers persist with the boat; without a boat in a save they return to the island; `RES_HOME` is restored as `RES_OK`.
- **Garden (site 16, chapter 22):** 12 beds; ops via `use`: `T` till (hoe), `S` sow (seed from backpack), `A` water (can + water), `V` harvest, `M` make tool (hoe/can/shears), `E` free seed box when no seeds exist anywhere. Growth is computed lazily from room time and only while wet (no per-bed timers); farmers re-wet beds during the needs pass.
- **Wool:** socket `sr` [id] shears an adult healthy resident (shears required); 2 wool, regrows after 6 min of room time.
- **Resources:** `u` mushrooms (12 spots near forest trees, ch >= 19), `e` seeds, `v` carrot, `t` potato, `d` tomato, `l` wool: backpack, storage, market. Honey and crystals are intentionally not added (no gameplay yet).
- **Jobs:** 5 farmer, 6 shearer (garden), 7 gatherer (storage), 8 miner (forge); work-only buildings produce only with workers, by day.
- **Chapters:** 19 explore (clues 9-12), 20 guards + free first group, 21 ferry home, 22 garden/harvest/wool/provisions. `CAMPAIGN_TOTAL = 30`; 23-30 not started. Goals of kind `stat` never dead-end (need is capped by the number of rescuable residents).

## Динамическое возрождение деревьев и камней

- Дерево, камень и руда после добычи возрождаются в новой случайной точке **своего** острова, с прежней задержкой (45 / 60 / 70 с). Кусты и плодовые деревья остаются на месте.
- Место выбирает только сервер (`kingdom.resources.ts`): не в воде, не у мостов, причалов, проходов, построек (в том числе будущих), сюжетных мест, вещей игроков, трав и грибов; не ближе 56 от других узлов (на тесных островах 48); по возможности не ближе 240 от игроков. Проб на поиск не больше 64, поисков не больше одного за тик.
- Запас: если на острове готово меньше половины узлов вида (65%, когда ресурс нужен по главе; +1 за напарника), ближайшие отрастают не позже чем через 10 с.
- Добавочные узлы (`EXTRA_NODES`, дописаны после старых индексов): главный остров +14 камней и +6 деревьев, лесопильный +4 камня, фермерский +3, фруктовый +3.
- Протокол и БД: `mv: [индекс, x, y][]` в welcome и в сохранении; событие `n [индекс, остаток, x?, y?]`. Миграция БД не нужна, старые сохранения читаются как есть.

## Орёл и овечки игроков

- Орёл выбирает малыша на улице или овечку игрока примерно поровну. Летящих, в лодке, на палубе и в помещении не трогает.
- Не отбежал и не прикрылся щитом: орёл поднимает овечку (2,4 с), отпускает, она падает (0,7 с) и разбивается. Дальше обычная смерть.
- Попадание по орлу, пока он несёт, спасает: овечка приземляется целой и с грузом.
- Событие `Ep [слот, фаза, мс]`: 1 - поднял, 2 - падает, 0 - на земле.
