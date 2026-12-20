# Kingdom lobby: final visual update

- Art: `apps/web/public/kingdom-lobby/` (built by `apps/web/scripts/kingdom-lobby-assets.py` from the supplied asset folder: banner trimmed of baked corners, `new-kingdom.webp` with the dark background removed, soft glow kept as partial alpha).
- Card stage art is picked from the real current chapter via `kingdomLobbyStages.ts` (chapters 1-5 early, 6-15 middle, 16+ advanced, last stage kept after the campaign). Add stages by appending to `KINGDOM_STAGES`.
- Banner title is localized HTML text on the sign (font: Kurale via `next/font`, self-hosted at build), sized with container units so it fits at any width.
- Checked in the real `/games/kingdom` route (real auth gating, real KingdomGame code) with the backend responses mocked at the network layer: 0/1/3/10 kingdoms, solo/coop/pending, long names, widths 320/360/375/390/430/820/1280, RU/UA/EN, no horizontal overflow. The backend itself, Socket.IO, iOS Safari were not run.
