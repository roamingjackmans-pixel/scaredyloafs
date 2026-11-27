// The village, drawn in detail: outlined buildings with drop shadows, shingled roofs, timber frames, windows, signs and
// props; lanes in six patterns with stone edging; a plaza fountain, lamp posts, bunting and flowers. Colours come from
// the player's town style (src/data/town.ts). The pantry is built from dark planks on a stone footing with a striped
// awning, so it never blends into the lane.
import { B } from '../../data/balance';
import { TOWN_BY_ID, TOWN_DEFAULTS, type TownCategory } from '../../data/town';
import { noise, tint } from '../pixel';

type Ctx = CanvasRenderingContext2D;
const T = B.tile;
const INK = '#3a2a20';

export interface TownLook {
  grass: string;
  grass2: string;
  grassDark: string;
  tree: string;
  treeDark: string;
  flowers: string[];
  path: string;
  pathDark: string;
  edge: string;
  pattern: string;
  roofs: string[];
  thatch: boolean;
  wall: string;
  wallShade: string;
  trim: string;
  walls: string[]; // pastel: several
  stone: boolean;
  timeColor: string;
  timeAlpha: number;
  lit: boolean;
  extra: string;
  extraColors: string[];
  snowy: boolean;
}

export function townLook(sel: Partial<Record<TownCategory, string>>): TownLook {
  const g = (c: TownCategory) => TOWN_BY_ID[sel[c] ?? TOWN_DEFAULTS[c]] ?? TOWN_BY_ID[TOWN_DEFAULTS[c]]!;
  const gr = g('ground');
  const pa = g('path');
  const ro = g('roof');
  const wa = g('walls');
  const ti = g('time');
  const ex = g('extra');
  return {
    grass: gr.c[0]!, grass2: gr.c[1]!, grassDark: gr.c[2]!, tree: gr.c[3]!, treeDark: gr.c[4]!, flowers: gr.c.slice(5),
    path: pa.c[0]!, pathDark: pa.c[1]!, edge: pa.c[2]!, pattern: pa.kind ?? 'dirt',
    roofs: ro.c, thatch: ro.kind === 'thatch',
    wall: wa.c[0]!, wallShade: wa.c[1]!, trim: wa.c[2]!, walls: wa.kind === 'pastel' ? wa.c : [wa.c[0]!], stone: wa.kind === 'stone',
    timeColor: ti.c[0]!, timeAlpha: Number(ti.c[1]) / 100, lit: ti.c[2] === '1',
    extra: ex.kind ?? '', extraColors: ex.c,
    snowy: gr.id === 'g-snow',
  };
}

function px(ctx: Ctx, x: number, y: number, c: string, w = 1, h = 1): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** a filled box with a 1px dark outline */
function box(ctx: Ctx, x: number, y: number, w: number, h: number, c: string, ink = INK): void {
  px(ctx, x - 1, y - 1, ink, w + 2, h + 2);
  px(ctx, x, y, c, w, h);
}

function ellipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, c: string): void {
  ctx.fillStyle = c;
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    const t = 1 - (y * y) / (ry * ry);
    if (t < 0) continue;
    const half = Math.round(rx * Math.sqrt(t));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + y), Math.max(1, half * 2), 1);
  }
}

function shadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number): void {
  ctx.globalAlpha = 0.22;
  ellipse(ctx, cx, cy, rx, ry, '#1a1410');
  ctx.globalAlpha = 1;
}

