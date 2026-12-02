# Scaredy Loafs — design document

Tiny, clumsy, adorable critters defend their village from big, hungry, grumpy predators by climbing onto each
other's shoulders to look big and scary. Predators are never hurt: they get scared off, yelp, and vanish home in a
puff that startles the ones beside them. A level's Big One at wave 100 is never scared off: bring its nerve to zero
and it sits down right there and makes friends, then turns up at the village looking a little sheepish.

This document is the game as built. Where it and the code disagree, the code is the truth and this needs fixing.
Every tuned number lives in `src/data/balance.ts`; the full content lists (species, predators, levels, treats, combos,
Big Ones, research, workshop, decorations) are generated from the data files into `docs/CONTENT.md`
(`npm run content`), and the data format is documented in `docs/CONTENT_FORMAT.md`. The research it follows is in
three research reports kept with the owner's private notes, not in this repository (R1 reward psychology, R2 reference games,
R3 calm design).

## 0. Pillars

1. **A steady feeling of getting farther.** Every run pays acorns; nothing is ever lost; a best-wave flag on every
   run; a near goal always on screen.
2. **It makes you think hard.** Which critter goes on top of which, which stacks stand together, where shadows fall,
   what to bring and what to research. Walls are broken by figuring something out.
3. **It never stresses, guilts or punishes.** No "Game Over", no timers that bite, no decay, no streaks, no
   dailies, pause anywhere, calm visuals by default. No health claims, ever.

### The twist: shadow puppetry

Every stack casts a **shadow** onto the field. Its shape comes from the critter on top (long bunny ears throw two
long prongs, a red panda's raised arms throw a wide fan, a hedgehog's puff throws a spiky blot), it grows with the
stack's height, and it falls away from the level's light: the morning sun in one corner, the setting sun in another,
lanterns at night (shadows fall outward from every lantern), fog that shortens them, a blizzard that thins them.
Predators walking through a shadow lose nerve; Spooky stacks make it their main act. So *where* you build matters
as much as *what*: a tall stack on the sunny side of a bend throws its shadow right across the path. No other tower
defense works this way.

## 1. Platforms, controls, layout

- Phone portrait first (two thumbs or one), then tablet and desktop. Installable PWA, plays offline.
- **Taps only.** Tap a critter, then tap where it goes. Dragging also works, never required. Actions fire on release
  (sliding off cancels). No long presses required (a long press only shows optional info). No tilt, no shake.
- Touch targets ≥ 44 CSS px everywhere, 52 px for the bottom bar. Hit areas extend past sprites.
- Screen (portrait): top bar (wave bar with best-wave flag and milestone ticks, pantry, berries) · the field ·
  bottom bar within thumb reach (Call, Invite, Boosts, Big Friend, Speed, Pause). A handedness option mirrors the
  bottom bar. Wide screens put the field in the middle and panels beside it.
- Pause any time; place, merge, reorder and plan while paused. Speeds **0.25×, 0.5×, 1×, 2×, 3×** (0.25× added
  from R3). "Wait for me between waves" holds each next wave until you tap Go (off by default; one tap in the bar).
- Desktop keys: Space pause, C call, I invite, B boosts, F Big Friend, 1–5 speeds, U undo, Esc cancel/close, W next
  wave (when waiting), Tab cycles stacks, arrows + Enter pick spots.
- **Free undo** of the last placement/move/merge (one level, the current wave only). The shuffle fee applies to
  moving a critter onto an empty spot only; undo refunds it (R3).

## 2. The field

- A 12 × 16 grid of 16-pixel tiles drawn in crisp integer-scaled pixel art. Each level's map is hand-made ASCII
  (`src/data/levels.ts`): path tiles, spawn edges (the forest), one or two villages, stack spots, water, bridges,
  trees, rocks, tall grass, beehives, lanterns, ice, bamboo gates.
- Routes are found from every spawn to every village along path tiles; forks give several routes and predators take
  them in turn. Some twists switch routes during a run (bamboo that grows).
- **Light** per level: a sun direction (shadows fall the other way) or lanterns (night). Before a run on a sunny
  level the player picks the time of day (`src/data/daytime.ts`: eight directions plus the level's usual light, same
  shadow length), remembered per level. Shadows are drawn as the
  stack's own silhouette, stretched along the light.

## 3. Critters and stacks

