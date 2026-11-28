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
  l9: 2.7074,
  l10: 2.5034,
  l11: 1.9791,
  l12: 0.9779,
  l13: 8.1065,
  l14: 2.5034,
  l15: 8.1064,
  l16: 26.2499,
  l17: 12.9702,
  l18: 2.5034,
};
