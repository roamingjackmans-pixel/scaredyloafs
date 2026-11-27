import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/data/levels';
import { parseMap } from '../../src/core/map';

describe('level maps', () => {
  for (const level of LEVELS) {
    it(`${level.id} ${level.name} is a valid map`, () => {
      expect(level.map.length, 'rows').toBe(16);
      for (const [i, row] of level.map.entries()) expect(row.length, `row ${i} "${row}"`).toBe(12);
      const m = parseMap(level);
      expect(m.spawns.length, 'spawns').toBeGreaterThan(0);
      expect(m.villages.length, 'villages').toBeGreaterThan(0);
      expect(m.routes.length, 'routes').toBeGreaterThan(0);
      expect(m.spots.length, 'spots').toBeGreaterThanOrEqual(12);
      // every village is reachable
      for (let v = 0; v < m.villages.length; v++) expect(m.routes.some((r) => r.village === v), `village ${v} reached`).toBe(true);
      // every path tile is on some route (no dead-end stubs)
      const onRoute = new Set<string>();
      for (const r of m.routes) for (const p of r.pts) onRoute.add(`${Math.floor(p.x)},${Math.floor(p.y)}`);
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 12; x++) if ('#SV=GpiB'.includes(level.map[y]![x]!)) expect(onRoute.has(`${x},${y}`), `path tile ${x},${y} on a route`).toBe(true);
      if (level.twists.some((t) => t.kind === 'lanterns')) expect(m.lanterns.length).toBeGreaterThanOrEqual(3);
      if (level.twists.some((t) => t.kind === 'bamboo')) expect(new Set(m.routes.flatMap((r) => r.gates)).size).toBe(2);
    });
  }
});
