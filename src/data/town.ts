// Town styles: cosmetics for the village, bought once with shiny pebbles and switched freely. Each category changes
// one layer of the look: the ground, the paths, the roofs, the walls, the time of day and a little seasonal touch.
// Purely cosmetic; nothing here changes how the game plays.

export type TownCategory = 'ground' | 'path' | 'roof' | 'walls' | 'time' | 'extra';

export interface TownStyle {
  id: string;
  cat: TownCategory;
  name: string;
  text: string;
  /** pebbles; 0 = owned from the start */
  price: number;
  /** colours used by the renderer for this layer (meaning depends on the category) */
  c: string[];
  /** a pattern or effect name */
  kind?: string;
}

export const TOWN_CATEGORIES: { id: TownCategory; name: string }[] = [
  { id: 'ground', name: 'Ground' },
  { id: 'path', name: 'Paths' },
  { id: 'roof', name: 'Roofs' },
  { id: 'walls', name: 'Walls' },
  { id: 'time', name: 'Time of day' },
  { id: 'extra', name: 'In the air' },
];

export const TOWN_STYLES: TownStyle[] = [
  // ground: grass, light grass, dark grass, tree, tree shade, flower colours...
  { id: 'g-meadow', cat: 'ground', name: 'Clover Meadow', text: 'Green and clovery, the way it has always been.', price: 0, c: ['#7fb069', '#8cbd73', '#5e8f50', '#4f8a4a', '#356b3a', '#f07a8a', '#f6d55c', '#ffffff'] },
  { id: 'g-blossom', cat: 'ground', name: 'Cherry Blossom', text: 'Soft green grass and pink blossom on every tree.', price: 12, c: ['#86b878', '#94c485', '#649a5c', '#f2a7c0', '#d97a9e', '#f7c6d6', '#ffffff', '#f6d55c'] },
  { id: 'g-autumn', cat: 'ground', name: 'Autumn Gold', text: 'Golden grass and trees in red and orange.', price: 12, c: ['#b8a05a', '#c6ae68', '#8f7a3e', '#d9783a', '#a8502a', '#e0a040', '#d9503f', '#f6d55c'] },
  { id: 'g-snow', cat: 'ground', name: 'First Snowfall', text: 'A soft blanket of snow over everything.', price: 15, c: ['#e6edf2', '#f2f6f9', '#c3d0da', '#3f6e5e', '#2c5246', '#ffffff', '#f07a8a', '#8fb8d0'] },
  { id: 'g-lavender', cat: 'ground', name: 'Lavender Fields', text: 'Lilac grass and purple flowers to the horizon.', price: 15, c: ['#8fa880', '#9cb58c', '#6c8460', '#7a8f5a', '#566a40', '#b49ae6', '#d9c6f2', '#ffffff'] },
  { id: 'g-moss', cat: 'ground', name: 'Mossy Hollow', text: 'Deep, soft moss and old forest trees.', price: 12, c: ['#5d8a4e', '#6a9758', '#456a3a', '#3e6e3e', '#284a2c', '#f6d55c', '#ffffff', '#e05a4a'] },
  { id: 'g-dunes', cat: 'ground', name: 'Sunny Dunes', text: 'Warm sand, palm-ish trees and desert flowers.', price: 18, c: ['#dcc28a', '#e6cf9a', '#c2a46a', '#7fa860', '#5a8a48', '#f07a8a', '#f09a3e', '#ffffff'] },
  // paths: base, dark, edge stones; kind = pattern
  { id: 'p-dirt', cat: 'path', name: 'Dirt Lane', text: 'A well-trodden earth path.', price: 0, c: ['#c9a06a', '#a67f4c', '#b8b2a6'], kind: 'dirt' },
  { id: 'p-cobble', cat: 'path', name: 'Cobblestones', text: 'Rounded grey cobbles, clip-clop.', price: 10, c: ['#a9a49a', '#7a756c', '#8f897d'], kind: 'cobble' },
  { id: 'p-brick', cat: 'path', name: 'Red Bricks', text: 'Warm bricks laid in neat rows.', price: 12, c: ['#b8634a', '#8a4232', '#d9b9a0'], kind: 'brick' },
  { id: 'p-stones', cat: 'path', name: 'Stepping Stones', text: 'Flat stones set in the grass.', price: 10, c: ['#bdb6a8', '#8f897d', '#a39e93'], kind: 'stones' },
  { id: 'p-boards', cat: 'path', name: 'Boardwalk', text: 'Wooden planks, nice and creaky.', price: 14, c: ['#b07d4f', '#7a5236', '#8a6246'], kind: 'boards' },
  { id: 'p-mosaic', cat: 'path', name: 'Pebble Mosaic', text: 'Tiny coloured pebbles in swirls.', price: 16, c: ['#cfc4b0', '#8fa8c0', '#e0a0a0'], kind: 'mosaic' },
  // roofs: a set of roof colours the buildings use
  { id: 'r-classic', cat: 'roof', name: 'Village Red', text: 'Red tiles, as is tradition.', price: 0, c: ['#b0563f', '#9a4a8a', '#4f7fa8', '#8a4a3a', '#c98fd0'] },
  { id: 'r-sea', cat: 'roof', name: 'Seaside Blue', text: 'Every roof the blue of a summer sky.', price: 8, c: ['#4f7fa8', '#3f6a90', '#5f8fc0', '#4a78a0', '#6a9ac8'] },
  { id: 'r-forest', cat: 'roof', name: 'Forest Green', text: 'Green roofs that blend in with the trees.', price: 8, c: ['#5a8a4a', '#4a7a3e', '#6a9a58', '#557f46', '#73a060'] },
  { id: 'r-candy', cat: 'roof', name: 'Candy Pink', text: 'Pink like strawberry ice cream.', price: 8, c: ['#e07a9a', '#d0688a', '#f08aaa', '#c86888', '#f2a0b8'] },
  { id: 'r-rainbow', cat: 'roof', name: 'Rainbow Row', text: 'Every roof a different happy colour.', price: 14, c: ['#d9503f', '#f09a3e', '#e0c040', '#5a9a5a', '#5f8fc0', '#9a6ac8'] },
  { id: 'r-thatch', cat: 'roof', name: 'Straw Thatch', text: 'Thick, cosy straw roofs.', price: 10, c: ['#c9a04a', '#b08a3a', '#d6ae58', '#bf9842', '#dab860'], kind: 'thatch' },
  { id: 'r-slate', cat: 'roof', name: 'Slate Grey', text: 'Neat grey slate, very tidy.', price: 8, c: ['#6a7078', '#5a6068', '#7a8088', '#646a72', '#80868e'] },
  // walls: wall, shade, trim (timber/frames)
  { id: 'w-cream', cat: 'walls', name: 'Cream Plaster', text: 'Warm cream walls with brown beams.', price: 0, c: ['#efd9b4', '#d9bf96', '#7a5236'] },
  { id: 'w-white', cat: 'walls', name: 'Whitewash', text: 'Fresh white walls with blue trim.', price: 6, c: ['#f2efe8', '#d8d2c6', '#4f7fa8'] },
  { id: 'w-timber', cat: 'walls', name: 'Timber Frame', text: 'Dark beams criss-crossing pale plaster.', price: 10, c: ['#e8dcc4', '#cbbd9f', '#4a3424'] },
  { id: 'w-stone', cat: 'walls', name: 'Field Stone', text: 'Sturdy grey stone walls.', price: 12, c: ['#b6b0a4', '#948e82', '#6a5a4a'], kind: 'stone' },
  { id: 'w-pastel', cat: 'walls', name: 'Pastel Paint', text: 'Mint, peach and lilac walls.', price: 10, c: ['#bfe3d0', '#f2cdb4', '#d9c6f2'], kind: 'pastel' },
  // time of day: overlay colour, overlay alpha (×100), lit windows (1)
  { id: 't-day', cat: 'time', name: 'Daytime', text: 'Bright and clear.', price: 0, c: ['#000000', '0', '0'] },
  { id: 't-golden', cat: 'time', name: 'Golden Hour', text: 'Late afternoon light, warm and long.', price: 15, c: ['#ffb070', '14', '0'] },
  { id: 't-dusk', cat: 'time', name: 'Lilac Dusk', text: 'The sky going purple, the first windows lit.', price: 15, c: ['#7a5aa8', '22', '1'] },
  { id: 't-night', cat: 'time', name: 'Starry Night', text: 'Lanterns, lit windows and a sky full of stars.', price: 20, c: ['#141a3a', '42', '1'] },
  // in the air: particle kind and colours
  { id: 'x-none', cat: 'extra', name: 'Clear Air', text: 'Nothing in the air.', price: 0, c: [] },
  { id: 'x-petals', cat: 'extra', name: 'Drifting Petals', text: 'Pink petals floating on the breeze.', price: 8, c: ['#f7c6d6', '#f2a7c0'], kind: 'petals' },
  { id: 'x-leaves', cat: 'extra', name: 'Falling Leaves', text: 'Red and gold leaves twirling down.', price: 8, c: ['#d9783a', '#e0a040', '#a8502a'], kind: 'leaves' },
  { id: 'x-snow', cat: 'extra', name: 'Gentle Snow', text: 'Slow, soft snowflakes.', price: 10, c: ['#ffffff', '#e6eef4'], kind: 'snow' },
  { id: 'x-butterflies', cat: 'extra', name: 'Butterflies', text: 'A few butterflies fluttering about.', price: 10, c: ['#f6d55c', '#8fa8f0', '#f07a8a'], kind: 'butterflies' },
  { id: 'x-fireflies', cat: 'extra', name: 'Fireflies', text: 'Little glowing lights (lovely at night).', price: 12, c: ['#f6f0a0', '#d8f08a'], kind: 'fireflies' },
];

export const TOWN_BY_ID: Record<string, TownStyle> = Object.fromEntries(TOWN_STYLES.map((s) => [s.id, s]));

export const TOWN_DEFAULTS: Record<TownCategory, string> = { ground: 'g-meadow', path: 'p-dirt', roof: 'r-classic', walls: 'w-cream', time: 't-day', extra: 'x-none' };
