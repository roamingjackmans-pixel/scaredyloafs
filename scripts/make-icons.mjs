// Draws the app icons (a little stack of critters) as pixel art and writes PNGs. No dependencies: node's zlib only.
// node scripts/make-icons.mjs  →  public/icon-192.png, icon-512.png, icon-maskable.png
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const ART = [
  '................................',
  '................................',
  '..........bb......bb............',
  '.........bWWb....bWWb...........',
  '.........bWPb....bWPb...........',
  '.........bWPb....bWPb...........',
  '.........bWWb....bWWb...........',
  '........bbWWbbbbbbWWbb..........',
  '.......bWWWWWWWWWWWWWWb.........',
  '......bWWWWWWWWWWWWWWWWb........',
  '......bWWkkWWWWWWWkkWWWb........',
  '......bWWkwWWWWWWWkwWWWb........',
  '......bWpWWWWkkWWWWWWpWb........',
  '......bWWWWWWWWWWWWWWWWb........',
  '.......bWWWWWWWWWWWWWWb.........',
  '.....ggbbbbbbbbbbbbbbbbgg.......',
  '....gGGGGGGGGGGGGGGGGGGGGg......',
  '...gGGGGGGGGGGGGGGGGGGGGGGg.....',
  '...gGGkkkkkkkkkkkkkkkkkkGGg.....',
  '...gGkkkkkkkkkkkkkkkkkkkkGg.....',
  '...gGkwwkkGGGGGGGGGGkwwkkGg.....',
  '...gGGkkGGGGGGGGGGGGGkkGGGg.....',
  '...gGGGGGGGGGkkGGGGGGGGGGGg.....',
  '...gGGGGGGGGllllGGGGGGGGGGg.....',
  '....gGGGGGGllllllGGGGGGGGg......',
  '.....gGGGGGGGGGGGGGGGGGGg.......',
  '......ggggggggggggggggggg.......',
  '........gg..........gg..........',
  '................................',
  '................................',
  '................................',
  '................................',
];
const PAL = {
  b: [108, 90, 82], W: [240, 233, 222], P: [240, 183, 189], k: [36, 26, 26], w: [255, 255, 255], p: [243, 154, 168],
  g: [59, 58, 69], G: [141, 143, 153], l: [216, 212, 204],
};
const BG = [38, 35, 31];
const RING = [242, 181, 107];

function png(size, pad) {
  const px = new Uint8Array(size * size * 4);
  const cell = (size - pad * 2) / 32;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let c = BG;
      const dx = x - size / 2, dy = y - size / 2;
      const r = Math.hypot(dx, dy);
      if (r < size * 0.46 && r > size * 0.43) c = RING;
      const ax = Math.floor((x - pad) / cell);
      const ay = Math.floor((y - pad) / cell) + 1;
      const ch = ART[ay]?.[ax];
      if (ch && ch !== '.' && PAL[ch]) c = PAL[ch];
      px.set([c[0], c[1], c[2], 255], i);
    }
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return c ^ -1;
}

writeFileSync('public/icon-192.png', png(192, 16));
writeFileSync('public/icon-512.png', png(512, 40));
writeFileSync('public/icon-maskable.png', png(512, 96));
console.log('icons written');
