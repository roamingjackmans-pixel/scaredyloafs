// Terrain, scenery, village buildings and decorations, drawn in code per region palette. The level background is
// drawn once into a 192×256 canvas; animated bits (water, lanterns, bamboo gates, tall grass in front) are overlays.
import { B } from '../../data/balance';
import type { LevelDef, RegionPalette } from '../../data/types';
import type { MapInfo } from '../../core/map';
import { PATH_CHARS } from '../../core/map';
import { makeCanvas, noise, tint } from '../pixel';

type Ctx = CanvasRenderingContext2D;
const T = B.tile;

function px(ctx: Ctx, x: number, y: number, c: string, w = 1, h = 1): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function circle(ctx: Ctx, cx: number, cy: number, r: number, c: string): void {
  ctx.fillStyle = c;
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    if (half > 0 || r < 1) ctx.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 || 1, 1);
  }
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

export function grassTile(ctx: Ctx, x: number, y: number, pal: RegionPalette, seed: number, snowy: boolean): void {
  px(ctx, x, y, pal.grass, T, T);
  for (let j = 0; j < T; j++)
    for (let i = 0; i < T; i++) {
      const n = noise(x + i, y + j, seed);
      if (n < 0.06) px(ctx, x + i, y + j, pal.grass2);
      else if (n > 0.965) px(ctx, x + i, y + j, pal.grassDark);
    }
  const n = noise(x, y, seed + 7);
  if (!snowy && n < 0.18) {
    // a clover or a tiny flower
    const fx = x + 3 + Math.floor(noise(x, y, 3) * 9);
    const fy = y + 3 + Math.floor(noise(x, y, 5) * 9);
    if (n < 0.08) {
      px(ctx, fx, fy, pal.grassDark);
      px(ctx, fx + 1, fy, pal.grassDark);
      px(ctx, fx, fy + 1, pal.grassDark);
    } else {
      px(ctx, fx, fy, n < 0.13 ? '#fff6e6' : pal.accent);
      px(ctx, fx, fy + 1, pal.grassDark);
    }
  } else if (snowy && n < 0.12) {
    px(ctx, x + 4 + Math.floor(n * 50) % 8, y + 6, '#ffffff', 2, 1);
  }
}

function pathTile(ctx: Ctx, x: number, y: number, pal: RegionPalette, map: MapInfo, tx: number, ty: number, seed: number): void {
  const ch = map.chars[ty]![tx]!;
  if (ch === '=') {
    // a little wooden bridge over water
    px(ctx, x, y, pal.water, T, T);
    for (let i = 0; i < T; i += 3) {
      px(ctx, x + i, y + 1, '#a6744a', 3, T - 2);
      px(ctx, x + i, y + 1, '#c48d5c', 1, T - 2);
    }
    px(ctx, x, y + 1, '#7a5236', T, 1);
    px(ctx, x, y + T - 2, '#7a5236', T, 1);
    return;
  }
  const base = ch === 'i' ? '#cfe6f2' : pal.path;
  px(ctx, x, y, base, T, T);
  for (let j = 0; j < T; j++)
    for (let i = 0; i < T; i++) {
      const n = noise(x + i, y + j, seed + 11);
      if (n < 0.05) px(ctx, x + i, y + j, ch === 'i' ? '#ffffff' : pal.pathDark);
      else if (n > 0.97) px(ctx, x + i, y + j, tint(base, 0.12));
    }
  if (ch === 'i') {
    for (let k = 0; k < 3; k++) {
      const sx = x + 2 + Math.floor(noise(x, y, k + 20) * 10);
      const sy = y + 2 + Math.floor(noise(x, y, k + 30) * 10);
      px(ctx, sx, sy, '#ffffff', 3, 1);
      px(ctx, sx + 1, sy + 1, '#ffffff', 2, 1);
    }
  }
  if (ch === 'p') {
    ellipse(ctx, x + 8, y + 9, 5, 3, pal.water);
    px(ctx, x + 5, y + 8, pal.waterLight, 2, 1);
  }
  // soft edges where the path meets grass
  const isP = (dx: number, dy: number): boolean => {
    const c = map.chars[ty + dy]?.[tx + dx];
    return c === undefined ? true : PATH_CHARS.has(c) || c === '=' || c === 'H' || c === 'P';
  };
  const edge = tint(base, -0.12);
  if (!isP(0, -1)) for (let i = 0; i < T; i++) px(ctx, x + i, y, noise(x + i, y, 9) < 0.5 ? pal.grass : edge);
  if (!isP(0, 1)) for (let i = 0; i < T; i++) px(ctx, x + i, y + T - 1, noise(x + i, y, 8) < 0.5 ? pal.grass : edge);
  if (!isP(-1, 0)) for (let j = 0; j < T; j++) px(ctx, x, y + j, noise(x, y + j, 7) < 0.5 ? pal.grass : edge);
  if (!isP(1, 0)) for (let j = 0; j < T; j++) px(ctx, x + T - 1, y + j, noise(x, y + j, 6) < 0.5 ? pal.grass : edge);
}

function waterTile(ctx: Ctx, x: number, y: number, pal: RegionPalette): void {
  px(ctx, x, y, pal.water, T, T);
  px(ctx, x + 2, y + 4, pal.waterLight, 4, 1);
  px(ctx, x + 9, y + 10, pal.waterLight, 4, 1);
}

