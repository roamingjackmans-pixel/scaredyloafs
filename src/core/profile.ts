// The player's save: everything permanent, plus the run in progress. Plain JSON, versioned (src/core/save.ts migrates
// older versions forward). Nothing in here ever decays or expires.
import { SPECIES } from '../data/species';
import { TOWN_DEFAULTS, TOWN_STYLES, type TownCategory } from '../data/town';
import type { ScareType } from '../data/types';
import type { RunState } from './run';
import type { Charm } from './charms';
import { defaultPicnic, type PicnicState } from './picnic';

export const PROFILE_VERSION = 7;

export interface Settings {
  music: number;
  sfx: number;
  ambience: number;
  mono: boolean;
  textSize: number;
  reducedMotion: boolean;
  shake: boolean;
  particles: number;
  pops: 'all' | 'few' | 'none';
  brightness: number;
  palette: 'normal' | 'dim' | 'night';
  haptics: number;
  handed: 'right' | 'left';
  speed: number;
  waitForMe: boolean;
  lowStim: boolean;
  showRanges: boolean;
  storySkip: boolean;
  /** pop-up notes during a run (milestones, combos, "not enough berries"...): off unless asked for */
  runNotes: boolean;
}

export interface Automation {
  autoCall: boolean;
  reserve: number;
  autoMerge: boolean;
  autoTreat: boolean;
  favourites: string[];
  autoBoost: boolean;
  autoBoostType: ScareType | 'auto';
  autoInvite: boolean;
  scouting: boolean;
  easyChair: boolean;
}

export interface ResearchJob {
  id: string;
  level: number;
  /** real-time ms */
  start: number;
  dur: number;
}

export interface CritterRecord {
  sp: string;
  xp: number;
  level: number;
  coloring?: string;
  /** adopted (named critters arrive as visitors first) */
  adopted: boolean;
  hearts: number;
}

export interface RunRecord {
  level: string;
  star: number;
  wave: number;
  best: number;
  acorns: number;
  pebbles: number;
  scared: number;
  chain: number;
  cleared: boolean;
  at: number;
  team: string[];
  minutes: number;
}

export interface LevelRecord {
  best: number[]; // per star tier 0..3
  cleared: boolean[];
  runs: number;
  milestones: number[];
}

export interface Profile {
  v: number;
  created: number;
  updated: number;
  acorns: number;
  pebbles: number;
  totals: { acorns: number; pebbles: number; runs: number; scared: number; seconds: number; bestChain: number; merges: number; bigOnes: number };
  workshop: Record<string, number>;
  research: { slots: (ResearchJob | null)[]; queues: string[][]; done: Record<string, number> };
  species: Record<string, { unlocked: boolean; leader: string }>;
  critters: Record<string, CritterRecord>;
  visitors: { pending: { leader: string; coloring?: string }[]; sinceLast: number; sinceRare: number; rareChance: number };
  friends: Record<string, number>;
  friendScenes: string[];
  levels: Record<string, LevelRecord>;
  bigOnes: string[];
  bigFriend: string;
  journal: { combos: string[]; observed: Record<string, string[]>; preds: string[]; scenes: string[]; critters: string[] };
  team: string[];
  lastLevel: string;
  /** the time of day picked on each level (DAY_TIMES id; missing: the level's usual light) */
  sunPick: Record<string, string>;
  lastStar: number;
  /** decorations: owned (put away), placed, and the Big One homes already set out once (they're never put back out
   * after the player puts them away) */
  decor: { owned: Record<string, number>; placed: { uid: number; id: string; x: number; y: number }[]; uid: number; homesOut: string[] };
  garden: { plots: { stage: number; kind: number }[]; harvests: number };
  /** collar charms: the chest (up to 1000), the (up to four) worn by the whole team, and the last run's finds waiting to be kept or sold */
  charms: { chest: Charm[]; worn: number[]; next: number; pending: Charm[]; sold: number };
  /** the Pantry's card game: tickets (one per finished run), records, and a game in progress */
  picnic: PicnicState;
  /** town style cosmetics: owned and chosen */
  town: { owned: string[]; sel: Record<TownCategory, string> };
  chores: { sorted: number; brushed: number; petted: number };
  settings: Settings;
  auto: Automation;
  history: RunRecord[];
  run: RunState | null;
  seen: { intro: boolean; installNote: boolean; tips: string[]; persistAsked: boolean };
  lastVisit: number;
  chatter: number;
  /** debug / dev flags */
  dev?: { unlocked?: boolean };
}

export function defaultSettings(): Settings {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    music: 0.45,
    sfx: 0.6,
    ambience: 0.35,
    mono: false,
    textSize: 1,
    reducedMotion: reduce,
    shake: false,
    particles: reduce ? 0.4 : 0.8,
    pops: reduce ? 'few' : 'all',
    brightness: 1,
    palette: dark ? 'dim' : 'normal',
    haptics: 0.3,
    handed: 'right',
    speed: 1,
    waitForMe: false,
    lowStim: false,
    showRanges: true,
    storySkip: false,
    runNotes: false,
  };
}

export function defaultProfile(now = Date.now()): Profile {
  const species: Profile['species'] = {};
  const critters: Profile['critters'] = {};
  for (const sp of SPECIES) {
    const starter = sp.leaders.find((l) => l.starter) ?? sp.leaders[0]!;
    species[sp.id] = { unlocked: sp.unlock === 'start', leader: starter.id };
    if (sp.unlock === 'start') critters[starter.id] = { sp: sp.id, xp: 0, level: 1, adopted: true, hearts: 0 };
  }
  return {
    v: PROFILE_VERSION,
    created: now,
    updated: now,
    acorns: 0,
    pebbles: 0,
    totals: { acorns: 0, pebbles: 0, runs: 0, scared: 0, seconds: 0, bestChain: 0, merges: 0, bigOnes: 0 },
    workshop: {},
    research: { slots: [null, null], queues: [[], []], done: {} },
    species,
    critters,
    visitors: { pending: [], sinceLast: 0, sinceRare: 0, rareChance: 0.06 },
    friends: {},
    friendScenes: [],
    levels: {},
    bigOnes: [],
    bigFriend: '',
    journal: { combos: [], observed: {}, preds: [], scenes: [], critters: SPECIES.filter((s) => s.unlock === 'start').map((s) => s.id) },
    team: SPECIES.filter((s) => s.unlock === 'start').map((s) => s.id),
    lastLevel: 'l1',
    sunPick: {},
    lastStar: 0,
    decor: { owned: { daisies: 2, bench: 1 }, placed: [], uid: 1, homesOut: [] },
    garden: { plots: [{ stage: 0, kind: 0 }, { stage: 0, kind: 1 }, { stage: 0, kind: 2 }], harvests: 0 },
    charms: { chest: [], worn: [], next: 1, pending: [], sold: 0 },
    picnic: defaultPicnic(now),
    town: { owned: TOWN_STYLES.filter((s) => s.price === 0).map((s) => s.id), sel: { ...TOWN_DEFAULTS } },
    chores: { sorted: 0, brushed: 0, petted: 0 },
    settings: defaultSettings(),
    auto: { autoCall: false, reserve: 0, autoMerge: false, autoTreat: false, favourites: [], autoBoost: false, autoBoostType: 'auto', autoInvite: false, scouting: false, easyChair: false },
    history: [],
    run: null,
    seen: { intro: false, installNote: false, tips: [], persistAsked: false },
    lastVisit: now,
    chatter: 0,
  };
}
