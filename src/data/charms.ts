// Collar charms: random loot your team wears, four at a time, each working for every critter. Each charm has up to three good perks, and each good perk may
// come with one bad perk (which may or may not matter to the way you play). Perks belong to a playstyle
// (src/data/styles.ts) or to "thrift" (helps everyone a little), and many name a species ("Quokka stacks act 30%
// faster"), so two players' best strategies drift apart with the loot they find.
//
// Quality rises with the places you defend: Scrap at Sunny Path up to Starlight at Winter's Heart. A perk's strength
// is its value at Starlight × the rank's share. A Starlight charm whose three perks suit your playstyle adds roughly
// 15-50% to how far a run gets (docs/balance/report.md measures it).
import type { Mod, StatKey } from './types';
import type { StyleId } from './styles';
import { STYLE_BY_ID } from './styles';

export type PerkStyle = StyleId | 'thrift';

export interface PerkDef {
  id: string;
  style: PerkStyle;
  /** text with {v} (the value) and {sp} (a species name) */
  text: string;
  /** value at Starlight [min, max] */
  max: [number, number];
  /** how the value becomes mods ({sp} = a species id when `species` is set) */
  mods: (v: number, sp?: string) => Mod[];
  /** this perk names a species from its style */
  species?: boolean;
  /** the species can be any critter with a playstyle, not only this perk's style */
  anySpecies?: boolean;
  /** shown as a percentage (value × 100) */
  pct?: boolean;
  /** only rolls from this rank up */
  minRank?: number;
  /** a bad perk */
  bad?: boolean;
}

const x = (k: StatKey, v: number, sp?: string): Mod => ({ k, x: 1 + v, ...(sp ? { when: { species: sp } } : {}) });
const less = (k: StatKey, v: number): Mod => ({ k, x: Math.max(0.05, 1 - v) });
const add = (k: StatKey, v: number, sp?: string): Mod => ({ k, a: v, ...(sp ? { when: { species: sp } } : {}) });

