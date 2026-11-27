// The village scene: buildings that grow fancier with use, decorations placed anywhere, critters wandering, napping
// and playing, Big Ones lounging by their homes. Drawn at 192×256 and scaled by a whole number like the field.
import { B } from '../data/balance';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { DECOR_BY_ID } from '../data/decor';
import type { Profile } from '../core/profile';
import { makeCanvas, noise } from './pixel';
import { critterCanvas, type Pose } from './sprites/critters';
import { bigOneCanvas } from './sprites/predators';
import { decor, gardenPlants, type BuildingKind } from './sprites/world';
import { bunting, fountain, lampPost, laneTile, signpost, townBuilding, townLook, townTree, type Kind, type TownLook } from './sprites/town';

const T = B.tile;
const W = B.cols * T;
const H = B.rows * T;

export interface Lot {
  kind: BuildingKind;
  x: number;
  y: number;
  label: string;
}

export const LOTS: Lot[] = [
  { kind: 'workshop', x: 1, y: 2, label: 'Workshop' },
  { kind: 'school', x: 5, y: 1, label: 'Schoolhouse' },
  { kind: 'nursery', x: 9, y: 2, label: 'Nursery' },
  { kind: 'lookout', x: 1, y: 7, label: 'Lookout Tree' },
  { kind: 'pantry', x: 9, y: 7, label: 'Pantry' },
  { kind: 'garden', x: 5, y: 12, label: 'Garden' },
  { kind: 'chest', x: 9, y: 12, label: 'Charm Chest' },
];

/**
 * Buildings go up one at a time, one after each finished run, so the village is easy to take in (owner's request,
 * 2026-11-27). Players with more runs than this see them all. Their lots stay reserved meanwhile.
 */
export const BUILT_AFTER: Record<string, number> = { workshop: 1, school: 2, chest: 3, nursery: 4, pantry: 5, garden: 6, lookout: 7 };

export function isBuilt(p: Profile, kind: string): boolean {
  return p.totals.runs >= (BUILT_AFTER[kind] ?? 0);
}

/** tiles that are path (the village lane) */
const LANE: string[] = [
  '.....##.....',
  '.....##.....',
  '.....##.....',
  '.....##.....',
  '....####....',
  '...######...',
  '..########..',
  '..##....##..',
  '..##....##..',
  '..##....##..',
  '..########..',
  '...######...',
  '.....##.....',
  '.....##.....',
  '.....##.....',
  '............',
];

export function isLane(x: number, y: number): boolean {
  return LANE[y]?.[x] === '#';
}

/** the plaza fountain (fixed, in the middle of the village green) */
export const FOUNTAIN = { x: 5, y: 8, w: 2, h: 1 };
export function isFountain(x: number, y: number): boolean {
  return x >= FOUNTAIN.x && x < FOUNTAIN.x + FOUNTAIN.w && y >= FOUNTAIN.y && y < FOUNTAIN.y + FOUNTAIN.h;
}
const LAMPS: [number, number][] = [
  [4, 4.95],
  [8, 4.95],
  [2, 10.9],
  [10, 10.9],
  [5, 14.9],
];

export function lotAt(x: number, y: number): Lot | null {
  for (const l of LOTS) if (x >= l.x && x < l.x + 2 && y >= l.y && y < l.y + 2) return l;
  return null;
}

/** can a decoration of size w×h sit with its top-left at (x, y)? */
export function canPlace(p: Profile, x: number, y: number, w: number, h: number, ignore?: number): boolean {
  if (x < 0 || y < 1 || x + w > B.cols || y + h > B.rows - 1) return false;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (lotAt(x + i, y + j)) return false;
      if (isLane(x + i, y + j)) return false;
      if (isFountain(x + i, y + j)) return false;
    }
  for (const d of p.decor.placed) {
    if (d.uid === ignore) continue;
    const def = DECOR_BY_ID[d.id];
    if (!def) continue;
    if (x < d.x + def.w && x + w > d.x && y < d.y + def.h && y + h > d.y) return false;
  }
  return true;
}

