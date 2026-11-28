// Draws a run: the level, shadows (each stack's own silhouette stretched along the light), wobbly stacks, predators,
// thrown things, sound rings, hearts, stampede dust, night, fog and blizzard. Everything is drawn at the field's pixel
// resolution (192×256) and scaled up by a whole number, so pixels stay crisp.
import { B } from '../data/balance';
import { REGION_BY_ID } from '../data/levels';
import { SPECIES_BY_ID } from '../data/species';
import type { Settings } from '../core/profile';
import type { Run, RunEvent } from '../core/run';
import { topOf } from '../core/stats';
import { drawText, fitScale, makeCanvas, noise, textWidth } from './pixel';
import { critterCanvas, critterSilhouette, type Pose } from './sprites/critters';
import { bigOneCanvas, predatorCanvas, type PredPose } from './sprites/predators';
import { bamboo, grassFront, lantern, levelBackground, tree } from './sprites/world';
import { charmDot } from './sprites/charms';

const T = B.tile;
const W = B.cols * T;
const H = B.rows * T;
const STEP = 9; // pixels between critters in a stack

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  kind: 'dust' | 'heart' | 'star' | 'spark' | 'note' | 'wisp' | 'crumb' | 'snow' | 'sweat' | 'bang' | 'z' | 'leaf' | 'bee';
  color: string;
}

interface Shot {
  sx: number;
  sy: number;
  uid: number;
  t: number;
  dur: number;
  sp: string;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  color: string;
}

interface Pop {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
}

export interface FieldView {
  selected: number | null;
  targets: Set<number> | null;
  /** spots that would merge */
  merges: Set<number> | null;
  hover: number | null;
  showRanges: boolean;
}