export const PERKS: PerkDef[] = [
  // ---------------------------------------------------------------- Sticky Trap: slows and freezes
  { id: 'c-slow', style: 'control', text: 'Slows are {v} stronger', max: [0.45, 0.75], pct: true, mods: (v) => [x('slow', v)] },
  { id: 'c-slowdur', style: 'control', text: 'Slows last {v} longer', max: [0.4, 0.8], pct: true, mods: (v) => [x('slowDur', v)] },
  { id: 'c-aura', style: 'control', text: 'Predators near every stack walk {v} slower', max: [0.08, 0.15], pct: true, mods: (v) => [add('slowAura', v)] },
  { id: 'c-pesky', style: 'control', text: 'Pesky stacks are {v} scarier', max: [0.45, 0.7], pct: true, mods: (v) => [x('power.pesky', v)] },
  { id: 'c-sp', style: 'control', text: '{sp} stacks are {v} scarier', max: [0.5, 0.8], pct: true, species: true, mods: (v, sp) => [x('power', v, sp)] },
  { id: 'c-mark', style: 'control', text: 'Hits mark predators: {v} easier to scare for a moment', max: [0.1, 0.2], pct: true, minRank: 3, mods: (v) => [add('mark', v)] },
  // ---------------------------------------------------------------- Flurry: speed
  { id: 'f-rate', style: 'flurry', text: 'Every stack acts {v} faster', max: [0.2, 0.32], pct: true, mods: (v) => [x('rate', v)] },
  { id: 'f-sp', style: 'flurry', text: '{sp} stacks act {v} faster', max: [0.45, 0.7], pct: true, species: true, anySpecies: true, mods: (v, sp) => [x('rate', v, sp)] },
  { id: 'f-pesky', style: 'flurry', text: 'Pesky stacks act {v} faster', max: [0.3, 0.5], pct: true, mods: (v) => [{ k: 'rate', x: 1 + v, when: { type: 'pesky' } }] },
  { id: 'f-startle', style: 'flurry', text: 'Startle stacks act {v} faster', max: [0.3, 0.5], pct: true, mods: (v) => [{ k: 'rate', x: 1 + v, when: { type: 'startle' } }] },
  { id: 'f-pierce', style: 'flurry', text: 'Throws and startles pierce one more predator', max: [1, 1], minRank: 4, mods: () => [{ k: 'pierce', a: 1, when: { type: 'pesky' } }, { k: 'pierce', a: 1, when: { type: 'startle' } }] },
  { id: 'f-startlepow', style: 'flurry', text: 'Startle stacks are {v} scarier', max: [0.3, 0.5], pct: true, mods: (v) => [x('power.startle', v)] },
  // ---------------------------------------------------------------- Bulwark: hard to get past
  { id: 'b-pantry', style: 'bulwark', text: '+{v} pantry snacks', max: [12, 22], mods: (v) => [add('pantry', Math.round(v))] },
  { id: 'b-restock', style: 'bulwark', text: '+{v} snacks restocked each wave', max: [1.2, 2.2], mods: (v) => [add('restock', Math.round(v * 10) / 10)] },
  { id: 'b-courage', style: 'bulwark', text: '+{v} courage on every stack', max: [2, 3.5], mods: (v) => [add('courage', Math.round(v * 10) / 10)] },
  { id: 'b-knock', style: 'bulwark', text: 'Hits knock predators back {v} tiles', max: [0.2, 0.4], mods: (v) => [add('knock', Math.round(v * 100) / 100)] },
  { id: 'b-boss', style: 'bulwark', text: 'Pack leaders and Big Ones have {v} less nerve', max: [0.45, 0.6], pct: true, mods: (v) => [less('bossNerve', v)] },
  { id: 'b-sp', style: 'bulwark', text: '{sp} stacks are {v} scarier', max: [0.85, 1.25], pct: true, species: true, mods: (v, sp) => [x('power', v, sp)] },
  { id: 'b-freeze', style: 'bulwark', text: 'Freezes last {v} longer', max: [0.35, 0.6], pct: true, mods: (v) => [x('freeze', v)] },
  // ---------------------------------------------------------------- Long Shadows
  { id: 's-len', style: 'shadow', text: 'Shadows are {v} longer', max: [0.3, 0.5], pct: true, mods: (v) => [x('shadow', v)] },
  { id: 's-spooky', style: 'shadow', text: 'Spooky stacks are {v} scarier', max: [0.35, 0.55], pct: true, mods: (v) => [x('power.spooky', v)] },
  { id: 's-loom', style: 'shadow', text: 'Every shadow looms {v} harder', max: [0.6, 1.2], pct: true, mods: (v) => [x('loom', v)] },
  { id: 's-night', style: 'shadow', text: 'At night every stack is {v} scarier', max: [0.4, 0.7], pct: true, mods: (v) => [{ k: 'power', x: 1 + v, when: { night: true } }] },
  { id: 's-sp', style: 'shadow', text: '{sp} stacks are {v} scarier', max: [0.4, 0.65], pct: true, species: true, mods: (v, sp) => [x('power', v, sp)] },
  { id: 's-wide', style: 'shadow', text: 'Shadows are {v} wider', max: [0.3, 0.5], pct: true, mods: (v) => [x('shadowWidth', v)] },
  // ---------------------------------------------------------------- Cuddle Stampede
  { id: 'u-aww', style: 'cuddle', text: 'Aww stacks are {v} scarier', max: [0.55, 0.85], pct: true, mods: (v) => [x('power.aww', v)] },
  { id: 'u-spread', style: 'cuddle', text: 'Aww spreads {v} more', max: [0.4, 0.65], pct: true, mods: (v) => [x('spread', v)] },
  { id: 'u-bump', style: 'cuddle', text: 'Stampede bumps hit {v} harder', max: [0.9, 1.4], pct: true, mods: (v) => [x('bumpAll', v)] },
  { id: 'u-loud', style: 'cuddle', text: 'Loud stacks are {v} scarier', max: [0.35, 0.55], pct: true, mods: (v) => [x('power.loud', v)] },
  { id: 'u-coo', style: 'cuddle', text: 'Predators coo {v} longer', max: [0.4, 0.7], pct: true, mods: (v) => [x('coo', v)] },
  { id: 'u-sp', style: 'cuddle', text: '{sp} stacks are {v} scarier', max: [0.55, 0.85], pct: true, species: true, mods: (v, sp) => [x('power', v, sp)] },
  // ---------------------------------------------------------------- Thrift: a little help for everyone
  { id: 't-berries', style: 'thrift', text: 'Predators drop {v} more berries', max: [0.15, 0.3], pct: true, mods: (v) => [x('bounty', v)] },
  { id: 't-calls', style: 'thrift', text: 'Calls cost {v} less', max: [0.08, 0.15], pct: true, mods: (v) => [less('callCost', v)] },
  { id: 't-start', style: 'thrift', text: '+{v} starting berries', max: [60, 150], mods: (v) => [add('startBerries', Math.round(v))] },
  { id: 't-acorns', style: 'thrift', text: '{v} more acorns from runs', max: [0.06, 0.12], pct: true, mods: (v) => [x('acorns', v)] },
  { id: 't-wave', style: 'thrift', text: 'Wave bonuses are {v} bigger', max: [0.3, 0.6], pct: true, mods: (v) => [x('waveBonus', v)] },
];