export function freeLot(p: Profile, w: number, h: number): { x: number; y: number } | null {
  for (let y = 1; y < B.rows - 1; y++) for (let x = 0; x < B.cols; x++) if (canPlace(p, x, y, w, h)) return { x, y };
  return null;
}

interface Walker {
  id: string;
  sp: string;
  coloring?: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  wait: number;
  nap: number;
  hop: number;
  hearts: number;
}

export function tierOf(p: Profile, kind: BuildingKind): number {
  const steps = (v: number, s: number[]): number => s.filter((x) => v >= x).length;
  switch (kind) {
    case 'workshop':
      return steps(Object.values(p.workshop).reduce((a, b) => a + b, 0), [10, 40, 100, 200]);
    case 'school':
      return steps(Object.values(p.research.done).reduce((a, b) => a + b, 0), [3, 8, 15, 25]);
    case 'nursery':
      return steps(Object.values(p.critters).filter((c) => c.adopted).length, [6, 12, 20, 35]);
    case 'lookout':
      return steps(Object.values(p.levels).filter((l) => l.cleared[0]).length, [2, 5, 10, 16]);
    case 'pantry':
      return steps(p.workshop['w-pantry'] ?? 0, [5, 15, 30, 50]);
    case 'chest':
      return steps(p.charms.chest.length, [10, 50, 200, 500]);
    default:
      return 0;
  }
}

