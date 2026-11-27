// Picnic treats: pick 1 of 3 every 5 waves. In-run boosts and twists, some with trade-offs. Treat mods add up inside
// the treat layer (two ×1.3 treats make ×1.6). `unlock` adds the treat to the pool once that level is cleared, so the
// pool grows with progress. `tags` say which scare types a treat helps (bad-luck protection offers one that fits).
import type { TreatDef } from './types';

export const TREATS: TreatDef[] = [
  // ---- starter pool
  { id: 'honeybun', name: 'Honey Buns', text: 'Pesky stacks are 35% scarier.', tags: ['pesky'], mods: [{ k: 'power.pesky', x: 1.35 }] },
  { id: 'ghoststory', name: 'Ghost Stories', text: 'Spooky stacks are 35% scarier.', tags: ['spooky'], mods: [{ k: 'power.spooky', x: 1.35 }] },
  { id: 'kazoo', name: 'Kazoo', text: 'Loud stacks are 35% scarier.', tags: ['loud'], mods: [{ k: 'power.loud', x: 1.35 }] },
  { id: 'jackinbox', name: 'Jack-in-the-Box', text: 'Startle stacks are 35% scarier.', tags: ['startle'], mods: [{ k: 'power.startle', x: 1.35 }] },
  { id: 'bow', name: 'Big Pink Bow', text: 'Aww stacks are 35% scarier.', tags: ['aww'], mods: [{ k: 'power.aww', x: 1.35 }] },
  { id: 'lemonade', name: 'Fizzy Lemonade', text: 'Every stack acts 15% faster.', tags: ['loud', 'spooky', 'pesky', 'startle', 'aww'], mods: [{ k: 'rate', x: 1.15 }] },
  { id: 'basket', name: 'Picnic Basket', text: 'Predators drop 25% more berries.', tags: [], mods: [{ k: 'bounty', x: 1.25 }] },
  { id: 'blanket', name: 'Cosy Blanket', text: 'The Together bonus is twice as big.', tags: [], mods: [{ k: 'together', x: 2 }] },
  { id: 'clover', name: 'Four-Leaf Clover', text: 'The next 4 calls arrive a level higher.', tags: [], rule: { kind: 'arriveLevel', n: 4, levels: 1 } },
  { id: 'gum', name: 'Bubble Gum', text: 'Pesky slows are 50% stronger and last longer.', tags: ['pesky'], mods: [{ k: 'slow', x: 1.5 }, { k: 'slowDur', x: 1.3 }] },
  { id: 'peekaboo', name: 'Peekaboo', text: 'Startle freezes last 50% longer.', tags: ['startle'], mods: [{ k: 'freeze', x: 1.5 }] },
  { id: 'grouphug', name: 'Group Hug', text: 'Aww spreads to predators a tile further away.', tags: ['aww'], mods: [{ k: 'spreadReach', a: 1 }, { k: 'spread', x: 1.25 }] },
  { id: 'longshadow', name: 'Long Shadows', text: 'Every shadow is 40% longer.', tags: ['spooky'], mods: [{ k: 'shadow', x: 1.4 }] },
  { id: 'megaphone', name: 'Megaphone', text: 'Loud bursts reach 40% further.', tags: ['loud'], mods: [{ k: 'reach', x: 1.4, when: { type: 'loud' } }] },
  { id: 'snackpack', name: 'Snack Pack', text: '+6 snacks in the pantry right now.', tags: [], now: { snacks: 6 } },
  { id: 'piggybank', name: 'Piggy Bank', text: '+150 berries right now, and wave bonuses are 25% bigger.', tags: [], now: { berries: 150 }, mods: [{ k: 'waveBonus', x: 1.25 }] },
  { id: 'coupons', name: 'Coupons', text: 'Calls cost 15% less.', tags: [], mods: [{ k: 'callCost', x: 0.85 }] },
  { id: 'invitecard', name: 'Party Invites', text: '+2 invites right now.', tags: [], now: { invites: 2 } },
  { id: 'stampsnack', name: 'Stampede Snacks', text: 'Stampede bumps hit 50% harder.', tags: [], mods: [{ k: 'bumpAll', x: 1.5 }] },
  { id: 'sugarrush', name: 'Sugar Rush', text: 'Every stack is 50% scarier, but calls cost 25% more.', tags: ['loud', 'spooky', 'pesky', 'startle', 'aww'], mods: [{ k: 'power', x: 1.5 }, { k: 'callCost', x: 1.25 }] },
  // ---- unlocked as levels are cleared
  { id: 'soloact', name: 'Solo Act', text: 'Stacks with no neighbours are 60% scarier.', tags: [], mods: [{ k: 'power', x: 1.6, when: { lone: true } }], unlock: 'l1' },
  { id: 'talltales', name: 'Tall Tales', text: 'Stacks can be one critter taller this run.', tags: [], mods: [{ k: 'heightCap', a: 1 }], unlock: 'l1' },
  { id: 'echo', name: 'Echo Valley', text: 'Loud bursts echo once more at 40%.', tags: ['loud'], rule: { kind: 'echo', frac: 0.4 }, unlock: 'l2' },
  { id: 'tickle', name: 'Tickle Fight', text: 'Aww also freezes predators for 0.4 s.', tags: ['aww'], rule: { kind: 'cooFreeze', sec: 0.4 }, unlock: 'l2' },
  { id: 'wildmuffin', name: 'Wildcard Muffins', text: 'The next 3 calls are wildcards: they merge with any critter of their level.', tags: [], rule: { kind: 'wildcardCalls', n: 3 }, unlock: 'l2' },
  { id: 'pinecones', name: 'Pinecone Pile', text: 'Pesky throws pierce one more predator.', tags: ['pesky'], mods: [{ k: 'pierce', a: 1, when: { type: 'pesky' } }], unlock: 'l3' },
  { id: 'grandtower', name: 'Grand Towers', text: 'Full-height stacks are 40% scarier.', tags: [], mods: [{ k: 'power', x: 1.4, when: { full: true } }], unlock: 'l3' },
  { id: 'spotlight', name: 'Spotlight', text: 'Hidden predators are always seen.', tags: [], rule: { kind: 'revealAll' }, unlock: 'l4' },
  { id: 'brave', name: 'Brave Banner', text: 'Stacks never gulp at grumbles, growls or howls.', tags: [], rule: { kind: 'grumbleImmune' }, unlock: 'l4' },
  { id: 'rainbow', name: 'Rainbow Cake', text: 'With all five scare types on the board, every stack is 40% scarier.', tags: [], rule: { kind: 'rainbow', x: 1.4 }, unlock: 'l5' },
  { id: 'family', name: 'Family Reunion', text: 'Calls only bring your 3 most common species, and every stack is 20% scarier.', tags: [], rule: { kind: 'familyCalls', n: 3 }, mods: [{ k: 'power', x: 1.2 }], unlock: 'l5' },
  { id: 'interest', name: 'Acorn Savings', text: 'Each wave, earn 4% interest on banked berries (up to 30 waves\' bonus).', tags: [], rule: { kind: 'interest', frac: 0.04, cap: 30 }, unlock: 'l6' },
  { id: 'shield', name: 'Pantry Lock', text: 'The next 12 snacks eaten are quietly put back.', tags: [], rule: { kind: 'snackShield', n: 12 }, unlock: 'l6' },
  { id: 'copycat', name: 'Copycat', text: 'The next 5 calls bring your most common species (great for merging).', tags: [], rule: { kind: 'copycat', n: 5 }, unlock: 'l7' },
  { id: 'moonlight', name: 'Moonbeams', text: 'Spooky is 30% scarier, 60% at night.', tags: ['spooky'], mods: [{ k: 'power.spooky', x: 1.3 }, { k: 'power.spooky', x: 1.3, when: { night: true } }], unlock: 'l8' },
  { id: 'breeze', name: 'Gentle Breeze', text: 'Predators walk 12% slower.', tags: [], mods: [{ k: 'predSpeed', x: 0.88 }], unlock: 'l8' },
  { id: 'encore', name: 'Encore!', text: 'Your Big Friend can help once more this run.', tags: [], rule: { kind: 'bigFriendRecharge' }, unlock: 'l9' },
  { id: 'doubledip', name: 'Second Helping', text: 'Take two treats from the next picnic.', tags: [], rule: { kind: 'secondTreat' }, unlock: 'l9' },
  { id: 'cheers', name: 'Merge Cheers', text: 'Every merge gives 6 berries.', tags: [], rule: { kind: 'mergeBerries', n: 6 }, unlock: 'l10' },
  { id: 'bigbump', name: 'Bowling Night', text: 'Every predator you scare off starts its stampede as if it were already 3 links long.', tags: [], rule: { kind: 'stampedeStart', links: 3 }, unlock: 'l11' },
  { id: 'warmmitts', name: 'Warm Mittens', text: 'Every stack has +0.5 courage and acts 10% faster in the cold.', tags: [], mods: [{ k: 'courage', a: 0.5 }, { k: 'rate', x: 1.1 }], unlock: 'l13' },
  { id: 'shuffle', name: 'Shuffle Shoes', text: 'Moving a critter to an empty spot is free.', tags: [], mods: [{ k: 'shuffleFee', x: 0 }], unlock: 'l14' },
  { id: 'firstimpress', name: 'First Impressions', text: 'Each stack\'s first act on each predator is 60% stronger.', tags: [], rule: { kind: 'firstHitBonus', x: 1.6 }, unlock: 'l15' },
  { id: 'cocoa', name: 'Hot Cocoa', text: 'Pack leaders and Big Ones have 20% less nerve.', tags: [], mods: [{ k: 'bossNerve', x: 0.8 }], unlock: 'l16' },
];

export const TREAT_BY_ID: Record<string, TreatDef> = Object.fromEntries(TREATS.map((t) => [t.id, t]));
