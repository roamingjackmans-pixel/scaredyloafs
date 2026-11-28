// The shapes of every content file in src/data. Content is plain data: systems read these fields and never
// special-case a species, predator, level or treat by its id. docs/CONTENT_FORMAT.md explains each field.

export type ScareType = 'loud' | 'spooky' | 'pesky' | 'startle' | 'aww';
export const SCARE_TYPES: readonly ScareType[] = ['loud', 'spooky', 'pesky', 'startle', 'aww'];

export type ShadowShape = 'long' | 'wide' | 'twin' | 'round' | 'spiky' | 'tall';

/**
 * Stat keys. Stack stats apply to one stack; run stats apply to the whole run.
 * A key with a scare type suffix ("power.pesky") applies only to stacks of that type.
 */
export type StackStat =
  | 'power' // scare power
  | 'rate' // actions per second
  | 'reach' // tiles (add) or × (mult)
  | 'shadow' // shadow length
  | 'shadowWidth'
  | 'loom' // looming shadow strength
  | 'slow' // Pesky slow strength
  | 'slowDur'
  | 'freeze' // Startle freeze time
  | 'coo' // Aww coo time
  | 'spread' // Aww spread fraction
  | 'spreadReach'
  | 'targets' // extra targets per action (add)
  | 'pierce' // extra predators hit in a line (add)
  | 'splashLoud' // fraction of power as a Loud burst on every hit
  | 'splashStartle' // chance-free: fraction of freeze added to every hit
  | 'focus' // × power against the closest predator
  | 'mark' // predators hit take this much more from everything for 3 s (add, 0.15 = +15%)
  | 'courage' // add
  | 'courageAura' // add to neighbours
  | 'together' // × the together bonus this stack gets
  | 'togetherGive' // × the together bonus this stack gives
  | 'berries' // × bounty for predators this stack scares off
  | 'heightCap' // add
  | 'spot' // reveals hidden predators within this many tiles (add)
  | 'slowAura' // predators within reach move this much slower (add, 0.1 = 10%)
  | 'bump' // × stampede bump of predators this stack scares off
  | 'knock'; // tiles of knockback on hit (add)

export type RunStat =
  | 'callCost' // × call cost
  | 'bounty' // × berries per predator
  | 'pantry' // add snacks to the pantry size
  | 'restock' // snacks back per wave cleared (add)
  | 'startBerries' // add
  | 'invites' // add starting invites
  | 'inviteEvery' // waves between invite refills (add, negative is faster)
  | 'rerolls' // treat rerolls per pick (add)
  | 'treatChoices' // treats offered per pick (add)
  | 'boostCost' // × boost cost
  | 'predSpeed' // × predator speed
  | 'predNerve' // × predator nerve
  | 'bossNerve' // × pack leader and Big One nerve
  | 'bumpAll' // × stampede bump
  | 'waveBonus' // × berries per wave cleared
  | 'shuffleFee' // × shuffle fee
  | 'acorns' // × acorns earned
  | 'pebbles' // × pebbles (milestones never multiplied)
  | 'xp' // × leader XP
  | 'friendship' // × friendship gained
  | 'bigFriendCharge' // extra Big Friend uses per run (add)
  | 'stampedeBerries' // × stampede link bonus
  | 'researchSpeed' // × research speed
  | 'workshopCost' // × workshop costs
  | 'might' // × every critter's might (critter care)
  | 'teamSize' // add species slots on the team
  | 'charmSlots'; // (unused since charms became four team-wide slots)

export type StatKey = StackStat | RunStat | `${StackStat}.${ScareType}`;

/** When a modifier applies. All listed conditions must hold. */
export interface When {
  /** only against this predator id (or any of these) */
  vs?: string | string[];
  /** only on stacks whose top is this scare type */
  type?: ScareType;
  /** only on night levels / lantern light */
  night?: boolean;
  /** only for stacks on a spot of this terrain */
  terrain?: Terrain;
  /** only for stacks at least this tall */
  minHeight?: number;
  /** only for stacks with no neighbours */
  lone?: boolean;
  /** only for stacks at their height cap */
  full?: boolean;
  /** only for stacks containing this species */
  species?: string;
}

