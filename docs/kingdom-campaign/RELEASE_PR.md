# Sheep Kingdom: release chapters 1–13 (sub-chapters 1–60)

## Summary
- Opens production up to sub-chapter 60 (`PRODUCTION_LAST_BLOCK` 3 → 4). Chapters 14–26 stay closed.
- Reworks chapters 1–13. Internal sub-chapter IDs are unchanged and saved progress is kept.
- No database migrations and no new dependencies.

## Changes
**Chapters 1–9**
- Targeted goal, map and reward fixes; chapter 9 split so that big-chapter numbering matches the design.
- The ancient map is found in sub-chapter 30 and deciphered in 31.

**Chapter 10–11, beyond the horizon**
- Hand-built ship with automatic material delivery.
- Three sea routes: underwater wreck with the squid, raccoon pirates, shipwreck.
- Pirate chase and battle, capturing and towing the pirate ship, captivity and stealth escape.

**Chapter 12, uncharted waters**
- Wreck → island survival → signal fire → rabbit ship → voyage to the Rabbit Kingdom.
- The wrecked ship no longer reappears at home.

**Chapter 13, the Rabbit Kingdom**
- Gate, maze and trial puzzles, all completable solo.
- Rabbit café with its own currency (carrot coins, not rubies), buying a new ship, sailing home and back.
- After sub-chapter 60 the player keeps playing freely; nobody is moved into a closed territory.

**Achievements and rubies**
- Server-side achievements, once per account, with an in-game collection.
- Campaign ruby budget is 3240 (was 3000). Achievement rubies are on top of it.
- Newly paid sub-chapters are not back-paid to players who already passed them.

**Overview map**: shows the home ship (home, at Warren, or destroyed) and the captured ship separately.

## Behaviour changes for existing saves
- A save that finished sub-chapter 50 is moved to the Rabbit Kingdom on next login and can sail home only after sub-chapter 60.
- Saves that never went through the new wreck keep their ship.

## Check before deploy
- If production has admin overrides for `reward:*`, their sum must be reconciled with 3240, otherwise further reward edits are rejected.

## Draft values, not yet approved
- Café: ship 600 coins, dishes 8–18, tip up to 4, build cost 60 wood and 40 stone; café opens at sub-chapter 59.
- "Quieter than a shadow" achievement: 50 rubies.
- Dive gear and fire arrow recipes, squid and captain HP, dinghy cost.

## Not included
- Selling or upgrading the captured ship.
- Maze and race achievements.
- Chapter 1 reward of 20 rubies (marked "to confirm" in the design; currently 0).

## Testing
- Typecheck and production build of backend and web pass.
- Backend Jest: 2078 passed, 58 skipped. Web Vitest: 1094 passed, 4 skipped.
- **Not tested in a browser or in the running game**: cutscenes, overview map, café, puzzles, mobile, gamepad and co-op need a manual pass before deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
