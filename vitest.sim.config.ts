import { defineConfig } from 'vitest/config';

// The headless simulators (tests/sim): `npm run balance` (bot campaigns -> docs/balance/report.md), `npm run calibrate`
// (per-level difficulty -> src/data/curve.ts) and `npm run content` (docs/CONTENT.md). Each script names its file.
export default defineConfig({
  define: { __GAME_VERSION__: JSON.stringify('sim') },
  test: { include: ['tests/sim/**/*.sim.ts'], environment: 'node', testTimeout: 1_800_000 },
});
