// Village decorations. Each has a drawing recipe (src/render/sprites/decor.ts) and colours. They come from
// milestones, Big Ones, chores, star tiers and the pebble shop, and can be placed anywhere in the village.
import type { DecorDef } from './types';

const d = (id: string, name: string, art: string, colors: string[], from: string, extra: Partial<DecorDef> = {}): DecorDef => ({
  id, name, art, colors, from, w: 1, h: 1, ...extra,
});

export const DECOR: DecorDef[] = [
  // shop and milestones
  d('daisies', 'Daisy Patch', 'flowers', ['#ffffff', '#f6d55c'], 'Shop', { price: 3 }),
  d('tulips', 'Tulip Patch', 'flowers', ['#f07a8a', '#f6d55c'], 'Shop', { price: 3 }),
  d('bluebells', 'Bluebells', 'flowers', ['#8fa8f0', '#ffffff'], 'Shop', { price: 3 }),
  d('bench', 'Wooden Bench', 'bench', ['#a6744a', '#7a5236'], 'Shop', { price: 6, w: 2, nap: true }),
  d('lantern', 'Paper Lantern', 'lantern', ['#f6c27a', '#d9503f'], 'Shop', { price: 5 }),
  d('mushroom', 'Big Mushroom', 'mushroom', ['#e05a4a', '#ffffff'], 'Shop', { price: 4, nap: true }),
  d('fence', 'Picket Fence', 'fence', ['#f3ead8', '#c9b89a'], 'Shop', { price: 2 }),
  d('birdbath', 'Bird Bath', 'birdbath', ['#c9c4ba', '#8cc7e0'], 'Shop', { price: 8 }),
  d('haybale', 'Hay Bale', 'haybale', ['#e6c25a', '#b8963a'], 'Shop', { price: 5, nap: true }),
  d('pumpkin', 'Pumpkin', 'pumpkin', ['#f09a3e', '#5e8f50'], 'Shop', { price: 4 }),
  d('stonepath', 'Stepping Stones', 'stones', ['#b8b2a6', '#8f897d'], 'Shop', { price: 2 }),
  d('bunting', 'Bunting', 'bunting', ['#f07a8a', '#8fd3c8', '#f6d55c'], 'Shop', { price: 6, w: 2 }),
  d('swing', 'Tree Swing', 'swing', ['#7a5236', '#d9b98a'], 'Shop', { price: 10, nap: true }),
  d('kite', 'Kite', 'kite', ['#f07a8a', '#8fa8f0'], 'Shop', { price: 7 }),
  d('well', 'Wishing Well', 'well', ['#a39e93', '#7a5236'], 'Shop', { price: 12 }),
  d('mailbox', 'Mailbox', 'mailbox', ['#d9503f', '#7a5236'], 'Shop', { price: 4 }),
  d('pinwheel', 'Pinwheel', 'pinwheel', ['#f6d55c', '#8fd3c8'], 'Shop', { price: 3 }),
  d('hammock', 'Hammock', 'hammock', ['#f2d0e0', '#7a5236'], 'Shop', { price: 14, w: 2, nap: true }),
  d('campfire', 'Cosy Campfire', 'campfire', ['#f09a3e', '#7a5236'], 'Shop', { price: 9, nap: true }),
  d('gnome', 'Garden Gnome', 'gnome', ['#d9503f', '#8fa8f0'], 'Shop', { price: 8 }),
  d('windmill', 'Little Windmill', 'windmill', ['#f3ead8', '#a6744a'], 'Shop', { price: 18 }),
  d('pond', 'Lily Pond', 'pond', ['#5b9fc2', '#7fb069'], 'Shop', { price: 15, w: 2, nap: true }),
  // milestones
  d('scarecrow', 'Friendly Scarecrow', 'scarecrow', ['#e6c25a', '#8fa8f0'], 'Wave 25 milestone'),
  d('sunflower', 'Sunflowers', 'sunflower', ['#f6c445', '#7a5236'], 'Wave 25 milestone'),
  d('beehive', 'Beehive Box', 'beehive', ['#f6c445', '#a6744a'], 'Wave 25 milestone'),
  d('stump', 'Tree Stump Table', 'stump', ['#a6744a', '#7a5236'], 'Wave 75 milestone', { nap: true }),
  d('signpost', 'Signpost', 'signpost', ['#a6744a', '#f3ead8'], 'Wave 75 milestone'),
  d('statue', 'Critter Statue', 'statue', ['#d4cfc4', '#a39e93'], 'Wave 75 milestone'),
  d('fountain', 'Bamboo Fountain', 'fountain', ['#8aa05a', '#8cc7e0'], 'Wave 25 milestone'),
  d('snowman', 'Snow Critter', 'snowman', ['#ffffff', '#f09a3e'], 'Wave 25 milestone'),
  d('umbrella', 'Paper Umbrella', 'umbrella', ['#d9503f', '#f6c27a'], 'Wave 75 milestone'),
  // chores
  d('roses', 'Rose Bush', 'flowers', ['#d9503f', '#5e8f50'], 'The garden'),
  d('violets', 'Violets', 'flowers', ['#a47ad9', '#f6d55c'], 'The garden'),
  d('marigolds', 'Marigolds', 'flowers', ['#f09a3e', '#f6d55c'], 'The garden'),
  d('lavender', 'Lavender', 'flowers', ['#b49ae6', '#5e8f50'], 'The garden'),
  d('teapot', 'Giant Teapot', 'teapot', ['#8fd3c8', '#ffffff'], 'Pantry sorting', { nap: true }),
  d('cushion', 'Floor Cushion', 'cushion', ['#f07a8a', '#f6d55c'], 'Pantry sorting', { nap: true }),
  d('blanket', 'Picnic Blanket', 'blanket', ['#d9503f', '#ffffff'], 'Pantry sorting', { w: 2, nap: true }),
  d('ribbon', 'Ribbon Post', 'ribbon', ['#f07a8a', '#a6744a'], 'Brushing'),
  d('brushstand', 'Grooming Stand', 'brushstand', ['#a6744a', '#f2d0e0'], 'Brushing'),
  // star tiers
  d('trophy1', 'Meadow Trophy', 'trophy', ['#e8bd50', '#7fb069'], 'Clover Meadow star tiers'),
  d('trophy2', 'Grove Trophy', 'trophy', ['#e8bd50', '#7aa88a'], 'Misty Bamboo Grove star tiers'),
  d('trophy3', 'Pinewood Trophy', 'trophy', ['#e8bd50', '#8fb8d0'], 'Snowy Pinewood star tiers'),
  d('starlamp', 'Star Lamp', 'lantern', ['#fff3b0', '#8fa8f0'], 'Star tiers'),
  // Big Ones' homes (placed when the Big One moves in; can be moved)
  d('honeystand', 'Honey Stand', 'stall', ['#f6c445', '#a6744a'], 'Bramble', { w: 2, h: 2 }),
  d('mudspa', 'Mud Spa', 'pond', ['#8a6a4a', '#a6744a'], 'Truffle', { w: 2, h: 1, nap: true }),
  d('burrow', 'Burrow Library', 'burrow', ['#7a5236', '#5e8f50'], 'Old Dig', { w: 2, h: 2 }),
  d('pavilion', 'Picnic Pavilion', 'pavilion', ['#f2d0e0', '#a6744a'], 'Marigold', { w: 2, h: 2, nap: true }),
  d('snackcart', 'Snack Cart', 'stall', ['#d9503f', '#f3ead8'], 'Hickory', { w: 2, h: 2 }),
  d('den', 'The Cosy Den', 'burrow', ['#6a4a33', '#8a6a4a'], 'Grandpa Ursa', { w: 2, h: 2, nap: true }),
  d('lanternpost', 'Lantern Post', 'lantern', ['#f6c27a', '#d9503f'], 'Saffron'),
  d('gym', 'Pounce Gym', 'gym', ['#a6744a', '#f2d0e0'], 'Tuft', { w: 2, h: 2, nap: true }),
  d('treehouse', 'Treehouse', 'treehouse', ['#a6744a', '#6fa36a'], 'Mist', { w: 2, h: 2 }),
  d('teahouse', 'Tea House', 'pavilion', ['#8fd3c8', '#a6744a'], 'Kumo', { w: 2, h: 2 }),
  d('stage', 'Moonlight Stage', 'stage', ['#5a5486', '#f6c27a'], 'Juniper', { w: 2, h: 2 }),
  d('pagoda', 'Bamboo Pagoda', 'pagoda', ['#d9503f', '#8aa05a'], 'Grandmother Kaya', { w: 2, h: 2 }),
  d('watchpost', 'Night Watch Post', 'tower', ['#7a5236', '#8f949c'], 'Howl', { w: 1, h: 2 }),
  d('woodpile', 'Woodpile', 'woodpile', ['#a6744a', '#7a5236'], 'Grit', { w: 2, h: 1 }),
  d('snowfort', 'Snow Fort', 'snowfort', ['#ffffff', '#c9e2ee'], 'Puff', { w: 2, h: 2 }),
  d('rink', 'Ice Rink', 'pond', ['#c9e2ee', '#ffffff'], 'Frost', { w: 2, h: 1 }),
  d('starlookout', 'Star Lookout', 'tower', ['#5a5486', '#f6c27a'], 'Luna', { w: 1, h: 2 }),
  d('springgarden', 'Spring Garden', 'flowers', ['#f07a8a', '#f6d55c'], 'Old Winter', { w: 2, h: 2, nap: true }),
];

export const DECOR_BY_ID: Record<string, DecorDef> = Object.fromEntries(DECOR.map((x) => [x.id, x]));

/** Which decoration each level's wave-25 and wave-75 milestones give (cycled). */
export const MILESTONE_DECOR = {
  25: ['scarecrow', 'sunflower', 'beehive', 'fountain', 'snowman'],
  75: ['stump', 'signpost', 'statue', 'umbrella'],
};
export const GARDEN_DECOR = ['daisies', 'roses', 'violets', 'marigolds', 'lavender', 'tulips', 'bluebells'];
export const PANTRY_DECOR = ['teapot', 'cushion', 'blanket'];
export const BRUSH_DECOR = ['ribbon', 'brushstand'];
