// Playstyles: five ways to defend the village, each built on four species, with as little overlap as possible
// (only the lamb and the duckling belong to two). A style's bonus grows with how many of its species are on the board
// at once (2, 3 or all 4), so every style needs at least four kinds of critter to really work. Collar charm perks
// (src/data/charms.ts) are sorted by the same styles, so the charms you find nudge you toward one way of playing.
// Balance target (docs/balance/report.md): the best style reaches at most about 20% further than the third best.
import type { Mod, Rule } from './types';

export type StyleId = 'control' | 'flurry' | 'bulwark' | 'shadow' | 'cuddle';

export interface StyleTier {
  /** distinct species of the style on the board */
  n: number;
  name: string;
  text: string;
  mods: Mod[];
  rule?: Rule;
}

export interface StyleDef {
  id: StyleId;
  name: string;
  short: string;
  blurb: string;
  species: string[];
  color: string;
  tiers: StyleTier[];
}

export const STYLES: StyleDef[] = [
  {
    id: 'control',
    name: 'Sticky Trap',
    short: 'Slow them down',
    blurb: 'Pies, shells, mud and lullabies: predators crawl along the path and spend ages in reach.',
    species: ['raccoon', 'otter', 'piglet', 'lamb'],
    color: '#8bd17c',
    tiers: [
      { n: 2, name: 'Sticky Paws', text: 'Slows 30% stronger, and Pesky stacks 10% scarier.', mods: [{ k: 'slow', x: 1.3 }, { k: 'power.pesky', x: 1.1 }] },
      { n: 3, name: 'Mud Season', text: 'Slows last 40% longer; predators near every stack walk 8% slower.', mods: [{ k: 'slowDur', x: 1.4 }, { k: 'slowAura', a: 0.08 }] },
      { n: 4, name: 'Tar Pit', text: 'Every hit marks the predator: it is 20% easier to scare for a moment; Pesky stacks 25% scarier.', mods: [{ k: 'mark', a: 0.2 }, { k: 'power.pesky', x: 1.25 }] },
    ],
  },
  {
    id: 'flurry',
    name: 'Flurry',
    short: 'Super-fast acts',
    blurb: 'Seeds, acorns, hisses and wiggles, as fast as tiny paws can go.',
    species: ['hamster', 'chipmunk', 'ferret', 'cat'],
    color: '#f2d35b',
    tiers: [
      { n: 2, name: 'Quick Paws', text: 'Every stack acts 10% faster.', mods: [{ k: 'rate', x: 1.1 }] },
      { n: 3, name: 'Zoomies', text: 'Every stack acts another 12% faster.', mods: [{ k: 'rate', x: 1.12 }] },
      { n: 4, name: 'Whirlwind', text: 'Throws and startles hit one more predator, and acts are 10% faster still.', mods: [{ k: 'targets', a: 1, when: { type: 'pesky' } }, { k: 'targets', a: 1, when: { type: 'startle' } }, { k: 'rate', x: 1.1 }] },
    ],
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    short: 'Hard to get past',
    blurb: 'Steady bottoms, prickles and calm: brave stacks that push predators back and keep the pantry full.',
    species: ['hedgehog', 'capybara', 'babypanda', 'duckling'],
    color: '#9cc6e6',
    tiers: [
      { n: 2, name: 'Steady Feet', text: '+1 courage on every stack, +1 snack restocked each wave, and every stack 30% scarier.', mods: [{ k: 'courage', a: 1 }, { k: 'restock', a: 1 }, { k: 'power', x: 1.3 }] },
      { n: 3, name: 'Shove', text: 'Every hit knocks predators back 0.35 tiles; freezes last 30% longer; +1 snack restocked each wave; every stack 20% scarier.', mods: [{ k: 'knock', a: 0.35 }, { k: 'freeze', x: 1.3 }, { k: 'restock', a: 1 }, { k: 'power', x: 1.2 }] },
      { n: 4, name: 'Stone Wall', text: 'The first 6 predators to reach the village each wave are sent back to the forest instead of eating, and every stack is 40% scarier.', mods: [{ k: 'power', x: 1.4 }], rule: { kind: 'guardPerWave', n: 6 } },
    ],
  },
  {
    id: 'shadow',
    name: 'Long Shadows',
    short: 'Scare with shadows',
    blurb: 'Ears, wings and raised arms: huge shadows thrown across the path, placed with the light in mind.',
    species: ['bunny', 'owlet', 'redpanda', 'fennec'],
    color: '#b9a2fa',
    tiers: [
      { n: 2, name: 'Tall Tales', text: 'Shadows 20% longer.', mods: [{ k: 'shadow', x: 1.2 }] },
      { n: 3, name: 'Gloaming', text: 'Every shadow looms twice as hard; Spooky 20% scarier.', mods: [{ k: 'loom', x: 2 }, { k: 'power.spooky', x: 1.2 }] },
      { n: 4, name: 'Eclipse', text: 'Shadows 30% longer and 30% wider, and hidden predators can\'t hide in them.', mods: [{ k: 'shadow', x: 1.3 }, { k: 'shadowWidth', x: 1.3 }, { k: 'spot', a: 1.5 }] },
    ],
  },
  {
    id: 'cuddle',
    name: 'Cuddle Stampede',
    short: 'Coos and pile-ups',
    blurb: 'Smiles and barks, coos that spread through the crowd, and stampedes that bowl everyone over.',
    species: ['quokka', 'puppy', 'lamb', 'duckling'],
    color: '#f59ac0',
    tiers: [
      { n: 2, name: 'Group Hug', text: 'Aww spreads 30% more; Aww and Loud stacks 30% scarier.', mods: [{ k: 'spread', x: 1.3 }, { k: 'power.aww', x: 1.3 }, { k: 'power.loud', x: 1.3 }] },
      { n: 3, name: 'Bowling Pins', text: 'Stampede bumps 60% harder, and every stack 20% scarier.', mods: [{ k: 'bumpAll', x: 1.6 }, { k: 'power', x: 1.2 }] },
      { n: 4, name: 'Pile-Up', text: 'Every predator you scare off starts its stampede two links long, coos spread a tile further, and every stack is 40% scarier.', mods: [{ k: 'spreadReach', a: 1 }, { k: 'power', x: 1.4 }], rule: { kind: 'stampedeStart', links: 2 } },
    ],
  },
];

export const STYLE_BY_ID: Record<StyleId, StyleDef> = Object.fromEntries(STYLES.map((s) => [s.id, s])) as Record<StyleId, StyleDef>;

/** the styles a species belongs to */
export function stylesOf(sp: string): StyleDef[] {
  return STYLES.filter((s) => s.species.includes(sp));
}
