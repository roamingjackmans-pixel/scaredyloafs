// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator
// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.
// Regenerate after changing balance numbers: npm run calibrate (scripts/calibrate-par.mjs)
export const LEVEL_TUNE: Record<string, number> = {
  l1: 0.1206,
  l2: 0.3905,
  l3: 15.1649,
  l4: 11.9889,
  l5: 9.4781,
  l6: 7.4931,
  l7: 18.549,
  l8: 37.5405,
  l9: 9.0632,
  l10: 13.1117,
  l11: 47.4852,
  l12: 60.0646,
  l13: 139.0332,
  l14: 16.7718,
  l15: 139.0335,
  l16: 351.9649,
  l17: 278.2527,
  l18: 107.4829,
};
