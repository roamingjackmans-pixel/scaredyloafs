// What every number and stat in the game means, in one place. Shown when you hover a stat (mouse), hold it (touch),
// tap a stat that isn't a button, or focus it with the keyboard (src/ui/tips.ts), and used by the first-run tutorial.
import { B } from './balance';

export interface GlossaryEntry {
  name: string;
  text: string;
}

export const GLOSSARY = {
  perks: { name: 'Do perks add up?', text: 'Middle tricks add up: every critter in the middle adds its own, so two Jugglers hit two more predators. The top (the stack\'s action) and the base count once each. A leader\'s quirk counts once per stack, however many of that critter are in it: four raccoons still bounce each pie once.' },
  // ---- the run's top bar
  wave: {
    name: 'Wave',
    text: `Predators come in waves, each a little braver than the last. At wave ${B.wavesPerLevel} the level's Big One comes. The little marks on the bar are milestones (${B.milestones.join(', ')}) that give acorns and pebbles the first time you pass them.`,
  },
  best: { name: 'Your best wave', text: 'The furthest you have got on this level. Going past it is a nice moment, never a must.' },
  pantry: {
    name: 'Pantry snacks',
    text: 'Predators who reach the village eat snacks. The run ends when the pantry is empty. A little is restocked after every wave you clear.',
  },
  berries: {
    name: 'Berries',
    text: "This run's money. Scaring predators off earns berries; spend them on calls, boosts and moving critters to empty spots. They don't carry over to the next run.",
  },
  picnic: { name: 'Picnic', text: `Every ${B.treatEvery} waves you pick a treat. Treats last for the rest of the run.` },
  style: {
    name: 'Playstyle bonus',
    text: "Having 2, 3 or all 4 of a playstyle's critters on the board turns on that style's bonus. The number shows how many are out.",
  },
  effect: { name: 'For a little while', text: 'A short-lived help from a Big Friend or a treat. The number is the seconds left.' },
  bossNerve: { name: "Big One's nerve", text: 'How brave the Big One still is. It never runs off: bring it to zero and it sits down and makes friends with you right there, then moves into the village. It will not give in before it is halfway down the path (the little line on the bar is as low as it can go yet). If it reaches the village first, the run ends.' },
  // ---- the bottom bar
  call: {
    name: 'Call',
    text: 'Brings a random critter from your team to an empty spot (or onto a stack with room). Each call costs a few more berries than the last.',
  },
  invite: { name: 'Invites', text: `Bring exactly the critter you want, to the spot you choose. You get more every ${B.inviteEvery} waves.` },
  boosts: {
    name: 'Boosts',
    text: `Spend berries to make every stack of one scare type ${Math.round(B.boostStep * 100)}% scarier for the rest of the run. Each boost costs more than the last.`,
  },
  boostLevel: { name: 'Boosted', text: 'How much scarier boosts have made this scare type so far this run.' },
  bigFriend: { name: 'Big Friend', text: `A Big One you've befriended helps once per run, from wave ${B.bigFriendFromWave}.` },
  undo: { name: 'Undo', text: 'Takes back your last move. One undo each wave.' },
  speed: { name: 'Speed', text: 'How fast the game runs, from ¼× to 3×. Slower is always fine.' },
  pause: { name: 'Pause', text: 'Stops everything. You can still move critters and look at stacks while paused.' },
  // ---- stacks and the five ways to scare
  stacking: {
    name: 'Stacking',
    text: `Critters climb onto each other's shoulders to look big. Every extra critter makes the stack ${Math.round(B.heightMult * 100)}% scarier, and each one has a job: the top decides how it scares, middles change the act, the base gives a steady bonus.`,
  },
  stackType: {
    name: 'Which type is a stack?',
    text: 'The critter on top decides. A mixed stack takes its type and shadow shape from its top critter; the others still help from below. Reorder a stack for free to change its type.',
  },
  loud: { name: 'Loud', text: 'Every so often, a big burst that scares every predator near the stack.' },
  spooky: { name: 'Spooky', text: 'Scares through its shadow, all the time, so place it where its shadow falls across the path.' },
  pesky: { name: 'Pesky', text: 'Throws pies, shells and acorns at one predator at a time, from far away, and slows it down.' },
  startle: { name: 'Startle', text: 'A sudden jump that scares the first predator in reach and freezes it for a moment. Each freeze makes that predator 10% harder to stop, up to 20%: a frozen predator then creeps along at that share of its speed, so lots of freezes hold even the Big One to a fifth of its speed.' },
  aww: { name: 'Aww', text: 'So cute that a predator stops to coo and loses nerve for a few seconds, and the cooing spreads to its neighbours.' },
  stampede: {
    name: 'Stampede',
    text: 'A scared-off predator vanishes in a puff that startles every predator right next to it. If that scares them off too, they puff as well, and on it goes: a stampede. Each link pays more berries (the ×2, ×3 pops), and crowded paths make the longest chains.',
  },
  // ---- a stack's stats (tap a stack to see them)
  scare: {
    name: 'Scare',
    text: "How much nerve one act takes from a predator. When a predator's nerve runs out it gets a fright and vanishes home in a puff. Taller stacks, merged critters, upgrades, treats and charms all raise it.",
  },
  acts: { name: 'Acts', text: 'How often the stack scares. ×1 is normal speed; ×1.5 means it acts half as often again.' },
  reach: { name: 'Reach', text: 'How far away the stack can scare a predator, in tiles (one tile is one square of the field).' },
  shadow: {
    name: 'Shadow',
    text: "How long the stack's silhouette is. It falls away from the light. Spooky stacks scare through their shadow, and every shadow makes predators who walk through it a little uneasy.",
  },
  courage: {
    name: 'Courage',
    text: 'Some predators growl, and stacks gulp (stop for a moment). More courage means shorter gulps. Neighbouring stacks lend each other courage.',
  },
  together: { name: 'Together', text: `Stacks two squares apart or closer are neighbours, and each one makes the other scarier: ${Math.round(B.together * 100)}% for each neighbour, up to ${B.togetherMax}, and braver too.` },
  alone: { name: 'On its own', text: 'No other stack within two squares, so no Together bonus. Put a critter on a spot near it (tap a glowing spot to invite someone, or drag a critter there) and they work together: scarier and braver.' },
  friends: { name: 'Friends', text: 'Some kinds of critter are friends. A stack with friends in it, or right beside it, is scarier.' },
  spots: { name: 'Spots', text: 'How far the stack can see hidden predators (in tall grass, fog or the dark), in tiles.' },
  height: {
    name: 'Height',
    text: 'Critters in this stack, and the most this spot can hold. The Stepladder in the Workshop, and some critters at the bottom, let stacks grow taller.',
  },
  combo: { name: 'Hidden combo', text: 'A special pairing this stack has found, with a bonus of its own. Every combo you find goes in the Field Journal.' },
  aim: { name: 'Aim at', text: 'Which predator in reach the stack scares first: the first in line, the bravest, or the closest.' },
  top: { name: 'Top', text: 'The critter on top decides how the stack scares (Loud, Spooky, Pesky, Startle or Aww) and the shape of its shadow.' },
  middle: { name: 'Middle', text: 'Critters in the middle change how the act works, each in its own way.' },
  base: { name: 'Base', text: 'The critter at the bottom gives the whole stack a steady bonus.' },
  solo: { name: 'Top', text: 'A critter on its own is just a top: it scares its own way. Stack others under it to add a base bonus and middle tricks.' },
  level: { name: 'Level', text: 'Two identical critters merge into one a level higher, which is much scarier. Merges free up room too.' },
  // ---- between runs
  acorns: {
    name: 'Acorns',
    text: 'Earned every run (more for going further). Spend them in the Workshop and the Schoolhouse on upgrades that last forever.',
  },
  pebbles: {
    name: 'Shiny pebbles',
    text: 'For the big unlocks (taller stacks, a fourth treat choice), decorations and town styles. Found at milestones and first clears.',
  },
  account: { name: 'Account and cloud save', text: 'Optional. Your save always lives on this device; signing in also keeps a copy you can carry on from on another device.' },
  trackLevel: { name: 'Upgrade level', text: 'How many times this upgrade has been built. Each level adds the effect shown.' },
  tier: { name: 'Research tier', text: 'Higher tiers take longer to research and do more. Research keeps going while the game is closed.' },
  chest: { name: 'Charm Chest', text: 'Collar charms you have kept, out of 1000. Sell the ones you don\'t need for acorns.' },
  rank: {
    name: 'Rank',
    text: 'Scrap, Tin, Copper, Silver, Gold, Starlight. Higher ranks have stronger perks, and charms found on later levels tend to rank higher.',
  },
  charmStyle: { name: 'Leans to', text: "The playstyle most of this charm's perks help." },
  tickets: { name: 'Picnic tickets', text: 'Every finished run earns a ticket for Picnic Plates, the card game in the Pantry. You can save up three.' },
  stars: { name: 'Star tiers', text: 'Harder versions of a level you have cleared, each with its own twist and better rewards.' },
} satisfies Record<string, GlossaryEntry>;

export type TipKey = keyof typeof GLOSSARY;

/** each scare type in a few words (the Boosts list) */
export const TYPE_SHORT: Record<'loud' | 'spooky' | 'pesky' | 'startle' | 'aww', string> = {
  loud: 'Bursts that scare every predator near the stack.',
  spooky: 'Scares through its shadow, all the time.',
  pesky: 'Throws at one predator from far away and slows it.',
  startle: 'Scares the first predator in reach and freezes it.',
  aww: 'A predator stops to coo and loses nerve; it spreads.',
};
