// Fuzzing: random player actions on every level and star tier. Nothing may throw, and the run's invariants hold: stacks
// never exceed their cap or sit empty, money is never negative, nothing turns into NaN, and saves round-trip.
import { describe, expect, it } from 'vitest';
import { BIG_ONES } from '../../src/data/bigones';
import { LEVELS } from '../../src/data/levels';
import { SPECIES } from '../../src/data/species';
import { SCARE_TYPES } from '../../src/data/types';
import { buildSetup, finishRun } from '../../src/core/meta';
import { defaultProfile } from '../../src/core/profile';
import { Rng } from '../../src/core/rng';
import { Run } from '../../src/core/run';

function check(run: Run): void {
  const s = run.s;
  expect(Number.isFinite(s.berries)).toBe(true);
  expect(s.berries).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(s.snacks)).toBe(true);
  for (const st of s.stacks) {
    if (!st) continue;
    expect(st.members.length).toBeGreaterThan(0);
    expect(st.members.length).toBeLessThanOrEqual(run.heightCapOf(st.spot) + 0);
    for (const c of st.members) expect(c.lv).toBeGreaterThanOrEqual(1);
  }
  for (const p of s.preds) {
    expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.d)).toBe(true);
    expect(Number.isNaN(p.nerve)).toBe(false);
  }
  run.ensureStats();
  for (const st of run.stats.values()) expect(Number.isFinite(st.power) && st.power > 0).toBe(true);
}

describe('fuzz', () => {
  for (const level of LEVELS) {
    it(`${level.id}: random play on every star tier`, () => {
      for (const star of [0, 1, 2, 3]) {
        const rng = new Rng(level.id.length * 1000 + star * 17 + level.id.charCodeAt(1));
        const p = defaultProfile(0);
        for (const sp of SPECIES) p.species[sp.id]!.unlocked = true;
        p.team = rng.shuffle(SPECIES.map((s) => s.id)).slice(0, 7);
        p.bigOnes = [rng.pick(BIG_ONES).id];
        p.bigFriend = p.bigOnes[0]!;
        const setup = buildSetup(p, { levelId: level.id, star, seed: rng.int(1e9) });
        setup.startWave = 1 + rng.int(60);
        setup.startBerries = 500 + rng.int(5000);
        setup.meta.push({ mod: { k: 'power', x: 1e6 }, layer: 'fuzz' }); // strong enough to live a while on any level
        setup.options.waitForMe = rng.chance(0.3);
        let run = Run.create(setup);
        for (let i = 0; i < 2500 && !run.s.over; i++) {
          const a = rng.int(16);
          const spots = run.map.spots.length;
          if (a === 0) run.call();
          else if (a === 1) run.invite(rng.pick(run.s.setup.team).sp, rng.int(spots));
          else if (a === 2) {
            const from = rng.int(spots);
            const st = run.s.stacks[from];
            if (st) run.move(from, rng.int(st.members.length), rng.int(spots));
          } else if (a === 3) {
            const st = run.s.stacks[rng.int(spots)];
            if (st) run.reorder(st.spot, rng.int(st.members.length), rng.chance(0.5) ? 1 : -1);
          } else if (a === 4 && rng.chance(0.2)) {
            const st = run.s.stacks[rng.int(spots)];
            if (st) run.sendHome(st.spot, rng.int(st.members.length));
          } else if (a === 5) run.undo();
          else if (a === 6) run.boost(rng.pick(SCARE_TYPES));
          else if (a === 7 && run.s.offer) {
            if (rng.chance(0.3)) run.reroll();
            else if (rng.chance(0.1)) run.skipTreat();
            else run.pickTreat(rng.int(run.s.offer.ids.length));
          } else if (a === 8) run.useBigFriend();
          else if (a === 9) run.go();
          else if (a === 10) run.setTarget(rng.int(spots), rng.pick(['first', 'bravest', 'closest'] as const));
          else if (a === 11) run.autoMergeOnce();
          else if (a === 12 && i % 300 === 0) run = Run.load(JSON.parse(JSON.stringify(run.save())));
          if (run.s.offer && rng.chance(0.5)) run.pickTreat(0);
          for (let k = 0; k < 6; k++) run.step(1 / 15);
          run.events.length = 0;
          if (i % 50 === 0) check(run);
        }
        check(run);
        run.s.over = true;
        const sum = finishRun(p, run.s);
        expect(sum.acorns).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(p.acorns)).toBe(true);
      }
    });
  }
});