export function tree(ctx: Ctx, x: number, y: number, pal: RegionPalette, region: string, seed: number): void {
  const n = noise(x, y, seed);
  if (region === 'pinewood') {
    // a snowy pine
    px(ctx, x + 7, y + 11, pal.trunk, 2, 5);
    for (let k = 0; k < 3; k++) {
      const w = 12 - k * 3;
      const yy = y + 10 - k * 4;
      for (let j = 0; j < 5; j++) {
        const ww = Math.max(1, Math.round((w * (j + 1)) / 5));
        px(ctx, x + 8 - ww / 2, yy - 4 + j, j === 4 ? pal.treeDark : pal.tree, ww, 1);
      }
      px(ctx, x + 8 - Math.round(w / 5) / 2 - 1, yy - 4, '#ffffff', Math.round(w / 5) + 2, 1);
    }
    px(ctx, x + 7, y - 4, '#ffffff', 2, 1);
    return;
  }
  if (region === 'bamboo') {
    bamboo(ctx, x, y, pal, seed);
    return;
  }
  px(ctx, x + 7, y + 10, pal.trunk, 3, 6);
  px(ctx, x + 7, y + 10, tint(pal.trunk, 0.15), 1, 6);
  const r = 6 + Math.floor(n * 2);
  circle(ctx, x + 8, y + 6, r + 1, tint(pal.treeDark, -0.25));
  circle(ctx, x + 8, y + 6, r, pal.tree);
  circle(ctx, x + 9, y + 8, r - 2, pal.treeDark);
  circle(ctx, x + 7, y + 5, r - 3, pal.tree);
  circle(ctx, x + 6, y + 3, 2, tint(pal.tree, 0.2));
  if (n < 0.3) {
    px(ctx, x + 4, y + 7, '#e05a4a');
    px(ctx, x + 11, y + 4, '#e05a4a');
  }
}

export function bamboo(ctx: Ctx, x: number, y: number, pal: RegionPalette, seed: number, tall = 1): void {
  for (let k = 0; k < 3; k++) {
    const sx = x + 2 + k * 5 + Math.floor(noise(x, y, seed + k) * 2);
    const top = y - 6 * tall - Math.floor(noise(x, y, seed + k + 9) * 5);
    px(ctx, sx, top, pal.trunk, 2, y + 16 - top);
    px(ctx, sx, top, tint(pal.trunk, 0.25), 1, y + 16 - top);
    for (let yy = top + 3; yy < y + 16; yy += 5) px(ctx, sx - 1, yy, tint(pal.trunk, -0.3), 4, 1);
    px(ctx, sx + 2, top + 2, pal.tree, 3, 1);
    px(ctx, sx - 3, top + 5, pal.tree, 3, 1);
  }
}

function bush(ctx: Ctx, x: number, y: number, pal: RegionPalette, region: string): void {
  if (region === 'pinewood') {
    ellipse(ctx, x + 8, y + 11, 6, 4, '#ffffff');
    ellipse(ctx, x + 9, y + 12, 5, 3, '#e8eff4');
    return;
  }
  ellipse(ctx, x + 8, y + 11, 6, 4, tint(pal.treeDark, -0.2));
  ellipse(ctx, x + 8, y + 10, 5.5, 3.5, pal.tree);
  ellipse(ctx, x + 7, y + 9, 3, 2, tint(pal.tree, 0.15));
  px(ctx, x + 5, y + 10, pal.accent);
  px(ctx, x + 11, y + 9, '#fff6e6');
}

function rock(ctx: Ctx, x: number, y: number, pal: RegionPalette): void {
  ellipse(ctx, x + 8, y + 11, 5, 3.5, tint(pal.rock, -0.35));
  ellipse(ctx, x + 8, y + 10, 4.5, 3, pal.rock);
  px(ctx, x + 6, y + 8, tint(pal.rock, 0.25), 3, 1);
}

function flowers(ctx: Ctx, x: number, y: number, pal: RegionPalette, seed: number): void {
  const cols = ['#f07a8a', '#f6d55c', '#ffffff', '#b49ae6', pal.accent];
  for (let k = 0; k < 6; k++) {
    const fx = x + 2 + Math.floor(noise(x, y, seed + k) * 12);
    const fy = y + 3 + Math.floor(noise(x, y, seed + k + 17) * 11);
    px(ctx, fx, fy + 1, pal.grassDark);
    px(ctx, fx, fy, cols[k % cols.length]!);
  }
}

function tallGrass(ctx: Ctx, x: number, y: number, pal: RegionPalette, seed: number, front = false): void {
  for (let k = 0; k < 9; k++) {
    const gx = x + Math.floor(noise(x, y, seed + k) * 15);
    const hgt = 5 + Math.floor(noise(x, y, seed + k + 40) * 6);
    const c = k % 2 ? tint(pal.grassDark, -0.1) : pal.grassDark;
    for (let j = 0; j < hgt; j++) px(ctx, gx + (j > hgt - 3 ? (k % 2 ? 1 : -1) : 0), y + 15 - j - (front ? 0 : 0), c);
  }
}

function snowDrift(ctx: Ctx, x: number, y: number): void {
  ellipse(ctx, x + 8, y + 11, 7, 3.5, '#c9d6e0');
  ellipse(ctx, x + 8, y + 10, 6.5, 3, '#ffffff');
}

