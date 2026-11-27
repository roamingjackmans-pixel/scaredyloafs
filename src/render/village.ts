// The village scene: buildings that grow fancier with use, decorations placed anywhere, critters wandering, napping
// and playing, Big Ones lounging by their homes. Drawn at 192×256 and scaled by a whole number like the field.
import { B } from '../data/balance';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { DECOR_BY_ID } from '../data/decor';
import { REGION_BY_ID } from '../data/levels';
import type { Profile } from '../core/profile';
import { fitScale, makeCanvas, noise } from './pixel';
import { critterCanvas, type Pose } from './sprites/critters';
import { bigOneCanvas } from './sprites/predators';
import { building, decor, gardenPlants, grassTile, tree, type BuildingKind } from './sprites/world';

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
];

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
  walkers: Walker[] = [];
  time = 0;
  highlight: { x: number; y: number; w: number; h: number; ok: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.buf = makeCanvas(W, H);
    this.bctx = this.buf.getContext('2d')!;
  }

  resize(box: { x: number; y: number; w: number; h: number }, dpr: number): void {
    const { s, cssW, cssH } = fitScale(box, dpr, W, H);
    if (this.canvas.width !== W * s) {
      this.canvas.width = W * s;
      this.canvas.height = H * s;
    }
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.style.left = `${box.x + (box.w - cssW) / 2}px`;
    this.canvas.style.top = `${box.y}px`;
  }

  toTile(cx: number, cy: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * B.cols, y: ((cy - r.top) / r.height) * B.rows };
  }

  toClient(tx: number, ty: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (tx / B.cols) * r.width, y: r.top + (ty / B.rows) * r.height };
  }

  /** the critters who live here */
  syncWalkers(p: Profile): void {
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

  private background(p: Profile): HTMLCanvasElement {
    const key = JSON.stringify([p.decor.placed, LOTS.map((l) => tierOf(p, l.kind)), p.garden.plots.map((x) => x.stage), p.bigOnes.length]);
    if (this.bg && key === this.bgKey) return this.bg;
    this.bgKey = key;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d')!;
    const pal = REGION_BY_ID.meadow!.palette;
    for (let y = 0; y < B.rows; y++)
      for (let x = 0; x < B.cols; x++) {
        grassTile(ctx, x * T, y * T, pal, 5, false);
        if (isLane(x, y)) {
          ctx.fillStyle = pal.path;
          ctx.fillRect(x * T, y * T, T, T);
          for (let k = 0; k < 6; k++) {
            ctx.fillStyle = pal.pathDark;
            ctx.fillRect(x * T + Math.floor(noise(x, y, k) * 15), y * T + Math.floor(noise(x, y, k + 9) * 15), 1, 1);
          }
        }
      }
    // the forest edge at the top
    for (let x = 0; x < B.cols; x++) if (!isLane(x, 0)) tree(ctx, x * T, -6, pal, 'meadow', x * 3);
    // the village fence at the bottom
    ctx.fillStyle = '#c9b89a';
    for (let x = 0; x < W; x += 5) ctx.fillRect(x, H - 10, 2, 8);
    ctx.fillRect(0, H - 7, W, 1);
    for (const l of LOTS) {
      building(ctx, l.kind, l.x * T, l.y * T, tierOf(p, l.kind));
      if (l.kind === 'garden') gardenPlants(ctx, l.x * T, l.y * T, p.garden.plots);
    }
    const placed = [...p.decor.placed].sort((a, b) => a.y - b.y);
    for (const d of placed) {
      const def = DECOR_BY_ID[d.id];
      if (def) decor(ctx, def.art, d.x * T, d.y * T, def.w, def.h, def.colors);
    }
    this.bg = cv;
    return cv;
  }

  invalidate(): void {
    this.bgKey = '';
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
          if (naps.length && r < 0.25) {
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
    if (this.highlight) {
      const hl = this.highlight;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 5);
      ctx.strokeStyle = hl.ok ? '#8fcfa8' : '#f0a0a8';
      ctx.strokeRect(hl.x * T + 0.5, hl.y * T + 0.5, hl.w * T - 1, hl.h * T - 1);
      ctx.globalAlpha = 1;
    }
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);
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