/** a gable roof with shingle rows, peak at (cx, top), eaves at y = top + h, width w */
function roof(ctx: Ctx, cx: number, top: number, w: number, h: number, c: string, thatch: boolean): void {
  for (let j = 0; j <= h; j++) {
    const half = Math.round((w / 2) * (j / h)) + 1;
    px(ctx, cx - half - 1, top + j, INK, half * 2 + 2, 1);
  }
  for (let j = 1; j < h; j++) {
    const half = Math.round((w / 2) * (j / h));
    const row = thatch ? (j % 2 ? tint(c, -0.08) : c) : j % 3 === 0 ? tint(c, -0.22) : j < h / 3 ? tint(c, 0.12) : c;
    px(ctx, cx - half, top + j, row, half * 2, 1);
    if (!thatch && j % 3 === 0) for (let k = -half + ((j / 3) % 2) * 2; k < half; k += 4) px(ctx, cx + k, top + j - 1, tint(c, -0.15));
    if (thatch && j % 2) for (let k = -half; k < half; k += 3) px(ctx, cx + k, top + j, tint(c, 0.15));
  }
  px(ctx, cx - w / 2 - 2, top + h, tint(c, -0.35), w + 4, 1);
}

function windowBox(ctx: Ctx, x: number, y: number, w: number, h: number, look: TownLook, flower = false): void {
  box(ctx, x, y, w, h, look.lit ? '#ffd87a' : '#8cc7e0', look.trim);
  if (!look.lit) {
    px(ctx, x, y, '#cfe8f5', 1, 1);
    px(ctx, x + 1, y, '#cfe8f5', 1, 1);
  }
  px(ctx, x + Math.floor(w / 2), y, look.trim, 1, h);
  if (flower) {
    px(ctx, x - 1, y + h + 1, '#7a5236', w + 2, 1);
    for (let i = 0; i < w + 1; i += 2) px(ctx, x + i - 1 + (i % 4 ? 1 : 0), y + h, look.flowers[i % look.flowers.length]!);
  }
}

function door(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  box(ctx, x, y, w, h, c);
  px(ctx, x, y, tint(c, 0.15), w, 1);
  px(ctx, x + w - 2, y + Math.floor(h / 2), '#f6d55c');
  px(ctx, x - 1, y + h + 1, '#a39e93', w + 2, 1); // a step
}

function wallRect(ctx: Ctx, x: number, y: number, w: number, h: number, look: TownLook, idx: number): void {
  const wall = look.walls[idx % look.walls.length]!;
  box(ctx, x, y, w, h, wall);
  px(ctx, x, y + h - 2, look.wallShade, w, 2);
  if (look.stone)
    for (let j = 1; j < h - 2; j += 3)
      for (let i = (j % 2) * 2; i < w; i += 5) px(ctx, x + i, y + j, tint(wall, -0.12), 3, 1);
}

export type Kind = 'workshop' | 'school' | 'nursery' | 'lookout' | 'pantry' | 'garden' | 'chest';

