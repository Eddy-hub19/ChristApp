# Kingdom Campaign Explorer (vertical slice: chapters 1-2)

Живая изометрическая карта прохождения королевства. Не картинка: канвас рисует настоящий мир игры
(острова, мосты, площадки зданий, ресурсы из `generateMap`, спрайты `kingdomSprites`/`kingdomBuildings`).

## Файлы (`apps/web/src/components/KingdomGame/campaign/`)
- `campaignConfig.ts` - узлы глав, сегменты дороги, границы мира, `lastMapChapter`, `MAP_TERRITORIES`. Новая глава = узел + сегмент + (при необходимости) остров.
- `campaignProgress.ts` - состояния done/current/locked, золотая дорога, открытость острова, построено ли здание (из реальных данных `current` и живых целей).
- `campaignScene.ts` - декор из генератора игры (детерминированный по коду комнаты), пни после главы 1.
- `campaignWorldRenderer.ts` - один canvas: вода, острова, дорога, здания, жители, дым/флаги/свет окон, туман (плавное рассеивание), облака. Кадры только при взаимодействии или анимации, ~30 fps, пауза при скрытой вкладке, dispose при закрытии.
- `campaignCamera.ts`, `useCampaignCamera.ts` - pan, pinch, колесо, плавный перелёт, защита от случайных тапов при перетаскивании.
- `KingdomCampaignMap.tsx` - DOM-слой: узлы, реальные скины овец, нижняя панель, кнопки «вся карта» и «к текущей».

## Что проверено
tsc, vitest (KingdomGame 231 тест), eslint (0 ошибок), скриншоты 390x844 и 1280x800 в реальном маршруте `/games/kingdom` с моком API.

## Не сделано / ограничения
Главы 3-30, водопады, горы, территории врагов; декор использует сид от кода комнаты, а не серверный; жители декоративные; не проверено на реальном backend, iOS Safari и слабых телефонах.

# Campaign Map 2.0 — all 30 chapters

**Data.** The map renders the real game world: a `KingdomWorld` is built from a synthetic welcome message (`campaignData.ts`) so the game's own island/building/piece/creature drawing code runs unchanged. Sources: `/kingdom/list` now returns an optional `map` summary (seed, built sites + levels, residents, beasts, fort, hens/ancient/zone rows, rewarded chapters; `apps/backend/src/kingdom/kingdom.summary.ts`); in the game the same summary comes from the live world (`snapshotOfWorld`). Old saves without `map` fall back to what completed chapters' goals confirm (`confirmedBy`); residents are never invented.

**Config (add chapter 31+).** `campaignConfig.ts`: add an entry to `CHAPTER_PLACES` (game coords, optional `territory`, `cam`, `boss`, `scene`, `via`), a territory in `kingdomMap.TERRITORIES` if needed, sea links in `SEA_LINKS`. Routes (`campaignRoute.ts`) are generated automatically: land roads avoid buildings, bridges are reused, sea gaps become dashed voyage routes.

**Rendering.** One canvas loop (`campaignWorldRenderer.ts`): LOD by zoom, culling, bounded caches (islands 6M px, pieces 1.6M px), soft fog mask (`campaignFog.ts`), waterfalls, water/river flow, clouds, smoke/windows/flags, real residents. Underground scenes (mine ch27, temple ch30) are separate isometric scenes with fade transition. `dispose()` frees only own resources.

**Verification.** `npx vitest run src/components/KingdomGame/campaign` (config invariants for all 30 chapters, routes, progress, data, camera, draw-smoke of every chapter and scene on a fake canvas). Real Socket.IO: `apps/backend/src/kingdom/kingdom.map.socket.spec.ts` (`KINGDOM_MAP_FIXTURES=<dir>` also dumps a real welcome/list that `realServer.test.ts` consumes).

**Limitations.** Not tested: WebKit/real iOS, full browser run against Postgres-backed backend, `next build` (would clobber a running dev server's `.next`). Pieces use the shared game raster at scale 2; very low-end phones may want the `saver` graphics mode.
