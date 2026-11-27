// Predator and Big One sprites: big, fluffy, front-facing animals with grumpy brows. Poses: walk (2 frames), sneak,
// scared, flee (2), sheepish, sleepy. Big Ones are the same animals drawn larger, with a little accessory each.
import { BIG_ONE_BY_ID } from '../../data/bigones';
import { PREDATOR_BY_ID } from '../../data/predators';
import type { PredatorLook } from '../../data/types';
import { Raster, sprites, tint } from '../pixel';

export type PredPose = 'walk0' | 'walk1' | 'sneak' | 'scared' | 'flee0' | 'flee1' | 'sheepish' | 'sleepy' | 'idle';

const ACCESSORY: Record<string, string> = {
  olddig: 'glasses', marigold: 'flower', hickory: 'medal', ursa: 'brows', saffron: 'bow', tuft: 'bandana', kumo: 'towel',
  juniper: 'moon', kaya: 'glasses', howl: 'scarf', grit: 'bandana', puff: 'scarf', frost: 'earmuffs', luna: 'star', oldwinter: 'crown',
  bramble: 'nightcap', truffle: 'mud', mist: 'cloud',
};

export function predatorRaster(look: PredatorLook, pose: PredPose, scale = 1, acc?: string): Raster {
  const W = Math.round(look.w * scale);
  const H = Math.round(look.h * scale);
  const r = new Raster(W + 4, H + 4);
  const ox = 2;
  const oy = 2;
  const body = look.body;
  const belly = look.belly;
  const dark = look.dark;
  const accent = look.accent ?? tint(body, -0.4);
  const cx = ox + W / 2;
  const fleeing = pose === 'flee0' || pose === 'flee1';
  const step = pose === 'walk1' || pose === 'flee1' ? 1 : 0;
  const sneak = pose === 'sneak' ? Math.round(H * 0.12) : 0;
  const bodyCy = oy + H - H * 0.3 + sneak * 0.4;
  const bodyRx = W / 2 - 1.5;
  const bodyRy = H * 0.27;
  const headCy = oy + H * 0.38 + sneak + (pose === 'sheepish' ? 1 : 0);
  const headRx = W * 0.3;
  const headRy = H * 0.27;

  // tail (behind)
  const tx = cx + bodyRx - 1;
  const ty = bodyCy - 1;
  const ts = scale;
  switch (look.tail) {
    case 'stub':
      r.ellipse(tx + 1, ty, 1.5 * ts, 1.5 * ts, body);
      break;
    case 'long':
      for (let i = 0; i < 6 * ts; i++) r.ellipse(tx + i * 0.7, ty - Math.sin(i / (3 * ts)) * 3 * ts, 1.2 * ts, 1.2 * ts, i > 4 * ts ? tint(body, -0.2) : body);
      break;
    case 'bushy':
      r.ellipse(tx + 2.5 * ts, ty - 2 * ts, 2.6 * ts, 3.5 * ts, body);
      r.ellipse(tx + 3 * ts, ty - 4.5 * ts, 1.3 * ts, 1.3 * ts, tint(body, 0.35));
      break;
    case 'thin':
      r.line(tx, ty, tx + 3 * ts, ty - 2 * ts, body);
      r.set(tx + 3 * ts, ty - 3 * ts, dark);
      break;
    case 'striped':
      for (let i = 0; i < 6 * ts; i++) r.ellipse(tx + i * 0.7, ty - i * 0.6, 1.3 * ts, 1.3 * ts, i % 3 === 2 ? accent : body);
      break;
  }

  // legs
  const legW = Math.max(3, Math.round(W * 0.14));
  const legH = Math.max(3, Math.round(H * 0.18)) - Math.round(sneak / 2);
  const legY = oy + H - legH;
  const legs: [number, number][] = [
    [cx - W * 0.36, fleeing ? 1 : step ? 0 : 1],
    [cx + W * 0.36 - legW, fleeing ? 0 : step ? 1 : 0],
    [cx - W * 0.17 - legW / 2, fleeing ? 0 : step ? 1 : 0],
    [cx + W * 0.17 - legW / 2, fleeing ? 1 : step ? 0 : 1],
  ];
  legs.forEach(([lx, up], i) => {
    const c = i < 2 ? tint(body, -0.15) : body;
    r.rect(lx, legY - up, legW, legH, c, i >= 2);
    r.rect(lx, legY - up + legH - 1, legW, 1, tint(body, -0.35));
  });

  // body
  r.ellipse(cx, bodyCy, bodyRx, bodyRy, body, true);
  r.ellipse(cx, bodyCy + bodyRy * 0.3, bodyRx * 0.55, bodyRy * 0.6, belly, false, true);
  if (look.pattern === 'stripes') for (let i = -2; i <= 2; i++) if (i) r.rect(cx + i * W * 0.15 - 0.5, bodyCy - bodyRy + 1, 1, bodyRy, accent);
  if (look.pattern === 'spots')
    for (let i = 0; i < 6; i++) r.ellipse(cx - bodyRx * 0.7 + ((i * 37) % 10) * bodyRx * 0.15, bodyCy - bodyRy * 0.4 + ((i * 53) % 7) * 0.5, 0.9 * scale, 0.9 * scale, accent, false, true);
  if (look.pattern === 'stripe' && look.snout === 'tusks') r.rect(cx - 0.5, bodyCy - bodyRy, 1, bodyRy, tint(body, -0.25));
  if (look.pattern === 'stripe' && look.snout === 'short') r.rect(cx - bodyRx + 2, bodyCy - 1, bodyRx * 2 - 4, 2 * scale, accent);

  // ears
  const earY = headCy - headRy + 1;
  for (const side of [-1, 1] as const) {
    const ex = cx + side * headRx * 0.7;
    const back = pose === 'scared' || fleeing ? 1.5 : 0;
    switch (look.ears) {
      case 'round':
        r.ellipse(ex, earY - 0.5 + back, 2.4 * scale, 2.4 * scale, body);
        r.ellipse(ex, earY - 0.3 + back, 1.1 * scale, 1.1 * scale, tint(belly, -0.1));
        break;
      case 'pointy':
        r.tri(ex - 2.4 * scale, earY + 2, ex + 2.4 * scale, earY + 2, ex + side * scale, earY - 3.6 * scale + back, body);
        r.set(ex + side * 0.3, earY, tint(belly, -0.1));
        break;
      case 'tufted':
        r.tri(ex - 2.2 * scale, earY + 2, ex + 2.2 * scale, earY + 2, ex + side * scale, earY - 3.4 * scale + back, body);
        r.line(ex + side * scale, earY - 3.4 * scale + back, ex + side * 1.6 * scale, earY - 5.4 * scale + back, dark);
        break;
      case 'small':
        r.ellipse(ex, earY + 0.5, 1.4 * scale, 1.2 * scale, body);
        break;
    }
  }
  // head
  r.ellipse(cx, headCy, headRx, headRy, body, true);
  if (look.pattern === 'stripes') {
    r.rect(cx - 0.5, headCy - headRy + 1, 1, 2 * scale, accent);
    r.rect(cx - headRx + 1, headCy - 1, 2 * scale, 1, accent);
    r.rect(cx + headRx - 1 - 2 * scale, headCy - 1, 2 * scale, 1, accent);
  }
  if (look.pattern === 'stripe' && look.snout === 'long') r.rect(cx - 1, headCy - headRy, 2 * scale, headRy * 1.4, accent);
  // muzzle
  const mz = look.snout === 'long' ? 1.25 : look.snout === 'flat' ? 0.9 : 1;
  const mcy = headCy + headRy * 0.42;
  r.ellipse(cx, mcy, headRx * 0.48 * mz, headRy * 0.36, tint(belly, 0.08), false, true);
  r.rect(cx - scale, mcy - headRy * 0.2, 2 * scale, Math.max(1, scale), dark);
  if (look.snout === 'tusks') {
    r.set(cx - headRx * 0.45, mcy + 1, accent);
    r.set(cx + headRx * 0.45 - 1, mcy + 1, accent);
    r.set(cx - headRx * 0.45, mcy, accent);
    r.set(cx + headRx * 0.45 - 1, mcy, accent);
  }
  // eyes and brows
  const eyeY = Math.round(headCy - headRy * 0.12);
  const eL = Math.round(cx - headRx * 0.45) - 1;
  const eR = Math.round(cx + headRx * 0.45) - 1;
  const es = Math.max(1, Math.round(scale));
  const eyeDark = '#1c1414';
  const drawEye = (x: number, side: -1 | 1): void => {
    if (pose === 'scared' || fleeing) {
      r.rect(x - (es > 1 ? 1 : 0), eyeY - 1, 2 * es + 1, 2 * es + 1, '#ffffff');
      r.rect(x + (side < 0 ? es : 0), eyeY, es, es, eyeDark);
      // brows up
      r.line(x - 1, eyeY - 3, x + 2 * es, eyeY - 3 - side * 0, dark);
    } else if (pose === 'sheepish' || pose === 'idle') {
      if (pose === 'sheepish') {
        r.set(x, eyeY + 1, eyeDark);
        r.set(x + 1, eyeY, eyeDark);
        r.set(x + 2, eyeY + 1, eyeDark);
        r.set(x + (side < 0 ? -1 : 3), eyeY + 2 * es, '#f39aa8');
      } else {
        r.rect(x, eyeY, 2 * es, 2 * es, eyeDark);
        r.set(x, eyeY, '#ffffff');
      }
    } else if (pose === 'sleepy') {
      r.rect(x, eyeY + 1, 2 * es, 1, eyeDark);
    } else {
      // grumpy and hungry: eyes under slanted brows
      r.rect(x, eyeY, 2 * es, 2 * es, eyeDark);
      r.set(x + (side < 0 ? 0 : 2 * es - 1), eyeY, '#ffffff');
      const bx0 = side < 0 ? x - 1 : x + 2 * es;
      const bx1 = side < 0 ? x + 2 * es : x - 1;
      r.line(bx0, eyeY - 2, bx1, eyeY - 1, dark);
    }
  };
  drawEye(eL, -1);
  drawEye(eR, 1);
  // mouth
  if (pose === 'scared' || fleeing) r.ellipse(cx, mcy + headRy * 0.28, 1.2 * scale, 1.2 * scale, '#6a2026');
  else if (pose === 'sheepish') {
    r.set(cx - 1, mcy + 2, dark);
    r.set(cx, mcy + 2, dark);
  } else if (pose === 'sleepy') r.ellipse(cx, mcy + headRy * 0.3, 1.5 * scale, 1.6 * scale, '#6a2026');

  // accessories (Big Ones)
  if (acc) {
    const hx = cx;
    const hy = headCy - headRy;
    switch (acc) {
      case 'glasses':
        r.rect(eL - 1, eyeY - 1, 2 * es + 2, 1, '#2a2a2a');
        r.rect(eR - 1, eyeY - 1, 2 * es + 2, 1, '#2a2a2a');
        r.rect(eL + 2 * es + 1, eyeY - 1, eR - eL - 2 * es - 2, 1, '#2a2a2a');
        break;
      case 'flower':
        r.ellipse(cx + headRx * 0.8, hy + 2, 2, 2, '#f07a8a');
        r.set(cx + headRx * 0.8, hy + 2, '#f6d55c');
        break;
      case 'medal':
        r.ellipse(cx, bodyCy - bodyRy + 2, 2, 2, '#f6c445');
        r.line(cx - 2, bodyCy - bodyRy - 1, cx, bodyCy - bodyRy + 1, '#d9503f');
        break;
      case 'brows':
        r.rect(eL - 1, eyeY - 3, 2 * es + 2, 2, '#f2f0ea');
        r.rect(eR - 1, eyeY - 3, 2 * es + 2, 2, '#f2f0ea');
        r.ellipse(cx, mcy + headRy * 0.5, headRx * 0.5, headRy * 0.3, '#f2f0ea');
        break;
      case 'bow':
        r.tri(hx + headRx * 0.5, hy + 1, hx + headRx * 0.5 + 3, hy - 2, hx + headRx * 0.5 + 3, hy + 4, '#f07a8a');
        r.tri(hx + headRx * 0.5, hy + 1, hx + headRx * 0.5 - 3, hy - 2, hx + headRx * 0.5 - 3, hy + 4, '#f07a8a');
        break;
      case 'bandana':
        r.rect(cx - headRx + 1, hy + 3, headRx * 2 - 2, 2, '#d9503f');
        break;
      case 'towel':
        r.ellipse(hx, hy + 1, headRx * 0.6, 2.5, '#f3ead8');
        break;
      case 'moon':
        r.ellipse(cx, bodyCy - bodyRy + 3, 2, 2, '#f6e7a0');
        r.ellipse(cx + 1, bodyCy - bodyRy + 2.5, 1.5, 1.5, body);
        break;
      case 'scarf':
        r.rect(cx - headRx + 2, headCy + headRy - 2, headRx * 2 - 4, 3, '#d9503f');
        r.rect(cx + headRx * 0.4, headCy + headRy, 3, 4, '#d9503f');
        break;
      case 'earmuffs':
        r.ellipse(cx - headRx * 0.85, headCy - 1, 2.4, 2.4, '#8fa8f0');
        r.ellipse(cx + headRx * 0.85, headCy - 1, 2.4, 2.4, '#8fa8f0');
        r.line(cx - headRx * 0.85, hy + 1, cx + headRx * 0.85, hy + 1, '#8fa8f0');
        break;
      case 'star':
        r.set(cx - 0.5, hy + 3, '#f6e7a0');
        r.set(cx - 1.5, hy + 4, '#f6e7a0');
        r.set(cx + 0.5, hy + 4, '#f6e7a0');
        r.set(cx - 0.5, hy + 5, '#f6e7a0');
        break;
      case 'crown':
        for (let i = -2; i <= 2; i++) r.tri(cx + i * 3 - 1.5, hy + 1, cx + i * 3 + 1.5, hy + 1, cx + i * 3, hy - 4 - (i === 0 ? 2 : 0), '#bfe3f2');
        break;
      case 'nightcap':
        r.tri(cx - headRx * 0.6, hy + 2, cx + headRx * 0.5, hy + 2, cx + headRx * 1.1, hy - 6, '#8fa8f0');
        r.ellipse(cx + headRx * 1.1, hy - 6, 1.6, 1.6, '#ffffff');
        break;
      case 'mud':
        for (let i = 0; i < 5; i++) r.ellipse(cx - bodyRx * 0.6 + i * bodyRx * 0.3, bodyCy + ((i * 3) % 4) - 1, 1.5, 1.2, '#5a4030', false, true);
        break;
      case 'cloud':
        r.ellipse(cx + headRx, hy - 1, 3, 2, '#f3f6f8');
        r.ellipse(cx + headRx + 2, hy - 2, 2, 1.6, '#f3f6f8');
        break;
    }
  }
  r.outline(dark);
  r.shade(cx, bodyCy, bodyRx, bodyRy, body, tint(body, -0.14), tint(body, 0.1));
  r.shade(cx, headCy, headRx, headRy, body, tint(body, -0.12), tint(body, 0.1));
  return r;
}