/** draw a building at (x, y) top-left of its 2×2 lot, in one of 5 looks (tier 0..4) */
export function townBuilding(ctx: Ctx, kind: Kind, x: number, y: number, tier: number, look: TownLook): void {
  const cx = x + 16;
  switch (kind) {
    case 'workshop': {
      shadow(ctx, cx + 1, y + 30, 15, 3);
      wallRect(ctx, x + 3, y + 13, 26, 16, look, 0);
      // timber beams
      px(ctx, x + 3, y + 13, look.trim, 26, 1);
      px(ctx, x + 3, y + 20, look.trim, 26, 1);
      for (const bx of [3, 15, 28]) px(ctx, x + bx, y + 13, look.trim, 1, 16);
      roof(ctx, cx, y + 2, 30, 11, look.roofs[0]!, look.thatch);
      // big barn doors with a brace
      box(ctx, x + 9, y + 20, 12, 9, '#8a5a33');
      for (let k = 0; k < 9; k++) px(ctx, x + 9 + Math.round((k * 11) / 8), y + 20 + k, '#6a4022');
      px(ctx, x + 15, y + 20, '#5a3a24', 1, 9);
      windowBox(ctx, x + 4, y + 15, 4, 3, look);
      windowBox(ctx, x + 23, y + 15, 4, 3, look);
      // a hanging sign: a hammer
      px(ctx, x + 11, y + 14, '#5a3a24', 1, 1);
      px(ctx, x + 19, y + 14, '#5a3a24', 1, 1);
      box(ctx, x + 10, y + 15, 10, 4, '#e8c48f');
      px(ctx, x + 13, y + 16, '#5a5a5a', 4, 1);
      px(ctx, x + 14, y + 17, '#7a5236', 1, 1);
      // chimney
      box(ctx, x + 22, y + 1, 3, 6, '#9a8a80');
      if (tier >= 1) {
        // a tool rack and a log
        box(ctx, x - 1, y + 22, 3, 7, '#a6744a');
        px(ctx, x, y + 23, '#8f8f8f', 1, 3);
        ellipse(ctx, x + 2, y + 29, 2, 1.2, '#a6744a');
      }
      if (tier >= 2) for (let i = 0; i < 4; i++) px(ctx, x + 22 + i, y + 28, look.flowers[i % look.flowers.length]!);
      if (tier >= 3) {
        px(ctx, x + 30, y + 3, '#5a3a24', 1, 10);
        box(ctx, x + 31, y + 3, 4, 3, '#f2b56b');
      }
      if (tier >= 4) {
        px(ctx, cx, y - 2, '#5a3a24', 1, 4);
        px(ctx, cx - 2, y - 2, '#f6d55c', 5, 1);
      }
      break;
    }
    case 'school': {
      shadow(ctx, cx, y + 30, 14, 3);
      wallRect(ctx, x + 4, y + 14, 24, 15, look, 1);
      roof(ctx, cx, y + 5, 28, 9, look.roofs[1 % look.roofs.length]!, look.thatch);
      // bell tower
      box(ctx, cx - 3, y - 1, 6, 6, look.walls[1 % look.walls.length]!);
      roof(ctx, cx, y - 5, 8, 4, look.roofs[1 % look.roofs.length]!, look.thatch);
      px(ctx, cx - 1, y + 1, '#f6c445', 2, 2);
      door(ctx, cx - 3, y + 21, 6, 8, '#5f8fc0');
      windowBox(ctx, x + 6, y + 16, 4, 3, look, true);
      windowBox(ctx, x + 22, y + 16, 4, 3, look, true);
      if (tier >= 1) windowBox(ctx, cx - 2, y + 9, 4, 2, look);
      // a little chalkboard by the door
      box(ctx, x + 21, y + 23, 5, 4, '#2f4a3a');
      px(ctx, x + 22, y + 24, '#ffffff', 2, 1);
      if (tier >= 2) {
        px(ctx, x + 2, y + 29, '#7aa05a', 4, 1);
        px(ctx, x + 27, y + 29, '#7aa05a', 4, 1);
      }
      if (tier >= 3) {
        px(ctx, x + 29, y + 4, '#5a3a24', 1, 10);
        box(ctx, x + 30, y + 4, 4, 3, '#8fcfa8');
      }
      if (tier >= 4) {
        ellipse(ctx, x + 1, y + 24, 2.5, 2.5, '#5f8fc0');
        px(ctx, x, y + 23, '#7aa05a', 2, 1);
      }
      break;
    }
    case 'nursery': {
      shadow(ctx, cx, y + 30, 14, 3);
      ellipse(ctx, cx, y + 21, 13, 9.5, INK);
      ellipse(ctx, cx, y + 21, 12, 8.5, look.walls[2 % look.walls.length] === look.wall ? '#f6dce6' : look.walls[2 % look.walls.length]!);
      ellipse(ctx, cx, y + 13, 12, 6.5, INK);
      ellipse(ctx, cx, y + 13, 11, 5.5, look.roofs[2 % look.roofs.length]!);
      ellipse(ctx, cx - 3, y + 11, 4, 2, tint(look.roofs[2 % look.roofs.length]!, 0.18));
      // round door and round windows
      ellipse(ctx, cx, y + 25, 3.5, 4, INK);
      ellipse(ctx, cx, y + 25, 2.5, 3, '#a6744a');
      px(ctx, cx + 1, y + 25, '#f6d55c');
      for (const wx of [-8, 8]) {
        ellipse(ctx, cx + wx, y + 20, 2.5, 2.5, INK);
        ellipse(ctx, cx + wx, y + 20, 1.6, 1.6, look.lit ? '#ffd87a' : '#cfe8f5');
      }
      // a heart sign
      px(ctx, cx - 2, y + 15, '#f07a8a', 2, 1);
      px(ctx, cx + 1, y + 15, '#f07a8a', 2, 1);
      px(ctx, cx - 2, y + 16, '#f07a8a', 5, 1);
      px(ctx, cx - 1, y + 17, '#f07a8a', 3, 1);
      px(ctx, cx, y + 18, '#f07a8a');
      if (tier >= 1) px(ctx, cx - 1, y + 6, '#f6d55c', 3, 2);
      if (tier >= 2) for (let i = 0; i < 6; i++) px(ctx, x + 4 + i * 5, y + 29, look.flowers[i % look.flowers.length]!);
      if (tier >= 3) {
        px(ctx, x + 28, y + 8, '#5a3a24', 1, 10);
        box(ctx, x + 29, y + 8, 4, 3, '#f59ac0');
      }
      if (tier >= 4) {
        ellipse(ctx, x + 2, y + 27, 3, 3, look.tree);
        ellipse(ctx, x + 30, y + 27, 3, 3, look.tree);
      }
      break;
    }
    case 'lookout': {
      shadow(ctx, cx, y + 30, 12, 3);
      box(ctx, cx - 3, y + 10, 6, 20, '#7a5236');
      px(ctx, cx - 2, y + 10, '#8a6246', 1, 20);
      px(ctx, cx + 1, y + 14, '#5a3a24', 1, 3);
      ellipse(ctx, cx, y + 7, 13, 10, INK);
      ellipse(ctx, cx, y + 7, 12, 9, look.treeDark);
      ellipse(ctx, cx - 1, y + 5, 10, 7, look.tree);
      ellipse(ctx, cx - 4, y + 2, 4, 3, tint(look.tree, 0.18));
      // platform with a rail
      box(ctx, x + 6, y + 14, 20, 2, '#a6744a');
      for (let i = 0; i < 20; i += 4) px(ctx, x + 6 + i, y + 11, '#a6744a', 1, 3);
      px(ctx, x + 6, y + 11, '#a6744a', 20, 1);
      // ladder
      for (let k = 0; k < 4; k++) px(ctx, x + 22, y + 17 + k * 3, '#c48d5c', 4, 1);
      px(ctx, x + 22, y + 16, '#8a6246', 1, 13);
      px(ctx, x + 25, y + 16, '#8a6246', 1, 13);
      if (tier >= 1) px(ctx, x + 9, y + 12, '#e05a4a', 2, 2); // a lantern
      if (tier >= 2) {
        px(ctx, x + 20, y - 4, '#5a3a24', 1, 6);
        box(ctx, x + 21, y - 4, 4, 3, '#f2b56b');
      }
      if (tier >= 3) {
        px(ctx, x + 12, y + 9, '#8f8f8f', 4, 1); // a telescope
        px(ctx, x + 15, y + 8, '#8f8f8f', 2, 1);
      }
      if (tier >= 4) {
        px(ctx, x + 4, y + 1, '#f6e7a0');
        px(ctx, x + 27, y, '#f6e7a0');
      }
      break;
    }
    case 'pantry': {
      shadow(ctx, cx + 1, y + 30, 15, 3);
      // stone footing
      box(ctx, x + 2, y + 25, 28, 4, '#8f897d');
      for (let i = 0; i < 28; i += 4) px(ctx, x + 2 + i + ((i / 4) % 2), y + 26, '#a9a39a', 3, 2);
      // dark plank walls: always darker than any lane
      box(ctx, x + 3, y + 12, 26, 13, '#7a4e32');
      for (let j = 0; j < 13; j += 3) px(ctx, x + 3, y + 12 + j, '#64402a', 26, 1);
      roof(ctx, cx, y + 2, 30, 10, look.roofs[3 % look.roofs.length]!, look.thatch);
      // a striped awning over the door
      for (let i = 0; i < 16; i++) px(ctx, x + 8 + i, y + 15, i % 4 < 2 ? '#3f8a5a' : '#f3ead8', 1, 3);
      px(ctx, x + 7, y + 18, INK, 18, 1);
      door(ctx, x + 12, y + 19, 8, 6, '#3f6a4a');
      // a basket of produce over the awning
      box(ctx, x + 12, y + 11, 8, 3, '#c58a4a');
      px(ctx, x + 13, y + 10, '#e85a5a', 2, 1);
      px(ctx, x + 16, y + 10, '#f2c24a', 2, 1);
      px(ctx, x + 18, y + 10, '#8bd17c', 1, 1);
      windowBox(ctx, x + 5, y + 19, 4, 3, look);
      windowBox(ctx, x + 23, y + 19, 4, 3, look);
      // barrels and a crate outside
      ellipse(ctx, x + 1, y + 27, 2.5, 3.5, INK);
      ellipse(ctx, x + 1, y + 27, 1.8, 2.8, '#a6744a');
      px(ctx, x - 1, y + 26, '#5a5a5a', 5, 1);
      box(ctx, x + 28, y + 25, 4, 4, '#c48d5c');
      px(ctx, x + 28, y + 27, '#8a5a33', 4, 1);
      if (tier >= 2) {
        ellipse(ctx, x + 31, y + 22, 2, 2.5, INK);
        ellipse(ctx, x + 31, y + 22, 1.3, 1.8, '#a6744a');
      }
      if (tier >= 3) px(ctx, x + 2, y + 23, '#f09a3e', 2, 2); // a pumpkin
      break;
    }
    case 'chest': {
      // the Charm Chest: a big banded chest under a striped canopy, with charms hanging on a line
      shadow(ctx, cx + 1, y + 30, 14, 3);
      px(ctx, x + 3, y + 8, INK, 3, 22);
      px(ctx, x + 4, y + 8, '#8a5a33', 1, 21);
      px(ctx, x + 26, y + 8, INK, 3, 22);
      px(ctx, x + 27, y + 8, '#8a5a33', 1, 21);
      px(ctx, x + 1, y + 4, INK, 30, 7);
      for (let i = 0; i < 28; i++) px(ctx, x + 2 + i, y + 5, i % 6 < 3 ? '#b49ae6' : '#f3ead8', 1, 5);
      for (let i = 0; i < 28; i += 4) px(ctx, x + 3 + i, y + 11, i % 8 < 4 ? '#b49ae6' : '#f3ead8', 2, 1);
      // a line of charms
      px(ctx, x + 6, y + 13, '#d9cbb4', 20, 1);
      const metals = ['#c98a5a', '#d9dde6', '#f2c24a', '#a8e0ff'];
      for (let k = 0; k < 4; k++) {
        const hx = x + 8 + k * 5;
        px(ctx, hx, y + 14, INK, 3, 3);
        px(ctx, hx + 1, y + 15, metals[k]!, 1, 1);
      }
      // the chest
      box(ctx, x + 7, y + 20, 18, 9, '#a6744a');
      box(ctx, x + 6, y + 16, 20, 5, '#8a5a33');
      px(ctx, x + 6, y + 18, '#7a4e2e', 20, 1);
      for (const bx of [9, 21]) {
        px(ctx, x + bx, y + 16, '#e2b54a', 2, 13);
        px(ctx, x + bx, y + 16, '#f6d55c', 1, 13);
      }
      px(ctx, x + 14, y + 20, INK, 4, 4);
      px(ctx, x + 15, y + 21, '#f6d55c', 2, 2);
      if (tier >= 1) px(ctx, x + 12, y + 15, '#a8e0ff', 1, 1);
      if (tier >= 2) px(ctx, x + 19, y + 15, '#f59ac0', 1, 1);
      if (tier >= 3) {
        // a few charms spilling out by the chest
        px(ctx, x + 26, y + 27, '#f2c24a', 2, 2);
        px(ctx, x + 4, y + 28, '#d9dde6', 2, 1);
      }
      break;
    }
    case 'garden': {
      shadow(ctx, cx, y + 30, 15, 2);
      box(ctx, x + 1, y + 6, 30, 24, '#5b4636');
      for (let i = 0; i < 3; i++) {
        px(ctx, x + 3 + i * 10, y + 8, '#6e5442', 8, 20);
        for (let j = 0; j < 20; j += 3) px(ctx, x + 3 + i * 10, y + 8 + j, '#62493a', 8, 1);
      }
      // picket fence
      for (let i = 0; i < 32; i += 3) {
        px(ctx, x + i, y + 3, '#f3ead8', 2, 4);
        px(ctx, x + i, y + 3, '#d9cbb4', 2, 1);
      }
      px(ctx, x, y + 5, '#d9cbb4', 32, 1);
      // a watering can
      box(ctx, x + 27, y + 26, 3, 3, '#8fa8c0');
      px(ctx, x + 30, y + 26, '#8fa8c0', 2, 1);
      break;
    }
  }
}

