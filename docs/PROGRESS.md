# Progress

The checklist for the first release (build prompt: `scaredy-loafs-build-prompt.md`, design: `docs/DESIGN.md`).
Tick items as they land so work can resume exactly here after a break or a context reset.

## 0. Setup
- [x] Repo layout matching the owner's games (Vite + TS + canvas 2D, own repo, `ready` branch, games repo publishes `site/`)
- [x] Research copied to `docs/research/`
- [x] DESIGN.md, PROGRESS.md
- [x] DECISIONS.md, CONTENT_FORMAT.md, generated CONTENT.md
- [x] CLAUDE.md, README.md

## 1. Core run
- [x] Seeded RNG streams, number formatting
- [x] Map parsing (ASCII), routes, spots, light
- [x] Stacks: roles, might, height, merge, move, reorder, shuffle fee, send home, undo
- [x] Scare types: Loud, Spooky (shadows), Pesky, Startle, Aww; looming shadows
- [x] Predators: nerve, behaviours (10 types), flee, stampede chains, knockback
- [x] Waves, pack leaders, Big One at wave 100, pantry, run end
- [x] Call, invite, boosts, treats (pick 1 of 3, reroll, bad-luck protection), Big Friend
- [x] Together bonus, courage, gulps, targeting modes
- [x] Run save/resume mid-run

## 2. Meta
- [x] Profile, currencies, records, best-wave flag, milestones
- [x] Workshop tracks (soft cap, staggered costs, milestone bumps)
- [x] Schoolhouse research (slots, queues, offline progress, cap 8 h)
- [x] Nursery: species unlocks, visitors, adoption, rare colourings with pity, leaders
- [x] Leader XP/levels/quirks; friendships and scenes
- [x] Field Journal (critters, predators w/ observed behaviours, Big Ones, combos, story)
- [x] Hidden combos (44)
- [x] Lookout Tree: records, stars, stats, run history

## 3. Content
- [x] 18 species × roles, named leaders, colourings
- [x] 10 predators
- [x] 18 levels (maps, twists, lights, rosters) in 3 regions
- [x] 18 Big Ones (scenes, buildings, bonuses, Big Friend abilities)
- [x] 40+ treats
- [x] Story scenes and village chatter
- [x] Star tiers
- [x] Decorations

## 4. Village
- [x] Village scene: buildings with 5 looks, wandering/napping critters, Big Ones lounging
- [x] Decorating (place anywhere, move, store)
- [x] Chores: garden, pantry sorting, brushing/petting

## 5. Polish
- [x] Pixel art: critters, predators, Big Ones, tiles per region, UI icons
- [x] Audio: music per region, sfx, ambience, mixer
- [x] Juice: stampede feedback, merges, number pops scaled to gain

## 6. Comfort & accessibility
- [x] Settings (all of DESIGN §8), Low-stim preset, handedness, text size, palettes, brightness
- [x] Auto-pause, frame-rate drop when paused/idle/hidden
- [x] Automation: auto-call, auto-merge, favourite treats, scouting, Easy Chair

## 7. Saves
- [x] Versioned save + migrations, localStorage + IndexedDB, 3 rolling backups, never wipe
- [x] Export/import (file + text), storage.persist, iPhone install note
- [x] PWA manifest, icons, service worker, offline

## 8. Balance
- [x] Headless simulator + 3 bots, report in docs/balance/
- [x] Tuned to pacing targets

## 9. FlashGames
- [x] `?flash=` mode, flash.json, tests; FlashGames rotation.json entry

## 10. Tests
- [x] Unit tests (rules, content integrity, saves)
- [x] Playwright phone + desktop: start, run, stack, merge, pause/resume, save/reload mid-run, run end, village

## 11. Ship
- [x] GitHub repo roamingjackmans-pixel/scaredyloafs, ready workflow
- [x] games repo: library.json entry, card + clip (recipe, capture, webp), push
- [x] Live check at phone and desktop sizes (loads, plays, saves, installs)

## 12. After release
- [x] Improvement pass
- [x] Bug hunt
- [x] Speed pass
- [x] Tests, redeploy, re-record clip if changed, live check

## Later requests
- [x] Village detail, a pantry that stands out from the lane, and a Town Style shop (owner, 2026-11-27)
- [x] Installable offline play that syncs on reconnect; optional Shoallhell sign-in, friends list and cloud save
      between PC and phone (owner, 2026-11-27)
- [x] Five playstyles, four species each, best style within ~20% of the third best (owner, 2026-11-27)
- [x] Collar charms: random perks with downsides, Scrap to Starlight, more for longer runs, keep or sell on the
      summary, a searchable 1000-charm chest, worn on pets, counted in level difficulty (owner, 2026-11-27)
- [x] Shoallhell server deploy with the `/sl` routes, so cloud saves work on the live site (owner's OK, 2026-11-27)
- [x] Stat tips everywhere, a ten-wave tutorial, an interactive village tour, replay in Settings (owner, 2026-11-27)
- [x] No sideways tilt on arrivals; scared predators vanish in a puff (owner, 2026-11-27)
- [x] One save per account, start a run on one device and finish it on another (owner, 2026-11-27)
- [x] Four team-wide charm slots; the Charm Chest is a village building (owner, 2026-11-27)
- [x] Picnic Plates card game in the Pantry; one new building per run; no "you can afford" lines (owner, 2026-11-27)

## Notes for next time
- The steady bot meets a long plateau around wave 50 on Snowball Slope and Winter's Heart (docs/balance/report.md):
  gradual leaks rather than one cliff. Watch real play there before retuning.
