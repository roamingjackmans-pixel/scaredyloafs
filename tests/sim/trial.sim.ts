// One calibration trial, for scripts/calibrate-par.mjs (which runs many of these side by side). Environment:
//   SNAP_IN  profile + clock to start from (a JSON file this script wrote); fresh profile when absent
//   REPLAY   play levels up to this index first, at their curve.ts factors
//   LEVEL, TUNE, MAXRUNS   then play this level index at this factor, giving up after MAXRUNS runs
//   OUT      where to write { p, clock, hours, runs, cleared, lines }
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { LEVEL_TUNE } from '../../src/data/curve';
import { LEVELS } from '../../src/data/levels';
import { isCleared } from '../../src/core/meta';
import { defaultProfile, type Profile } from '../../src/core/profile';
import { BOTS, playLevel, targetHours } from '../../src/sim/campaign';

it('calibration trial', () => {
  const env = process.env;
  let p: Profile;
  let clock: { now: number; seed: number };
  if (env.SNAP_IN) ({ p, clock } = JSON.parse(readFileSync(env.SNAP_IN, 'utf8')) as { p: Profile; clock: { now: number; seed: number } });
  else {
    p = defaultProfile(0);
    p.settings.waitForMe = false;
    clock = { now: 0, seed: 1 };
  }
  const lines: string[] = [];
  const bot = BOTS.steady;
  for (let i = 0; i < Number(env.REPLAY ?? 0); i++) {
    const id = LEVELS[i]!.id;
    if (isCleared(p, id)) continue;
    const log = playLevel(p, bot, clock, 40);
    lines.push(`${id}: tune ${LEVEL_TUNE[id]} → ${log.hours.toFixed(2)} h (target ${targetHours(i).toFixed(2)}), ${log.runs} runs, total ${(clock.now / 3600000).toFixed(1)} h`);
  }
  let hours = 0;
  let runs = 0;
  let cleared = true;
  if (env.LEVEL) {
    const i = Number(env.LEVEL);
    const id = LEVELS[i]!.id;
    LEVEL_TUNE[id] = Number(env.TUNE);
    const log = playLevel(p, bot, clock, Number(env.MAXRUNS ?? 24));
    hours = log.hours;
    runs = log.runs;
    cleared = isCleared(p, id);
  }
  writeFileSync(env.OUT!, JSON.stringify({ p, clock, hours, runs, cleared, lines }));
});
