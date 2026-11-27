// Picnic Plates, the Pantry's card game: serve plates of snack cards for combos, with critter "picnic pals" changing
// the scoring. Played with tickets earned by finishing runs; pays acorns, sometimes a collar charm. All its numbers
// and texts live here (src/core/picnic.ts plays it).

export type Snack = 'acorn' | 'berry' | 'mushroom' | 'honey' | 'clover';
export const SNACKS: Snack[] = ['acorn', 'berry', 'mushroom', 'honey', 'clover'];
export const SNACK_NAME: Record<Snack, string> = { acorn: 'Acorn', berry: 'Berry', mushroom: 'Mushroom', honey: 'Honey', clover: 'Clover' };
export const SNACK_COLOR: Record<Snack, string> = { acorn: '#d79a55', berry: '#e8708e', mushroom: '#c9a0e6', honey: '#f2c24a', clover: '#8bd17c' };

export const PICNIC = {
  values: 8, // cards run 1..8 in each snack: 40 cards
  hand: 8,
  plates: 4,
  swaps: 3,
  maxCards: 5,
  pals: 3, // pals you can have at once
  ticketsMax: 3,
  /** score for each reward tier, and that tier's share of a 30-wave run's acorns and its charm chance */
  tiers: [
    { name: 'A nibble', score: 0, share: 0.1, charm: 0 },
    { name: 'Bronze basket', score: 800, share: 0.3, charm: 0.05 },
    { name: 'Silver basket', score: 1800, share: 0.6, charm: 0.15 },
    { name: 'Gold basket', score: 3500, share: 1, charm: 0.35 },
  ],
};

export type ComboId = 'single' | 'pair' | 'twoPair' | 'three' | 'run' | 'basket' | 'table' | 'four' | 'picnicRun';

export interface ComboDef {
  id: ComboId;
  name: string;
  text: string;
  chips: number;
  mult: number;
}

/** best first */
export const COMBOS: ComboDef[] = [
  { id: 'picnicRun', name: 'Picnic Run', text: 'Five in a row, all the same snack.', chips: 100, mult: 8 },
  { id: 'four', name: 'Four Alike', text: 'Four cards with the same number.', chips: 60, mult: 7 },
  { id: 'table', name: 'Full Table', text: 'Three alike and a pair.', chips: 40, mult: 4 },
  { id: 'basket', name: 'Full Basket', text: 'Five of the same snack.', chips: 35, mult: 4 },
  { id: 'run', name: 'Run', text: 'Five numbers in a row.', chips: 30, mult: 4 },
  { id: 'three', name: 'Three Alike', text: 'Three cards with the same number.', chips: 30, mult: 3 },
  { id: 'twoPair', name: 'Two Pairs', text: 'Two pairs of numbers.', chips: 20, mult: 2 },
  { id: 'pair', name: 'Pair', text: 'Two cards with the same number.', chips: 10, mult: 2 },
  { id: 'single', name: 'Single Snack', text: 'Just your best card.', chips: 5, mult: 1 },
];
export const COMBO_BY: Record<ComboId, ComboDef> = Object.fromEntries(COMBOS.map((c) => [c.id, c])) as Record<ComboId, ComboDef>;

/** what a pal does to a plate (applied in order, after the combo) */
export type PalEffect =
  | { kind: 'snackMult'; snack: Snack; a: number } // +a mult per scoring card of this snack
  | { kind: 'snackChips'; snack: Snack; a: number } // +a chips per scoring card of this snack
  | { kind: 'comboX'; combos: ComboId[]; x: number } // ×x mult for these combos
  | { kind: 'comboMult'; combos: ComboId[]; a: number } // +a mult for these combos
  | { kind: 'chips'; a: number } // +a chips every plate
  | { kind: 'x'; x: number } // ×x mult every plate
  | { kind: 'perCard'; a: number } // +a mult per card served
  | { kind: 'small'; max: number; x: number } // ×x mult when serving at most `max` cards
  | { kind: 'swaps'; a: number } // more swaps
  | { kind: 'hand'; a: number }; // bigger hand

export interface PalDef {
  sp: string; // the critter
  name: string;
  text: string;
  effect: PalEffect;
}

export const PALS: PalDef[] = [
  { sp: 'hamster', name: 'Seed Stash', text: '+3 mult for every Acorn card in a plate.', effect: { kind: 'snackMult', snack: 'acorn', a: 3 } },
  { sp: 'raccoon', name: 'Berry Pie', text: '+12 chips for every Berry card in a plate.', effect: { kind: 'snackChips', snack: 'berry', a: 12 } },
  { sp: 'piglet', name: 'Truffle Snout', text: '+12 chips for every Mushroom card in a plate.', effect: { kind: 'snackChips', snack: 'mushroom', a: 12 } },
  { sp: 'hedgehog', name: 'Honey Prickles', text: '+3 mult for every Honey card in a plate.', effect: { kind: 'snackMult', snack: 'honey', a: 3 } },
  { sp: 'lamb', name: 'Clover Patch', text: '+3 mult for every Clover card in a plate.', effect: { kind: 'snackMult', snack: 'clover', a: 3 } },
  { sp: 'bunny', name: 'Hop Along', text: 'Runs and Picnic Runs: ×2 mult.', effect: { kind: 'comboX', combos: ['run', 'picnicRun'], x: 2 } },
  { sp: 'fennec', name: 'Big Ears', text: 'Full Baskets and Picnic Runs: ×2 mult.', effect: { kind: 'comboX', combos: ['basket', 'picnicRun'], x: 2 } },
  { sp: 'duckling', name: 'Pond Pals', text: 'Pairs and Two Pairs: +4 mult.', effect: { kind: 'comboMult', combos: ['pair', 'twoPair'], a: 4 } },
  { sp: 'ferret', name: 'Wiggle', text: 'Three Alike, Full Table and Four Alike: +5 mult.', effect: { kind: 'comboMult', combos: ['three', 'table', 'four'], a: 5 } },
  { sp: 'capybara', name: 'Calm Bath', text: '+40 chips on every plate.', effect: { kind: 'chips', a: 40 } },
  { sp: 'quokka', name: 'Big Smile', text: '×1.5 mult on every plate.', effect: { kind: 'x', x: 1.5 } },
  { sp: 'puppy', name: 'Fetch', text: '+2 mult for every card you serve.', effect: { kind: 'perCard', a: 2 } },
  { sp: 'redpanda', name: 'Little Bites', text: '×2.5 mult when you serve three cards or fewer.', effect: { kind: 'small', max: 3, x: 2.5 } },
  { sp: 'otter', name: 'Shell Juggle', text: 'Two more swaps.', effect: { kind: 'swaps', a: 2 } },
  { sp: 'chipmunk', name: 'Cheek Pouches', text: 'One more card in your hand.', effect: { kind: 'hand', a: 1 } },
  { sp: 'owlet', name: 'Night Feast', text: 'Runs, Full Baskets and Full Tables: +4 mult.', effect: { kind: 'comboMult', combos: ['run', 'basket', 'table'], a: 4 } },
  { sp: 'cat', name: 'Curious Paws', text: 'Pairs, Two Pairs and Three Alike: ×1.8 mult.', effect: { kind: 'comboX', combos: ['pair', 'twoPair', 'three'], x: 1.8 } },
  { sp: 'babypanda', name: 'Bamboo Snack', text: '+60 chips on every plate.', effect: { kind: 'chips', a: 60 } },
];
export const PAL_BY_SP: Record<string, PalDef> = Object.fromEntries(PALS.map((p) => [p.sp, p]));
