// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator
// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.
// Regenerate after changing balance numbers: npm run calibrate (scripts/calibrate-par.mjs)
export const LEVEL_TUNE: Record<string, number> = {
  l1: 0.0754,
  l2: 0.0596,
  l3: 1.2648,
  l4: 0.9999,
  l5: 0.7905,
  l6: 0.3906,
  l7: 0.4941,
  l8: 4.096,
  l9: 2.8954,
  l10: 2.289,
  l11: 2.8954,
  l12: 0.8941,
  l13: 11.8589,
  l14: 3.6622,
  l15: 7.4118,
  l16: 24.0007,
  l17: 9.4808,
  l18: 7.4952,
};