/** one lane tile in the chosen pattern; edges get little stones */
export function laneTile(ctx: Ctx, x: number, y: number, tx: number, ty: number, look: TownLook, isLane: (x: number, y: number) => boolean): void {
  const P = look.path;
  const D = look.pathDark;
  switch (look.pattern) {
    case 'cobble':
      px(ctx, x, y, D, T, T);
      for (let j = 0; j < T; j += 4)
        for (let i = (j / 4) % 2 ? -2 : 0; i < T; i += 4) {
          px(ctx, x + i + 1, y + j + 1, noise(x + i, y + j, 2) < 0.3 ? tint(P, -0.08) : P, 3, 3);
          px(ctx, x + i + 1, y + j + 1, tint(P, 0.15));
        }
      break;
    case 'brick':
      px(ctx, x, y, look.edge, T, T);
      for (let j = 0; j < T; j += 4)
        for (let i = (j / 4) % 2 ? -3 : 0; i < T; i += 6) px(ctx, x + i + 1, y + j + 1, noise(x + i, y + j, 5) < 0.3 ? tint(P, -0.1) : P, 5, 3);
      break;
    case 'stones':
      px(ctx, x, y, look.grass, T, T);
      ellipse(ctx, x + 5, y + 5, 3.5, 2.5, D);
      ellipse(ctx, x + 5, y + 4.5, 3, 2, P);
      ellipse(ctx, x + 11, y + 11, 3.5, 2.5, D);
      ellipse(ctx, x + 11, y + 10.5, 3, 2, P);
      break;
    case 'boards':
      px(ctx, x, y, D, T, T);
      for (let j = 0; j < T; j += 4) {
        px(ctx, x, y + j, P, T, 3);
        px(ctx, x + ((tx * 5 + j) % 12) + 2, y + j, D, 1, 3);
        px(ctx, x + 1, y + j + 1, tint(D, -0.2));
        px(ctx, x + T - 2, y + j + 1, tint(D, -0.2));
      }
      break;
    case 'mosaic':
      px(ctx, x, y, P, T, T);
      for (let j = 0; j < T; j += 2)
        for (let i = 0; i < T; i += 2) {
          const n = noise(x + i, y + j, 9);
          if (n < 0.25) px(ctx, x + i, y + j, D);
          else if (n < 0.4) px(ctx, x + i, y + j, look.edge);
        }
      break;
    default:
      px(ctx, x, y, P, T, T);
      for (let k = 0; k < 7; k++) px(ctx, x + Math.floor(noise(tx, ty, k) * 15), y + Math.floor(noise(tx, ty, k + 9) * 15), D);
      for (let k = 0; k < 3; k++) px(ctx, x + Math.floor(noise(tx, ty, k + 30) * 14), y + Math.floor(noise(tx, ty, k + 40) * 14), tint(P, 0.15), 2, 1);
  }
  if (look.pattern === 'stones') return;
  // edging stones where the lane meets grass
  const e = look.edge;
  if (!isLane(tx, ty - 1)) for (let i = 0; i < T; i += 3) px(ctx, x + i, y, e, 2, 1);
  if (!isLane(tx, ty + 1)) for (let i = 1; i < T; i += 3) px(ctx, x + i, y + T - 1, tint(e, -0.2), 2, 1);
  if (!isLane(tx - 1, ty)) for (let j = 0; j < T; j += 3) px(ctx, x, y + j, e, 1, 2);
  if (!isLane(tx + 1, ty)) for (let j = 1; j < T; j += 3) px(ctx, x + T - 1, y + j, tint(e, -0.2), 1, 2);
}

