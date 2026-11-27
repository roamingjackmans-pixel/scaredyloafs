// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator
// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.
// Regenerate after changing balance numbers: npm run calibrate (scripts/calibrate-par.mjs)
export const LEVEL_TUNE: Record<string, number> = {
  l1: 0.0754,
  l2: 0.3907,
  l3: 5.1821,
  l4: 1.0002,
  l5: 2.0243,
  l6: 1.0002,
  l7: 1.2652,
  l8: 10.4882,
  l9: 3.5422,
  l10: 2.9286,
  l11: 9.4833,
  l12: 7.4972,
  l13: 17.354,
  l14: 6.2682,
  l15: 20.2975,
  l16: 41.0793,
  l17: 51.9617,
  l18: 6.2682,
};
