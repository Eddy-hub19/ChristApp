# Sheep Kingdom — Logistics Update

## Cart (levels 1–4)
- Capacity 30 / 45 / 60 / 90. Upgrade cost: 30w+10i, 60w+25i, 100w+50i (paid from the warehouse). The first level is the existing build cost.
- Upgrade at the forge (cart must be driven there). Server-atomic, no level skipping (the client sends the expected next level, so two simultaneous requests spend once). Cargo, position and riders are kept.
- Taking cargo from the cart into the backpack is allowed from level 2 only (enforced on the server, error `lvl`). Level 1: warehouse load/unload only; UI shows «Доступно со 2-го уровня телеги».

## Portable chest
- 12 wood + 3 iron at the sawmill (iron must be unlocked), capacity 24, max 4 per kingdom, permanent ids.
- Pick up / put down / open (ground only). Blocked while carrying: cart, wings, gathering, attacks, fishing, guard, second chest.
- Carrier death / disconnect / leaving / sea disconnect: chest is dropped at a safe land spot. Not placeable in water, indoors, or on buildings / other chests.

## Protocol
- `ct` array actions `['put'|'take', code, n]`; `u` ops `U` (upgrade), `K` (craft chest), `c+`/`c-` with code and n; chest channel `cb` (`pick`, `place`, `put`, `take`); events `Ct` (cargo, level), `Cs` (chest state).
- Persisted: cart level and cargo, chests (id, position, contents). Old saves load with level 1 and no chests.

## Checks
- Backend: jest `src/kingdom` 612 passed (new: room.logistics 22+ tests, real socket.io race test), tsc, eslint, nest build clean.
- Web: tsc clean, vitest 206 passed (15 new logistics tests, config parity), eslint 0 errors / 43 warnings (same as baseline), `next build` OK.

## Not covered
- No real devices, and no full app session with a real database. The UI screenshots come from an isolated render of the real components with real world state, not from a live server. Server restart is covered by serialize/restore tests only.