/** A stat change: `x` multiplies, `a` adds. */
export interface Mod {
  k: StatKey;
  x?: number;
  a?: number;
  when?: When;
}

/** A rule a leader quirk, treat or Big One can bend. Systems implement each kind once. */
export type Rule =
  | { kind: 'bounce'; frac: number } // throws bounce to a second predator at frac power
  | { kind: 'levelUpEvery'; species?: string; n: number } // every nth call of the species arrives a level higher
  | { kind: 'speciesCallCost'; x: number } // calls that bring this species refund (1 - x) of their cost
  | { kind: 'echo'; frac: number } // Loud bursts repeat once at frac power
  | { kind: 'cooFreeze'; sec: number } // Aww also freezes
  | { kind: 'pushOnScare'; tiles: number } // scaring a predator off pushes predators near it back
  | { kind: 'firstHitBonus'; x: number } // first hit on each predator is stronger
  | { kind: 'inviteLevel'; levels: number } // invited critters of the species arrive higher
  | { kind: 'wildcardCalls'; n: number } // next n calls are wildcards that merge with anything
  | { kind: 'arriveLevel'; n: number; levels: number } // next n calls arrive higher
  | { kind: 'stampedeStart'; links: number } // every scare off counts as already having this many links
  | { kind: 'mergeBerries'; n: number } // berries per merge
  | { kind: 'reviveBerries'; frac: number } // when a predator eats, refund this much of its bounty
  | { kind: 'interest'; frac: number; cap: number } // berries interest per wave
  | { kind: 'familyCalls'; n: number } // calls only bring your n most common species on the board
  | { kind: 'rainbow'; x: number } // all five scare types on the board: × power
  | { kind: 'snackShield'; n: number } // the next n snacks eaten are put back
  | { kind: 'secondTreat' } // the next treat pick takes two
  | { kind: 'bigFriendRecharge' } // Big Friend can be used once more
  | { kind: 'grumbleImmune' } // stacks never gulp
  | { kind: 'revealAll' } // hidden predators are always seen
  | { kind: 'copycat'; n: number } // the next n calls bring your most common species
  | { kind: 'guardPerWave'; n: number }; // each wave, the first n predators to reach the village go home without eating

export type Terrain = 'grass' | 'water' | 'hive' | 'lantern' | 'ice' | 'snow' | 'tallgrass' | 'hill' | 'bamboo' | 'puddle';

// ---------------------------------------------------------------------------------------------------------------
// Critters

export type EarKind = 'round' | 'pointy' | 'long' | 'huge' | 'floppy' | 'tiny' | 'none' | 'tufted';
export type TailKind = 'ringed' | 'bushy' | 'puff' | 'flat' | 'curly' | 'none' | 'thin' | 'stub' | 'feather';
export type FaceKind = 'mask' | 'patches' | 'plain' | 'blush' | 'stripe' | 'bib';
export type SnoutKind = 'dot' | 'beak' | 'snout' | 'muzzle' | 'whisker' | 'teeth';
export type CoatKind = 'smooth' | 'spikes' | 'wool' | 'feathers' | 'fluffy';

export interface CritterLook {
  body: string; // main colour
  belly: string;
  dark: string; // outline and markings
  ears: EarKind;
  inner?: string; // inner ear colour
  tail: TailKind;
  face: FaceKind;
  snout: SnoutKind;
  coat: CoatKind;
  /** body width/height in pixels within the 16 × 16 frame (default 10 × 9) */
  w?: number;
  h?: number;
  /** an accent colour (stripes, rings, beak) */
  accent?: string;
}

export interface RoleDef {
  name: string;
  text: string;
  mods: Mod[];
}