export function lampPost(ctx: Ctx, x: number, y: number, lit: boolean): void {
  px(ctx, x, y - 12, INK, 1, 13);
  px(ctx, x - 1, y, INK, 3, 1);
  box(ctx, x - 1, y - 15, 3, 3, lit ? '#ffe08a' : '#cfe8f5');
  px(ctx, x - 2, y - 16, INK, 5, 1);
}

export function fountain(ctx: Ctx, cx: number, cy: number, look: TownLook): void {
  shadow(ctx, cx, cy + 5, 11, 3);
  ellipse(ctx, cx, cy + 2, 11, 5.5, INK);
  ellipse(ctx, cx, cy + 2, 10, 4.5, '#a9a39a');
  ellipse(ctx, cx, cy + 1.5, 8.5, 3.5, look.snowy ? '#e6f2f8' : '#5b9fc2');
  box(ctx, cx - 1, cy - 6, 3, 6, '#a9a39a');
  ellipse(ctx, cx, cy - 6, 3, 1.4, '#a9a39a');
}

export function bunting(ctx: Ctx, x0: number, x1: number, y: number, colors: string[]): void {
  for (let x = x0; x <= x1; x++) px(ctx, x, y + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 3), '#5a3a24');
  let k = 0;
  for (let x = x0 + 2; x < x1 - 2; x += 5) {
    const sag = Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 3);
    const c = colors[k++ % colors.length]!;
    px(ctx, x, y + sag + 1, c, 3, 1);
    px(ctx, x, y + sag + 2, c, 2, 1);
    px(ctx, x, y + sag + 3, c, 1, 1);
  }
}

export function signpost(ctx: Ctx, x: number, y: number): void {
  px(ctx, x, y - 10, '#7a5236', 1, 10);
  box(ctx, x - 5, y - 11, 9, 3, '#c48d5c');
  px(ctx, x - 3, y - 10, '#5a3a24', 5, 1);
  px(ctx, x + 4, y - 11, '#c48d5c', 1, 3);
  px(ctx, x + 5, y - 10, '#c48d5c');
}

export function townTree(ctx: Ctx, x: number, y: number, look: TownLook, seed: number): void {
  const n = noise(x, y, seed);
  shadow(ctx, x + 8, y + 15, 6, 2);
  px(ctx, x + 7, y + 9, '#7a5236', 3, 7);
  const r = 6 + Math.floor(n * 2);
  ellipse(ctx, x + 8, y + 5, r + 1, r, INK);
  ellipse(ctx, x + 8, y + 5, r, r - 1, look.treeDark);
  ellipse(ctx, x + 7, y + 3, r - 1, r - 2, look.tree);
  ellipse(ctx, x + 5, y + 1, 2, 2, tint(look.tree, 0.2));
  if (look.snowy) px(ctx, x + 3, y - r + 4, '#ffffff', 10, 2);
}
