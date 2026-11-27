import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { Run, type RunSetup } from '../../src/core/run';
import { TREATS } from '../../src/data/treats';

it('waves per power', () => {
  const out: string[] = [];
  for (const mult of [1, 2, 4, 8, 16]) {
    const waves: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const setup: RunSetup = {
        levelId: process.env.LV ?? 'l1', star: 0, seed, best: 0,
        team: [{ sp: 'raccoon', leader: 'rascal' }, { sp: 'quokka', leader: 'sunny' }, { sp: 'puppy', leader: 'biscuit' }, { sp: 'bunny', leader: 'clover' }, { sp: 'hedgehog', leader: 'spud' }],
        meta: [{ mod: { k: 'power', x: mult }, layer: 'test' }], mightFor: {}, friends: {}, startWave: 1, startBerries: 0, discovered: [],
        treatPool: TREATS.filter((t) => !t.unlock).map((t) => t.id),
        options: { autoCall: true, autoCallReserve: 0, autoMerge: true, autoTreat: true, favourites: [], autoBoost: true, autoBoostType: 'auto', autoInvite: true, waitForMe: false },
      };
      const run = Run.create(setup);
      while (!run.s.over && run.s.t < 4000) {
        run.step(1 / 15);
        run.events.length = 0;
      }
      waves.push(run.s.wave);
    }
    const avg = waves.reduce((a, b) => a + b, 0) / waves.length;
    out.push(`×${mult}: avg wave ${avg.toFixed(1)}  [${waves.join(' ')}]`);
  }
  writeFileSync(`${process.env.TEMP}/smoke.txt`, out.join('\n'));
});
