// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator
// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.
// Regenerate after changing balance numbers: npx vitest run --config vitest.sim.config.ts tests/sim/calibrate.sim.ts
export const LEVEL_TUNE: Record<string, number> = {
  l1: 0.2,
  l2: 0.3557,
  l3: 11.2468,
  l4: 6.9198,
  l5: 3.4309,
  l6: 2,
  l7: 7.0454,
  l8: 5.4768,
  l9: 2.6195,
  l10: 1.1247,
  l11: 5.4768,
  l12: 2.667,
  l13: 14.9979,
  l14: 4.7427,
  l15: 20,
  l16: 11.2468,
  l17: 20,
  l18: 8.4339,
};
