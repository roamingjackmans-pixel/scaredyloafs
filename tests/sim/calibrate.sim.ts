// Calibrates src/data/curve.ts: for each level in order, finds the nerve factor that makes the steady bot's time on
// that level match targetHours(), then carries the profile on to the next level. Run: npm run calibrate
// KEEP=n keeps the first n levels' factors from curve.ts (played once each to carry the profile on) and tunes the rest.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { LEVELS } from '../../src/data/levels';
import { LEVEL_TUNE } from '../../src/data/curve';
import { BOTS, playLevel, targetHours } from '../../src/sim/campaign';
import { defaultProfile, type Profile } from '../../src/core/profile';

it('calibrate level tune', () => {
  const bot = BOTS.steady;
  let p: Profile = defaultProfile(0);
  p.settings.waitForMe = false;
  let clock = { now: 0, seed: 1 };
  const tune: Record<string, number> = {};
  const lines: string[] = [];
  const upto = Number(process.env.LEVELS ?? LEVELS.length);
  const keep = Number(process.env.KEEP ?? 0);
  for (let i = 0; i < upto; i++) {
    const id = LEVELS[i]!.id;
    const target = targetHours(i);
    const trial = (t: number): { hours: number; p: Profile; clock: { now: number; seed: number }; runs: number } => {
      LEVEL_TUNE[id] = t;
      const pc = JSON.parse(JSON.stringify(p)) as Profile;
      const cc = { ...clock };
      // a factor the bot can't clear in 40 runs is far too hard; cutting it off there keeps calibration quick
      const log = playLevel(pc, bot, cc, 40);
      return { hours: log.hours, p: pc, clock: cc, runs: log.runs };
    };
    // bisection on log(tune)
    let lo = Math.log(0.05);
    let hi = Math.log(1e5);
    const kept = i < keep ? LEVEL_TUNE[id] : undefined;
    let bestT = kept ?? 1;
    let best = trial(bestT);
    for (let k = 0; kept === undefined && k < 11; k++) {
      const mid = (lo + hi) / 2;
      const r = trial(Math.exp(mid));
      if (Math.abs(Math.log(r.hours / target)) < Math.abs(Math.log(best.hours / target))) {
        best = r;
        bestT = Math.exp(mid);
      }
      if (r.hours < target) lo = mid;
      else hi = mid;
    }
    tune[id] = Number(bestT.toFixed(4));
    LEVEL_TUNE[id] = tune[id]!;
    p = best.p;
    clock = best.clock;
    lines.push(`${id}: tune ${tune[id]} → ${best.hours.toFixed(2)} h (target ${target.toFixed(2)}), ${best.runs} runs, total ${(clock.now / 3600000).toFixed(1)} h`);
    writeFileSync(`${process.env.TEMP}/calibrate.txt`, lines.join('\n'));
  }
  const body = Object.entries(tune).map(([k, v]) => `  ${k}: ${v},`).join('\n');
  writeFileSync(
    'src/data/curve.ts',
    `// Per-level difficulty factors calibrated by the balance simulator (tests/sim/calibrate.sim.ts). Multiplies predator\n// nerve on that level so the steady bot's time per level matches the pacing targets in docs/DESIGN.md §11.\n// Regenerate after changing balance numbers: npx vitest run --config vitest.sim.config.ts tests/sim/calibrate.sim.ts\nexport const LEVEL_TUNE: Record<string, number> = {\n${body}\n};\n`,
  );
});
