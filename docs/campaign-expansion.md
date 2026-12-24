# Campaign expansion foundation

The campaign is a sequence of **story blocks**. Block 1 is the existing internal chapters 1–30 (9 big chapters). Later blocks are added by game updates. No chapters 31+ exist in production yet.

## Model

| Set | Meaning |
|---|---|
| published | block is in the registry, `contentReady`, and `publishAt` has passed |
| available (per room) | published **and** the previous block is completed; plus any block the room already entered (progress is never taken away) |
| completed | chapters below the room's current chapter |

"Campaign done" is the state `chapter = end + 1`, where `end` is the last available chapter. When the next block becomes available, that same state simply becomes the first chapter of the new block: no reset, no re-granted rewards (`KingdomReward` is unique per user and chapter), play time of the finished block stays frozen.

Chapter numbers are global and permanent. Saves still store only the current chapter number.

## Server (authoritative)

- `apps/backend/src/kingdom/kingdom.campaign.ts`: `CAMPAIGN_BLOCKS` registry, `availableEnd`, `chapterDefOf` (binary search, fine for 100+ chapters), `campaignView`, `endForSaved`.
- `KingdomRoom` keeps `campaignEnd`; `setChapter` clamps to `end + 1`, `checkChapters` runs up to `end`, `refreshCampaign()` reopens a finished room when a block is published. The 10 Hz simulation is unchanged.
- Notice: `campaignSeen` is persisted in the room state (`cs`, optional). `welcome.campaign = { end, blocks, notice }`. Event `cmp` announces a newly opened block to online players; client acks with `cba [blockId]`. Until acked, the notice repeats on re-entry; after the ack it never shows again (also after a server restart).
- `list` items carry `end`, so the lobby shows progress against the available content.
- Future blocks are never sent to the client: `blocks` contains only available blocks.

## Client

- `campaign/campaignBlocks.ts`: `CLIENT_BLOCKS` (big chapters of each block + lazy `load()`), defensive `parseCampaignView`, `createBlockLoader`, `useBlockAssets`.
- A block's module is fetched with a dynamic `import()` only after the server reports the block as available. Unavailable territories are not loaded, drawn or simulated.
- Counters (`arcsDone`, `subsDone`, ... in `campaignArcs.ts`) take `end` and default to the end of block 1.

## Adding a block (checklist)

1. Server: append a block to `CAMPAIGN_BLOCKS` (`first = previous.last + 1`, chapters `first..last`, `contentReady: true`, optional `publishAt`), plus the game content itself.
2. Client: append a `ClientBlock` to `CLIENT_BLOCKS` (arcs with global chapter ranges, `load: () => import("./block2")`), and the `chapters.arcs.N.*` / `chapters.list.N.*` texts in ru/ua/en.
3. Not done yet (needs real content): map island scene and `MAP_NODES` for the block, delivered through `BlockAssets.nodes`; world territories for chapters > 30 on the server.

Tests use fixture blocks only (`kingdom.campaign.spec.ts`, `campaignBlocks.test.ts`).
