// Every tuned number in one place. The balance simulator (src/sim, `npm run balance`) plays the real rules with these
// values; docs/balance/report.md is its output. Change numbers here, re-run, and read the report.

export const B = {
  // ---- the field
  tile: 16,
  cols: 12,
  rows: 16,

  // ---- waves
  waveSeconds: 18, // a wave starts this long after the last one started (at 1×)
  spawnSeconds: 11, // spawns spread over this
  firstWaveDelay: 4, // seconds before wave 1 (time to look around)
  wavesPerLevel: 100,
  /** predators per wave: base + per wave, capped */
  waveCount: { base: 5, perWave: 0.14, cap: 18 },
  packEvery: 10, // every 10th wave brings a pack leader
  packLeaderNerve: 8, // × a normal predator
  packLeaderSize: 5,
  treatEvery: 5,

  // ---- predator nerve: 10 × type × levelStep(L) × g^(wave-1)
  nerveBase: 60,
  nerveGrowth: 1.065,
  /** the first waves of every level are a gentle warm-up: nerve × from, rising to × 1 by wave `waves` */
  warmup: { from: 0.1, waves: 16 },
  /** level L's wave 1 starts this many "waves" further along the curve than level L-1's */
  // (src/data/curve.ts holds the per-level steps the simulator calibrated; these are the fallback)
  levelStepWaves: [0, 45, 46, 47, 48, 48, 49, 49, 50, 50, 50, 51, 51, 51, 52, 52, 52, 52, 53, 53],
  bigOneNerve: 6, // × a normal wave-100 predator (each Big One multiplies again by its own nerve)
  /** the Big One always puts up a real fight (owner's report, 2026-11-27): it won't give in before it has walked this
   * share of its path, however strong the stacks (its nerve can't drop below its share of the path still to go) */
  bigOneHalfway: 0.5,
  fleeSpeed: 2.2, // × speed when fleeing
  bump: 0.28, // a fleeing predator takes this × its max nerve from each one it bumps
  bumpKnock: 0.5, // tiles of knockback
  /** difficulty of the 'flat' curve (FlashGames days and the playstyle check): fixed, so recalibrating levels never changes them */
  flatTune: 0.16,
  knockMax: 3, // tiles of knockback a predator can take in all (hits and bumps), so a wall slows but never holds forever
  bumpRadius: 0.55, // tiles (old: a fleeing predator's reach as it ran back)
  poofSeconds: 0.45, // a scared-off predator vanishes in a puff this long
  dropLand: 0.6, // a predator that drops out of the trees takes this long to land (can't be scared or walk meanwhile)
  friendSeconds: 3, // the befriended Big One sits with you this long before the level counts as cleared
  poofRadius: 1.15, // tiles: the puff startles (bumps) every predator this close, which can set off a stampede chain

  // ---- bounty (berries): bountyBase × type × bountyGrowth^(wave-1) (levels don't change it: in-run economy is local)
  bountyBase: 3,
  bountyGrowth: 1.015,
  waveBonus: 6, // berries per wave cleared × growth
  stampedeLink: 0.25, // each stampede link pays bounty × (1 + 0.25 × link)

  // ---- berries, calls, invites, boosts
  startBerries: 40,
  callBase: 10,
  callGrowth: 1.085,
  shuffleFee: 0.1, // × current call cost
  sendHomeRefund: 0.3,
  invites: 2,
  inviteEvery: 10,
  boostBase: 25,
  boostGrowth: 1.55,
  boostStep: 0.2, // +20% per boost level (additive inside the boost layer)

  // ---- stacks
  heightCap: 3,
  roleWeight: { base: 0.6, middle: 1.0, top: 1.0 },
  heightMult: 0.15,
  mergeMult: 2.2, // might per level
  soloAction: 0.5, // (unused: a critter on its own is just a top)
  teamMin: 5, // every team has at least this many species (the Bigger Picnic Rug allows more, by choice)
  pairAction: 0.75, // a stack of two: the top's action at this strength
  together: 0.08, // per neighbour
  /** every acorn price in the Workshop is multiplied by this (owner's request, 2026-11-27) */
  workshopPrice: 5,
  /** stacks this many squares apart (or closer) are neighbours: most maps have few touching spots, so "next to"
   *  means within two squares (owner's report, 2026-11-27: "On its own" could never be fixed on Sunny Path) */
  neighbourRange: 2,
  togetherMax: 4,
  togetherCourage: 0.25,
  gulpSeconds: 1.2,

  // ---- scare types
  scare: {
    loud: { every: 1.25, reach: 1.6, power: 0.75 },
    spooky: { perSec: 1.5, shadowBonus: 1.25 },
    pesky: { every: 1.0, reach: 2.6, power: 1.25, slow: 0.25, slowDur: 1.6 },
    // freezes (owner's rule, 2026-11-27): each makes that predator 10% harder to stop, up to 20%; while frozen it creeps
    // at its resistance, so a stream of freezes holds it at a fifth of its speed but never makes it immune
    startle: { every: 1.6, reach: 1.8, power: 1.1, freeze: 0.55, resist: 0.1, resistMax: 0.2, resistFade: 2 },
    aww: { every: 2.0, reach: 2.0, power: 2.0, coo: 0.8, dot: 3, spread: 0.4, spreadReach: 1.0, resist: 0.35, resistFade: 3 }, // resist: per second of coo
  },
  loom: 0.12,
  slowFloor: 0.35,
  shadow: { base: 0.9, perHeight: 0.55, width: 1.0 },
  shapes: {
    long: { len: 1.35, wid: 0.75 },
    wide: { len: 0.85, wid: 1.6 },
    twin: { len: 1.2, wid: 1.0 },
    round: { len: 0.8, wid: 1.25 },
    spiky: { len: 1.0, wid: 1.15 },
    tall: { len: 1.25, wid: 0.95 },
  },
  lanternReach: 4.2,

  // ---- pantry
  pantry: 20,
  restock: 0.5,

  // ---- Big Friend
  bigFriendFromWave: 3,

  // ---- acorns: Σ over waves reached of acornBase × acornGrowth^(offset(L) + w - 1): the same curve position as the
  // nerve, so a harder level pays more by itself
  acornBase: 1.5,
  acornGrowth: 1.055,
  acornNewBest: 2, // × for waves past your old best (the first time)

  // ---- pebbles
  pebbleNewBest: 1, // per new best wave (every 5 waves past the old best)
  milestones: [10, 25, 50, 75, 100],
  milestonePebbles: [3, 5, 8, 10, 25],
  milestoneAcorns: [20, 60, 200, 500, 1500], // × acornGrowth^offset(L)

  // ---- leaders
  xpPerWave: 10,
  xpLevel: { base: 120, growth: 1.22 },
  leaderMight: 0.05, // +5% might per leader level (multiplicative: 1.05^level)

  // ---- friendships
  friendPerWave: 1,
  friendRunCap: 30,
  friends: 100,
  bestFriends: 400,
  friendMult: 1.1,
  bestFriendMult: 1.25,

  // ---- visitors
  visitorChance: 0.35,
  visitorPity: 3,
  rareChance: 0.06,
  rarePity: 0.06,
  rareMight: 1.05,

  // ---- workshop
  softCapPower: 3, // +300% from one workshop track, then the square-root curve

  // ---- research
  researchSlots: 2,
  researchQueue: 3,
  researchMaxMinutes: 480,

  // ---- scouting
  scoutFrac: 0.5,

  // ---- saves
  autosaveSeconds: 5,
  backupMinutes: 10,
} as const;

/** Waves along the nerve curve where a level's wave 1 sits. */
export function levelOffset(levelIndex: number): number {
  let off = 0;
  for (let i = 1; i <= levelIndex; i++) off += B.levelStepWaves[Math.min(i, B.levelStepWaves.length - 1)]!;
  return off;
}
