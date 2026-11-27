// Collar charm icons: a little metal charm on a ring with a ribbon bow. The shape is the charm's own, the metal
// shows its rank (rusty Scrap up to shimmering Starlight), the bow is its playstyle's colour, and a small gem comes
// from its look seed, so no two charms look quite alike.
import { RANKS } from '../../data/charms';
import { STYLE_BY_ID } from '../../data/styles';
import type { Charm } from '../../core/charms';
import { Raster, sprites, tint } from '../pixel';

const GEMS = ['#f07a8a', '#8fa8f0', '#8fd3c8', '#f6d55c', '#b49ae6', '#f09a3e'];

export function charmRaster(c: Pick<Charm, 'shape' | 'rank' | 'style' | 'look'>): Raster {
  const r = new Raster(16, 16);
  const [base, dark, light] = RANKS[c.rank - 1]!.metal;
  const ribbon = c.style === 'thrift' ? '#e8c48f' : STYLE_BY_ID[c.style].color;
  const gem = GEMS[c.look % GEMS.length]!;
  const cx = 8;
  const cy = 9.5;
  // the ring it hangs from
  r.set(7, 1, dark);
  r.set(8, 1, dark);
  r.set(6, 2, dark);
  r.set(9, 2, dark);
  switch (c.shape) {
    case 'bell':
      r.ellipse(cx, cy - 1, 4, 4, base, true);
      r.rect(3, cy + 1, 10, 2, base, true);
      r.set(cx - 0.5, cy + 3, dark);
      r.set(cx + 0.5, cy + 3, dark);
      break;
    case 'star':
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        const b = a + Math.PI / 5;
        r.tri(cx, cy, cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, cx + Math.cos(b) * 2.6, cy + Math.sin(b) * 2.6, base, true);
        r.tri(cx, cy, cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, cx + Math.cos(a - Math.PI / 5) * 2.6, cy + Math.sin(a - Math.PI / 5) * 2.6, base, true);
      }
      break;
    case 'heart':
      r.ellipse(cx - 2.2, cy - 1.5, 2.8, 2.6, base, true);
      r.ellipse(cx + 2.2, cy - 1.5, 2.8, 2.6, base, true);
      r.tri(2.6, cy - 0.5, 13.4, cy - 0.5, cx, cy + 5, base, true);
      break;
    case 'bone':
      r.rect(4, cy - 1, 8, 3, base, true);
      for (const [x, y] of [[4, cy - 1.5], [4, cy + 1.5], [12, cy - 1.5], [12, cy + 1.5]] as const) r.ellipse(x, y, 1.8, 1.8, base, true);
      break;
    case 'fish':
      r.ellipse(cx - 1, cy, 5, 3.2, base, true);
      r.tri(cx + 3, cy, cx + 7, cy - 3, cx + 7, cy + 3, base, true);
      r.set(cx - 4, cy - 1, '#241a1a');
      break;
    case 'acorn':
      r.ellipse(cx, cy + 1.5, 3.6, 4, base, true);
      r.ellipse(cx, cy - 2, 4.6, 2.2, dark, true);
      r.set(cx, cy - 5, dark);
      break;
    case 'moon':
      r.ellipse(cx, cy, 5.5, 5.5, base, true);
      r.ellipse(cx + 3, cy - 1.5, 4.2, 4.2, 0);
      break;
    case 'flower':
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        r.ellipse(cx + Math.cos(a) * 3.2, cy + Math.sin(a) * 3.2, 2.3, 2.3, base, true);
      }
      r.ellipse(cx, cy, 1.8, 1.8, gem);
      break;
    case 'paw':
      r.ellipse(cx, cy + 2, 3.4, 2.8, base, true);
      for (const [dx, dy] of [[-4, -1], [-1.4, -3.4], [1.4, -3.4], [4, -1]] as const) r.ellipse(cx + dx, cy + dy, 1.5, 1.6, base, true);
      break;
    case 'clover':
      for (const [dx, dy] of [[-2.4, -1.2], [2.4, -1.2], [0, 1.8], [0, -3.6]] as const) r.ellipse(cx + dx, cy + dy, 2.4, 2.4, base, true);
      r.line(cx, cy + 3, cx + 2, cy + 6, dark);
      break;
    case 'gem':
      r.tri(cx - 5, cy - 1, cx + 5, cy - 1, cx, cy + 6, base, true);
      r.tri(cx - 5, cy - 1, cx - 3, cy - 4, cx + 3, cy - 4, base, true);
      r.tri(cx - 5, cy - 1, cx + 3, cy - 4, cx + 5, cy - 1, base, true);
      r.line(cx - 2, cy - 1, cx, cy + 5, light);
      break;
    case 'shell':
      r.ellipse(cx, cy, 5.5, 4.5, base, true);
      r.rect(cx - 2, cy + 3, 4, 2, base, true);
      for (let k = -2; k <= 2; k++) r.line(cx, cy + 4, cx + k * 2.2, cy - 3, dark);
      break;
    case 'leaf':
      r.ellipse(cx, cy, 3.4, 5.6, base, true);
      r.line(cx, cy - 5, cx, cy + 5, dark);
      r.set(cx - 1.5, cy - 1, dark);
      r.set(cx + 1.5, cy + 1, dark);
      break;
    case 'carrot':
      r.tri(cx - 3.5, cy - 2.5, cx + 3.5, cy - 2.5, cx, cy + 6, base, true);
      r.tri(cx - 2, cy - 5.5, cx, cy - 2.5, cx - 0.5, cy - 2.5, '#6fb065');
      r.tri(cx + 2, cy - 5.5, cx, cy - 2.5, cx + 0.5, cy - 2.5, '#6fb065');
      r.set(cx - 1, cy, dark);
      r.set(cx + 1, cy + 2, dark);
      break;
    case 'mushroom':
      r.ellipse(cx, cy - 1.5, 5.5, 3.6, base, true);
      r.rect(cx - 1.5, cy + 1, 3, 4, light, true);
      r.set(cx - 2.5, cy - 2.5, light);
      r.set(cx + 2, cy - 1.5, light);
      break;
    case 'drop':
      r.ellipse(cx, cy + 1.5, 4.2, 4.2, base, true);
      r.tri(cx - 3.5, cy, cx + 3.5, cy, cx, cy - 6, base, true);
      break;
  }
  // a little gem (or eyes) and a shine
  if (c.shape !== 'flower' && c.shape !== 'fish' && c.shape !== 'moon') r.set(cx - 0.5, cy + 0.5, gem);
  r.set(cx - 2.5, cy - 2.5, light);
  r.paint(cx - 3, cy - 2, light);
  // the bow on top in the style's colour
  r.rect(5, 3, 2, 2, ribbon);
  r.rect(9, 3, 2, 2, ribbon);
  r.rect(7, 3, 2, 2, tint(ribbon, -0.2));
  r.outline('#2a1f1a');
  r.shade(cx, cy, 6, 6, base, dark, light);
  if (c.rank >= 6) {
    // Starlight shimmers
    r.set(2, 5, '#fff6ff');
    r.set(13, 12, '#fff6ff');
    r.set(14, 4, '#f6e7a0');
  }
  return r;
}

export function charmCanvas(c: Pick<Charm, 'shape' | 'rank' | 'style' | 'look'>, scale = 3): HTMLCanvasElement {
  return sprites.get(`ch:${c.shape}:${c.rank}:${c.style}:${c.look % 6}:${scale}`, () => charmRaster(c).toCanvas(scale));
}

/** the metal colour a pet's collar shows on the field */
export function charmDot(rank: number): string {
  return RANKS[rank - 1]!.metal[0];
}
