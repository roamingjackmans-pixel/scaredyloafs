import { defineConfig } from 'vitest/config';

// The headless balance simulator (src/sim): `npm run balance` plays bot campaigns and writes docs/balance/report.md.
export default defineConfig({
  define: { __GAME_VERSION__: JSON.stringify('sim') },
  test: { include: ['tests/sim/**/*.sim.ts'], environment: 'node', testTimeout: 1_800_000 },
});