export function predatorCanvas(kind: string, pose: PredPose, flip = false, big = false): HTMLCanvasElement {
  return sprites.get(`p:${kind}:${pose}:${flip ? 1 : 0}:${big ? 1 : 0}`, () => {
    const look = PREDATOR_BY_ID[kind]!.look;
    const r = predatorRaster(look, pose, big ? 1.35 : 1);
    return (flip ? r.flipX() : r).toCanvas();
  });
}

export function bigOneCanvas(id: string, pose: PredPose, flip = false, scale = 1.7): HTMLCanvasElement {
  return sprites.get(`b:${id}:${pose}:${flip ? 1 : 0}:${scale}`, () => {
    const big = BIG_ONE_BY_ID[id]!;
    const base = PREDATOR_BY_ID[big.kind]!.look;
    const look: PredatorLook = { ...base, body: big.colors.body, belly: big.colors.belly, dark: big.colors.dark, accent: big.colors.accent ?? base.accent };
    const r = predatorRaster(look, pose, scale, ACCESSORY[id]);
    return (flip ? r.flipX() : r).toCanvas();
  });
}

export function predatorPortrait(kind: string, scale = 2, pose: PredPose = 'walk0'): HTMLCanvasElement {
  return sprites.get(`pp:${kind}:${scale}:${pose}`, () => predatorRaster(PREDATOR_BY_ID[kind]!.look, pose).toCanvas(scale));
}

export function bigOnePortrait(id: string, scale = 2, pose: PredPose = 'sheepish'): HTMLCanvasElement {
  return sprites.get(`bp:${id}:${scale}:${pose}`, () => {
    const big = BIG_ONE_BY_ID[id]!;
    const base = PREDATOR_BY_ID[big.kind]!.look;
    const look: PredatorLook = { ...base, body: big.colors.body, belly: big.colors.belly, dark: big.colors.dark, accent: big.colors.accent ?? base.accent };
    return predatorRaster(look, pose, 1.4, ACCESSORY[id]).toCanvas(scale);
  });
}