function iceScenery(ctx: Ctx, x: number, y: number): void {
  px(ctx, x, y, '#bfdcec', T, T);
  for (let k = 0; k < 2; k++) {
    const sx = x + 2 + Math.floor(noise(x, y, k + 3) * 10);
    const sy = y + 2 + Math.floor(noise(x, y, k + 13) * 10);
    px(ctx, sx, sy, '#ffffff', 3, 1);
  }
}

export function lantern(ctx: Ctx, x: number, y: number, lit: boolean): void {
  px(ctx, x + 7, y + 6, '#5a3a24', 2, 10);
  px(ctx, x + 5, y + 5, '#5a3a24', 6, 1);
  ellipse(ctx, x + 8, y + 3, 3, 3.5, lit ? '#ffd27a' : '#d9503f');
  px(ctx, x + 6, y + 1, lit ? '#fff3c4' : '#f07a6a', 2, 1);
  px(ctx, x + 5, y + 3, lit ? '#f2a65a' : '#a83a2f', 6, 1);
}

export function hive(ctx: Ctx, x: number, y: number): void {
  px(ctx, x + 10, y + 7, '#5a3a24', 1, 8);
  ellipse(ctx, x + 11, y + 5, 3, 3.5, '#f2c24a');
  px(ctx, x + 8, y + 4, '#a6744a', 7, 1);
  px(ctx, x + 8, y + 6, '#a6744a', 7, 1);
  px(ctx, x + 10, y + 6, '#3a2412', 2, 1);
}

function spotPad(ctx: Ctx, x: number, y: number, pal: RegionPalette, kind: string, snowy: boolean): void {
  if (kind === 'w') {
    waterTile(ctx, x, y, pal);
    ellipse(ctx, x + 8, y + 10, 6, 4, '#4f8a4a');
    ellipse(ctx, x + 8, y + 9, 5.5, 3.5, '#6fb065');
    px(ctx, x + 8, y + 7, '#4f8a4a', 1, 3);
    return;
  }
  if (kind === 'k') {
    ellipse(ctx, x + 8, y + 11, 7.5, 4.5, tint(pal.grass, -0.2));
    ellipse(ctx, x + 8, y + 10, 7, 4, tint(pal.grass, 0.08));
    ellipse(ctx, x + 8, y + 9, 5, 2.5, tint(pal.grass, 0.15));
    return;
  }
  ellipse(ctx, x + 8, y + 11, 6.5, 3.5, tint(pal.grass, -0.16));
  ellipse(ctx, x + 8, y + 10.5, 6, 3, snowy ? '#f4f8fb' : tint(pal.grass, 0.1));
  if (kind === 'h') hive(ctx, x - 6, y - 2);
}

export function cottage(ctx: Ctx, x: number, y: number, roof: string, seed: number, w = 16): void {
  px(ctx, x + 1, y + 6, '#efd9b4', w - 2, 10);
  px(ctx, x + 1, y + 6, '#d9bf96', 1, 10);
  for (let j = 0; j < 7; j++) px(ctx, x + 7 - j - (w - 16) / 2, y + j, roof, 2 + j * 2 + (w - 16), 1);
  px(ctx, x, y + 6, tint(roof, -0.25), w, 1);
  px(ctx, x + 3, y + 9, '#8cc7e0', 3, 3);
  px(ctx, x + 3, y + 9, '#ffe9a0', 1, 1);
  px(ctx, x + w - 7, y + 10, '#8a5a33', 4, 6);
  px(ctx, x + w - 6, y + 13, '#f2c24a', 1, 1);
  if (noise(x, y, seed) < 0.5) px(ctx, x + w - 5, y + 1, '#8a8a8a', 2, 3);
}

export function pantry(ctx: Ctx, x: number, y: number, roof: string): void {
  // dark planks on a stone footing, a striped awning and a basket of produce: never the colour of a path
  px(ctx, x, y + 4, '#3a2a20', 16, 12);
  px(ctx, x + 1, y + 5, '#7a4e32', 14, 8);
  for (let j = 0; j < 8; j += 2) px(ctx, x + 1, y + 5 + j, '#64402a', 14, 1);
  px(ctx, x + 1, y + 13, '#8f897d', 14, 2);
  px(ctx, x + 2, y + 13, '#a9a39a', 3, 1);
  px(ctx, x + 8, y + 14, '#a9a39a', 3, 1);
  for (let j = 0; j < 5; j++) px(ctx, x + 8 - j - 1, y + j - 1, roof, 2 + j * 2, 1);
  px(ctx, x - 1, y + 4, tint(roof, -0.35), 18, 1);
  for (let i = 0; i < 12; i++) px(ctx, x + 2 + i, y + 7, i % 4 < 2 ? '#3f8a5a' : '#f3ead8', 1, 2);
  px(ctx, x + 6, y + 9, '#3f6a4a', 4, 4);
  px(ctx, x + 5, y + 1, '#e85a5a', 2, 2);
  px(ctx, x + 8, y + 1, '#f2c24a', 2, 2);
  px(ctx, x + 10, y + 2, '#8bd17c', 1, 1);
}

