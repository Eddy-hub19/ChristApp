# Agent status: campaign expansion (night run)

Branch: `feat/kingdom-campaign-expansion` (from `main`). No merge, no deploy. Bethlehem work is untouched.

## Current chapter
Big chapter 11 "Кораблекрушение" is DONE (block 3, internal chapters 41-50). Next: big chapter 12 "Королевство кроликов".

## Done
- 10.1: the secret archive door was never drawn (only a button appeared when standing on the exact spot). Now a glowing runed arch with a light pillar and a lamp marks the entrance in the temple's first hall (from chapter 31). Goal text fixed earlier ("Исследуй тайный архив").

- Chapter 11 (41-50): island zone 4 (`ISLE` in kingdom.config.ts), goal kind `zp` (inspect points of a zone), storm trigger when the ship leaves the bay in chapter 41 (ms bit 16), forced landing on the isle, crab waves (nest, night watch x3), beacons that must be lit in a fixed order (a mistake puts all out), rescue raft unlocks the exit. Canvas renderer `kingdomCastaway.ts` (sea, sand, palms, wreck, lighthouse, braziers, night/storm darkness). RU/UA/EN texts, 3 new dialogs (16-18), campaign map nodes (sea chain beyond the horizon gate).

## Current task
Start chapter 12 (new block 4, internal 51-60).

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
