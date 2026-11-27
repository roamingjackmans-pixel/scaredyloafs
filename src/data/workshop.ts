// Workshop tracks (permanent upgrades). cost = base × r^owned, staggered so one track is always cheap. Compound tracks
// multiply by (1 + a) per level, with a ×1.1 milestone bump every 25 levels so old tracks stay worth buying; the rest
// add `a` per level, with a soft cap above `cap` (effective = cap × (x / cap)^0.5).
import type { WorkshopTrack } from './types';

export const WORKSHOP: WorkshopTrack[] = [
  { id: 'w-pesky', name: 'Pie Oven', text: 'Pesky stacks +8% scarier per level.', group: 'scare', currency: 'acorns', base: 8, r: 1.13, per: { k: 'power.pesky', a: 0.08 }, compound: true },
  { id: 'w-loud', name: 'Drum Kit', text: 'Loud stacks +8% scarier per level.', group: 'scare', currency: 'acorns', base: 9, r: 1.13, per: { k: 'power.loud', a: 0.08 }, compound: true },
  { id: 'w-spooky', name: 'Shadow Lamp', text: 'Spooky stacks +8% scarier per level.', group: 'scare', currency: 'acorns', base: 10, r: 1.13, per: { k: 'power.spooky', a: 0.08 }, compound: true },
  { id: 'w-startle', name: 'Spring Box', text: 'Startle stacks +8% scarier per level.', group: 'scare', currency: 'acorns', base: 11, r: 1.13, per: { k: 'power.startle', a: 0.08 }, compound: true },
  { id: 'w-aww', name: 'Bow Loom', text: 'Aww stacks +8% scarier per level.', group: 'scare', currency: 'acorns', base: 12, r: 1.13, per: { k: 'power.aww', a: 0.08 }, compound: true },
  { id: 'w-care', name: 'Critter Care', text: 'Every critter +5% might per level.', group: 'scare', currency: 'acorns', base: 30, r: 1.17, per: { k: 'might', a: 0.05 }, compound: true },
  { id: 'w-bump', name: 'Bowling Lane', text: 'Stampede bumps +5% harder per level.', group: 'scare', currency: 'acorns', base: 40, r: 1.16, per: { k: 'bumpAll', a: 0.05 }, compound: true },
  { id: 'w-berries', name: 'Berry Bushes', text: 'Predators drop +5% berries per level.', group: 'economy', currency: 'acorns', base: 14, r: 1.14, per: { k: 'bounty', a: 0.05 }, compound: true },
  { id: 'w-wave', name: 'Wave Whistle', text: 'Wave bonuses +12% per level.', group: 'economy', currency: 'acorns', base: 16, r: 1.12, per: { k: 'waveBonus', a: 0.12 }, cap: 4 },
  { id: 'w-call', name: 'Calling Horn', text: 'Calls cost 2% less per level.', group: 'economy', currency: 'acorns', base: 20, r: 1.14, per: { k: 'callCost', a: -0.02 }, compound: true, max: 40 },
  { id: 'w-start', name: 'Starter Basket', text: '+15 starting berries per level.', group: 'economy', currency: 'acorns', base: 10, r: 1.11, per: { k: 'startBerries', a: 15 }, cap: 600 },
  { id: 'w-boost', name: 'Boost Bench', text: 'In-run boosts cost 3% less per level.', group: 'economy', currency: 'acorns', base: 35, r: 1.14, per: { k: 'boostCost', a: -0.03 }, compound: true, max: 25 },
  { id: 'w-pantry', name: 'Pantry Shelves', text: '+2 pantry snacks per level.', group: 'pantry', currency: 'acorns', base: 15, r: 1.1, per: { k: 'pantry', a: 2 }, cap: 60 },
  { id: 'w-restock', name: 'Root Cellar', text: '+0.1 snacks restocked per wave per level.', group: 'pantry', currency: 'acorns', base: 30, r: 1.15, per: { k: 'restock', a: 0.1 }, cap: 2 },
  { id: 'w-invites', name: 'Invitation Desk', text: '+1 starting invite per level.', group: 'tools', currency: 'acorns', base: 150, r: 1.9, per: { k: 'invites', a: 1 }, max: 4 },
  { id: 'w-inviteevery', name: 'Post Office', text: 'Invites refill one wave sooner per level.', group: 'tools', currency: 'acorns', base: 220, r: 1.9, per: { k: 'inviteEvery', a: -1 }, max: 5 },
  { id: 'w-reroll', name: 'Picnic Table', text: '+1 treat reroll per level.', group: 'tools', currency: 'acorns', base: 120, r: 2.2, per: { k: 'rerolls', a: 1 }, max: 3 },
  // big unlocks, paid in shiny pebbles
  { id: 'w-height', name: 'Stepladder', text: 'Stacks can be one critter taller.', group: 'big', currency: 'pebbles', base: 0, r: 1, costs: [30, 90], per: { k: 'heightCap', a: 1 }, max: 2 },
  { id: 'w-team', name: 'Bigger Picnic Rug', text: 'One more species on your team.', group: 'big', currency: 'pebbles', base: 0, r: 1, costs: [25, 80], per: { k: 'teamSize', a: 1 }, max: 2 },
  { id: 'w-collars', name: 'Double Collars', text: 'Every pet can wear a second collar charm.', group: 'big', currency: 'pebbles', base: 0, r: 1, costs: [45], per: { k: 'charmSlots', a: 1 }, max: 1, unlock: 'l2' },
  { id: 'w-choices', name: 'Big Hamper', text: 'Four treats to choose from at every picnic.', group: 'big', currency: 'pebbles', base: 0, r: 1, costs: [70], per: { k: 'treatChoices', a: 1 }, max: 1, unlock: 'l3' },
];

export const WORKSHOP_BY_ID: Record<string, WorkshopTrack> = Object.fromEntries(WORKSHOP.map((w) => [w.id, w]));
