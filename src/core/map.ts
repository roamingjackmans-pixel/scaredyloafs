// Turns a level's ASCII map into tiles, spots and routes. Routes run from every spawn ('S') to every village ('V')
// along path tiles, so forks give several routes; bamboo gates ('B') belong to the left or right gate group.
import type { LevelDef, Terrain } from '../data/types';
import { B } from '../data/balance';

export const PATH_CHARS = new Set(['#', 'S', 'V', '=', 'G', 'p', 'i', 'B']);
export const SPOT_CHARS: Record<string, Terrain> = { o: 'grass', w: 'water', h: 'hive', k: 'hill' };

export interface Spot {
  id: number;
  x: number;
  y: number;
  terrain: Terrain;
  /** ids of spots within the 8 tiles around */
  neighbours: number[];
}

export interface Route {
  /** points in tile units (centres), from just outside the forest edge to just inside the village */
  pts: { x: number; y: number }[];
  /** cumulative distance at each point */
  cum: number[];
  length: number;
  /** gate groups this route passes through (bamboo) */
  gates: number[];
  /** tile chars along the route, one per point (for terrain under a predator) */
  chars: string[];
  village: number;
}

export interface MapInfo {
  w: number;
  h: number;
  chars: string[][];
  spots: Spot[];
  routes: Route[];
  spawns: { x: number; y: number }[];
  villages: { x: number; y: number }[];
  lanterns: { x: number; y: number }[];
  /** spot index by "x,y" */
  spotAt: Map<string, number>;
}

const DIRS = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
] as const;

export function parseMap(level: LevelDef): MapInfo {
  const w = B.cols;
  const h = B.rows;
  const chars = level.map.map((row) => row.split(''));
  const spots: Spot[] = [];
  const spawns: { x: number; y: number }[] = [];
  const villages: { x: number; y: number }[] = [];
  const lanterns: { x: number; y: number }[] = [];
  const spotAt = new Map<string, number>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = chars[y]?.[x] ?? '.';
      if (c in SPOT_CHARS) {
        spotAt.set(`${x},${y}`, spots.length);
        spots.push({ id: spots.length, x, y, terrain: SPOT_CHARS[c]!, neighbours: [] });
      } else if (c === 'S') spawns.push({ x, y });
      else if (c === 'V') villages.push({ x, y });
      else if (c === 'L') lanterns.push({ x, y });
    }
  for (const s of spots)
    for (const o of spots) if (o !== s && Math.abs(o.x - s.x) <= B.neighbourRange && Math.abs(o.y - s.y) <= B.neighbourRange) s.neighbours.push(o.id);

  const isPath = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && PATH_CHARS.has(chars[y]![x]!);
  const routes: Route[] = [];
  for (const sp of spawns) {
    const found: { x: number; y: number }[][] = [];
    const seen = new Set<string>();
    const walk: { x: number; y: number }[] = [];
    const dfs = (x: number, y: number): void => {
      if (found.length >= 12) return;
      const key = `${x},${y}`;
      seen.add(key);
      walk.push({ x, y });
      if (chars[y]![x] === 'V') found.push([...walk]);
      else
        for (const [dx, dy] of DIRS) {
          const nx = x + dx;
          const ny = y + dy;
          if (isPath(nx, ny) && !seen.has(`${nx},${ny}`)) dfs(nx, ny);
        }
      walk.pop();
      seen.delete(key);
    };
    dfs(sp.x, sp.y);
    // keep distinct routes, shortest first, and drop any route that is a long detour of another (> 1.6× shortest)
    found.sort((a, b) => a.length - b.length);
    const shortest = found[0]?.length ?? 0;
    for (const tiles of found) {
      if (tiles.length > shortest * 1.6 + 4) continue;
      routes.push(buildRoute(tiles, sp, chars, villages, w, h));
    }
  }
  return { w, h, chars, spots, routes, spawns, villages, lanterns, spotAt };
}

function buildRoute(
  tiles: { x: number; y: number }[],
  spawn: { x: number; y: number },
  chars: string[][],
  villages: { x: number; y: number }[],
  w: number,
  h: number,
): Route {
  const pts = tiles.map((t) => ({ x: t.x + 0.5, y: t.y + 0.5 }));
  const tc = tiles.map((t) => chars[t.y]![t.x]!);
  // enter from just outside the board edge nearest the spawn
  const out = { x: spawn.x + 0.5, y: spawn.y + 0.5 };
  if (spawn.y === 0) out.y = -1;
  else if (spawn.y === h - 1) out.y = h + 1;
  else if (spawn.x === 0) out.x = -1;
  else if (spawn.x === w - 1) out.x = w + 1;
  pts.unshift(out);
  tc.unshift('S');
  const last = tiles[tiles.length - 1]!;
  pts.push({ x: last.x + 0.5, y: last.y + 1.1 });
  tc.push('V');
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  const gates = [...new Set(tiles.filter((t) => chars[t.y]![t.x] === 'B').map((t) => (t.x < w / 2 ? 0 : 1)))];
  const village = Math.max(0, villages.findIndex((v) => v.x === last.x && v.y === last.y));
  return { pts, cum, length: cum[cum.length - 1]!, gates, chars: tc, village };
}

/** Position along a route at distance d (clamped). */
export function routePos(r: Route, d: number, out: { x: number; y: number; i: number } = { x: 0, y: 0, i: 0 }): { x: number; y: number; i: number } {
  if (d <= 0) {
    out.x = r.pts[0]!.x;
    out.y = r.pts[0]!.y;
    out.i = 0;
    return out;
  }
  if (d >= r.length) {
    const p = r.pts[r.pts.length - 1]!;
    out.x = p.x;
    out.y = p.y;
    out.i = r.pts.length - 1;
    return out;
  }
  // binary search the segment
  let lo = 0;
  let hi = r.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (r.cum[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const a = r.pts[lo]!;
  const b = r.pts[hi]!;
  const t = (d - r.cum[lo]!) / (r.cum[hi]! - r.cum[lo]! || 1);
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.i = t < 0.5 ? lo : hi;
  return out;
}

/** The tile char under distance d of a route. */
export function routeChar(r: Route, d: number): string {
  const p = routePos(r, d);
  return r.chars[p.i] ?? '#';
}