export class FieldRenderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  buf: HTMLCanvasElement;
  bctx: CanvasRenderingContext2D;
  scale = 1;
  cssH = 0;
  offX = 0;
  offY = 0;
  private bg: HTMLCanvasElement | null = null;
  private front: HTMLCanvasElement | null = null;
  private run: Run | null = null;
  private parts: Particle[] = [];
  private shots: Shot[] = [];
  private rings: Ring[] = [];
  private pops: Pop[] = [];
  private actT = new Map<number, number>();
  private mergeT = new Map<number, number>();
  private gulpT = new Map<number, number>();
  private celebrateT = 0;
  private lastX = new Map<number, number>();
  private face = new Map<number, boolean>();
  private silCache = new Map<string, HTMLCanvasElement>();
  private waterTiles: [number, number][] = [];
  private gates: [number, number, number][] = [];
  private time = 0;
  settings: Settings | null = null;
  /** ranks of the charms each species wears (a little collar dot on the field) */
  charmRanks: Record<string, number[]> = {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.buf = makeCanvas(W, H);
    this.bctx = this.buf.getContext('2d')!;
    this.fullBuf = makeCanvas(W, H);
    this.fctx = this.fullBuf.getContext('2d')!;
  }

  /** art pixels of room above the map, so a tall stack on a top spot never goes off the top (set per run) */
  pad = 0;
  /** the level's trees carrying on above the map, behind that room (phones; wide screens use the scenery) */
  private headroom: HTMLCanvasElement | null = null;

  /** on a wide screen: the whole screen in art pixels and where the map sits in it (null: the canvas is the map) */
  private full: { w: number; h: number; mx: number; my: number } | null = null;
  private fullBuf: HTMLCanvasElement;
  private fctx: CanvasRenderingContext2D;
  private around: HTMLCanvasElement | null = null;
  cssW = 0;

  setRun(run: Run): void {
    this.run = run;
    const region = REGION_BY_ID[run.level.region]!;
    this.bg = levelBackground(run.level, run.map, region.palette, region.id);
    // room above the map for the tallest stack this run could have on its highest spot (with a treat and a tall base)
    const cap = run.heightCapOf(-1) + 2;
    const topY = Math.min(...run.map.spots.map((sp) => sp.y));
    this.pad = Math.max(0, Math.min(72, Math.ceil((16 + (cap - 1) * STEP - (topY * T + 14) + 3) / 2) * 2));
    if (this.buf.height !== H + this.pad) {
      this.buf = makeCanvas(W, H + this.pad);
      this.bctx = this.buf.getContext('2d')!;
    }
    this.headroom = null;
    if (this.pad > 0) {
      const hr = makeCanvas(W, this.pad);
      const hc = hr.getContext('2d')!;
      const pal = region.palette;
      hc.fillStyle = pal.grass;
      hc.fillRect(0, 0, W, this.pad);
      for (let y = 0; y < this.pad; y++)
        for (let x = 0; x < W; x++) {
          const n = noise(x, y - this.pad, 5);
          if (n < 0.06) {
            hc.fillStyle = pal.grass2;
            hc.fillRect(x, y, 1, 1);
          }
        }
      for (let y = this.pad - 12, k = 0; y > -14; y -= 10, k++) for (let x = (k % 2) * 8 - 8; x < W; x += 16) tree(hc, x, y, pal, region.id, x * 5 + y);
      this.headroom = hr;
    }
    this.front = run.map.chars.some((r) => r.includes('G')) ? grassFront(run.map, region.palette, 3) : null;
    this.waterTiles = [];
    this.gates = [];
    for (let y = 0; y < run.map.h; y++)
      for (let x = 0; x < run.map.w; x++) {
        const c = run.map.chars[y]![x]!;
        if (c === '~' || c === 'w') this.waterTiles.push([x, y]);
        if (c === 'B') this.gates.push([x, y, x < run.map.w / 2 ? 0 : 1]);
      }
    this.parts = [];
    this.shots = [];
    this.rings = [];
    this.pops = [];
    this.silCache.clear();
  }

  /** fit the field into a box (CSS px) with whole-number device-pixel scaling */
  resize(box: { x: number; y: number; w: number; h: number }, dpr: number, alignTop = false, screen?: { w: number; h: number }): void {
    if (screen) {
      this.resizeFull(box, dpr, alignTop, screen);
      return;
    }
    this.full = null;
    const { s, cssW, cssH } = fitScale(box, dpr, W, H + this.pad);
    this.cssW = cssW;
    this.scale = s;
    const cw = W * s;
    const ch = (H + this.pad) * s;
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    this.offX = box.x + (box.w - cssW) / 2;
    this.offY = alignTop ? box.y : box.y + (box.h - cssH) / 2;
    this.cssH = cssH;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.style.left = `${this.offX}px`;
    this.canvas.style.top = `${this.offY}px`;
  }

  /** a wide screen: the map fits the box and the level's grass and trees carry on to the screen's edges */
  private resizeFull(box: { x: number; y: number; w: number; h: number }, dpr: number, alignTop: boolean, screen: { w: number; h: number }): void {
    // the map and the room above it (for tall stacks) both fit in the box
    const fit = Math.min(box.w / W, box.h / (H + this.pad)); // css px per art px
    const mx = Math.max(0, Math.round((box.x + (box.w - W * fit) / 2) / fit));
    const my = Math.max(0, Math.round((alignTop ? box.y : box.y + (box.h - (H + this.pad) * fit) / 2) / fit)) + this.pad;
    const fw = Math.max(W + mx, Math.ceil(screen.w / fit));
    const fh = Math.max(H + my, Math.ceil(screen.h / fit));
    this.full = { w: fw, h: fh, mx, my };
    const s = Math.max(1, Math.ceil(fit * dpr - 0.001));
    this.scale = s;
    if (this.canvas.width !== fw * s || this.canvas.height !== fh * s) {
      this.canvas.width = fw * s;
      this.canvas.height = fh * s;
    }
    if (this.fullBuf.width !== fw || this.fullBuf.height !== fh) {
      this.fullBuf = makeCanvas(fw, fh);
      this.fctx = this.fullBuf.getContext('2d')!;
    }
    this.around = null;
    this.offX = mx * fit;
    this.offY = my * fit;
    this.cssW = W * fit;
    this.cssH = H * fit;
    this.canvas.style.width = `${fw * fit}px`;
    this.canvas.style.height = `${fh * fit}px`;
    this.canvas.style.left = '0px';
    this.canvas.style.top = '0px';
  }

  /** the level's ground and trees beyond the map (drawn once per size) */
  private aroundField(run: Run): HTMLCanvasElement {
    const f = this.full!;
    if (this.around && this.around.width === f.w && this.around.height === f.h) return this.around;
    const region = REGION_BY_ID[run.level.region]!;
    const pal = region.palette;
    const cv = makeCanvas(f.w, f.h);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, 0, f.w, f.h);
    ctx.translate(f.mx, f.my);
    for (let y = -f.my; y < f.h - f.my; y++)
      for (let x = -f.mx; x < f.w - f.mx; x++) {
        if (x >= 0 && x < W && y >= 0 && y < H) continue;
        const n = noise(x, y, 5);
        if (n < 0.06) {
          ctx.fillStyle = pal.grass2;
          ctx.fillRect(x, y, 1, 1);
        } else if (n > 0.965) {
          ctx.fillStyle = pal.grassDark;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    // a light woodland around the field: denser near the map's edge, sparser further out
    const trees: [number, number][] = [];
    for (let y = Math.floor(-f.my / 14) * 14 - 8; y < f.h - f.my; y += 14)
      for (let x = Math.floor(-f.mx / 16) * 16 - 8; x < f.w - f.mx; x += 16) {
        if (x > -14 && x < W - 2 && y > -14 && y < H - 2) continue;
        const edge = Math.min(Math.abs(x < 0 ? x : x - W), Math.abs(y < 0 ? y : y - H));
        const near = x >= -14 && x < W + 2 ? Math.abs(y < 0 ? y : y - H) : y >= -14 && y < H + 2 ? Math.abs(x < 0 ? x : x - W) : Math.max(Math.abs(x < 0 ? x : x - W), Math.abs(y < 0 ? y : y - H));
        void edge;
        const p = near < 24 ? 0.55 : 0.3;
        if (noise(x, y, 41) < p) trees.push([x + Math.floor(noise(x, y, 42) * 6) - 3, y + Math.floor(noise(x, y, 43) * 4)]);
      }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of trees) tree(ctx, x, y, pal, region.id, x * 7 + y);
    this.around = cv;
    return cv;
  }

  /** client (CSS px) → field tile coordinates */
  toTile(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    if (this.full) {
      const f = r.width / this.full.w || 1;
      return { x: ((clientX - r.left) / f - this.full.mx) / T, y: ((clientY - r.top) / f - this.full.my) / T };
    }
    const rows = B.rows + this.pad / T;
    return { x: ((clientX - r.left) / r.width) * B.cols, y: ((clientY - r.top) / r.height) * rows - this.pad / T };
  }

  /** field tile coordinates → client CSS px */
  toClient(tx: number, ty: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    if (this.full) {
      const f = r.width / this.full.w || 1;
      return { x: r.left + (this.full.mx + tx * T) * f, y: r.top + (this.full.my + ty * T) * f };
    }
    const rows = B.rows + this.pad / T;
    return { x: r.left + (tx / B.cols) * r.width, y: r.top + ((ty + this.pad / T) / rows) * r.height };
  }

  /** the spot a tap means: the stack drawn there, or the nearest spot within reach of a thumb */
  spotAt(tx: number, ty: number, run: Run): number | null {
    let best: number | null = null;
    let bd = 1.45;
    for (const sp of run.map.spots) {
      const st = run.s.stacks[sp.id];
      const h = st ? st.members.length : 0;
      // a stack's sprite rises above its spot: count taps on it
      const topY = sp.y + 0.5 - (h > 1 ? ((h - 1) * STEP) / T : 0);
      const dy = ty < topY ? topY - ty : ty > sp.y + 1 ? ty - (sp.y + 1) : 0;
      const dx = Math.abs(tx - (sp.x + 0.5));
      const d = Math.hypot(dx, dy);
      if (d < bd) {
        bd = d;
        best = sp.id;
      }
    }
    return best;
  }

  // ------------------------------------------------------------------------------------------------ events

  consume(events: RunEvent[], run: Run): void {
    const pmul = this.settings?.particles ?? 0.8;
    const n = (k: number): number => Math.max(0, Math.round(k * pmul));
    const spotXY = (spot: number): { x: number; y: number } => {
      const sp = run.map.spots[spot]!;
      const h = run.s.stacks[spot]?.members.length ?? 1;
      return { x: sp.x * T + 8, y: sp.y * T + 14 - (h - 1) * STEP - 8 };
    };
    const predXY = (uid: number): { x: number; y: number } | null => {
      const p = run.s.preds.find((q) => q.uid === uid);
      return p ? { x: p.x * T, y: p.y * T - 8 } : null;
    };
    for (const e of events) {
      switch (e.t) {
        case 'act': {
          const spot = e.spot as number;
          this.actT.set(spot, this.time);
          const c = spotXY(spot);
          if (e.type === 'loud') this.rings.push({ x: c.x, y: c.y + 4, r: (e.r as number) * T, t: this.time, dur: 0.4, color: '#f2994a' });
          if (e.type === 'startle') {
            const p = predXY(e.uid as number);
            if (p) this.burst(p.x, p.y - 6, n(1), 'bang', '#f2d35b');
          }
          if (e.type === 'aww') {
            const p = predXY(e.uid as number);
            if (p) this.burst(p.x, p.y - 2, n(3), 'heart', '#f59ac0');
          }
          break;
        }
        case 'throw': {
          const spot = e.spot as number;
          this.actT.set(spot, this.time);
          const c = spotXY(spot);
          const from = e.from ? predXY(e.from as number) : null;
          this.shots.push({ sx: from?.x ?? c.x, sy: from?.y ?? c.y, uid: e.uid as number, t: this.time, dur: 0.32, sp: e.sp as string });
          break;
        }
        case 'arrive':
          // a new critter simply appears on top of its stack (no drop-in: it hung in the air while paused)
          break;
        case 'spawn': {
          // a leopard dropping out of the trees: leaves flutter down onto it and a puff of dust where it lands, so each
          // new one reads as a new arrival (not the last one coming back)
          if (!e.drop) break;
          const p = predXY(e.uid as number);
          if (!p) break;
          for (let i = 0; i < n(6); i++)
            this.parts.push({ x: p.x + (Math.random() - 0.5) * 14, y: p.y - 14 - Math.random() * 8, vx: (Math.random() - 0.5) * 8, vy: 16 + Math.random() * 10, life: 0, max: 0.9, kind: 'leaf', color: i % 2 ? '#8fbf5a' : '#c8d86a' });
          this.burst(p.x, p.y + 8, n(4), 'dust', '#e8dcc6');
          break;
        }
        case 'merge': {
          this.mergeT.set(e.uid as number, this.time);
          const c = spotXY(e.spot as number);
          this.burst(c.x, c.y, n(8), 'spark', '#fff3b0');
          break;
        }
        case 'bonk': {
          const c = spotXY(e.spot as number);
          this.burst(c.x, c.y, n(2), 'star', '#f6d55c');
          break;
        }
        case 'scare': {
          const p = run.s.preds.find((q) => q.uid === e.uid);
          if (p) {
            this.burst(p.x * T, p.y * T - 10, n(1), 'bang', '#ffffff');
            this.burst(p.x * T, p.y * T, n(4), 'dust', '#e8dcc6');
            const pops = this.settings?.pops ?? 'all';
            const link = e.link as number;
            // (no pop for the ones that simply head home after the Big One)
            if ((e.berries as number) > 0 && (pops === 'all' || (pops === 'few' && (link >= 2 || (e.boss as number) > 0)))) {
              this.pops.push({ x: p.x * T, y: p.y * T - 14, text: link >= 2 ? `×${link + 1}` : `+${e.berries}`, color: link >= 2 ? '#f6d55c' : '#f59ac0', t: this.time });
            }
          }
          break;
        }
        case 'bigone': {
          // the Big One makes friends: hearts, and a little "Friends!" (no flash)
          const p = run.s.preds.find((q) => q.uid === e.uid);
          if (p) {
            this.burst(p.x * T, p.y * T - 18, n(6), 'heart', '#f59ac0');
            if ((this.settings?.pops ?? 'all') !== 'none') this.pops.push({ x: p.x * T, y: p.y * T - 26, text: 'Friends!', color: '#f59ac0', t: this.time });
          }
          break;
        }
        case 'bump': {
          const p = run.s.preds.find((q) => q.uid === e.uid);
          if (p) this.burst(p.x * T, p.y * T - 6, n(3), 'star', '#f6d55c');
          break;
        }
        case 'eat': {
          const p = run.s.preds.find((q) => q.uid === e.uid);
          if (p) this.burst(p.x * T, p.y * T, n(5), 'crumb', '#d9a86a');
          break;
        }
        case 'gulp':
          this.gulpT.set(e.spot as number, this.time);
          break;
        case 'grumble': {
          const p = predXY(e.uid as number);
          if (p) this.burst(p.x, p.y - 8, n(3), 'note', '#c9bba5');
          break;
        }
        case 'cleared':
          this.celebrateT = this.time;
          break;
        case 'dig': {
          const p = predXY(e.uid as number);
          if (p) this.burst(p.x, p.y + 6, n(5), 'dust', '#a6744a');
          break;
        }
        case 'bigfriend':
          for (const q of run.s.preds) if (q.state === 0) this.burst(q.x * T, q.y * T - 10, n(2), e.kind === 'yawn' ? 'z' : 'star', '#ffffff');
          break;
      }
    }
  }

  private burst(x: number, y: number, count: number, kind: Particle['kind'], color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'spark' ? 30 : kind === 'dust' ? 12 : kind === 'crumb' ? 25 : 8;
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp * (0.4 + Math.random() * 0.6),
        vy: kind === 'heart' || kind === 'note' || kind === 'z' ? -14 - Math.random() * 8 : Math.sin(a) * sp * (0.4 + Math.random() * 0.6) - (kind === 'crumb' ? 15 : 0),
        life: 0,
        max: kind === 'bang' ? 0.45 : kind === 'heart' || kind === 'note' || kind === 'z' ? 1 : 0.6,
        kind,
        color,
      });
    }
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  }

  // ------------------------------------------------------------------------------------------------ drawing

  private stackSilhouette(members: { sp: string; lv: number }[]): HTMLCanvasElement {
    const key = members.map((m) => m.sp).join(',');
    let c = this.silCache.get(key);
    if (c) return c;
    const h = members.length;
    c = makeCanvas(16, 16 + (h - 1) * STEP);
    const ctx = c.getContext('2d')!;
    members.forEach((m, i) => ctx.drawImage(critterSilhouette(m.sp, i === h - 1 ? 'idle0' : 'stacked', '#000000'), 0, c!.height - 16 - i * STEP));
    this.silCache.set(key, c);
    return c;
  }

  render(dt: number, view: FieldView, paused: boolean): void {
    const run = this.run;
    if (!run || !this.bg) return;
    if (!paused) this.time += dt;
    const t = this.time;
    const ctx = this.bctx;
    const reduce = !!this.settings?.reducedMotion;
    const pad = this.pad;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    // the room above the map: the level's trees (phones), or see-through to the scenery (wide screens)
    if (pad) {
      if (this.full || !this.headroom) ctx.clearRect(0, 0, W, pad);
      else ctx.drawImage(this.headroom, 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, pad);
    ctx.drawImage(this.bg, 0, 0);
    const region = REGION_BY_ID[run.level.region]!;
    // water shimmer
    const wl = region.palette.waterLight;
    for (const [x, y] of this.waterTiles) {
      const ph = Math.floor(t * 1.5 + noise(x, y, 4) * 4) % 4;
      ctx.fillStyle = wl;
      ctx.fillRect(x * T + 2 + ph * 3, y * T + 4 + (ph % 2) * 6, 3, 1);
    }
    // bamboo gates: the closed side grows bamboo
    if (this.gates.length && run.twist('bamboo')) {
      const open = run.gatePhase();
      for (const [x, y, g] of this.gates) if (g !== open) bamboo(ctx, x * T, y * T, region.palette, x * 7 + y, 0.4);
    }

    // shadows
    const gust = run.s.effects.gust;
    for (const st of run.s.stacks) {
      if (!st) continue;
      const sh = run.shadowOf(st.spot);
      if (!sh) continue;
      const stat = run.stats.get(st.spot);
      const sil = this.stackSilhouette(st.members);
      const sp = run.map.spots[st.spot]!;
      const fx = sp.x * T + 8;
      const fy = sp.y * T + 14;
      const lenPx = sh.len * T;
      const widPx = Math.max(10, sh.wid * T + 4);
      const sy = lenPx / sil.height;
      const sx = widPx / sil.width;
      const px = -sh.dy;
      const py = sh.dx;
      ctx.setTransform(px * sx, py * sx, -sh.dx * sy, -sh.dy * sy, fx - px * (sil.width / 2) * sx + sh.dx * sil.height * sy, fy - py * (sil.width / 2) * sx + sh.dy * sil.height * sy + pad);
      ctx.globalAlpha = stat?.type === 'spooky' ? 0.42 : 0.22;
      ctx.drawImage(sil, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, pad);
      ctx.globalAlpha = 1;
      // Spooky wisps drift in the shadow
      if (stat?.type === 'spooky' && !paused && Math.random() < 0.06 * (this.settings?.particles ?? 0.8)) {
        const d = Math.random() * lenPx;
        this.parts.push({ x: fx + sh.dx * d, y: fy + sh.dy * d, vx: 0, vy: -6, life: 0, max: 0.9, kind: 'wisp', color: '#b9a2fa' });
      }
    }
    void gust;

    // empty spots are always easy to find: a soft square with dashed corners (still, no animation)
    for (const sp of run.map.spots) {
      if (run.s.stacks[sp.id]) continue;
      const x = sp.x * T + 2;
      const y = sp.y * T + 5;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#fff6d8';
      ctx.fillRect(x, y, 12, 10);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#fff6d8';
      for (let i = 0; i < 12; i += 3) {
        ctx.fillRect(x + i, y, 2, 1);
        ctx.fillRect(x + i, y + 9, 2, 1);
      }
      for (let j = 0; j < 10; j += 3) {
        ctx.fillRect(x, y + j, 1, 2);
        ctx.fillRect(x + 11, y + j, 1, 2);
      }
      ctx.globalAlpha = 1;
    }

    // ranges and targets
    // reach: every stack's faintly when "Show every stack's reach" is on, and the tapped stack's always, clearly
    if (view.showRanges)
      for (const st of run.s.stacks) {
        if (!st || st.spot === view.selected) continue;
        const stat = run.stats.get(st.spot);
        const sp = run.map.spots[st.spot]!;
        if (stat && stat.type !== 'spooky') this.reachRing(ctx, sp.x * T + 8, sp.y * T + 8, stat.reach * T, false);
      }
    if (view.selected !== null) {
      const sp = run.map.spots[view.selected]!;
      const stat = run.stats.get(view.selected);
      // Spooky stacks scare through their shadow instead, which is drawn darker
      if (stat && stat.type !== 'spooky') this.reachRing(ctx, sp.x * T + 8, sp.y * T + 8, stat.reach * T, true);
      if (stat && stat.spot > 0) this.ring(ctx, sp.x * T + 8, sp.y * T + 10, (stat.spot + 0.5) * T, '#9cc6e6', 0.4);
    }
    if (view.targets) {
      // a slow, gentle glow (well under one pulse a second)
      const pulse = reduce ? 0.8 : 0.65 + 0.25 * Math.sin(t * 4);
      for (const id of view.targets) {
        const sp = run.map.spots[id]!;
        const c = view.merges?.has(id) ? '#f6d55c' : '#b8f0c8';
        ctx.globalAlpha = pulse * 0.22;
        ctx.fillStyle = c;
        ctx.fillRect(sp.x * T + 1, sp.y * T + 4, 14, 12);
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = c;
        ctx.lineWidth = 1;
        ctx.strokeRect(sp.x * T + 1.5, sp.y * T + 4.5, 13, 11);
        ctx.globalAlpha = 1;
      }
    }

    // entities, sorted by y
    type Ent = { y: number; draw: () => void };
    const ents: Ent[] = [];
    const lone = new Set<number>();
    for (const [spot, st] of run.stats) if (st.neighbours === 0) lone.add(spot);
    const cel = t - this.celebrateT < 1.2 && this.celebrateT > 0;
    for (const st of run.s.stacks) {
      if (!st) continue;
      const sp = run.map.spots[st.spot]!;
      ents.push({
        y: sp.y * T + 14,
        draw: () => this.drawStack(ctx, st.spot, st.members, sp.x * T + 8, sp.y * T + 14, t, view.selected === st.spot, lone.has(st.spot), cel, reduce, run),
      });
    }
    for (const p of run.s.preds) {
      if (p.state === 2) continue;
      ents.push({ y: p.y * T, draw: () => this.drawPred(ctx, p, t, reduce) });
    }
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.draw();
    if (this.front) ctx.drawImage(this.front, 0, 0);

    // projectiles
    this.shots = this.shots.filter((s) => t - s.t < s.dur);
    for (const s of this.shots) {
      const p = run.s.preds.find((q) => q.uid === s.uid);
      if (!p) continue;
      const k = (t - s.t) / s.dur;
      const ex = p.x * T;
      const ey = p.y * T - 8;
      const x = s.sx + (ex - s.sx) * k;
      const y = s.sy + (ey - s.sy) * k - Math.sin(k * Math.PI) * 10;
      this.drawShot(ctx, s.sp, x, y);
    }
    // rings
    this.rings = this.rings.filter((r) => t - r.t < r.dur);
    for (const r of this.rings) {
      const k = (t - r.t) / r.dur;
      this.ring(ctx, r.x, r.y, r.r * (0.3 + 0.7 * k), r.color, 0.7 * (1 - k));
    }
    // particles
    if (!paused) for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'crumb' || p.kind === 'dust') p.vy += 40 * dt;
      if (p.kind === 'snow') p.vy = 10;
    }
    this.parts = this.parts.filter((p) => p.life < p.max && p.y < H + 10);
    for (const p of this.parts) this.drawPart(ctx, p);
    // weather
    this.weather(ctx, run, dt, paused, t);
    // number pops
    this.pops = this.pops.filter((p) => t - p.t < 0.9);
    for (const p of this.pops) {
      const k = (t - p.t) / 0.9;
      ctx.globalAlpha = 1 - k * k;
      drawText(ctx, p.text, Math.round(p.x - textWidth(p.text) / 2), Math.round(p.y - k * 8), p.color, '#2a1f1a');
      ctx.globalAlpha = 1;
    }

    // to the screen (on a wide screen, inside the level's scenery)
    const out = this.ctx;
    out.imageSmoothingEnabled = false;
    if (this.full) {
      const fc = this.fctx;
      fc.drawImage(this.aroundField(run), 0, 0);
      if (run.night) {
        fc.globalAlpha = 0.42;
        fc.fillStyle = '#141a3a';
        fc.fillRect(0, 0, this.full.w, this.full.h);
        fc.globalAlpha = 1;
      }
      fc.drawImage(this.buf, this.full.mx, this.full.my - pad);
      out.drawImage(this.fullBuf, 0, 0, this.canvas.width, this.canvas.height);
    } else out.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** how far a stack can scare: a soft disc with a dotted edge (a true circle, like the reach check) */
  private reachRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, strong: boolean): void {
    ctx.globalAlpha = strong ? 0.14 : 0.06;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = strong ? 0.9 : 0.4;
    const n = Math.max(16, Math.round(r * 2.4));
    for (let i = 0; i < n; i++) {
      if (!strong && i % 2) continue;
      const a = (i / n) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const n = Math.max(12, Math.round(r * 1.6));
    for (let i = 0; i < n; i++) {
      if (i % 2) continue;
      const a = (i / n) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.85), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawStack(ctx: CanvasRenderingContext2D, spot: number, members: { uid: number; sp: string; lv: number; wild?: boolean }[], fx: number, fy: number, t: number, selected: boolean, lone: boolean, celebrate: boolean, reduce: boolean, run: Run): void {
    const h = members.length;
    const act = t - (this.actT.get(spot) ?? -9) < 0.25;
    const gulp = t - (this.gulpT.get(spot) ?? -9) < 1;
    const phase = spot * 1.37;
    const sway = reduce ? 0 : Math.sin(t * 1.6 + phase) * 0.35 + Math.sin(t * 2.7 + phase * 2) * 0.15;
    if (selected) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#fff3c4';
      ctx.fillRect(fx - 7, fy, 14, 2);
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < h; i++) {
      const m = members[i]!;
      const isTop = i === h - 1;
      let pose: Pose = isTop ? 'idle0' : 'stacked';
      const ph = (m.uid * 0.37) % 1;
      if (isTop) {
        const k = (t * 1.6 + ph) % 1;
        pose = k < 0.5 ? 'idle0' : 'idle1';
        if ((t * 0.31 + ph) % 1 < 0.04) pose = 'blink';
        if (act) pose = 'action';
        if (celebrate) pose = 'celebrate';
        if (lone && (t * 0.2 + ph) % 1 < 0.25) pose = 'nervous';
      }
      if (gulp) pose = 'nervous';
      const dy = 0;
      const rot = 0;
      let sq = 1;
      const mt = this.mergeT.get(m.uid);
      if (mt !== undefined) {
        const k = t - mt;
        if (k < 0.3) sq = 1 + 0.35 * (1 - k / 0.3);
        else this.mergeT.delete(m.uid);
      }
      const ox = Math.round(sway * i * i * 0.5 + (gulp && !reduce ? Math.sin(t * 40) * 0.6 : 0));
      if (!reduce && pose !== 'action' && (t * 0.07 + ph * 3.1) % 1 < 0.004 && Math.random() < 0.5) {
        // achoo
        this.burst(fx + ox + 4, fy - 10 - i * STEP, 2, 'dust', '#ffffff');
        if (isTop) this.actT.set(spot, t - 0.1);
      }
      const x = fx - 8 + ox;
      const y = fy - 16 - i * STEP + Math.round(dy);
      const img = critterCanvas(m.sp, pose, undefined, !!m.wild);
      if (rot || sq !== 1) {
        ctx.save();
        ctx.translate(x + 8, y + 16);
        ctx.rotate(rot);
        ctx.scale(sq < 1 ? 1.15 : sq, sq);
        ctx.drawImage(img, -8, -16);
        ctx.restore();
      } else ctx.drawImage(img, x, y);
      const charms = this.charmRanks[m.sp];
      if (charms?.length) {
        // collar charms: a pixel or two at the neck
        ctx.fillStyle = charmDot(charms[0]!);
        ctx.fillRect(x + 7, y + 12, 2, 1);
        if (charms[1]) {
          ctx.fillStyle = charmDot(charms[1]);
          ctx.fillRect(x + 9, y + 12, 1, 1);
        }
      }
      if (m.lv > 1) {
        const s = String(m.lv);
        drawText(ctx, s, x + 13, y + 8, '#fff3b0', '#3a2a1a');
      }
    }
    void run;
  }

  private drawPred(ctx: CanvasRenderingContext2D, p: import('../core/run').Pred, t: number, reduce: boolean): void {
    const prev = this.lastX.get(p.uid);
    if (prev !== undefined && Math.abs(p.x - prev) > 0.002) this.face.set(p.uid, p.x < prev);
    this.lastX.set(p.uid, p.x);
    const flip = this.face.get(p.uid) ?? false;
    const step = Math.floor((p.age * (p.state === 1 ? 8 : 4)) % 2);
    let pose: PredPose = step ? 'walk1' : 'walk0';
    if (p.state === 3) pose = 'sheepish';
    else if (p.state === 1) pose = 'scared';
    else if (p.freeze > 0) pose = 'scared';
    else if (p.coo > 0) pose = 'sheepish';
    else if (p.hidden) pose = 'sneak';
    const img = p.boss === 2 ? bigOneCanvas(p.big!, pose, flip) : predatorCanvas(p.kind, pose, flip, p.boss === 1);
    const x = Math.round(p.x * T - img.width / 2);
    const bob = reduce ? 0 : p.state === 0 && p.freeze <= 0 && p.coo <= 0 ? step : 0;
    const y = Math.round(p.y * T - img.height + 6 - bob);
    if (p.under > 0) {
      // a moving mound of earth
      ctx.fillStyle = '#7a5236';
      ctx.fillRect(Math.round(p.x * T) - 4, Math.round(p.y * T) + 2, 8, 3);
      ctx.fillStyle = '#a6744a';
      ctx.fillRect(Math.round(p.x * T) - 3, Math.round(p.y * T) + 1, 6, 2);
      return;
    }
    if (p.state === 3) {
      // made friends: it sits right where it is, a heart over its head
      ctx.drawImage(img, x, y);
      const hx = Math.round(p.x * T);
      const hy = y - 4 - (reduce ? 0 : Math.floor(t * 1.5) % 2);
      ctx.fillStyle = '#f59ac0';
      ctx.fillRect(hx - 2, hy, 2, 1);
      ctx.fillRect(hx + 1, hy, 2, 1);
      ctx.fillRect(hx - 2, hy + 1, 5, 1);
      ctx.fillRect(hx - 1, hy + 2, 3, 1);
      ctx.fillRect(hx, hy + 3, 1, 1);
      return;
    }
    if (p.state === 1) {
      // scared off: a little hop and a fade, right where it stood (no running back down the path)
      const k = 1 - Math.max(0, p.poof ?? 0) / B.poofSeconds;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.drawImage(img, x, y - (reduce ? 0 : Math.round(k * 5)));
      ctx.globalAlpha = 1;
      return;
    }
    if (p.land && p.land > 0) {
      // just dropped out of the trees: crouched where it landed for a moment (on the ground, so a pause doesn't
      // leave it hanging in the air)
      if (reduce) ctx.drawImage(img, x, y);
      else {
        const k = p.land / B.dropLand;
        const sy = 1 - 0.22 * k;
        ctx.save();
        ctx.translate(x + img.width / 2, y + img.height);
        ctx.scale(1 + 0.12 * k, sy);
        ctx.drawImage(img, -img.width / 2, -img.height);
        ctx.restore();
      }
      return;
    }
    ctx.globalAlpha = p.hidden ? 0.28 : 1;
    if (p.tumble > 0 && !reduce) {
      ctx.save();
      ctx.translate(x + img.width / 2, y + img.height / 2);
      ctx.rotate((1 - p.tumble / 0.6) * Math.PI * 2 * (flip ? -1 : 1));
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    } else ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
    // a little nerve bar once it has been rattled
    if (p.state === 0 && !p.hidden && p.nerve < p.max) {
      const w = p.boss ? 20 : 12;
      const bx = Math.round(p.x * T - w / 2);
      const by = y - 3;
      ctx.fillStyle = '#2a1f1a';
      ctx.fillRect(bx - 1, by - 1, w + 2, 3);
      ctx.fillStyle = '#e8dcc6';
      ctx.fillRect(bx, by, Math.max(1, Math.round((w * Math.max(0, p.nerve)) / p.max)), 1);
    }
    if (p.slows.length && p.state === 0) {
      ctx.fillStyle = '#9cd3f0';
      ctx.fillRect(Math.round(p.x * T) + 5, y + 4 + Math.floor(t * 4) % 3, 1, 2);
    }
  }

  private drawShot(ctx: CanvasRenderingContext2D, sp: string, x: number, y: number): void {
    const X = Math.round(x);
    const Y = Math.round(y);
    const kinds: Record<string, [string, string]> = {
      raccoon: ['#e8c48f', '#f59ac0'],
      otter: ['#f6efe6', '#e8a0b8'],
      chipmunk: ['#a6744a', '#6a4a2a'],
      hamster: ['#3a3030', '#f3ead8'],
    };
    const [a, b] = kinds[sp] ?? ['#e8c48f', '#f59ac0'];
    ctx.fillStyle = '#2a1f1a';
    ctx.fillRect(X - 2, Y - 1, 5, 3);
    ctx.fillRect(X - 1, Y - 2, 3, 5);
    ctx.fillStyle = a;
    ctx.fillRect(X - 1, Y - 1, 3, 2);
    ctx.fillStyle = b;
    ctx.fillRect(X - 1, Y - 1, 3, 1);
  }

  private drawPart(ctx: CanvasRenderingContext2D, p: Particle): void {
    const k = p.life / p.max;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.fillStyle = p.color;
    switch (p.kind) {
      case 'heart':
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x - 1, y + 1, 3, 1);
        ctx.fillRect(x, y + 2, 1, 1);
        break;
      case 'star':
        ctx.fillRect(x, y - 1, 1, 3);
        ctx.fillRect(x - 1, y, 3, 1);
        break;
      case 'bang':
        ctx.fillRect(x, y - 3, 1, 3);
        ctx.fillRect(x, y + 1, 1, 1);
        break;
      case 'note':
        ctx.fillRect(x, y - 2, 1, 3);
        ctx.fillRect(x - 1, y + 1, 2, 1);
        break;
      case 'z':
        ctx.fillRect(x - 1, y - 1, 3, 1);
        ctx.fillRect(x, y, 1, 1);
        ctx.fillRect(x - 1, y + 1, 3, 1);
        break;
      case 'dust':
        ctx.fillRect(x - 1, y - 1, 2 + (k < 0.5 ? 1 : 0), 2);
        break;
      case 'leaf':
        // a little leaf that tips from side to side as it falls
        if (Math.floor(p.life * 6) % 2) ctx.fillRect(x - 1, y, 2, 1);
        else ctx.fillRect(x, y - 1, 1, 2);
        break;
      default:
        ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private weather(ctx: CanvasRenderingContext2D, run: Run, dt: number, paused: boolean, t: number): void {
    const pm = this.settings?.particles ?? 0.8;
    const region = run.level.region;
    if (!paused && (region === 'pinewood' || run.twist('blizzard')) && Math.random() < 0.6 * pm) {
      const gust = run.s.effects.gust ? 3 : 1;
      for (let i = 0; i < gust; i++) this.parts.push({ x: Math.random() * W, y: -2, vx: gust > 1 ? 30 : 4, vy: 10, life: 0, max: 30, kind: 'snow', color: '#ffffff' });
    }
    if (!paused && run.twist('hives') && Math.random() < 0.2 * pm) {
      const hv = run.map.spots.filter((s) => s.terrain === 'hive');
      const h = hv[Math.floor(Math.random() * hv.length)];
      if (h) this.parts.push({ x: h.x * T + 5, y: h.y * T + 3, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 6, life: 0, max: 0.8, kind: 'spark', color: '#f6c445' });
    }
    if (run.twist('fog')) {
      ctx.fillStyle = '#e8efe9';
      for (let i = 0; i < 4; i++) {
        const x = ((t * 3 + i * 70) % (W + 120)) - 60;
        const y = 30 + i * 60 + Math.sin(t * 0.3 + i) * 6;
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.ellipse(x, y, 50, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (run.s.effects.gust) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -this.pad, W, H + this.pad);
      ctx.globalAlpha = 1;
    }
    if (run.night) {
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#141a3a';
      ctx.fillRect(0, -this.pad, W, H + this.pad);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      for (const l of run.lanterns) {
        const cx = l.x * T + 8;
        const cy = l.y * T + 4;
        for (let k = 3; k >= 1; k--) {
          ctx.globalAlpha = 0.06;
          ctx.fillStyle = '#ffcf7a';
          ctx.beginPath();
          ctx.arc(cx, cy, k * 14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      for (const l of run.lanterns) if (run.map.chars[l.y]?.[l.x] !== 'L') lantern(ctx, l.x * T, l.y * T, true);
    }
    void dt;
  }

  /** where to draw DOM labels above a stack */
  stackTop(run: Run, spot: number): { x: number; y: number } {
    const sp = run.map.spots[spot]!;
    const h = run.s.stacks[spot]?.members.length ?? 0;
    return this.toClient(sp.x + 0.5, sp.y + 0.6 - (h * STEP) / T);
  }

  topSpecies(run: Run, spot: number): string | null {
    const st = run.s.stacks[spot];
    return st ? topOf(st.members).sp : null;
  }

  speciesName(sp: string): string {
    return SPECIES_BY_ID[sp]?.name ?? sp;
  }
}
