// Critter sprites: chibi "loaf" bodies drawn from each species' look (ears, tail, face, snout, coat) in a 16×16 frame,
// feet on the bottom row. Poses: idle (2), blink, stacked, action, nervous, celebrate, walk (2), nap. Trips, arrivals
// and wobble are applied by the renderer (rotation, squash, sway).
import { COLORINGS, SPECIES_BY_ID } from '../../data/species';
import type { CritterLook } from '../../data/types';
import { Raster, sprites, tint } from '../pixel';

export type Pose = 'idle0' | 'idle1' | 'blink' | 'stacked' | 'action' | 'nervous' | 'celebrate' | 'walk0' | 'walk1' | 'nap' | 'happy';

export const CRITTER_SIZE = 16;

export function lookFor(sp: string, coloring?: string): CritterLook {
  const base = SPECIES_BY_ID[sp]!.look;
  if (!coloring) return base;
  const c = COLORINGS.find((x) => x.id === coloring);
  if (!c) return base;
  return { ...base, body: c.body, belly: c.belly ?? base.belly, accent: c.accent ?? base.accent, inner: base.inner };
}

export function critterRaster(look: CritterLook, pose: Pose, wild = false): Raster {
  const r = new Raster(16, 16);
  const W = look.w ?? 10;
  const H = look.h ?? 9;
  const sit = pose === 'stacked' || pose === 'nap';
  const bottom = sit ? 15 : 14; // feet row is 15 when standing
  const bob = pose === 'idle1' || pose === 'walk1' ? 1 : pose === 'celebrate' ? -1 : 0;
  const puff = pose === 'action' && look.coat === 'spikes' ? 1 : 0;
  const w = W + puff;
  const h = (pose === 'nap' ? H - 1 : H) + puff;
  const cx = 8;
  const cy = bottom - h / 2 + bob + 0.5;
  const top = cy - h / 2;
  const body = wild ? '#f2d0e0' : look.body;
  const belly = wild ? '#fff3b0' : look.belly;
  const dark = look.dark;
  const inner = look.inner ?? tint(body, -0.25);
  const accent = look.accent ?? tint(body, -0.35);

  // ---- tail (behind)
  const tx = cx + w / 2 - 1;
  const ty = cy + 1;
  switch (look.tail) {
    case 'ringed':
      for (let i = 0; i < 5; i++) r.ellipse(tx + 1 + i * 0.5, ty - i, 1.6, 1.4, i % 2 ? accent : body);
      break;
    case 'bushy':
      r.ellipse(tx + 2, ty - 2, 2.4, 3.4, body);
      r.ellipse(tx + 2.5, ty - 4.5, 1.4, 1.4, tint(body, 0.35));
      break;
    case 'puff':
      r.ellipse(tx + 1, ty + 2, 1.6, 1.6, '#fbf6ee');
      break;
    case 'flat':
      r.ellipse(tx + 2, ty + 3, 2.4, 1.1, tint(body, -0.15));
      break;
    case 'curly':
      r.set(tx + 2, ty, body);
      r.set(tx + 3, ty - 1, body);
      r.set(tx + 2, ty - 2, body);
      break;
    case 'thin':
      r.line(tx + 1, ty + 2, tx + 3, ty - 1, body);
      r.set(tx + 3, ty - 2, body);
      break;
    case 'stub':
      r.set(tx + 1, ty + 2, body);
      break;
    case 'feather':
      r.tri(tx, ty + 1, tx + 3, ty - 1, tx + 2, ty + 2, tint(body, -0.1));
      break;
  }

  // ---- ears (behind the top of the head)
  const ex = w / 2 - 2.2;
  const earY = top + 1;
  const ear = (side: -1 | 1): void => {
    const x = cx + side * ex - 0.5;
    switch (look.ears) {
      case 'round':
        r.ellipse(x, earY - 0.6, 1.9, 1.9, body);
        r.ellipse(x, earY - 0.6, 0.9, 0.9, inner, false, true);
        break;
      case 'pointy':
        r.tri(x - 2, earY + 1, x + 2, earY + 1, x + side * 0.6, earY - 3.2, body);
        r.set(x + side * 0.2, earY - 1, inner);
        break;
      case 'long': {
        const lx = cx + side * 1.8 - 0.5;
        const tip = pose === 'action' ? -6.5 : pose === 'nervous' ? -3 : -5.5;
        r.rect(lx - 0.9, earY + tip, 2, -tip + 1, body);
        r.rect(lx - 0.4 + (side < 0 ? 0 : 0), earY + tip + 1, 1, -tip - 1, inner);
        break;
      }
      case 'huge':
        r.tri(x - 1.5 * side - 1.5, earY + 1.5, x + side * 1.5, earY + 1.5, x + side * 2.8, earY - 4.5, body);
        r.tri(x - 0.5 * side, earY + 0.5, x + side * 1.4, earY + 0.5, x + side * 2.3, earY - 2.8, inner);
        break;
      case 'floppy':
        r.ellipse(cx + side * (w / 2 - 0.3), top + 3.5, 1.3, 2.4, tint(body, -0.2));
        break;
      case 'tiny':
        r.set(cx + side * ex, earY - 1, body);
        r.set(cx + side * ex + (side < 0 ? 1 : -1), earY - 1, body);
        break;
      case 'tufted':
        r.tri(x - 1.5, earY + 1, x + 1.5, earY + 1, x + side * 1.4, earY - 2.5, tint(body, -0.15));
        break;
      case 'none':
        break;
    }
  };
  ear(-1);
  ear(1);

  // ---- coat extras behind the body
  if (look.coat === 'spikes') {
    for (let i = -4; i <= 4; i++) {
      const a = (i / 5) * Math.PI * 0.55 - Math.PI / 2;
      const sx = cx + Math.cos(a) * (w / 2 + 0.6 + puff);
      const sy = cy + Math.sin(a) * (h / 2 + 0.6 + puff);
      r.set(sx - 0.5, sy, accent);
      if (puff) r.set(sx - 0.5 + Math.cos(a), sy + Math.sin(a), accent);
    }
  }
  if (look.coat === 'wool') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      r.ellipse(cx + Math.cos(a) * (w / 2 - 0.4), cy + Math.sin(a) * (h / 2 - 0.4), 1.4, 1.4, body, true);
    }
  }

  // ---- the body
  r.ellipse(cx, cy, w / 2, h / 2, body, true);
  r.ellipse(cx, cy + h * 0.18, w / 2 - 2, h / 2 - 2, belly, false, true);
  if (look.coat === 'feathers') {
    r.ellipse(cx - w / 2 + 0.6, cy + 1, 1.2, 2, tint(body, -0.12), false, true);
    r.ellipse(cx + w / 2 - 0.6, cy + 1, 1.2, 2, tint(body, -0.12), false, true);
  }
  // arms
  const armUp = pose === 'action' || pose === 'celebrate';
  const ay = armUp ? cy - 2 : cy + 1.5;
  if (look.coat !== 'feathers' || armUp) {
    r.set(cx - w / 2 - (armUp ? 0 : -0.5), ay, armUp ? body : tint(body, -0.1));
    r.set(cx + w / 2 - 1 + (armUp ? 0 : -0.5), ay, armUp ? body : tint(body, -0.1));
    if (armUp) {
      r.set(cx - w / 2 - 1, ay - 1, body);
      r.set(cx + w / 2, ay - 1, body);
    }
  }
  // feet
  if (!sit) {
    const f = pose === 'walk0' ? -1 : pose === 'walk1' ? 1 : 0;
    r.rect(cx - 3 + (f < 0 ? -1 : 0), 15, 2, 1, tint(body, -0.3));
    r.rect(cx + 1 + (f > 0 ? 1 : 0), 15, 2, 1, tint(body, -0.3));
  }

  // ---- markings
  const eyeY = Math.round(cy - h * 0.12);
  const eyeL = Math.round(cx - Math.max(2, w * 0.28)) - 1;
  const eyeR = Math.round(cx + Math.max(2, w * 0.28)) - 1;
  if (look.face === 'mask') {
    r.rect(eyeL - 1, eyeY - 1, eyeR - eyeL + 4, 3, accent);
    r.set(cx - 1, eyeY - 1, body);
    r.set(cx, eyeY - 1, body);
  }
  if (look.face === 'patches') {
    r.ellipse(eyeL + 1, eyeY + 0.5, 1.7, 1.6, look.ears === 'round' && look.inner === '#26242b' ? '#26242b' : accent);
    r.ellipse(eyeR + 1, eyeY + 0.5, 1.7, 1.6, look.ears === 'round' && look.inner === '#26242b' ? '#26242b' : accent);
    if (look.inner !== '#26242b') {
      r.set(eyeL - 1, eyeY + 2, '#f3e7dc');
      r.set(eyeR + 2, eyeY + 2, '#f3e7dc');
    }
  }
  if (look.face === 'stripe') {
    r.set(cx - 1, top + 1, accent);
    r.set(cx, top + 1, accent);
    r.set(cx - 1, top + 2, accent);
    r.set(cx - w / 2 + 1, cy, accent);
    r.set(cx + w / 2 - 2, cy, accent);
  }
  if (look.face === 'bib') r.ellipse(cx, eyeY + 2.5, 3, 2, tint(belly, 0.15), false, true);

  // ---- eyes
  const eyeDark = '#241a1a';
  const eye = (x: number): void => {
    switch (pose) {
      case 'blink':
      case 'nap':
        r.rect(x, eyeY + 1, 2, 1, eyeDark);
        break;
      case 'celebrate':
      case 'happy':
        r.set(x, eyeY + 1, eyeDark);
        r.set(x + 1, eyeY, eyeDark);
        r.set(x + 2, eyeY + 1, eyeDark);
        break;
      case 'stacked':
        // a little strain: > <
        r.set(x, eyeY, eyeDark);
        r.set(x + 1, eyeY + 1, eyeDark);
        break;
      case 'nervous':
        r.rect(x, eyeY, 2, 2, '#ffffff');
        r.set(x + (x < cx ? 1 : 0), eyeY + 1, eyeDark);
        break;
      default:
        r.rect(x, eyeY, 2, 2, eyeDark);
        r.set(x, eyeY, '#ffffff');
    }
  };
  eye(eyeL);
  eye(eyeR);
  // blush
  if (look.face === 'blush' || pose === 'celebrate' || pose === 'happy') {
    r.set(eyeL - 1, eyeY + 2, '#f39aa8');
    r.set(eyeR + 2, eyeY + 2, '#f39aa8');
  }
  // snout and mouth
  const ny = eyeY + 2;
  switch (look.snout) {
    case 'dot':
      r.set(cx - 1, ny, dark);
      r.set(cx, ny, dark);
      break;
    case 'muzzle':
      r.rect(cx - 2, ny, 4, 2, tint(belly, 0.15));
      r.rect(cx - 1, ny, 2, 1, dark);
      break;
    case 'beak':
      r.rect(cx - 1, ny, 2, 1, accent);
      r.rect(cx - 1, ny + 1, 2, 1, look.accent ? tint(accent, -0.15) : accent);
      break;
    case 'whisker':
      r.set(cx - 1, ny, '#e88a9a');
      r.set(cx, ny, '#e88a9a');
      r.set(eyeL - 2, ny, tint(belly, 0.3));
      r.set(eyeR + 3, ny, tint(belly, 0.3));
      break;
    case 'snout':
      r.rect(cx - 1.5, ny, 3, 2, tint(body, -0.12));
      r.set(cx - 1, ny + 1, dark);
      r.set(cx + 1, ny + 1, dark);
      break;
    case 'teeth':
      r.set(cx - 1, ny, dark);
      r.set(cx, ny, dark);
      r.rect(cx - 1, ny + 1, 2, 1, '#ffffff');
      break;
  }
  if (pose === 'action' || pose === 'celebrate') {
    r.rect(cx - 1, ny + 2, 2, 1, '#7a2a33');
  }
  if (pose === 'nervous') {
    r.set(cx + w / 2, top + 2, '#9cd3f0');
    r.set(cx + w / 2, top + 3, '#9cd3f0');
  }
  if (wild) {
    r.set(cx - 1, top + 1, '#f6c445');
    r.set(cx, top, '#f6c445');
  }

  r.outline(dark);
  r.shade(cx, cy, w / 2, h / 2, body, tint(body, -0.14), tint(body, 0.1));
  return r;
}

export function critterCanvas(sp: string, pose: Pose, coloring?: string, wild = false, flip = false): HTMLCanvasElement {
  return sprites.get(`c:${sp}:${pose}:${coloring ?? ''}:${wild ? 1 : 0}:${flip ? 1 : 0}`, () => {
    const r = critterRaster(lookFor(sp, coloring), pose, wild);
    return (flip ? r.flipX() : r).toCanvas();
  });
}

export function critterSilhouette(sp: string, pose: Pose, color: string): HTMLCanvasElement {
  return sprites.get(`cs:${sp}:${pose}:${color}`, () => critterRaster(lookFor(sp), pose).solid(color).toCanvas());
}

/** a portrait for menus: the idle pose drawn big */
export function critterPortrait(sp: string, scale = 3, coloring?: string, pose: Pose = 'idle0'): HTMLCanvasElement {
  return sprites.get(`cp:${sp}:${scale}:${coloring ?? ''}:${pose}`, () => critterRaster(lookFor(sp, coloring), pose).toCanvas(scale));
}
