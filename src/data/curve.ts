// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator
// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.
// Regenerate after changing balance numbers: npm run calibrate (scripts/calibrate-par.mjs)
export const LEVEL_TUNE: Record<string, number> = {
  l1: 0.0754,
  l2: 0.1526,
  l3: 2.024,
  l4: 0.625,
  l5: 1.7696,
  l6: 5.7303,
  l7: 4.5302,
  l8: 14.6696,
  l9: 4.5302,
  l10: 2.2384,
  l11: 11.5973,
  l12: 9.1685,
  l13: 29.6892,
  l14: 14.6696,
  l15: 29.6892,
  l16: 60.0867,
  l17: 76.0043,
  l18: 5.7303,
};