/** the whole level background, drawn once */
export function levelBackground(level: LevelDef, map: MapInfo, pal: RegionPalette, region: string): HTMLCanvasElement {
  const cv = makeCanvas(B.cols * T, B.rows * T);
  const ctx = cv.getContext('2d')!;
  const snowy = region === 'pinewood';
  const seed = level.id.length * 31 + level.id.charCodeAt(1);
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.chars[ty]![tx]!;
      const x = tx * T;
      const y = ty * T;
      if (ch === '~') waterTile(ctx, x, y, pal);
      else if (ch === 'I') iceScenery(ctx, x, y);
      else grassTile(ctx, x, y, pal, seed, snowy);
    }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) if (PATH_CHARS.has(map.chars[ty]![tx]!)) pathTile(ctx, tx * T, ty * T, pal, map, tx, ty, seed);
  const roofs = ['#d9634f', '#5f8fc0', '#7aa05a', '#c98fd0', '#e0a040'];
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.chars[ty]![tx]!;
      const x = tx * T;
      const y = ty * T;
      switch (ch) {
        case 'o':
        case 'w':
        case 'h':
        case 'k':
          spotPad(ctx, x, y, pal, ch, snowy);
          break;
        case 'T':
          tree(ctx, x, y, pal, region, seed + tx * 13 + ty);
          break;
        case 't':
          bush(ctx, x, y, pal, region);
          break;
        case 'r':
          rock(ctx, x, y, pal);
          break;
        case 'f':
          flowers(ctx, x, y, pal, seed + tx + ty * 12);
          break;
        case 'g':
          tallGrass(ctx, x, y, pal, seed + tx + ty * 12);
          break;
        case 'b':
          bamboo(ctx, x, y, pal, seed + tx + ty * 12, 0.6);
          break;
        case '*':
          snowDrift(ctx, x, y);
          break;
        case 'L':
          lantern(ctx, x, y, !!level.light.lanterns);
          break;
        case 'H':
          cottage(ctx, x, y, roofs[(tx + ty) % roofs.length]!, seed + tx);
          break;
        case 'P':
          pantry(ctx, x, y, '#b0563f');
          break;
        case 'm':
          ellipse(ctx, x + 8, y + 9, 4, 2.5, '#e05a4a');
          px(ctx, x + 7, y + 10, '#f3ead8', 2, 4);
          break;
        case 'u':
          ellipse(ctx, x + 8, y + 9, 5, 3, pal.water);
          px(ctx, x + 6, y + 8, pal.waterLight, 2, 1);
          break;
        case 'V':
          // the village gate
          px(ctx, x + 1, y + 2, '#8a5a33', 2, 14);
          px(ctx, x + 13, y + 2, '#8a5a33', 2, 14);
          px(ctx, x, y + 1, '#a6744a', 16, 2);
          px(ctx, x + 4, y + 3, '#f6d55c', 8, 2);
          break;
      }
    }
  return cv;
}

/** tall grass drawn in front of predators (so hidden ones really are in the grass) */
export function grassFront(map: MapInfo, pal: RegionPalette, seed: number): HTMLCanvasElement {
  const cv = makeCanvas(B.cols * T, B.rows * T);
  const ctx = cv.getContext('2d')!;
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) if (map.chars[ty]![tx] === 'G') tallGrass(ctx, tx * T, ty * T + 2, pal, seed + tx * 5 + ty, true);
  return cv;
}

// ---------------------------------------------------------------------------------------------- village buildings

export type BuildingKind = 'workshop' | 'school' | 'nursery' | 'lookout' | 'pantry' | 'garden' | 'journal' | 'chest';

