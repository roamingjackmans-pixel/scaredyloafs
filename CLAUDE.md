# CLAUDE.md — Scaredy Loafs

A cozy, deep, endless critter tower defense (README.md). Tiny critters climb onto each other's shoulders to look big
and scare hungry predators off; predators are never hurt. Phone-first portrait, installable PWA, plays offline,
saves on the device first, with optional cloud sync through a Shoallhell account (game id `sl`). Browser game: Vite + TypeScript, canvas 2D for the field and village, DOM for menus. Hosted at
`https://josephjackman.com/games/scaredyloafs/` (the games repo publishes this repo's `ready` branch).

The game is built to be restful: comfort rules (docs/DESIGN.md §8) are requirements, not polish. Never add health or
medical claims, guilt wording, timers that punish, streaks, dailies, ads or purchases.

## Source of truth (read in this order)
1. `docs/DESIGN.md` — rules, numbers, pacing targets, comfort and accessibility
2. `docs/DECISIONS.md` — why things are the way they are (D1 onward)
3. `docs/CONTENT_FORMAT.md` — how to add content; `docs/CONTENT.md` is generated (`npm run content`)
4. `docs/balance/report.md` — the simulator's latest pacing numbers
5. `docs/PROGRESS.md` — the original build checklist
6. The research reports and the original build brief are the owner's private notes: kept locally (git-ignored),
   never committed or published.

## Rules that are easy to break
- No `Math.random()` in `src/core` or `src/data`: runs use seeded streams (`src/core/rng.ts`), so a saved run resumes
  exactly and FlashGames days are the same for everyone. Rendering may use it for decoration.
- Content is data (`src/data/*`); systems never special-case an id. A new region is a data change.
- `RunState` and `Profile` stay plain JSON. Change the save shape → bump `PROFILE_VERSION` and add a step in
  `migrate()` (`src/core/save.ts`). Never wipe or overwrite a save that failed to load.
- Every tuned number is in `src/data/balance.ts`. After changing balance: `npm run calibrate` (rewrites
  `src/data/curve.ts`, ~10 min), then `npm run balance` (rewrites `docs/balance/report.md`).
- No flashes faster than 3 a second, no big bright or red full-screen effects, no screen shake by default. Every
  setting applies instantly and persists. Touch targets ≥ 44 px; nothing needs a long press or a precise drag.
- Playstyles (`src/data/styles.ts`) stay balanced: `npm run balance` reports best/third-best (keep ≤ ~1.2). Charm
  perks (`src/data/charms.ts`) only ever change stats through mods, in the additive `charm` layer.
- Cloud sync (`src/net/`) never blocks play and never overwrites progress from a fresh device; the server routes
  live in `C:\dev\Shoallhell\server\index.js` (`/sl/me`, `/sl/profile`).
- FlashGames (`?flash=`, `src/flash/`) must never read or write the save or touch the account; keep `tests/e2e/flash.spec.ts` green and
  `public/flash.json` ids stable.

## Commands
```powershell
npm run dev                 # Shoallhell server :3031 (from ..\Shoallhell, if present) + Vite :5186; open /games/scaredyloafs/
npm run dev:client          # Vite only (launch config "scaredyloafs-dev"): plays offline, accounts unavailable
npm run typecheck; npm test # unit and content tests
npm run test:e2e            # Playwright at phone and desktop sizes (npx playwright install chromium once)
npm run build               # dist/ with the service worker
npm run balance             # bot campaigns -> docs/balance/report.md (~3 min)
npm run calibrate           # retune per-level difficulty -> src/data/curve.ts (~10 min, parallel trials)
npm run content             # docs/CONTENT.md from the data
node scripts/make-icons.mjs # app icons
```
Dev tools: `?debug` shows a debug panel (skip time, add currency, jump to any level or wave, reveal the journal).
In development `window.__sl` is a handle on the app (`__sl.run()` is the running run).

## Shipping
Push `main` → `.github/workflows/ready.yml` checks, builds and force-pushes `site/` to the `ready` branch → the games
repo (`C:\dev\DungeonJoe`) picks it up within 10 minutes, or right away with
`gh workflow run deploy.yml -R roamingjackmans-pixel/games`. The games-page clip recipe is
`C:\dev\DungeonJoe\deploy\previews\recipes\scaredyloafs.mjs`.