export interface TopDef extends RoleDef {
  type: ScareType;
  shadow: ShadowShape;
}

export interface LeaderDef {
  id: string;
  name: string;
  /** one line of personality, for the nursery and the journal */
  bio: string;
  quirk: { name: string; text: string; mods?: Mod[]; rule?: Rule };
  /** comes as a visitor (default) or is there from the start / the unlock */
  starter?: boolean;
}

export interface Coloring {
  id: string;
  name: string;
  /** colour overrides for the look */
  body: string;
  belly?: string;
  accent?: string;
}

export interface SpeciesDef {
  id: string;
  name: string;
  plural: string;
  might: number;
  top: TopDef;
  middle: RoleDef;
  base: RoleDef;
  look: CritterLook;
  leaders: LeaderDef[];
  /** 'start', or the level id whose clear brings this species */
  unlock: string;
  /** a short field-journal line */
  journal: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Predators

export type Trait =
  | { kind: 'pack'; nerveNear: number; radius: number } // braver near others of its kind
  | { kind: 'hidden' } // unseen (and unscareable) on tall grass / in fog unless spotted
  | { kind: 'charge'; speed: number; sec: number } // speeds up when pestered (Pesky)
  | { kind: 'dig'; tiles: number } // burrows under a stretch of path once (can't be scared while under)
  | { kind: 'pounce'; tiles: number; every: number } // jumps ahead along the path
  | { kind: 'drop'; at: number; spread?: number } // appears partway down the path (fraction 0..1), each one up to
  //   `spread` either side of `at` so a stream of them doesn't keep landing in one spot
  | { kind: 'stubborn'; regen: number; delay: number } // nerve recovers when left alone
  | { kind: 'leap'; tiles: number; at: number } // leaps a stretch once, at a fraction of the route
  | { kind: 'coldproof' } // ignores snow, ice and blizzard
  | { kind: 'grumble'; radius: number; every: number } // makes nearby stacks gulp
  | { kind: 'sweets' } // marked: loves sweets (flavour for the journal; resist covers the numbers)
  | { kind: 'bees' } // terrified of bees: hive spots scare it extra
  | { kind: 'shrug' }; // shrugs off Startle (shorter freezes)

export interface PredatorLook {
  body: string;
  belly: string;
  dark: string;
  accent?: string;
  /** frame size in pixels */
  w: number;
  h: number;
  ears: 'round' | 'pointy' | 'tufted' | 'small';
  tail: 'stub' | 'long' | 'bushy' | 'thin' | 'striped';
  pattern?: 'stripes' | 'spots' | 'stripe' | 'mask' | 'none';
  snout: 'long' | 'short' | 'tusks' | 'flat';
}

export interface PredatorDef {
  id: string;
  name: string;
  plural: string;
  nerve: number;
  speed: number; // tiles per second at 1×
  size: number; // snacks eaten
  bounty: number;
  resist?: Partial<Record<ScareType, number>>;
  traits: Trait[];
  look: PredatorLook;
  journal: { text: string; behaviours: { id: string; text: string }[] };
}

// ---------------------------------------------------------------------------------------------------------------
// Levels

export type TwistKind =
  | 'puddles' // puddle tiles slow predators
  | 'wind' // Loud and Pesky reach further, shadows a little longer
  | 'hives' // hive spots: bears and boars there are spooked extra
  | 'tallgrass' // hidden predators hide on tall grass
  | 'fog' // shorter shadows and reach; hidden predators hide anywhere far from a lantern or spotter
  | 'lanterns' // night: shadows fall away from lanterns
  | 'bamboo' // bamboo gates swap which routes are open every few waves
  | 'streams' // water spots: otters and ducklings love them
  | 'snow' // everything slower
  | 'ice' // predators slide faster on ice
  | 'snowballs' // fleeing predators roll into snowballs that bump harder
  | 'blizzard' // gusts thin shadows and reach for a few seconds
  | 'night' // lantern light everywhere (star tiers)
  | 'crowd' // more predators per wave (star tiers)
  | 'noInvites' // no invite tokens (star tiers)
  | 'brave' // predators have more nerve (star tiers)
  | 'swift'; // predators are faster (star tiers)

export interface Twist {
  kind: TwistKind;
  /** a number for the twist (strength, waves between swaps, ...) */
  n?: number;
}

export interface Light {
  /** sun: the direction shadows FALL, in degrees (0 = right, 90 = down, 180 = left, 270 = up) */
  sun?: number;
  /** lanterns: shadows fall away from the nearest lantern tile ('L' in the map) */
  lanterns?: boolean;
  /** shadow length scale (low sun = long shadows) */
  length?: number;
  /** the time of day, for the palette: 'morning' | 'noon' | 'evening' | 'night' */
  time: 'morning' | 'noon' | 'evening' | 'night';
}

export interface RosterEntry {
  pred: string;
  weight: number;
  /** first wave it can appear */
  from?: number;
}

export interface StarDef {
  name: string;
  text: string;
  twists: Twist[];
  nerve: number; // × nerve
  pebbles: number;
}

export interface LevelDef {
  id: string;
  region: string;
  name: string;
  blurb: string;
  /** 16 rows of 12 characters; legend in CONTENT_FORMAT.md */
  map: string[];
  light: Light;
  twists: Twist[];
  roster: RosterEntry[];
  /** the Big One met at wave 100 */
  bigOne: string;
  /** species unlocked by the first clear */
  recruit?: string;
  /** × difficulty relative to the level's place in the curve (fine tuning) */
  tune?: number;
  stars: StarDef[];
  /** story scene ids */
  sceneBefore?: string;
  sceneAfter?: string;
}

export interface RegionDef {
  id: string;
  name: string;
  blurb: string;
  palette: RegionPalette;
  music: string; // music theme id in src/audio
  ambience: string;
  /** the reveal at the end of the region */
  finale?: string;
}

export interface RegionPalette {
  grass: string;
  grass2: string;
  grassDark: string;
  path: string;
  pathDark: string;
  water: string;
  waterLight: string;
  tree: string;
  treeDark: string;
  trunk: string;
  rock: string;
  accent: string;
  sky: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Big Ones

export type AbilityKind =
  | 'yawn' // every predator on screen loses nerve over time and slows
  | 'push' // pushes every predator back along the path
  | 'freezeAll' // freezes everything
  | 'feast' // a pile of berries
  | 'rally' // all stacks act much faster for a while
  | 'reveal' // reveals hidden and doubles Spooky for a while
  | 'calm' // takes a share of every predator's nerve at once
  | 'tunnel' // the next N predators that reach the village go home without eating
  | 'restock' // refills the pantry
  | 'stampede' // the predator with the most nerve flees at once, starting a chain
  | 'giftLevel' // levels up the top critter of every stack
  | 'aurora'; // all scare types count as every type for a while (all resistances ignored)

export interface BigOneDef {
  id: string;
  name: string;
  /** which predator it is (its look is a larger version) */
  kind: string;
  title: string;
  personality: string;
  /** × the normal nerve of a wave-100 predator of its kind */
  nerve: number;
  speed: number;
  /** its gentle trick during the boss wave */
  trick: { name: string; text: string; kind: 'grumble' | 'summon' | 'shrug' | 'regen' | 'leap' | 'hide'; n: number };
  ability: { name: string; text: string; kind: AbilityKind; n: number; sec?: number };
  home: { name: string; text: string; mods: Mod[]; decor: string };
  arrival: string; // scene id
  colors: { body: string; belly: string; dark: string; accent?: string };
}

// ---------------------------------------------------------------------------------------------------------------
// Treats, combos, workshop, research, decorations, story

export interface TreatDef {
  id: string;
  name: string;
  text: string;
  /** scare types it helps (for bad-luck protection: "fits the team") */
  tags: ScareType[];
  mods?: Mod[];
  rule?: Rule;
  /** one-off effects when picked */
  now?: { berries?: number; snacks?: number; invites?: number };
  /** needed before it can be offered: a level cleared (id) */
  unlock?: string;
  weight?: number;
  /** on wind/night/etc. levels only */
  needsTwist?: TwistKind;
}

/** A condition on one stack. Every listed field must hold. */
export interface StackCond {
  top?: string | string[];
  base?: string | string[];
  /** each listed species appears among the middles */
  mid?: string[];
  /** each listed species appears anywhere in the stack */
  has?: string[];
  /** this many of one species in the stack */
  count?: { species: string; n: number };
  topType?: ScareType | ScareType[];
  baseType?: ScareType;
  minHeight?: number;
  /** every member is the same species */
  same?: boolean;
  /** at least this many different species */
  distinct?: number;
  terrain?: Terrain;
  /** every member is at least this level */
  minLevel?: number;
}

export type ComboCond =
  | { kind: 'stack'; cond: StackCond }
  | { kind: 'pair'; a: StackCond; b: StackCond }
  | { kind: 'group'; n: number; cond: StackCond } // n stacks next to each other (a connected group) all matching
  | { kind: 'board'; allTypes?: boolean; distinctTops?: number; stacks?: number; minHeightAll?: number };

export interface ComboDef {
  id: string;
  name: string;
  /** shown once found */
  text: string;
  cond: ComboCond;
  /** applied to the stacks that make the combo (scope 'self') or every stack ('board') */
  mods: Mod[];
  scope: 'self' | 'board';
  /** the level (or region) where this combo is most at home; for the journal's page order */
  home?: string;
}

export interface WorkshopTrack {
  id: string;
  name: string;
  text: string;
  group: 'scare' | 'economy' | 'pantry' | 'tools' | 'big';
  currency: 'acorns' | 'pebbles';
  base: number;
  r: number;
  max?: number;
  /** each level adds this to the stat (multiplicative stats count it as +x) */
  per: { k: StatKey; a: number };
  /** soft cap on the summed effect */
  cap?: number;
  /** level id that must be cleared first */
  unlock?: string;
  /** each level multiplies (1 + a) instead of adding a; every 25 levels adds a ×1.1 milestone bump */
  compound?: boolean;
  /** explicit costs per level (for small pebble tracks) */
  costs?: number[];
}

export interface ResearchDef {
  id: string;
  name: string;
  text: string;
  tier: 1 | 2 | 3 | 4;
  minutes: number;
  cost: number;
  requires?: string[];
  mods?: Mod[];
  /** a feature it switches on */
  unlocks?: Feature;
  /** repeatable levels (default 1); minutes and cost grow by ×1.5 per level */
  levels?: number;
  /** level id that must be cleared first */
  unlock?: string;
}

export type Feature =
  | 'autoCall'
  | 'autoMerge'
  | 'favourites'
  | 'autoBoost'
  | 'scouting'
  | 'slot3'
  | 'slot4'
  | 'queue'
  | 'autoInvite'
  | 'autoWave';

export interface DecorDef {
  id: string;
  name: string;
  /** tiles */
  w: number;
  h: number;
  /** drawing recipe id in render/sprites/decor.ts */
  art: string;
  colors: string[];
  /** where it comes from, for the journal */
  from: string;
  /** pebble price in the shop (absent: not for sale) */
  price?: number;
  /** critters like to nap / play on it */
  nap?: boolean;
}

export interface SceneLine {
  who: string; // speaker name ('' = narration)
  text: string;
  /** portrait: a species id, predator id or big one id */
  face?: string;
}

export interface SceneDef {
  id: string;
  title: string;
  lines: SceneLine[];
  /** backdrop: a region id or 'village' */
  bg: string;
}

export interface ChatterDef {
  /** conditions: after a level is cleared / reached */
  after?: string;
  before?: string;
  who: string;
  face?: string;
  text: string;
}
