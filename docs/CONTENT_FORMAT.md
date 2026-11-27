# Content format

All content is plain data in `src/data/*.ts` (typed by `src/data/types.ts`). Systems read the fields and never
special-case an id, so a new region, level, critter, predator, treat, combo or Big One is a data change only.
`tests/unit/content.test.ts` and `tests/unit/maps.test.ts` check every reference and map; `npm run content`
regenerates `docs/CONTENT.md`.

## Adding a region (e.g. Tide Pools)

1. `src/data/levels.ts`: add a `RegionDef` to `REGIONS` (id, name, blurb, palette colours, `music` theme, `ambience`,
   optional `finale` scene id) and its levels to `LEVELS` (in order; each level unlocks the next).
2. `src/data/bigones.ts`: one Big One per level.
3. `src/data/story.ts`: the scenes the levels name (`sceneBefore`, `sceneAfter`, the region `finale`) and any
   chatter lines (`after: '<level id>'`).
4. Optional: new predators (`predators.ts`), critters (`species.ts`, with `unlock: '<level id>'` and the level's
   `recruit`), treats (`unlock`), combos, research (`unlock`), decorations.
5. Run `npm test`, then the calibrator (`npm run calibrate`) to tune the new levels' difficulty, then
   `npm run balance` and read `docs/balance/report.md`.
6. New music themes or palettes need a line in `src/audio/audio.ts` (`SCALES`); everything else is drawn from data.

## Maps

16 rows of 12 characters. Every path tile must be on a route from a spawn to a village (the map test checks it).

| char | meaning |
| --- | --- |
| `#` | path |
| `S` | spawn (on the forest edge; predators enter here) |
| `V` | village gate (the path ends here; two `V` = two villages sharing one pantry) |
| `=` | bridge (path over water) |
| `G` | path through tall grass (hides predators with the `tallgrass` twist, and tigers always) |
| `p` | path with a puddle (slows predators with the `puddles` twist) |
| `i` | path on ice (predators slide faster with the `ice` twist) |
| `B` | bamboo gate (path that opens and closes with the `bamboo` twist; left half and right half swap) |
| `o` | stack spot |
| `w` | stack spot on water (lily pad) |
| `h` | stack spot by a beehive (bears are terrified with the `hives` twist) |
| `k` | stack spot on a hilltop |
| `L` | lantern (light source on lantern nights; also spots hidden predators nearby) |
| `.` `T` `t` `r` `f` `g` `b` `*` `I` `~` `u` `m` | grass, tree, bush, rock, flowers, tall grass, bamboo, snow drift, ice, water, puddle, mushroom (scenery) |
| `H` `P` | village house, pantry (bottom row) |

## Species (`SpeciesDef`)

`top` (scare `type`, `shadow` shape, mods), `middle` (the action: mods), `base` (passive: mods), `look` (sprite
parameters: colours, `ears`, `tail`, `face`, `snout`, `coat`, size), `leaders` (named critters with a `quirk` of
`mods` and/or a `rule`), `unlock` (`'start'` or a level id), `journal` text.

## Mods and rules

A `Mod` is `{ k, x?, a?, when? }`: stat key `k` (stack stats like `power`, `rate`, `reach`, `shadow`, `freeze`,
`spread`, `targets`, `courage`, `heightCap`…, or run stats like `callCost`, `bounty`, `pantry`…; a suffix
`power.pesky` limits it to one scare type), `x` multiplies, `a` adds, and `when` limits it (`vs` a predator, `type`,
`night`, `terrain`, `minHeight`, `lone`, `full`, `species`). Treat and boost mods add up inside their layer; every
other layer multiplies. A `Rule` is one of a fixed set of rule-bending effects (`bounce`, `echo`, `cooFreeze`,
`levelUpEvery`, `wildcardCalls`, …) implemented once in `src/core/run.ts`.

## Predators, treats, combos, Big Ones, workshop, research, decorations, town styles

See the interfaces in `src/data/types.ts` and `src/data/town.ts`; each field has a comment. Combo conditions are
`stack` (a recipe), `pair` (two neighbouring stacks), `group` (n connected stacks) or `board` (the whole board).
