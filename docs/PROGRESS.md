# Progress

The checklist for the first release (build prompt: `scaredy-loafs-build-prompt.md`, design: `docs/DESIGN.md`).
Tick items as they land so work can resume exactly here after a break or a context reset.

## 0. Setup
- [x] Repo layout matching the owner's games (Vite + TS + canvas 2D, own repo, `ready` branch, games repo publishes `site/`)
- [x] Research copied to `docs/research/`
- [x] DESIGN.md, PROGRESS.md
- [ ] DECISIONS.md, CONTENT_FORMAT.md, generated CONTENT.md
- [ ] CLAUDE.md, README.md

## 1. Core run
- [ ] Seeded RNG streams, number formatting
- [ ] Map parsing (ASCII), routes, spots, light
- [ ] Stacks: roles, might, height, merge, move, reorder, shuffle fee, send home, undo
- [ ] Scare types: Loud, Spooky (shadows), Pesky, Startle, Aww; looming shadows
- [ ] Predators: nerve, behaviours (10 types), flee, stampede chains, knockback
- [ ] Waves, pack leaders, Big One at wave 100, pantry, run end
- [ ] Call, invite, boosts, treats (pick 1 of 3, reroll, bad-luck protection), Big Friend
- [ ] Together bonus, courage, gulps, targeting modes
- [ ] Run save/resume mid-run

## 2. Meta
- [ ] Profile, currencies, records, best-wave flag, milestones
- [ ] Workshop tracks (soft cap, staggered costs, milestone bumps)
- [ ] Schoolhouse research (slots, queues, offline progress, cap 8 h)
- [ ] Nursery: species unlocks, visitors, adoption, rare colourings with pity, leaders
- [ ] Leader XP/levels/quirks; friendships and scenes
- [ ] Field Journal (critters, predators w/ observed behaviours, Big Ones, combos, story)
- [ ] Hidden combos (44)
- [ ] Lookout Tree: records, stars, stats, run history

## 3. Content
- [ ] 18 species × roles, named leaders, colourings
- [ ] 10 predators
- [ ] 18 levels (maps, twists, lights, rosters) in 3 regions
- [ ] 18 Big Ones (scenes, buildings, bonuses, Big Friend abilities)
- [ ] 40+ treats
- [ ] Story scenes and village chatter
- [ ] Star tiers
- [ ] Decorations

## 4. Village
- [ ] Village scene: buildings with 5 looks, wandering/napping critters, Big Ones lounging
- [ ] Decorating (place anywhere, move, store)
- [ ] Chores: garden, pantry sorting, brushing/petting

## 5. Polish
- [ ] Pixel art: critters, predators, Big Ones, tiles per region, UI icons
- [ ] Audio: music per region, sfx, ambience, mixer
- [ ] Juice: stampede feedback, merges, number pops scaled to gain

## 6. Comfort & accessibility
- [ ] Settings (all of DESIGN §8), Low-stim preset, handedness, text size, palettes, brightness
- [ ] Auto-pause, frame-rate drop when paused/idle/hidden
- [ ] Automation: auto-call, auto-merge, favourite treats, scouting, Easy Chair

## 7. Saves
- [ ] Versioned save + migrations, localStorage + IndexedDB, 3 rolling backups, never wipe
- [ ] Export/import (file + text), storage.persist, iPhone install note
- [ ] PWA manifest, icons, service worker, offline

## 8. Balance
- [ ] Headless simulator + 3 bots, report in docs/balance/
- [ ] Tuned to pacing targets

## 9. FlashGames
- [ ] `?flash=` mode, flash.json, tests; FlashGames rotation.json entry

## 10. Tests
- [ ] Unit tests (rules, content integrity, saves)
- [ ] Playwright phone + desktop: start, run, stack, merge, pause/resume, save/reload mid-run, run end, village

## 11. Ship
- [ ] GitHub repo roamingjackmans-pixel/scaredyloafs, ready workflow
- [ ] games repo: library.json entry, card + clip (recipe, capture, webp), push
- [ ] Live check at phone and desktop sizes (loads, plays, saves, installs)

## 12. After release
- [ ] Improvement pass
- [ ] Bug hunt
- [ ] Speed pass
- [ ] Tests, redeploy, re-record clip if changed, live check