export class VillageRenderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  buf: HTMLCanvasElement;
  bctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  /** the whole screen in art pixels, and where the 192×256 town map sits in it */
  private full = { w: W, h: H, mx: 0, my: 0 };
  private fullBuf: HTMLCanvasElement;
  private fctx: CanvasRenderingContext2D;
  /** the scene around the map: forest above, grass below, trees at the sides (drawn once) */
  private around: HTMLCanvasElement | null = null;
  walkers: Walker[] = [];
  time = 0;
  highlight: { x: number; y: number; w: number; h: number; ok: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.buf = makeCanvas(W, H);
    this.bctx = this.buf.getContext('2d')!;
    this.fullBuf = makeCanvas(W, H);
    this.fctx = this.fullBuf.getContext('2d')!;
  }

  /**
   * The town map fits the box (full width on a phone), and the picture carries on to the edges of the screen: trees
   * behind the top buttons, grass behind the bottom ones (owner's request).
   */
  resize(box: { x: number; y: number; w: number; h: number }, dpr: number, screen: { w: number; h: number } = { w: box.x + box.w, h: box.y + box.h }): void {
    const fit = Math.min(box.w / W, box.h / H); // css px per art px
    const mx = Math.max(0, Math.round((box.x + (box.w - W * fit) / 2) / fit));
    const my = Math.max(0, Math.round(box.y / fit));
    const fw = Math.max(W + mx, Math.ceil(screen.w / fit));
    const fh = Math.max(H + my, Math.ceil(screen.h / fit));
    this.full = { w: fw, h: fh, mx, my };
    const s = Math.max(1, Math.ceil(fit * dpr - 0.001));
    if (this.canvas.width !== fw * s || this.canvas.height !== fh * s) {
      this.canvas.width = fw * s;
      this.canvas.height = fh * s;
    }
    if (this.fullBuf.width !== fw || this.fullBuf.height !== fh) {
      this.fullBuf = makeCanvas(fw, fh);
      this.fctx = this.fullBuf.getContext('2d')!;
    }
    this.canvas.style.width = `${fw * fit}px`;
    this.canvas.style.height = `${fh * fit}px`;
    this.canvas.style.left = '0px';
    this.canvas.style.top = '0px';
    this.around = null;
  }

  /** css px per art px, from the canvas as it really is on screen */
  private css(): { r: DOMRect; f: number } {
    const r = this.canvas.getBoundingClientRect();
    return { r, f: r.width / this.full.w || 1 };
  }

  toTile(cx: number, cy: number): { x: number; y: number } {
    const { r, f } = this.css();
    return { x: ((cx - r.left) / f - this.full.mx) / T, y: ((cy - r.top) / f - this.full.my) / T };
  }

  toClient(tx: number, ty: number): { x: number; y: number } {
    const { r, f } = this.css();
    return { x: r.left + (this.full.mx + tx * T) * f, y: r.top + (this.full.my + ty * T) * f };
  }

  /** the scene beyond the town map, in the town's own look; drawn in map coordinates so it joins up seamlessly */
  private aroundMap(): HTMLCanvasElement {
    const { w: fw, h: fh, mx, my } = this.full;
    if (this.around && this.around.width === fw && this.around.height === fh) return this.around;
    const look = this.look;
    const cv = makeCanvas(fw, fh);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = look.grass;
    ctx.fillRect(0, 0, fw, fh);
    ctx.translate(mx, my);
    const px = (x: number, y: number, c: string, w = 1, h = 1): void => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const inMap = (x: number, y: number): boolean => x >= 0 && x < W && y >= 0 && y < H;
    // the same tufts and flowers as the map's own ground, carried on outwards
    for (let y = -my; y < fh - my; y++)
      for (let x = -mx; x < fw - mx; x++) {
        if (inMap(x, y)) continue;
        const n = noise(x, y, 5);
        if (n < 0.06) px(x, y, look.grass2);
        else if (n > 0.965) px(x, y, look.grassDark);
      }
    const c0x = Math.floor(-mx / T) - 1;
    const c0y = Math.floor(-my / T) - 1;
    for (let cy = c0y; cy * T < fh - my; cy++)
      for (let cx = c0x; cx * T < fw - mx; cx++) {
        if (cx >= 0 && cx < B.cols && cy >= 0 && cy < B.rows) continue;
        const n = noise(cx, cy, 31);
        if (n >= 0.35) continue;
        const fx = cx * T + 2 + Math.floor(noise(cx, cy, 32) * 12);
        const fy = cy * T + 3 + Math.floor(noise(cx, cy, 33) * 11);
        if (n < 0.15) {
          px(fx, fy, look.grassDark);
          px(fx + 2, fy, look.grassDark);
          px(fx + 1, fy - 1, look.grassDark);
        } else {
          px(fx, fy + 1, look.grassDark);
          px(fx, fy, look.flowers[Math.floor(n * 40) % look.flowers.length]!);
        }
      }
    // the lane leads up out of the village into the forest
    const laneUp = (x: number, y: number): boolean => (y < 0 ? isLane(x, 0) : isLane(x, y));
    for (let cy = -1; cy * T > -my - T; cy--) for (let cx = 0; cx < B.cols; cx++) if (isLane(cx, 0)) laneTile(ctx, cx * T, cy * T, cx, cy, look, laneUp);
    // the forest: rows of trees above the map (the lowest row is the map's own top row, so the join is seamless),
    // and trees down the sides on a wide screen
    const trees: [number, number, number][] = [];
    for (let k = 12; k >= 1; k--) {
      const y = -9 - k * 10;
      if (y < -my - 18) continue;
      const off = k % 2 ? 8 : 0;
      for (let x = Math.floor((-mx - T) / T) * T + off; x < fw - mx + T; x += T) {
        const col = Math.floor((x + 8) / T);
        if (col >= 0 && col < B.cols && isLane(col, 0)) continue;
        trees.push([x, y, Math.abs(x) * 3 + k]);
      }
    }
    for (let x = 0; x < B.cols; x++) if (!isLane(x, 0)) trees.push([x * T, -9, x * 3]);
    for (let x = 0; x < B.cols; x += 2) if (!isLane(x, 0) && !isLane(x + 1, 0)) trees.push([x * T + 8, -2, x * 7 + 1]);
    for (let x = Math.floor(-mx / T) * T; x < fw - mx; x += T) {
      if (x > -T && x < W) continue;
      for (let y = 6; y < H - 20; y += 18) if (noise(x, y, 41) < 0.32) trees.push([x + Math.floor(noise(x, y, 42) * 6) - 3, y, x + y]);
    }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, seed] of trees) townTree(ctx, x, y, look, seed);
    this.around = cv;
    return cv;
  }

  /** the critters who live here */
  /** species pairs that are friends, for walking together */
  friendPairs = new Set<string>();

  syncWalkers(p: Profile): void {
    this.friendPairs = new Set(Object.entries(p.friends).filter(([, v]) => v >= 100).map(([k]) => k));
    const want: { id: string; sp: string; coloring?: string }[] = [];
    for (const [id, c] of Object.entries(p.critters)) if (c.adopted) want.push({ id, sp: c.sp, coloring: c.coloring });
    want.sort((a, b) => (p.team.includes(b.sp) ? 1 : 0) - (p.team.includes(a.sp) ? 1 : 0));
    const keep = want.slice(0, 18);
    this.walkers = this.walkers.filter((w) => keep.some((k) => k.id === w.id));
    for (const k of keep) {
      if (this.walkers.some((w) => w.id === k.id)) continue;
      const x = 3 + noise(k.id.length, k.id.charCodeAt(0), 1) * 6;
      const y = 5 + noise(k.id.charCodeAt(1), k.id.length, 2) * 5;
      this.walkers.push({ ...k, x, y, tx: x, ty: y, wait: noise(x, y, 3) * 3, nap: 0, hop: 0, hearts: 0 });
    }
  }

  look: TownLook = townLook({});

  private background(p: Profile): HTMLCanvasElement {
    if (this.bg && this.bgKey !== '') return this.bg;
    const key = 'drawn';
    this.bgKey = key;
    const look = (this.look = townLook(p.town?.sel ?? {}));
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d')!;
    const px = (x: number, y: number, c: string, w = 1, h = 1): void => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    // the ground, with tufts and tiny flowers
    for (let y = 0; y < B.rows; y++)
      for (let x = 0; x < B.cols; x++) {
        px(x * T, y * T, look.grass, T, T);
        for (let j = 0; j < T; j++)
          for (let i = 0; i < T; i++) {
            const n = noise(x * T + i, y * T + j, 5);
            if (n < 0.06) px(x * T + i, y * T + j, look.grass2);
            else if (n > 0.965) px(x * T + i, y * T + j, look.grassDark);
          }
        const n = noise(x, y, 31);
        if (n < 0.35) {
          const fx = x * T + 2 + Math.floor(noise(x, y, 32) * 12);
          const fy = y * T + 3 + Math.floor(noise(x, y, 33) * 11);
          if (n < 0.15) {
            px(fx, fy, look.grassDark);
            px(fx + 2, fy, look.grassDark);
            px(fx + 1, fy - 1, look.grassDark);
          } else {
            px(fx, fy + 1, look.grassDark);
            px(fx, fy, look.flowers[Math.floor(n * 40) % look.flowers.length]!);
          }
        }
      }
    for (let y = 0; y < B.rows; y++) for (let x = 0; x < B.cols; x++) if (isLane(x, y)) laneTile(ctx, x * T, y * T, x, y, look, isLane);
    // flowers along the lane
    for (let y = 1; y < B.rows - 1; y++)
      for (let x = 0; x < B.cols; x++) {
        if (isLane(x, y) || lotAt(x, y) || isFountain(x, y)) continue;
        const near = isLane(x + 1, y) || isLane(x - 1, y) || isLane(x, y + 1) || isLane(x, y - 1);
        if (!near || noise(x, y, 77) > 0.55) continue;
        for (let k = 0; k < 3; k++) {
          const fx = x * T + 2 + Math.floor(noise(x, y, k + 80) * 12);
          const fy = y * T + 3 + Math.floor(noise(x, y, k + 90) * 11);
          px(fx, fy + 1, look.grassDark, 1, 2);
          px(fx, fy, look.flowers[(x + y + k) % look.flowers.length]!);
        }
      }
    // the forest edge at the top: two rows of trees
    for (let x = 0; x < B.cols; x++) if (!isLane(x, 0)) townTree(ctx, x * T, -9, look, x * 3);
    for (let x = 0; x < B.cols; x += 2) if (!isLane(x, 0) && !isLane(x + 1, 0)) townTree(ctx, x * T + 8, -2, look, x * 7 + 1);
    signpost(ctx, 7 * T + 4, 2 * T - 1);
    // the village fence at the bottom
    for (let x = 0; x < W; x += 5) {
      px(x, H - 11, '#f3ead8', 2, 9);
      px(x, H - 11, '#d9cbb4', 2, 1);
    }
    px(0, H - 7, '#d9cbb4', W, 1);
    // the plaza fountain and the bunting over the lane
    fountain(ctx, (FOUNTAIN.x + 1) * T, FOUNTAIN.y * T + 8, look);
    bunting(ctx, 3 * T + 4, 9 * T - 4, 4 * T + 2, ['#f07a8a', '#8fd3c8', '#f6d55c', '#b49ae6']);
    for (const l of LOTS) {
      if (!isBuilt(p, l.kind)) {
        // a plot waiting for its building: four little stakes and a string
        const x0 = l.x * T + 4;
        const y0 = l.y * T + 10;
        px(x0, y0, '#d9cbb4', 22, 1);
        px(x0, y0 + 18, '#d9cbb4', 22, 1);
        px(x0, y0, '#d9cbb4', 1, 18);
        px(x0 + 21, y0, '#d9cbb4', 1, 19);
        for (const [sx, sy] of [[0, 0], [21, 0], [0, 18], [21, 18]] as const) px(x0 + sx - 1, y0 + sy - 3, '#8a5a33', 2, 5);
        continue;
      }
      townBuilding(ctx, l.kind as Kind, l.x * T, l.y * T, tierOf(p, l.kind), look);
      if (l.kind === 'garden') gardenPlants(ctx, l.x * T, l.y * T, p.garden.plots);
    }
    const placed = [...p.decor.placed].sort((a, b) => a.y - b.y);
    for (const d of placed) {
      const def = DECOR_BY_ID[d.id];
      if (def) decor(ctx, def.art, d.x * T, d.y * T, def.w, def.h, def.colors);
    }
    for (const [lx, ly] of LAMPS) lampPost(ctx, lx * T, ly * T, look.lit);
    this.bg = cv;
    return cv;
  }

  private parts: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; k: string }[] = [];

  /** fountain sparkle, chimney smoke, what's in the air, and the time of day */
  private overlays(ctx: CanvasRenderingContext2D, dt: number, reduce: boolean, p: Profile): void {
    const look = this.look;
    const t = this.time;
    const pm = p.settings.particles;
    if (!reduce) {
      const fx = (FOUNTAIN.x + 1) * T;
      const fy = FOUNTAIN.y * T + 2;
      ctx.fillStyle = look.snowy ? '#ffffff' : '#cfe8f5';
      const k = Math.floor(t * 6) % 4;
      ctx.fillRect(fx - 1 + (k % 2), fy - 2 + Math.floor(k / 2), 1, 2);
      ctx.fillRect(fx - 4 + k, fy + 9, 2, 1);
      if (Math.random() < dt * 2 * pm) this.parts.push({ x: LOTS[0]!.x * T + 23.5, y: LOTS[0]!.y * T, vx: 2, vy: -7, life: 0, max: 2.2, c: '#d8d2c6', k: 'smoke' });
      if (look.extra && Math.random() < dt * (look.extra === 'butterflies' ? 0.6 : look.extra === 'fireflies' ? 1.5 : 3) * pm) {
        const c = look.extraColors[Math.floor(Math.random() * look.extraColors.length)]!;
        if (look.extra === 'butterflies' || look.extra === 'fireflies') this.parts.push({ x: Math.random() * W, y: 40 + Math.random() * (H - 70), vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 4, life: 0, max: 6, c, k: look.extra });
        else this.parts.push({ x: Math.random() * W * 1.2 - 20, y: -4, vx: look.extra === 'snow' ? 2 : 6, vy: look.extra === 'snow' ? 6 : 9, life: 0, max: 40, c, k: look.extra });
      }
    }
    for (const q of this.parts) {
      q.life += dt;
      q.x += q.vx * dt + (q.k === 'petals' || q.k === 'leaves' ? Math.sin(t * 2 + q.y * 0.1) * 0.3 : 0);
      q.y += q.vy * dt;
      if (q.k === 'butterflies' || q.k === 'fireflies') {
        q.vx += (Math.random() - 0.5) * 20 * dt;
        q.vy += (Math.random() - 0.5) * 20 * dt;
      }
    }
    this.parts = this.parts.filter((q) => q.life < q.max && q.y < H + 4 && q.x > -10 && q.x < W + 10);
    if (look.timeAlpha > 0) {
      ctx.globalAlpha = look.timeAlpha;
      ctx.fillStyle = look.timeColor;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (look.lit) {
      ctx.globalCompositeOperation = 'lighter';
      for (const [lx, ly] of LAMPS)
        for (let r = 3; r >= 1; r--) {
          ctx.globalAlpha = 0.07;
          ctx.fillStyle = '#ffcf7a';
          ctx.beginPath();
          ctx.arc(lx * T, ly * T - 14, r * 8, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (look.timeAlpha > 0.3) {
        ctx.fillStyle = '#fff6d0';
        for (let i = 0; i < 14; i++) if ((t * 0.5 + i * 0.37) % 1 < 0.8) ctx.fillRect(Math.floor(noise(i, 1, 3) * W), Math.floor(noise(i, 2, 3) * 18), 1, 1);
      }
    }
    for (const q of this.parts) {
      const a = Math.min(1, q.life * 2, (q.max - q.life) * 2);
      ctx.globalAlpha = q.k === 'smoke' ? 0.45 * (1 - q.life / q.max) : q.k === 'fireflies' ? 0.5 + 0.5 * Math.sin(t * 6 + q.x) : a;
      ctx.fillStyle = q.c;
      const x = Math.round(q.x);
      const y = Math.round(q.y);
      if (q.k === 'smoke') ctx.fillRect(x, y, 2 + Math.floor(q.life), 2);
      else if (q.k === 'butterflies') {
        const flap = Math.floor(t * 8 + q.x) % 2;
        ctx.fillRect(x - 1, y, 1, flap ? 2 : 1);
        ctx.fillRect(x + 1, y, 1, flap ? 2 : 1);
        ctx.fillStyle = '#3a2a20';
        ctx.fillRect(x, y, 1, 2);
      } else if (q.k === 'leaves' || q.k === 'petals') ctx.fillRect(x, y, 2, 1);
      else ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  invalidate(): void {
    this.bgKey = '';
    this.around = null;
  }

  render(dt: number, p: Profile, reduce: boolean): void {
    this.time += dt;
    const t = this.time;
    const ctx = this.bctx;
    ctx.drawImage(this.background(p), 0, 0);
    // walkers
    const naps = p.decor.placed.filter((d) => DECOR_BY_ID[d.id]?.nap);
    const ents: { y: number; draw: () => void }[] = [];
    for (const w of this.walkers) {
      w.hop = Math.max(0, w.hop - dt);
      w.hearts = Math.max(0, w.hearts - dt);
      if (w.nap > 0) w.nap -= dt;
      else if (w.wait > 0) w.wait -= dt;
      else {
        const dx = w.tx - w.x;
        const dy = w.ty - w.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.05) {
          // pick somewhere new: a nap spot now and then, or a wander
          const r = noise(Math.floor(t * 10), w.id.length, w.id.charCodeAt(0));
          const pal = r > 0.6 ? this.walkers.find((o) => o !== w && this.friendPairs.has(w.sp < o.sp ? `${w.sp}|${o.sp}` : `${o.sp}|${w.sp}`)) : undefined;
          if (pal) {
            // friends wander off together and share a moment
            w.tx = Math.min(11, Math.max(1, pal.x + (w.x < pal.x ? -0.7 : 0.7)));
            w.ty = pal.y;
            w.hearts = 1.5;
          } else if (naps.length && r < 0.25) {
            const n = naps[Math.floor(r * 40) % naps.length]!;
            w.tx = n.x + 0.5;
            w.ty = n.y + 0.6;
            w.nap = 0;
          } else {
            w.tx = 1 + r * 10;
            w.ty = 4.5 + noise(r * 100, 3, 4) * 7.5;
          }
          w.wait = 1 + r * 4;
          if (naps.some((n) => Math.abs(n.x + 0.5 - w.x) < 0.3 && Math.abs(n.y + 0.6 - w.y) < 0.3)) w.nap = 6 + r * 6;
        } else {
          const sp = 0.9 * dt;
          w.x += (dx / d) * Math.min(sp, d);
          w.y += (dy / d) * Math.min(sp, d);
        }
      }
      ents.push({
        y: w.y,
        draw: () => {
          const moving = w.wait <= 0 && w.nap <= 0;
          const pose: Pose = w.nap > 0 ? 'nap' : w.hearts > 0 ? 'happy' : moving ? (Math.floor(t * 4 + w.x) % 2 ? 'walk0' : 'walk1') : (t * 0.4 + w.x) % 1 < 0.05 ? 'blink' : 'idle0';
          const img = critterCanvas(w.sp, pose, w.coloring, false, w.tx < w.x);
          const hop = w.hop > 0 && !reduce ? Math.round(Math.sin((w.hop / 0.5) * Math.PI) * 4) : 0;
          ctx.drawImage(img, Math.round(w.x * T - 8), Math.round(w.y * T - 15 - hop));
          if (w.nap > 0 && !reduce && (t * 0.8 + w.x) % 1 < 0.5) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(w.x * T + 5), Math.round(w.y * T - 18), 3, 1);
            ctx.fillRect(Math.round(w.x * T + 6), Math.round(w.y * T - 17), 1, 1);
            ctx.fillRect(Math.round(w.x * T + 5), Math.round(w.y * T - 16), 3, 1);
          }
          if (w.hearts > 0) {
            ctx.fillStyle = '#f59ac0';
            const hy = Math.round(w.y * T - 20 - (1 - w.hearts / 1.5) * 8);
            ctx.fillRect(Math.round(w.x * T - 1), hy, 1, 1);
            ctx.fillRect(Math.round(w.x * T + 1), hy, 1, 1);
            ctx.fillRect(Math.round(w.x * T - 1), hy + 1, 3, 1);
            ctx.fillRect(Math.round(w.x * T), hy + 2, 1, 1);
          }
        },
      });
    }
    // Big Ones lounge by their homes
    p.bigOnes.forEach((id, i) => {
      const b = BIG_ONE_BY_ID[id];
      if (!b) return;
      const home = p.decor.placed.find((d) => d.id === b.home.decor);
      const x = home ? home.x + (DECOR_BY_ID[b.home.decor]?.w ?? 1) + 0.6 : 2 + (i % 4) * 2.5;
      const y = home ? home.y + (DECOR_BY_ID[b.home.decor]?.h ?? 1) : 13.6;
      ents.push({
        y,
        draw: () => {
          const pose = (t * 0.15 + i * 0.3) % 1 < 0.5 ? 'sleepy' : 'sheepish';
          const img = bigOneCanvas(id, pose, i % 2 === 1, 1);
          ctx.drawImage(img, Math.round(Math.min(W - img.width, x * T - img.width / 2)), Math.round(y * T - img.height + 2));
        },
      });
    });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.draw();
    this.overlays(ctx, dt, reduce, p);
    if (this.highlight) {
      const hl = this.highlight;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 5);
      ctx.strokeStyle = hl.ok ? '#8fcfa8' : '#f0a0a8';
      ctx.strokeRect(hl.x * T + 0.5, hl.y * T + 0.5, hl.w * T - 1, hl.h * T - 1);
      ctx.globalAlpha = 1;
    }
    // the whole screen: the scene around the town, then the town itself
    const fc = this.fctx;
    fc.drawImage(this.aroundMap(), 0, 0);
    fc.drawImage(this.buf, this.full.mx, this.full.my);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.fullBuf, 0, 0, this.canvas.width, this.canvas.height);
  }

  walkerAt(tx: number, ty: number): Walker | null {
    let best: Walker | null = null;
    let bd = 0.9;
    for (const w of this.walkers) {
      const d = Math.hypot(w.x - tx, w.y - 0.5 - ty);
      if (d < bd) {
        bd = d;
        best = w;
      }
    }
    return best;
  }
}
