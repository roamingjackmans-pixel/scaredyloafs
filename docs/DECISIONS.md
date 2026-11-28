# Decisions

Choices the build prompt left open, in order, with the reason. Newest last.

- **D1 Stack and repo.** Vite + TypeScript strict, canvas 2D, no framework or engine, Vitest + Playwright — the same as
  the owner's recent games. Own repo `roamingjackmans-pixel/scaredyloafs`; a `ready` workflow builds `site/` on the
  `ready` branch, and the games repo publishes it at `/games/scaredyloafs/` (deploy/library.json), like She's A
  Keeper and Relentless Tear.
- **D2 Saves on the device only** (owner's answer, 2026-11-27): no account, one tap to play, export/import moves a
  save between devices.
- **D3 The twist: shadow puppetry.** Every stack casts its own silhouette as a shadow that falls away from the
  level's light (a sun angle, or lanterns at night). Predators in a shadow lose nerve; Spooky stacks scare only that
  way. The top critter's shape sets the shadow (bunny ears give two long prongs). Placement relative to the light
  becomes part of the puzzle.
- **D4 Roles.** Base passive at 0.6 might, middles and top at 1.0, taller stacks ×(1 + 0.15 per extra critter). A
  stack of two uses the top's middle action at 75%, so short stacks still feel complete. A critter on its own is
  just a top (owner's rule, 2026-11-27): no base bonus, no middle trick.
- **D5 Picking up any critter**, not only the top one: rearranging should be forgiving. Reordering inside a stack is
  free; moving to an empty spot costs 10% of a call; one free undo per wave (R3).
- **D6 Merges cascade** like 2048 when the new top matches the one below it.
- **D7 Effective difficulty.** Nerve grows 6.5% a wave, berries only 1.5%, calls cost 8.5% more each: in-run power
  levels off, so a ×2 permanent gain buys about +15 waves (measured, docs/balance/report.md), matching the prompt's
  ln(1+x)/ln(1.05) target.
- **D8 Warm-up.** Every level's first 16 waves start at 10% nerve and rise to full, so no run collapses in its opening
  minute (early tests either died at wave 5 or ran forever).
- **D9 Level difficulty is calibrated, not hand-set.** `src/data/curve.ts` holds a nerve factor per level, found by
  the simulator so the steady bot hits the pacing targets (0.5 h, 1.5 h, 3.6 h, then +6% a level; ≈94 h for 18
  levels since Workshop prices went ×5; it was ≈51 h at release).
- **D10 Acorns follow the difficulty curve** (`acornGrowth` per curve position, ~1.056 vs nerve 1.065), and Workshop
  power tracks compound (×1.08 a level at ×1.13 cost) with a small ×1.1 bump every 25 levels. Additive tracks could
  never keep up with exponential nerve; doubling bumps ran away.
- **D11 Speeds** 0.25×, 0.5×, 1×, 2×, 3× (0.25× added from R3). "Wait for me" is off by default (it is a toggle in
  the prompt) and one tap in Settings → Play.
- **D12 Big One at wave 100** has 6× a wave-100 predator's nerve and its own gentle trick. If it reaches the village it
  used to eat 20 snacks and come back for seconds; since 2026-11-27 (owner's rule) the Big One reaching the village
  ends the run, and its nerve bar is red.
- **D13 Automation early.** Auto-call unlocks by clearing level 1 (low-effort play is an accessibility need, R1/R3);
  auto-merge, favourite treats, auto-boost, auto-invite and Scouting come from the Schoolhouse. The Easy Chair switch
  turns on everything unlocked.
- **D14 Research queues** (from "Lesson Plans") let a long absence still finish several projects, without anything
  else progressing while the game is closed (settled decision).
- **D15 Visitors**: 35% after a run, guaranteed every 3rd run; rare colourings 6% rising 6% per visitor without one.
- **D16 Pebbles** pay for the big unlocks (stack height, team size, a fourth treat choice), decorations and town
  styles; acorns pay for everything that inches.
- **D17 FlashGames mode** uses one of the first twelve maps chosen by the day's seed, a seeded team of five, and the
  first level's difficulty curve (×1.6) so every day is a fair 15 minutes. Score: 10 per predator, 25 per stampede
  link past the second, 200 per wave, 5,000 for the Big One. A flash run never reads or writes the player's save.
- **D18 Text** uses the system's rounded UI font (readable, scalable, offline); the pixel font is only for small
  numbers on the field.
- **D19 Field scaling**: the field and the village always fill the space they have (full width on a phone, owner's
  request), drawn at the next whole scale and shown pixelated, rather than keeping whole device pixels with margins.
- **D20 Town styles** (owner's request, 2026-11-27): the village is drawn in more detail (outlines, shadows, props,
  fountain, lamps, bunting), and a Town Style shop sells ground, path, roof, wall, time-of-day and "in the air" looks
  for pebbles, switchable any time. The pantry (village and field) is dark planks on stone with a striped awning so
  it never blends into a path.
- **D21 Playstyles** (owner's request, 2026-11-27): five styles, four species each, style bonuses at 2/3/4 species on
  the board. A style bot that plays each style (including placing Spooky stacks where their shadows cross the path)
  checks that the best style reaches at most ~20% further than the third best. Spooky per-second rose (0.9 → 1.5),
  shadows widened, Loud rose (0.6 → 0.75) so all five are viable.
- **D22 Collar charms** (owner's request, 2026-11-27): Nightreign-style relics as collar charms. One per pet to start
  (two with a pebble unlock) and an additive charm layer: per-pet "a couple" with multiplicative stacking would have
  run away. Drops scale with game time so speed settings neither reward nor punish. Calibrated with charm-wearing
  bots.
- **D23 Accounts and cloud saves** (owner's request, 2026-11-27, replacing D2): optional Shoallhell sign-in, friends
  list, and a gzipped cloud save on the Shoallhell server (game id `sl`, routes `/sl/me` and `/sl/profile` with
  `savedAt`). The device save always comes first; newest-wins with backups; fresh devices never overwrite progress.
- **D24 Holds wear off** (found while calibrating, 2026-11-27): on Moonlit Pines a Flurry/Bulwark/Cuddle mix knocked
  and cooed predators back faster than they walked, piled up a thousand of them and cleared with one stampede at any
  difficulty. Coos now share the freeze resistance, which builds with every second of cooing (so a predator is held
  at most about a third of the time), and knockback is capped at 3 tiles per predator. Bulwark, Cuddle and Sticky
  Trap got stronger stack bonuses and charm perks to make up for it.
- **D26 Scared predators vanish** (owner's request, 2026-11-27): in a puff where they stand; the puff bumps
  predators within 1.15 tiles, so stampedes are now chain reactions through crowds. The 'flat' difficulty (FlashGames
  and the playstyle check) dropped to 0.16 to keep those runs about as long as before.
- **D27 Four charms for the whole team** (owner's rule, 2026-11-27), worn at the Charm Chest, a village building.
  Double Collars is gone; its 45 pebbles are refunded (save v3).
- **D28 Tips, tutorials, a growing village** (owner's requests, 2026-11-27): hover/hold/tap tips on every stat;
  a ten-wave first-run tutorial; one new building per run with its own intro; both tutorials replayable.
- **D29 Picnic Plates** (owner's request, 2026-11-27): the Pantry's sorting chore became a card game in the
  deck-building, score-chasing style (original rules, snacks and critter pals, nothing borrowed). Played with
  tickets from runs so it can't be farmed; rewards are capped at one 30-wave run's acorns.
- **D30 One account, one save, any device mid-run** (owner's request, 2026-11-27): see DESIGN §6d.
- **D31 Neighbours are within two squares** (owner's report, 2026-11-27): six maps had no touching spots at all, so
  "On its own" could never be fixed. Together, courage and friendship now count stacks two squares apart or closer.
  A first-run tutorial card shows how (the free spots near a stack glow). Levels not recalibrated yet.
- **D32 Workshop acorn prices ×5** (owner's request, 2026-11-27; `B.workshopPrice`), not recalibrated. Empty spots
  always show a dashed square; the run summary shares the scaring out by type; a tutorial card explains stampedes
  right after the first one.
- **D33 The Big One makes friends, never runs off; teams can be swapped** (owner's reports, 2026-11-27). At zero
  nerve the Big One stays on the field (predator state 3, `B.friendSeconds`) and befriends you; every other predator
  heads home and the spawn queue empties, so a win never leaves wave-100 predators on the field. The team picker
  no longer tops the team back up while you choose: tap a teammate off, tap someone else in; a run needs at least
  five (or everyone found so far).
- **D34 The Big One puts up a real fight; bigger teams by choice; perk stacking shown** (owner's reports,
  2026-11-27). The Big One won't give in before it is halfway down its path from where it came in
  (`B.bigOneHalfway`): until then its nerve can't drop below the share of that stretch still to walk, shown as a line
  on its red bar. A Big Friend's nerve tricks work on it over 3 s instead of at once, and the Stampede trick never
  picks it. (A cap on how fast its nerve could fall was tried first: tied to its walk or its time in reach, Big Ones
  that hide, leap or recover nerve became unwinnable even for an all-powerful team; the halfway rule isn't fooled by
  those tricks.) Bots that barely reach wave 100 win it over at 70-95% of its path, so the rule rarely touches them.
  The Bigger Picnic Rug is back (pebbles, up to +3): a team is five up to the team size, the player's choice; the
  balance bots keep five so it never shifts pacing. The stack panel lists what the stack gets and which perks add
  up: middle tricks add up, the top, base and each leader's quirk count once per stack.
- **D35 Pick the time of day** (owner's request, 2026-11-27). The team step before a run has a Time of day row on
  sunny levels: the level's usual light or one of eight times (Dawn, Morning, Noon, Afternoon, Sunset, Late evening,
  Midnight sun, Before dawn), each an arrow for the way shadows fall (in the valley the sun goes all the way round).
  Only the direction changes, never the length. Stored per level in `Profile.sunPick` (v6) and passed as
  `RunSetup.sun`; lantern levels and night tiers keep lantern light. Bots and FlashGames use each level's usual light,
  so pacing and daily runs are unchanged (not recalibrated, by the owner's choice).
- **D36 Freezes slow, never stop working** (owner's rule, 2026-11-27, after an all-Startle team couldn't stop the Big
  One for a second: freezes added 35% resistance each up to 100%). Now each freeze adds 10% freeze resistance (its
  own, apart from Aww's coo resistance), up to 20%, fading while not frozen; a frozen predator creeps at its
  resistance, so an army of freezes holds anything to a fifth of its speed, five times as long to reach the end.
  Freeze lengths still shrink for leaders (×0.6) and Big Ones (×0.4, shruggers ×0.15). Neither the levels nor the
  playstyle check were rerun, by the owner's choice (freezes are stronger, so levels with Startle teams may go a
  little faster than the pacing targets).
- **D37 Put-away homes stay put away** (owner's report, 2026-11-27). The village set out every owned Big One home
  that wasn't placed on every visit, so homes the player put away came back after each run. A home is now set out
  once, when its Big One moves in (`decor.homesOut`, save v7; older saves count every befriended Big One's home as
  already set out). Found combos in the stack panel now tip their own recipe and bonus.
- **D38 Leopards land somewhere new** (owner's report, 2026-11-28). Every Clouded Leopard dropped into the exact same
  spot a third of the way down the path, and a strong board scared each one off the moment it appeared, so a stream
  of them looked like one leopard coming back over and over. Each now lands somewhere between a quarter and nearly
  halfway down (spread by its id, so the run's random stream is unchanged), crouches for 0.6 s while it lands (it
  can't be scared or walk meanwhile: `B.dropLand`), and leaves flutter down where it drops. The levels weren't
  recalibrated (a small change; leopard levels may run a touch slower than before).
- **D25 Parallel calibration.** `npm run calibrate` (scripts/calibrate-par.mjs) tries 20 difficulty factors per level
  at once, each in its own process, and keeps the closest to the time target: about 10 minutes for 18 levels instead
  of an hour or more. The one-at-a-time bisection stays as `npm run calibrate:slow`.