- A **spot** holds one stack. Height cap 3, raised to 4 and 5 by the Workshop (some bases add +1 for their stack).
- Position roles (every species has all three, see CONTENT.md):
  - **Base** (bottom): a passive — sturdiness/courage, reach, a slow aura, berries, spotting hidden predators, a
    taller cap.
  - **Middle** (between): the stack's **action** modifiers — extra targets, faster actions, pierce, splash of
    another scare type, focus, slows, marks.
  - **Top** (the face): sets the stack's **scare type** and **shadow shape**.
  - A critter on its own is just a top (owner's rule): no base bonus, no middle trick. A stack of two: base and
    top, the top's middle action at 75%. Tap a critter in a stack's sheet to see all three of its jobs.
- **Stack scare power** `S = (Σ might × role weight) × height mult × layers`
  - role weight: base 0.6, middle 1.0, top 1.0
  - height mult: `1 + 0.15 × (height − 1)` (taller looks scarier)
  - critter might: `species might × 2.2^(level − 1)`, so a merge is worth 10% more than the two halves.
- **Merging:** drop a critter onto an identical one (species and level) on top of a stack → one critter a level
  higher on top. Merges are free.
- **Moving:** pick any critter in a stack (the ones above it bonk down), drop it on another stack (joins the top, or
  merges), or on an empty spot for a small **shuffle fee** (10% of the current call cost, free while a "Shuffle
  Shoes" treat is held). Reordering inside a stack (▲/▼) is free. "Send home" removes a critter and refunds 30% of
  what it cost.
- **Together bonus:** each neighbouring stack (two squares away or closer) gives +8% power, up to 4 (+32%), and +0.25
  courage.
  Lone stacks work normally and just look a bit nervous. Always shown as a bonus.
- **Courage:** some predators let out a grumble (bears), howl (wolves) or growl (tigers): stacks near it gulp and
  hold their act for `1.2 s / courage`. Courage starts at 1, bases and neighbours add to it.
- **Targeting** per stack: First (closest to the village, default), Bravest (most nerve), Closest. One tap in the
  stack panel (R2: Coop TD's most-requested feature).

### Scare types (shape + colour, colour-blind safe)

| Type | Icon shape | Colour | How it works (base numbers) |
| --- | --- | --- | --- |
| **Loud** | round burst with rays | orange | every 1.25 s: `S × 0.6` to every predator within reach (1.6 tiles) |
| **Spooky** | ghost | violet | continuous: `S × 0.9` per second to predators in the shadow; shadow 25% longer |
| **Pesky** | triangle (pie wedge) | green | every 1.0 s: a throw at one predator (reach 2.6) for `S × 1.25`, slows 25% for 1.6 s |
| **Startle** | zig-zag bolt | yellow | every 1.6 s: the first predator in reach (1.8) takes `S × 1.1` and freezes 0.55 s |
| **Aww** | heart | pink | every 2.0 s: one predator in reach (2.0) stops to coo 0.8 s and loses `S × 2.0` over 3 s; 40% spreads to predators within 1 tile |

- Every stack's shadow also **looms**: `S × 0.12` per second to predators inside it, whatever its type.
- Shadow length `(0.9 + 0.55 × height) tiles × shape length`, width × shape width; fog ×0.7, blizzard ×0.6,
  lantern nights point away from the nearest lantern (lantern reach 4 tiles; outside it, no shadow).
- Slows: the same stack never stacks its slow; different stacks multiply (floor 35% speed).
- Startle resistance: each freeze on a predator adds 10% resistance, up to 20%, fading 10% every 2 s while it isn't
  frozen. A frozen predator creeps along at its resistance (the first freeze stops it dead), so a stream of freezes
  holds it, Big Ones too, to a fifth of its speed but never stops it for good.

## 4. Predators

- **Nerve** instead of health. At 0 the predator yelps and flees back along its route at 2.2× speed, then out of
  the forest edge. It is never hurt.
- `nerve = 10 × type nerve × levelStep(L) × g^(wave − 1) × star mult`, g in `balance.ts` (tuned near 1.06 so the
  effective growth against in-run scaling is ~5%/wave; see §11).
- **Stampede:** a fleeing predator bumps every predator it passes once, taking `bump × its own max nerve`
  (bump 0.35, big ones bump harder by size) from them and knocking them back half a tile. A bumped predator that
  breaks flees too → chains. Each link pays `bounty × (1 + 0.25 × link)`. Chain sizes ×3, ×5, ×10, ×20 get
  bigger, warmer feedback ("Stampede ×7!" with a pitch that climbs every bump).
- 10 types (full behaviours in CONTENT.md): Bear (huge nerve, loves sweets: Pesky ×1.5, terrified of bees),
  Boar (charges faster when pestered), Badger (digs under a stretch of path), Tiger (hidden in tall grass until a
  lookout or lantern spots it, shrugs off Startle), Lynx (pounces ahead along the path), Clouded Leopard (drops from
  the trees a quarter to nearly halfway down the path, each somewhere new, and can't be scared until it has landed), Wolf (packs, howls back: Loud ×0.5, braver near other wolves), Wolverine
  (stubborn: nerve recovers unless pressure is kept up), Snow Leopard (leaps over a stretch), Polar Bear (ignores
  cold twists, huge).
- Every 10th wave brings a big pack leader; wave 100 is the level's Big One (big nerve, its own gentle trick).
- Predators that reach the village eat snacks from the pantry (size 1–3, leaders 5), then wander off for a nap.
  The Big One reaching the village ends the run (its nerve bar is red).

## 5. A run

- Choose a level (and star tier), a team of 5 species (6, 7 later) each led by a named critter, and one Big Friend.
- **Berries** (in-run): start 40 (+Workshop). Earned for every predator scared off (`bounty`), and a wave bonus.
- **Call:** costs `10 × 1.075^calls` (Workshop lowers it). A random species from your team arrives at a random empty
  spot (or on top of a random stack with room when no spot is empty). Arrivals land upright; they sneeze or bonk heads.
- **Invite:** choose exactly who arrives and where. 2 tokens to start, +1 every 10 waves (Workshop: more, faster).
- **Boosts:** each scare type can be boosted in-run, `×1.2` per level, cost `25 × 1.55^n` berries.
- **Treats:** every 5 waves, pick 1 of 3 picnic treats (1 free reroll, more from the Workshop). The pool grows with
  progress (40+). Bad-luck protection: after two offers with nothing that fits the team, the next offer always has
  a treat for a scare type on the board.
- **Big Friend:** once per run, a huge act (charged after wave 3).
- **Pantry:** 20 snacks (+Workshop), +0.5 snack restocked per wave cleared. When it is empty the run ends warmly:
  "The big ones had a feast and wandered off for a nap." Never "Game Over"; nothing is lost.
- **Wave 100** brings the Big One. Bringing its nerve to zero clears the level: it is never scared off, it sits
  down where it stands and makes friends (hearts, about 3 s), everyone else heads home, and the run ends in a party;
  the next level and a new recruit unlock. It always puts up a real fight: it won't give in before it is halfway down
  its path (a line on its red bar shows how low its nerve can go yet).
- **Waves** last 20 s at 1× (spawns over the first 12 s). A run to wave 15 is ~5 min, to wave 100 ~35 min at 1×.

### Run summary

Opens on the **best moment** (in order of size: a level cleared, a new combo found, the biggest stampede, a new
best wave, a leader levelling up), then "+N vs your best", everything earned, the biggest scare source, which
predators took the most snacks and the lever that would help ("Boars took 60% of the snacks. Pesky slows them."),
and the next likely upgrade. It is a natural, comfortable place to stop.

## 6. Progress between runs

### Currencies
- **Berries:** in-run only.
- **Acorns:** permanent. Every run pays them: the sum over every wave reached of `wave acorns(L, w)`, which grows
  with the wave (so pushing pays more than farming), ×2 for waves past your old best the first time.
- **Shiny pebbles:** one-time rewards — new best waves, milestones at waves 10, 25, 50, 75, 100, star tiers (capped
  per level), Big Ones. Spent on bigger unlocks (stack height, team size, research slots, automation, decorations).

### Workshop (acorns)
Separate tracks, `cost = base × r^owned`, r 1.07–1.15, staggered so one track is always cheap. Every effect above a
soft cap `c` counts as `c × (x / c)^0.5`. Tracks: power for each scare type (+10% each, additive inside the
Workshop layer), berry income, call cost, pantry size, pantry restock, starting berries, invites, treat rerolls,
critter care (all might), wave bonus. Stack height and team size are pebble upgrades in the Workshop too (a team is
at least five species; the Bigger Picnic Rug lets the player bring up to three more). Milestone
bumps: every 25 levels of a track doubles that track's effect so old tracks stay relevant (R2).

### Schoolhouse (research)
The only thing that progresses while the game is closed. 2 slots (3 and 4 by research). Each slot has a queue of up
to 3, so a long time away still finishes several items. Durations: tier 1 2–10 min, tier 2 20–60 min, tier 3
1–3 h, tier 4 3–8 h (never more). Costs acorns. Finished research waits and never expires. Research speeds you up
but is never the only way forward.

### Nursery
New species join when you clear levels. **Visitors** — named individuals — wander in after runs (35% chance, and
guaranteed every 3rd run without one); adopting is free. Rare colourings (Golden, Snowy, Midnight, Rosy, Mint) have
a 6% chance that rises by 6% for every visitor without one. Never any currency for a random roll. Set which named
critter leads each species.

### Named critters, levels, friendships
- Leaders gain XP from every run they lead (`waves reached × 10`, +50% for the stacks they were in) and level up
  forever: each level ×1.05 might for their species (critter layer).
- Each leader has a quirk that applies to their species for the run and bends a rule (bounces, spreads, cheaper
  calls of their species, Lv2 arrivals, etc.).
- **Friendships:** two leaders on the same team whose cousins share a stack or stand side by side gain friendship
  each wave (cap 30 per run). Friends at 100 (×1.1 when stacked/adjacent), Best Friends at 400 (×1.25), with a
  little scene in the village.

### Field Journal
Pages for critters, predators (behaviours fill in as you see them happen), Big Ones, combos and story. Blank
silhouettes and counts ("12 of 44 found"), **no hints**. Past scenes can be reread.

### Hidden combos
44 named combos (stack recipes, neighbour pairs, spot combos, board-wide). Each is a real power jump, ×1.2 to ×2,
on its own multiplicative layer. Found by building it in a run; found combos are highlighted on the board when they
are active. Every level has 2–3 that matter there (its terrain, its predators).

### Big Ones at home
Each befriended Big One arrives in a short scene, lives in the village with its own building or booth, gives a small
permanent bonus, and its Big Friend ability for runs.

### Star tiers
Every cleared level offers ★1–★3 replays with rule twists (more predators, no invites, night, faster, braver) for
pebbles (once per star) and records.

### Automation (all optional, all switchable)
- **Auto-call** (keeps a berry reserve you choose) and **auto-merge**: unlocked by clearing level 1 — early, because
  low-effort play is an accessibility need (R1, R3).
- **Favourite treats** (ranked list, picks for you): level 4. **Auto-boost**: research. **Scouting** (start at 50%
  of your best wave with matching berries): level 6 and research.
- **Easy Chair**: one switch that turns all unlocked automation on — a "rest" effort level.

### Cozy chores (worst days)
- **Garden:** plots grow one step every finished run; harvest flowers and decorations.
- **Pantry sorting:** tap snacks onto their shelves; no timer, cannot fail; small cosmetic rewards.
- **Brushing and petting:** brush a critter in the village for hearts and a little friendship.
- Never required. No timers. Rewards are small (mostly decorations).

### Village and decorating
Buildings are the upgrade systems and grow fancier with use (5 looks each). Decorations from milestones, Big Ones,
chores and star tiers can be placed anywhere. Critters wander, nap and play there; Big Ones lounge around.

### Story
The long winter, region by region: short, skippable scenes between levels, village chatter after runs (failed runs
advance chatter too), and a warm little reveal at the end of each region that says it's a fine place to rest. Scenes
can be reread in the journal.

## 6b. Playstyles and collar charms

- **Five playstyles** (`src/data/styles.ts`), each built on four species with only two species shared:
  Sticky Trap (slow down: raccoon, otter, piglet, lamb), Flurry (super-fast acts: hamster, chipmunk, ferret, cat),
  Bulwark (hard to get past: hedgehog, capybara, baby panda, duckling), Long Shadows (bunny, owlet, red panda,
  fennec), Cuddle Stampede (quokka, puppy, lamb, duckling). Each style's bonus grows with how many of its species are
  on the board (2, 3, 4), so every style needs four kinds of critter to really work. Measured by the style bot
  (`npm run balance`): the best style reaches at most ~20% further than the third best (1.06 at release).
- **Holds wear off:** coos add to a predator's resistance for every second they hold, which fades over a few
  seconds, so a predator is cooed at most about a third of the time; frozen predators keep creeping at up to a fifth
  of their speed; and a predator can only be knocked back 3 tiles in all. A defensive team slows predators a great deal but never holds
  them forever, so a harder level always asks for more scaring.
- **Collar charms** (`src/data/charms.ts`, `src/core/charms.ts`): random loot with 1–3 good perks, each with a 30%
  chance of one downside (from any style, never touching its own perk's stat). Perks belong to a style (or Thrift)
  and many name a species, so the loot shapes each player's best strategy. Hidden ranks (no quality names are shown,
  owner's request) follow the level where the charm was found (and deep waves, star tiers): charms from further
  in have stronger perks. A Starlight charm whose
  perks suit your style adds 15–50% to how far a run gets (16–40% measured per style in the balance report).
- **Drops:** about 2 for a 20-minute run up to 10 for a 4-hour one (game time, so speed doesn't matter), +1 for a
  clear. Keep or sell each on the run summary; anything left undecided is kept.
- **Chest:** up to 1000, searchable by kind or by one perk. "defense" finds sturdy-pantry, courage and knock-back
  perks and slow-down perks; "quokka attacks faster" finds a perk that speeds up quokkas (every word has to land in
  the same perk, and downsides don't count). "Acts faster" perks can name any critter with a playstyle; "scarier"
  perks name a critter of their own style. Sortable by newest, rank or best for the team; "keep safe" protects a charm
  from selling.
- **Wearing:** four charms at once for the whole team (owner's rule): every worn charm works for every critter. The
  Charm Chest is a building in the village. Charms add up inside one layer (like treats).
- **Balance:** the calibration bots wear their best charms, so level difficulty already expects them. Clearing a
  level never clears the next without new upgrades, a good charm or a change of strategy.

## 6d. Scared off, tips, tutorials and the village growing

- **Scared off = gone.** A predator whose nerve runs out vanishes where it stands in a little hop and puff (off
  home!), and the puff startles every predator within about a tile, which can set off a stampede chain. Nothing runs
  back down the path (owner's request: less clutter, less confusion).
- **Every stat explains itself** (src/data/glossary.ts, src/ui/tips.ts): hover with a mouse, hold on a touch screen,
  tap a stat that isn't a button, or focus it with the keyboard. Holding a button shows its tip instead of pressing it,
  so a long press is never needed for anything.
- **First-run tutorial:** one short card a wave over the first ten waves (Call, drag and drop, what stacking does, the
  five types, mixed stacks, then the stats a few at a time), pausing the game while it's up. Skip any time; replay
  from Settings → Play.
- **The village grows one building per run** (Workshop, Schoolhouse, Charm Chest, Nursery, Pantry, Garden, Lookout
  Tree), each introduced by an interactive "tap the new building" card. Unbuilt lots are staked-out plots.
- **The Pantry is Picnic Plates**, an original card game: serve up to five snack cards as a plate for a combo,
  chips × mult, with critter "picnic pals" changing the scoring; four plates a game. Tickets come from finished runs
  (three can be saved); baskets pay a share of a 30-wave run's acorns (at most one run's worth) and sometimes a charm.
  No timers.
- **One account, one save.** The run in progress is part of the save. It uploads within ~15 s while playing and as
  the game closes; coming back to the game checks the account; a newer save from another device takes over even
  mid-run (the run on screen is retired so it can't write itself back); starting or continuing a run waits briefly
  for the first account check.

## 6c. Account, sync and offline

- The game is an installable PWA and plays fully offline (everything is precached on first load).
- An optional Shoallhell account (Settings → Account; the same account as the owner's other games) keeps a copy of
  the save in the cloud: it goes up a moment after changes (at most every ~30 s), at the end of every run and when
  the app hides; it comes down when another device has a newer one. Offline play syncs when the connection returns.
- Conflicts: the newer save wins and the other is kept on that device as a backup; a fresh device never overwrites
  real progress; if a device and the account both have progress on first sign-in, the player chooses.
- A friends list (friend codes, requests, who's online) is there for co-op later.

## 7. Levels and regions (first release)

3 regions × 6 levels. Each level: a new hand-made layout, a light, new predators and leaders, a rule twist and a new
recruit. Full list in CONTENT.md.
- **Clover Meadow:** bears, boars, badgers. Twists: a fork, rain puddles, windy hill, beehives, tall grass, two
  villages.
- **Misty Bamboo Grove:** tigers, lynxes, clouded leopards. Twists: fog, lantern nights, bamboo that grows and
  reshapes the path, streams.
- **Snowy Pinewood:** wolves, wolverines, snow leopards, a polar bear. Twists: snow that slows everyone, ice slides,
  snowball tumbles, a blizzard.
- Future: Tide Pools, Desert Dunes, Autumn Orchard, Rainforest Canopy, Hot Springs Mountain (data only).

## 8. Comfort and accessibility

1. One tap from launch to playing; a "where you were" card on resume ("Good to see you. Here's what the
   Schoolhouse finished while you rested.").
2. Pause anywhere; auto-pause on blur/hide; save every 5 s and on hide; resume exactly, mid-run included.
3. Speeds, planning while paused, "wait for me".
4. No flashes over 3 per second, nothing bright over 20% of the screen, no red full-screen anything, no
   high-contrast stripes; glows fade over ≥0.5 s.
5. No screen shake by default; particle slider; reduced motion (follows the OS at first launch); fewer number pops;
   brightness slider; Dim palette and an extra-dim Night palette; a **Low-stim** one-tap preset.
6. Music, sound effects and ambience sliders; mono audio; nothing conveyed by sound alone; fully playable muted.
7. Text size option (90–150%); scare types by shape and colour; contrast ≥ 4.5:1.
8. Haptics low by default, off with one switch. Every setting persists and changes instantly, mid-run too.
9. Smooth on mid-range phones: 60 fps target, 20 fps when paused or idle, nothing when hidden; quality drops
   itself on slow devices.
10. No medical or health claims anywhere.

Never: break reminders, streaks, dailies, energy, ads, purchases, notifications, guilt wording, "easy" labels,
content locked behind difficulty, failure chances on upgrades, anything that decays.

## 9. Saves

- Autosave every 5 s and on hide/blur/close. Versioned format with migrations (`src/core/save.ts`).
- Written to localStorage and mirrored to IndexedDB; 3 rolling backups (rotated every 10 minutes of play and on each
  version change). Loading picks the newest save that parses and validates.
- A save that fails to load is never overwritten or deleted: it is kept aside (`scaredyloafs.unreadable.*`) and the
  game falls back to the newest backup.
- Export/import as a file and as copyable text. `navigator.storage.persist()` requested at first save. On iPhone
  Safari (not installed), one gentle note, once, that adding to the home screen keeps saves safest.

## 10. Audio and art

- All original. Pixel art generated in code (`src/render/sprites/*`): critters (idle, blink, arrive, stacked, action,
  nervous, celebrate, trip, village walk/nap), predators (walk, sneak, scared, flee/tumble, sheepish), Big Ones
  (larger, own animations), tiles per region, village buildings with 5 looks each.
- Sound: procedural WebAudio. Gentle music per region (soft pentatonic, music-box and pad), cute sounds (squeaks,
  boops, pops, a merge chime, a climbing stampede), ambience per region (birdsong, rain, wind, stream, crackle).

## 11. Balance and pacing (targets)

- Time per level (owner's choice after Workshop prices went ×5): L1 ≈ 30 min, L2 ≈ 1.5 h, L3 ≈ 3.6 h, then ×1.06
  per level, flat at 18 h. First 18 levels ≈ 94 h plus star tiers.
- Effective per-wave difficulty growth ~5%: a ×(1+x) power gain ≈ `ln(1+x)/ln 1.05` waves (+10% ≈ +2, ×2 ≈ +14).
- Something affordable every 1–3 min early, every 5–15 min later; a new mechanic every 1–3 h early, 5–10 h later.
- Every plateau is breakable by figuring something out (a combo, a better stack order, a different team, the right
  Big Friend, a placement using the light).
- Buff stacking: Workshop + treats + boosts are additive inside their layers; critter levels, combos, friendships,
  Big Friends and research are separate multiplicative layers (so discoveries spike, R2).
- The headless simulator (`src/sim`, `npm run balance`) plays the real rules with bots at three skill levels
  (careless, steady, clever) through the campaign and writes `docs/balance/report.md`.

## 12. FlashGames

`?flash=` runs a seeded speedrun (15 or 5 minutes, `FlashRun.limit`): no menus, no saves, a modifier-shaped team on a seeded level, score =
predators scared + stampede bonuses + waves. See `public/flash.json` and `src/flash/`.

## 13. Decisions not dictated by the prompt

Recorded in `docs/DECISIONS.md`.
