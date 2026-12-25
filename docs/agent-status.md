# Agent status: campaign expansion (night run)

Branch: `feat/kingdom-campaign-expansion` (from `main`). No merge, no deploy. Bethlehem work is untouched.

## Current chapter
Big chapter 11 "Кораблекрушение" is DONE (block 3, internal chapters 41-50). Chapter 12 "Королевство кроликов" (block 4, internal 51-60) is DONE. Chapter 13 "Проклятые болота" (block 5, 61-70) is DONE. Next: big chapter 14 "Хранитель болот" (boss).

## Done
- 10.1: the secret archive door was never drawn (only a button appeared when standing on the exact spot). Now a glowing runed arch with a light pillar and a lamp marks the entrance in the temple's first hall (from chapter 31). Goal text fixed earlier ("Исследуй тайный архив").

- Chapter 11 (41-50): island zone 4 (`ISLE` in kingdom.config.ts), goal kind `zp` (inspect points of a zone), storm trigger when the ship leaves the bay in chapter 41 (ms bit 16), forced landing on the isle, crab waves (nest, night watch x3), beacons that must be lit in a fixed order (a mistake puts all out), rescue raft unlocks the exit. Canvas renderer `kingdomCastaway.ts` (sea, sand, palms, wreck, lighthouse, braziers, night/storm darkness). RU/UA/EN texts, 3 new dialogs (16-18), campaign map nodes (sea chain beyond the horizon gate).

- Chapter 12 (51-60): underground rabbit city Warren (zone 5). New data-driven story-zone engine (`kingdom.story.ts`: per-zone rules for waves, after-victory points, prerequisite points, ordered sequences with optional time limit), art registry `kingdomZoneArt.ts` (one module per zone), critter skins `kingdomCritters.ts`. Race against time (9 s), moon-phase beds, mold-ling waves, clue chain -> accusation, council pact, festival. 3 dialogs (19-21).

- Chapter 13 (61-70): swamp zone 6, theme kit `kingdomThemeKit.ts` (theme -> ZoneArt, generic marker catalogue), wisps in order on a timer, stepping stones, leech waves, witch's hut, herbs, tower steles, heart-of-the-marsh 3-wave fight.

## Environment note
Another Claude session used the main folder (branch chore/small-changes) and parked my WIP as a commit. To avoid clobbering each other I now work in a separate clone (scratchpad `night`, same remote, node_modules symlinked). Pushes go to origin/feat/kingdom-campaign-expansion.

- 10.1 critical fix (merged to main, PR #414): the archive scene broke once the reading room opened. Server playthrough spec `kingdom.story.play.spec.ts` covers chapters 11-13. Do not commit the root `node_modules` symlink.

## Current task
Chapter 14 «Хранитель болот»: multi-phase boss (new boss wave plans in story rules).

## Problems
- (none yet)

## Decisions
- Big chapters 11+ are new campaign blocks (10 internal chapters each = 10 sub-chapters per big chapter).
- Stranding story: during chapters 41-50 the party is moved to an off-map island zone; the exit opens in 50.
- Content is data-driven: server `kingdom.block3.ts`, client mirror `campaign/block3/`.

## Last commit
(see git log; one commit per big chapter)

## Next
Chapter 11 -> 12 "Королевство кроликов" -> 13 "Проклятые болота" -> 14 "Хранитель болот" -> more.

## Update: chapter 14
Chapter 14 «Хранитель болот» (block 6, 71-80) DONE: drowned temple zone 7, boss plans (waves with per-round composition; hp>=30 = big boss, phases announced by Zq event), echo guards, root/mirror/lamp puzzles, oath renewal ending. Next: chapter 15.

## Update: chapter 15
Chapter 15 «Затонувший город» (block 7, 81-90) DONE: underwater zone 8, bells on a timer, pearl pedestals, eel waves, Leviathan eel boss. Pipeline per chapter: spec file -> newchapter.py (zone, rules, block, registries) -> apply_gen.py (RU/UA/EN) -> art module (themedArt). Next: chapter 16.

Chapter 16 «Пустыня миражей» (block 8, 91-100) DONE: desert zone 9, false/real mirages in order, scorpion waves, sandstorm flag run, sphinx riddle (rune order), Guardian boss. Next: chapter 17.

## Глава 17 «Гробница Золотого Руна» (101–110)
Зона 10 `tomb`, блок 9: рычаги/руны/весы/звёзды по порядку, забег на время, мумии и босс Золотой Баран. Next: глава 18.

## Глава 18 «Ледяные горы» (111–120)
Зона 11 `frost`, блок 10: мост на время, руны, волки, гонка флагов, сияние, босс Снежный Дух. Next: глава 19.

## Глава 19 «Вулканическая кузница» (121–130)
Зона 12 `forge`, блок 11: клапаны на время, наковальни, големы, лавовые островки, горны, босс Огненный Кузнец. Next: глава 20.

## Глава 20 «Небесный архипелаг» (131–140)
Зона 13 `sky`, блок 12: потоки ветра, стелы ветров, гарпии, прыжки по облакам, маяки, босс Король Бурь. Next: глава 21 (последний свободный диалог 30).

## Глава 21 «Лес духов» (141–150)
Зона 14 `spirit`, блок 13: фонари на время, стелы предков, тени (4 волны), тропа огней, костры, босс Древний Дух. Без нового диалога: ёмкость DIALOGS исчерпана (ids 0–29, DIALOG_MAX = 30 записей), глава 21 и далее идут без диалогов. Next: глава 22.

## Глава 22 «Город часовщиков» (151–160)
Зона 15 `clock`, блок 14: рычаги ключа/пружины на время, шестерни по порядку, автоматоны (4 волны), циферблаты, босс Главный Хронометр. Без диалога. Next: глава 23.

## Глава 23 «Звёздная обсерватория» (161–170)
Зона 16 `stars`, блок 15: линза на время, созвездия по порядку, кометы (4 волны), метеорный дождь, три звезды, босс Пожиратель Звёзд (3 фазы). Без диалога. Next: глава 24.

## Глава 24 «Крепость Тёмного Короля» (171–180)
Зона 17 `fortress`, блок 16: мост на время, три печати по порядку, рыцари тьмы (4 волны), дождь стрел, три огня, босс Тёмный Король (3 фазы). Без диалога. Next: глава 25 (финал).

## Глава 25 «Рассвет» (181–190, финал)
Зона 18 `dawn`, блок 17: зарницы на время, стелы героев, эхо врагов, последний забег, огни рассвета, 5 волн стражи, финальный босс Тень Короля в 5 фаз (босс, два мини-босса, босс). Без диалога. Цель из 25 больших глав достигнута.