/** bad perks: each is the downside of one style (or of thrift), so it may not touch your build at all */
export const BAD_PERKS: PerkDef[] = [
  { id: 'x-slow', style: 'control', bad: true, text: 'Slows are {v} weaker', max: [0.1, 0.2], pct: true, mods: (v) => [less('slow', v)] },
  { id: 'x-pesky', style: 'control', bad: true, text: 'Pesky stacks are {v} less scary', max: [0.08, 0.15], pct: true, mods: (v) => [less('power.pesky', v)] },
  { id: 'x-startle', style: 'flurry', bad: true, text: 'Startle stacks act {v} slower', max: [0.08, 0.15], pct: true, mods: (v) => [{ k: 'rate', x: 1 - v, when: { type: 'startle' } }] },
  { id: 'x-rate', style: 'flurry', bad: true, text: 'Pesky stacks act {v} slower', max: [0.08, 0.15], pct: true, mods: (v) => [{ k: 'rate', x: 1 - v, when: { type: 'pesky' } }] },
  { id: 'x-pantry', style: 'bulwark', bad: true, text: '{v} pantry snacks', max: [2, 4], mods: (v) => [add('pantry', -Math.round(v))] },
  { id: 'x-courage', style: 'bulwark', bad: true, text: '{v} courage on every stack', max: [0.2, 0.4], mods: (v) => [add('courage', -Math.round(v * 10) / 10)] },
  { id: 'x-shadow', style: 'shadow', bad: true, text: 'Shadows are {v} shorter', max: [0.08, 0.15], pct: true, mods: (v) => [less('shadow', v)] },
  { id: 'x-spooky', style: 'shadow', bad: true, text: 'Spooky stacks are {v} less scary', max: [0.08, 0.15], pct: true, mods: (v) => [less('power.spooky', v)] },
  { id: 'x-aww', style: 'cuddle', bad: true, text: 'Aww stacks are {v} less scary', max: [0.08, 0.15], pct: true, mods: (v) => [less('power.aww', v)] },
  { id: 'x-bump', style: 'cuddle', bad: true, text: 'Stampede bumps are {v} softer', max: [0.1, 0.2], pct: true, mods: (v) => [less('bumpAll', v)] },
  { id: 'x-loud', style: 'cuddle', bad: true, text: 'Loud stacks are {v} less scary', max: [0.08, 0.15], pct: true, mods: (v) => [less('power.loud', v)] },
  { id: 'x-calls', style: 'thrift', bad: true, text: 'Calls cost {v} more', max: [0.05, 0.1], pct: true, mods: (v) => [x('callCost', v)] },
  { id: 'x-berries', style: 'thrift', bad: true, text: 'Predators drop {v} fewer berries', max: [0.05, 0.1], pct: true, mods: (v) => [less('bounty', v)] },
];

export const PERK_BY_ID: Record<string, PerkDef> = Object.fromEntries([...PERKS, ...BAD_PERKS].map((p) => [p.id, p]));

export const RANKS = [
  { name: 'Scrap', share: 0.3, metal: ['#8a6a52', '#6a4e3a', '#b08a6a'] },
  { name: 'Tin', share: 0.42, metal: ['#a9acb0', '#7f8388', '#d2d5d8'] },
  { name: 'Copper', share: 0.55, metal: ['#c9783f', '#9a5528', '#e8a06a'] },
  { name: 'Silver', share: 0.7, metal: ['#cfd6de', '#9aa3ad', '#f4f8fb'] },
  { name: 'Gold', share: 0.85, metal: ['#e8bd50', '#b88a22', '#fff0b0'] },
  { name: 'Starlight', share: 1, metal: ['#d9c6f2', '#a98ad8', '#fff6ff'] },
] as const;

export const PERK_STYLE_NAMES: Record<PerkStyle, string> = {
  control: STYLE_BY_ID.control.name,
  flurry: STYLE_BY_ID.flurry.name,
  bulwark: STYLE_BY_ID.bulwark.name,
  shadow: STYLE_BY_ID.shadow.name,
  cuddle: STYLE_BY_ID.cuddle.name,
  thrift: 'Thrift',
};

export const CHARM_SHAPES = ['bell', 'star', 'heart', 'bone', 'fish', 'acorn', 'moon', 'flower', 'paw', 'clover', 'gem', 'shell', 'leaf', 'carrot', 'mushroom', 'drop'] as const;
export type CharmShape = (typeof CHARM_SHAPES)[number];

/** charm chest size */
export const CHEST_SIZE = 1000;
/** charms each pet can wear */
/** charms worn at once: they work for the whole team (owner's rule, 2026-11-27) */
export const CHARM_SLOTS = 4;
