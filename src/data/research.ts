// Schoolhouse research: the only thing that moves while the game is closed. Minutes are real time (never more than
// 8 hours). Repeatable research grows ×1.5 in time and cost per level. Costs are in acorns and scale with the level
// that unlocks them (balance: acorn scale of that level). Research speeds things up; it is never the only way forward.
import type { ResearchDef } from './types';

export const RESEARCH: ResearchDef[] = [
  // tier 1: minutes
  { id: 'r-pesky', name: 'Pie Science', text: 'Pesky ×1.1 per level.', tier: 1, minutes: 3, cost: 20, levels: 6, mods: [{ k: 'power.pesky', x: 1.1 }] },
  { id: 'r-loud', name: 'Acoustics', text: 'Loud ×1.1 per level.', tier: 1, minutes: 3, cost: 20, levels: 6, mods: [{ k: 'power.loud', x: 1.1 }] },
  { id: 'r-spooky', name: 'Shadow Theory', text: 'Spooky ×1.1 per level.', tier: 1, minutes: 3, cost: 20, levels: 6, mods: [{ k: 'power.spooky', x: 1.1 }] },
  { id: 'r-startle', name: 'Surprise Studies', text: 'Startle ×1.1 per level.', tier: 1, minutes: 3, cost: 20, levels: 6, mods: [{ k: 'power.startle', x: 1.1 }] },
  { id: 'r-aww', name: 'Cuteness Research', text: 'Aww ×1.1 per level.', tier: 1, minutes: 3, cost: 20, levels: 6, mods: [{ k: 'power.aww', x: 1.1 }] },
  { id: 'r-merge', name: 'Matchmaking', text: 'Unlocks auto-merge: identical critters on top of stacks merge by themselves (switchable).', tier: 1, minutes: 6, cost: 40, unlocks: 'autoMerge', unlock: 'l1' },
  { id: 'r-shelves', name: 'Tidy Shelves', text: '+3 pantry snacks per level.', tier: 1, minutes: 8, cost: 30, levels: 4, mods: [{ k: 'pantry', a: 3 }] },
  { id: 'r-queue', name: 'Lesson Plans', text: 'Each research slot can queue up to 3 projects, so long breaks still finish several.', tier: 1, minutes: 10, cost: 60, unlocks: 'queue', unlock: 'l1' },
  // tier 2: tens of minutes
  { id: 'r-berries', name: 'Berry Botany', text: 'Predators drop ×1.08 berries per level.', tier: 2, minutes: 25, cost: 80, levels: 5, mods: [{ k: 'bounty', x: 1.08 }], unlock: 'l1' },
  { id: 'r-stampede', name: 'Stampede Physics', text: 'Stampede bumps ×1.1 per level.', tier: 2, minutes: 30, cost: 90, levels: 5, mods: [{ k: 'bumpAll', x: 1.1 }], unlock: 'l2' },
  { id: 'r-xp', name: 'Study Group', text: 'Leaders earn ×1.25 XP per level.', tier: 2, minutes: 40, cost: 100, levels: 3, mods: [{ k: 'xp', x: 1.25 }], unlock: 'l2' },
  { id: 'r-friends', name: 'Friendship Bracelets', text: 'Friendships grow ×1.3 faster per level.', tier: 2, minutes: 30, cost: 90, levels: 2, mods: [{ k: 'friendship', x: 1.3 }], unlock: 'l3' },
  { id: 'r-slot3', name: 'Bigger Classroom', text: 'A third research slot.', tier: 2, minutes: 60, cost: 200, unlocks: 'slot3', unlock: 'l3' },
  { id: 'r-favourites', name: 'Picnic Planning', text: 'Unlocks favourite treats: rank treats and the picnic picks for you (switchable).', tier: 2, minutes: 45, cost: 150, unlocks: 'favourites', unlock: 'l4' },
  { id: 'r-autoboost', name: 'Boost Bell', text: 'Unlocks auto-boost: spare berries go into the boost you choose (switchable).', tier: 2, minutes: 50, cost: 160, unlocks: 'autoBoost', unlock: 'l5' },
  // tier 3: hours
  { id: 'r-might', name: 'Critter Care', text: 'Every critter ×1.1 might per level.', tier: 3, minutes: 90, cost: 300, levels: 6, mods: [{ k: 'might', x: 1.1 }], unlock: 'l3' },
  { id: 'r-acorns', name: 'Acorn Accounting', text: '×1.1 acorns from every run per level.', tier: 3, minutes: 120, cost: 350, levels: 5, mods: [{ k: 'acorns', x: 1.1 }], unlock: 'l4' },
  { id: 'r-scout', name: 'Scouting Maps', text: 'Unlocks Scouting: start a run from half your best wave with matching berries (switchable).', tier: 3, minutes: 120, cost: 400, unlocks: 'scouting', unlock: 'l6' },
  { id: 'r-invites', name: 'Pen Pals', text: 'Invites refill one wave sooner per level.', tier: 3, minutes: 100, cost: 380, levels: 3, mods: [{ k: 'inviteEvery', a: -1 }], unlock: 'l5' },
  { id: 'r-autoinvite', name: 'Guest List', text: 'Unlocks auto-invite: invites are used on the best merge they can make (switchable).', tier: 3, minutes: 150, cost: 500, unlocks: 'autoInvite', unlock: 'l8' },
  { id: 'r-slot4', name: 'New Wing', text: 'A fourth research slot.', tier: 3, minutes: 180, cost: 800, unlocks: 'slot4', unlock: 'l9' },
  // tier 4: overnight
  { id: 'r-grand', name: 'Grand Theory of Scaring', text: 'Every stack ×1.15 scarier per level.', tier: 4, minutes: 240, cost: 1200, levels: 5, mods: [{ k: 'power', x: 1.15 }], unlock: 'l6' },
  { id: 'r-tools', name: 'Better Tools', text: 'Workshop upgrades cost ×0.92 per level.', tier: 4, minutes: 300, cost: 1500, levels: 3, mods: [{ k: 'workshopCost', x: 0.92 }], unlock: 'l8' },
  { id: 'r-recipes', name: 'Treat Recipes', text: 'One more treat to choose from at every picnic.', tier: 4, minutes: 360, cost: 2000, mods: [{ k: 'treatChoices', a: 1 }], unlock: 'l10' },
  { id: 'r-bigfriend', name: 'Big Friend Drills', text: 'Your Big Friend can help twice in every run.', tier: 4, minutes: 300, cost: 1800, mods: [{ k: 'bigFriendCharge', a: 1 }], unlock: 'l12' },
  { id: 'r-legend', name: 'Legends of the Long Winter', text: 'Every critter ×1.2 might per level.', tier: 4, minutes: 420, cost: 3000, levels: 4, mods: [{ k: 'might', x: 1.2 }], unlock: 'l14' },
];

export const RESEARCH_BY_ID: Record<string, ResearchDef> = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));