/** draws a building at (x, y) = top-left, size 32×32, in one of 5 looks (tier 0..4) */
export function building(ctx: Ctx, kind: BuildingKind, x: number, y: number, tier: number): void {
  const flag = (fx: number, fy: number, c: string): void => {
    px(ctx, fx, fy, '#5a3a24', 1, 7);
    px(ctx, fx + 1, fy, c, 4, 3);
  };
  switch (kind) {
    case 'workshop': {
      px(ctx, x + 3, y + 12, '#c48d5c', 26, 18);
      px(ctx, x + 3, y + 12, '#a6744a', 26, 2);
      for (let j = 0; j < 9; j++) px(ctx, x + 16 - j * 1.6 - 1, y + 3 + j, '#8a4a3a', 2 + j * 3.2, 1);
      px(ctx, x + 1, y + 12, '#6a3a2a', 30, 1);
      px(ctx, x + 12, y + 20, '#5a3a24', 8, 10);
      px(ctx, x + 6, y + 16, '#8cc7e0', 4, 4);
      px(ctx, x + 22, y + 16, '#8cc7e0', 4, 4);
      // a sign with a hammer
      px(ctx, x + 11, y + 14, '#efd9b4', 10, 4);
      px(ctx, x + 14, y + 15, '#5a5a5a', 4, 1);
      px(ctx, x + 15, y + 15, '#5a3a24', 1, 2);
      if (tier >= 1) px(ctx, x + 23, y + 1, '#8a8a8a', 3, 6);
      if (tier >= 2) for (let i = 0; i < 4; i++) px(ctx, x + 4 + i * 7, y + 29, ['#f07a8a', '#f6d55c', '#ffffff', '#b49ae6'][i]!, 2, 1);
      if (tier >= 3) flag(x + 27, y + 2, '#f2b56b');
      if (tier >= 4) {
        px(ctx, x + 1, y + 24, '#a6744a', 4, 6);
        px(ctx, x + 27, y + 24, '#a6744a', 4, 6);
        px(ctx, x + 2, y + 22, '#f6d55c', 2, 2);
      }
      break;
    }
    case 'school': {
      px(ctx, x + 4, y + 13, '#e8d2b0', 24, 17);
      for (let j = 0; j < 9; j++) px(ctx, x + 16 - j * 1.5 - 1, y + 4 + j, '#4f7fa8', 2 + j * 3, 1);
      px(ctx, x + 2, y + 13, '#2f5f88', 28, 1);
      px(ctx, x + 14, y + 1, '#e8d2b0', 4, 4);
      px(ctx, x + 15, y + 2, '#f6c445', 2, 2);
      px(ctx, x + 13, y + 21, '#5a3a24', 6, 9);
      for (let i = 0; i < 2 + Math.min(2, tier); i++) px(ctx, x + 6 + i * 6, y + 16, '#8cc7e0', 3, 3);
      if (tier >= 2) px(ctx, x + 4, y + 29, '#7aa05a', 24, 1);
      if (tier >= 3) flag(x + 25, y + 4, '#8fcfa8');
      if (tier >= 4) {
        px(ctx, x + 29, y + 18, '#5a3a24', 1, 12);
        circle(ctx, x + 29, y + 16, 3, '#6fb065');
      }
      break;
    }
    case 'nursery': {
      ellipse(ctx, x + 16, y + 22, 13, 9, '#c48d5c');
      ellipse(ctx, x + 16, y + 20, 12, 8, '#f2d0e0');
      ellipse(ctx, x + 16, y + 13, 11, 6, '#e8a0b8');
      px(ctx, x + 13, y + 22, '#8a5a33', 6, 8);
      px(ctx, x + 7, y + 19, '#fff3c4', 3, 3);
      px(ctx, x + 22, y + 19, '#fff3c4', 3, 3);
      if (tier >= 1) circle(ctx, x + 16, y + 9, 2, '#f07a8a');
      if (tier >= 2) for (let i = 0; i < 5; i++) px(ctx, x + 4 + i * 6, y + 30, '#f6d55c', 2, 1);
      if (tier >= 3) flag(x + 26, y + 6, '#f59ac0');
      if (tier >= 4) {
        ellipse(ctx, x + 4, y + 26, 3, 3, '#6fb065');
        ellipse(ctx, x + 28, y + 26, 3, 3, '#6fb065');
      }
      break;
    }
    case 'lookout': {
      px(ctx, x + 14, y + 10, '#7a5236', 5, 22);
      px(ctx, x + 14, y + 10, '#8a6246', 1, 22);
      circle(ctx, x + 16, y + 8, 11, '#356b3a');
      circle(ctx, x + 16, y + 7, 10, '#4f8a4a');
      circle(ctx, x + 13, y + 4, 4, '#6fa36a');
      px(ctx, x + 9, y + 14, '#a6744a', 14, 2);
      px(ctx, x + 10, y + 11, '#a6744a', 1, 3);
      px(ctx, x + 21, y + 11, '#a6744a', 1, 3);
      if (tier >= 1) for (let k = 0; k < 4; k++) px(ctx, x + 18, y + 16 + k * 4, '#c48d5c', 4, 1);
      if (tier >= 2) flag(x + 21, y - 4, '#f2b56b');
      if (tier >= 3) {
        px(ctx, x + 6, y + 5, '#f6e7a0');
        px(ctx, x + 25, y + 3, '#f6e7a0');
      }
      if (tier >= 4) px(ctx, x + 10, y + 9, '#f6c445', 2, 2);
      break;
    }
    case 'pantry': {
      px(ctx, x + 3, y + 12, '#d9b98a', 26, 18);
      for (let j = 0; j < 9; j++) px(ctx, x + 16 - j * 1.6 - 1, y + 3 + j, '#b0563f', 2 + j * 3.2, 1);
      px(ctx, x + 1, y + 12, '#803a2a', 30, 1);
      px(ctx, x + 11, y + 19, '#8a5a33', 10, 11);
      px(ctx, x + 6, y + 15, '#e85a5a', 3, 3);
      px(ctx, x + 23, y + 15, '#f2c24a', 3, 3);
      px(ctx, x + 12, y + 15, '#8bd17c', 3, 2);
      px(ctx, x + 17, y + 15, '#f59ac0', 3, 2);
      if (tier >= 2) {
        ellipse(ctx, x + 3, y + 28, 3, 2, '#c58a4a');
        ellipse(ctx, x + 29, y + 28, 3, 2, '#c58a4a');
      }
      break;
    }
    case 'garden': {
      px(ctx, x + 1, y + 6, '#5b4636', 30, 24);
      for (let i = 0; i < 3; i++) px(ctx, x + 3 + i * 10, y + 8, '#6e5442', 8, 20);
      px(ctx, x, y + 5, '#a6744a', 32, 1);
      px(ctx, x, y + 30, '#a6744a', 32, 1);
      for (let i = 0; i < 9; i++) px(ctx, x + i * 4, y + 4, '#a6744a', 1, 3);
      break;
    }
    case 'journal': {
      px(ctx, x + 6, y + 14, '#a8d0b8', 20, 14);
      px(ctx, x + 16, y + 14, '#1f3a2a', 1, 14);
      px(ctx, x + 8, y + 17, '#1f3a2a', 6, 1);
      px(ctx, x + 18, y + 17, '#1f3a2a', 6, 1);
      break;
    }
  }
}

export function gardenPlants(ctx: Ctx, x: number, y: number, plots: { stage: number; kind: number }[]): void {
  const cols = ['#f07a8a', '#f6d55c', '#b49ae6', '#ffffff', '#f09a3e', '#8fa8f0', '#d9503f'];
  plots.slice(0, 3).forEach((p, i) => {
    const px0 = x + 7 + i * 10;
    for (let k = 0; k < 2; k++) {
      const yy = y + 12 + k * 9;
      if (p.stage >= 1) px(ctx, px0 - 1 + k, yy + 4, '#6fb065', 1, 2);
      if (p.stage >= 2) px(ctx, px0 - 1 + k, yy + 1, '#6fb065', 1, 5);
      if (p.stage >= 3) {
        px(ctx, px0 - 2 + k, yy + 2, '#6fb065', 3, 1);
      }
      if (p.stage >= 4) {
        circle(ctx, px0 - 1 + k, yy, 1.5, cols[p.kind % cols.length]!);
        px(ctx, px0 - 1 + k, yy, '#f6d55c');
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------- decorations

export function decor(ctx: Ctx, art: string, x: number, y: number, w: number, h: number, colors: string[]): void {
  const [a = '#f07a8a', b = '#f6d55c', c = '#ffffff'] = colors;
  const W = w * T;
  const H = h * T;
  const cx = x + W / 2;
  const by = y + H - 2;
  switch (art) {
    case 'flowers':
      for (let k = 0; k < 5 * w * h; k++) {
        const fx = x + 2 + Math.floor(noise(x, y, k) * (W - 4));
        const fy = y + 4 + Math.floor(noise(x, y, k + 50) * (H - 6));
        px(ctx, fx, fy + 1, '#4f8a4a', 1, 2);
        px(ctx, fx - 1, fy, a);
        px(ctx, fx + 1, fy, a);
        px(ctx, fx, fy, b);
      }
      break;
    case 'bench':
      px(ctx, x + 3, by - 6, a, W - 6, 2);
      px(ctx, x + 3, by - 10, a, W - 6, 2);
      px(ctx, x + 4, by - 4, b, 2, 4);
      px(ctx, x + W - 6, by - 4, b, 2, 4);
      break;
    case 'lantern':
      lantern(ctx, x, y, true);
      break;
    case 'mushroom':
      ellipse(ctx, cx, by - 7, 6, 4, a);
      px(ctx, cx - 3, by - 9, b, 2, 2);
      px(ctx, cx + 2, by - 8, b, 2, 1);
      px(ctx, cx - 2, by - 4, '#f3ead8', 4, 5);
      break;
    case 'fence':
      for (let i = 0; i < 3; i++) {
        px(ctx, x + 2 + i * 5, by - 9, a, 2, 9);
        px(ctx, x + 2 + i * 5, by - 10, b, 2, 1);
      }
      px(ctx, x, by - 6, a, W, 1);
      break;
    case 'birdbath':
      px(ctx, cx - 1, by - 7, a, 3, 7);
      ellipse(ctx, cx, by - 9, 6, 2.5, a);
      ellipse(ctx, cx, by - 9.5, 4.5, 1.5, b);
      break;
    case 'haybale':
      ellipse(ctx, cx, by - 5, 7, 5, a);
      px(ctx, x + 2, by - 6, b, W - 4, 1);
      px(ctx, x + 2, by - 3, b, W - 4, 1);
      break;
    case 'pumpkin':
      ellipse(ctx, cx, by - 4, 6, 4.5, a);
      px(ctx, cx - 3, by - 8, tint(a, -0.2), 1, 7);
      px(ctx, cx + 2, by - 8, tint(a, -0.2), 1, 7);
      px(ctx, cx - 1, by - 10, b, 2, 3);
      break;
    case 'stones':
      for (let i = 0; i < 3; i++) ellipse(ctx, x + 4 + i * 4, by - 2 - (i % 2) * 4, 2.5, 1.6, i % 2 ? a : b);
      break;
    case 'bunting':
      px(ctx, x + 1, by - 14, '#7a5236', 1, 14);
      px(ctx, x + W - 2, by - 14, '#7a5236', 1, 14);
      for (let i = 0; i < W - 4; i += 4) {
        const col = colors[(i / 4) % colors.length]!;
        for (let j = 0; j < 3; j++) px(ctx, x + 2 + i + j / 2, by - 13 + j, col, 3 - j, 1);
      }
      break;
    case 'swing':
      px(ctx, x + 2, by - 15, a, 2, 15);
      px(ctx, x + W - 4, by - 15, a, 2, 15);
      px(ctx, x + 2, by - 15, a, W - 4, 2);
      px(ctx, cx - 3, by - 13, '#cfc4b0', 1, 8);
      px(ctx, cx + 3, by - 13, '#cfc4b0', 1, 8);
      px(ctx, cx - 4, by - 5, b, 9, 2);
      break;
    case 'kite':
      for (let j = 0; j < 8; j++) px(ctx, cx - (j < 4 ? j : 8 - j), y + 1 + j, j < 4 ? a : b, 1 + 2 * (j < 4 ? j : 8 - j), 1);
      px(ctx, cx, y + 9, '#ffffff', 1, 6);
      break;
    case 'well':
      ellipse(ctx, cx, by - 4, 6, 3, a);
      px(ctx, cx - 6, by - 7, a, 12, 4);
      px(ctx, cx - 6, by - 14, b, 1, 8);
      px(ctx, cx + 5, by - 14, b, 1, 8);
      px(ctx, cx - 7, by - 15, '#b0563f', 14, 2);
      break;
    case 'mailbox':
      px(ctx, cx, by - 7, b, 1, 7);
      px(ctx, cx - 3, by - 11, a, 7, 4);
      px(ctx, cx + 3, by - 13, '#f6d55c', 1, 3);
      break;
    case 'pinwheel':
      px(ctx, cx, by - 8, '#7a5236', 1, 8);
      px(ctx, cx - 3, by - 11, a, 3, 3);
      px(ctx, cx + 1, by - 11, b, 3, 3);
      px(ctx, cx - 1, by - 13, b, 2, 2);
      px(ctx, cx - 1, by - 9, a, 2, 2);
      break;
    case 'hammock':
      px(ctx, x + 1, by - 12, b, 2, 12);
      px(ctx, x + W - 3, by - 12, b, 2, 12);
      for (let i = 0; i < W - 6; i++) px(ctx, x + 3 + i, by - 9 + Math.round(Math.sin((i / (W - 6)) * Math.PI) * 3), a, 1, 2);
      break;
    case 'campfire':
      for (let i = 0; i < 3; i++) px(ctx, cx - 5 + i * 3, by - 2, b, 3, 2);
      ellipse(ctx, cx, by - 5, 3, 3.5, a);
      ellipse(ctx, cx, by - 4, 1.6, 2, '#f6e7a0');
      break;
    case 'gnome':
      px(ctx, cx - 2, by - 6, b, 5, 6);
      for (let j = 0; j < 5; j++) px(ctx, cx - 2 + j / 2, by - 11 + j, a, 5 - j, 1);
      px(ctx, cx - 1, by - 7, '#f3d8c0', 3, 2);
      px(ctx, cx - 1, by - 5, '#ffffff', 3, 2);
      break;
    case 'windmill':
      px(ctx, cx - 3, by - 12, a, 6, 12);
      for (let j = 0; j < 4; j++) px(ctx, cx - 3 + j, by - 14 - j, b, 6 - 2 * j, 1);
      px(ctx, cx - 7, by - 15, '#ffffff', 14, 1);
      px(ctx, cx, by - 22, '#ffffff', 1, 14);
      break;
    case 'pond':
      ellipse(ctx, cx, by - 5, W / 2 - 2, 5, tint(a, -0.2));
      ellipse(ctx, cx, by - 5.5, W / 2 - 3, 4, a);
      if (w > 1) ellipse(ctx, cx - 4, by - 6, 2.5, 1.5, b);
      break;
    case 'scarecrow':
      px(ctx, cx, by - 12, '#7a5236', 1, 12);
      px(ctx, cx - 5, by - 9, b, 11, 2);
      circle(ctx, cx, by - 13, 2.5, a);
      px(ctx, cx - 3, by - 16, '#a6744a', 7, 1);
      break;
    case 'sunflower':
      for (let i = 0; i < 2; i++) {
        const sx = x + 4 + i * 8;
        px(ctx, sx, by - 10, '#4f8a4a', 1, 10);
        circle(ctx, sx, by - 12, 3, a);
        circle(ctx, sx, by - 12, 1.4, b);
      }
      break;
    case 'beehive':
      hive(ctx, x - 3, y + 2);
      break;
    case 'stump':
      ellipse(ctx, cx, by - 4, 6, 4, b);
      ellipse(ctx, cx, by - 6, 6, 2.5, a);
      ellipse(ctx, cx, by - 6, 3, 1.2, tint(a, -0.15));
      break;
    case 'signpost':
      px(ctx, cx, by - 13, a, 1, 13);
      px(ctx, cx - 5, by - 13, b, 9, 3);
      px(ctx, cx - 2, by - 9, b, 8, 3);
      break;
    case 'statue':
      px(ctx, cx - 4, by - 3, b, 8, 3);
      ellipse(ctx, cx, by - 8, 4, 4, a);
      circle(ctx, cx - 2, by - 12, 1.5, a);
      circle(ctx, cx + 2, by - 12, 1.5, a);
      break;
    case 'fountain':
      ellipse(ctx, cx, by - 3, 6, 2.5, '#8f897d');
      ellipse(ctx, cx, by - 3.5, 5, 1.6, b);
      px(ctx, cx - 1, by - 12, a, 2, 9);
      px(ctx, cx + 1, by - 12, b, 3, 1);
      break;
    case 'snowman':
      circle(ctx, cx, by - 4, 4, a);
      circle(ctx, cx, by - 10, 3, a);
      px(ctx, cx + 1, by - 10, b, 3, 1);
      px(ctx, cx - 2, by - 11, '#2a2a2a');
      px(ctx, cx + 1, by - 11, '#2a2a2a');
      break;
    case 'umbrella':
      px(ctx, cx, by - 11, '#7a5236', 1, 11);
      for (let j = 0; j < 4; j++) px(ctx, cx - 1 - j * 1.8, by - 14 + j, j % 2 ? b : a, 3 + j * 3.6, 1);
      break;
    case 'teapot':
      ellipse(ctx, cx, by - 5, 6, 5, a);
      px(ctx, cx + 5, by - 8, a, 3, 2);
      px(ctx, cx - 1, by - 11, b, 3, 2);
      px(ctx, cx - 3, by - 6, b, 6, 1);
      break;
    case 'cushion':
      ellipse(ctx, cx, by - 3, 7, 3, a);
      px(ctx, cx - 5, by - 3, b, 10, 1);
      break;
    case 'blanket':
      for (let j = 0; j < 6; j++) for (let i = 0; i < W - 4; i += 3) px(ctx, x + 2 + i, by - 7 + j, ((i / 3 + j) % 2 ? a : b), 3, 1);
      break;
    case 'ribbon':
      px(ctx, cx, by - 12, b, 1, 12);
      px(ctx, cx - 3, by - 13, a, 7, 3);
      px(ctx, cx - 2, by - 10, a, 2, 4);
      px(ctx, cx + 1, by - 10, a, 2, 4);
      break;
    case 'brushstand':
      px(ctx, cx - 4, by - 2, a, 8, 2);
      px(ctx, cx - 1, by - 10, a, 2, 8);
      px(ctx, cx - 4, by - 12, b, 8, 2);
      break;
    case 'trophy':
      px(ctx, cx - 3, by - 2, b, 7, 2);
      px(ctx, cx - 1, by - 5, a, 3, 3);
      ellipse(ctx, cx, by - 9, 4, 4, a);
      px(ctx, cx - 5, by - 11, a, 1, 3);
      px(ctx, cx + 5, by - 11, a, 1, 3);
      break;
    case 'stall':
      px(ctx, x + 3, by - 12, '#c48d5c', W - 6, 12);
      for (let i = 0; i < W - 2; i += 4) px(ctx, x + 1 + i, by - H + 3, i % 8 ? a : '#ffffff', 4, 6);
      px(ctx, x + 1, by - H + 9, tint(a, -0.2), W - 2, 1);
      px(ctx, x + 5, by - 10, b, W - 10, 3);
      break;
    case 'burrow':
      ellipse(ctx, cx, by - 8, W / 2 - 1, 10, b);
      ellipse(ctx, cx, by - 9, W / 2 - 3, 8, tint(b, 0.12));
      ellipse(ctx, cx, by - 3, 6, 5, a);
      px(ctx, cx + 6, by - 14, '#8cc7e0', 3, 3);
      break;
    case 'pavilion':
      px(ctx, x + 3, by - 14, b, 2, 14);
      px(ctx, x + W - 5, by - 14, b, 2, 14);
      for (let j = 0; j < 6; j++) px(ctx, x + 1 + j, by - 20 + j, a, W - 2 - 2 * j, 1);
      px(ctx, x + 6, by - 4, '#f2e2c0', W - 12, 3);
      break;
    case 'gym':
      px(ctx, x + 3, by - 18, a, 2, 18);
      px(ctx, x + W - 5, by - 18, a, 2, 18);
      for (let j = 0; j < 4; j++) px(ctx, x + 3, by - 4 - j * 5, a, W - 6, 1);
      ellipse(ctx, cx, by - 20, 5, 2, b);
      break;
    case 'treehouse':
      px(ctx, cx - 2, by - 14, '#7a5236', 4, 14);
      circle(ctx, cx, by - 22, 10, b);
      px(ctx, cx - 7, by - 18, a, 14, 8);
      for (let j = 0; j < 4; j++) px(ctx, cx - 8 + j, by - 22 + j, '#b0563f', 16 - 2 * j, 1);
      break;
    case 'stage':
      px(ctx, x + 1, by - 6, b, W - 2, 6);
      px(ctx, x + 1, by - 22, a, W - 2, 3);
      px(ctx, x + 1, by - 22, a, 3, 16);
      px(ctx, x + W - 4, by - 22, a, 3, 16);
      circle(ctx, cx, by - 15, 2.5, '#f6e7a0');
      break;
    case 'pagoda':
      for (let k = 0; k < 3; k++) {
        px(ctx, cx - 7 + k * 2, by - 8 - k * 7, '#e8d2b0', 14 - k * 4, 6);
        px(ctx, cx - 10 + k * 2, by - 9 - k * 7, a, 20 - k * 4, 2);
      }
      px(ctx, cx, by - 30, b, 1, 4);
      break;
    case 'tower':
      px(ctx, cx - 4, by - 26, a, 8, 26);
      px(ctx, cx - 6, by - 28, b, 12, 3);
      px(ctx, cx - 2, by - 22, '#8cc7e0', 4, 4);
      break;
    case 'woodpile':
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4 - i; k++) circle(ctx, x + 6 + k * 6 + i * 3, by - 3 - i * 5, 2.6, k % 2 ? a : b);
      break;
    case 'snowfort':
      px(ctx, x + 2, by - 12, a, W - 4, 12);
      for (let i = 0; i < W - 4; i += 5) px(ctx, x + 2 + i, by - 15, a, 3, 3);
      ellipse(ctx, cx, by - 3, 4, 4, b);
      break;
    default:
      ellipse(ctx, cx, by - 5, 5, 5, a);
  }
  void c;
}
