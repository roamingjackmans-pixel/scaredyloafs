// The run's rules: merging, moving, undo, waves, stampedes, determinism, saving mid-run, rewards, research offline.
import { describe, expect, it } from 'vitest';
import { B } from '../../src/data/balance';
import { buildSetup, finishRun, startResearch, teamSize, tickResearch, validTeam } from '../../src/core/meta';
import { fmt } from '../../src/core/num';
import { defaultProfile } from '../../src/core/profile';
import { Run } from '../../src/core/run';
import { activeCombos, computeBoard, scarePerSec } from '../../src/core/stats';

function freshRun(seed = 7, level = 'l1') {
  const p = defaultProfile(0);
  const setup = buildSetup(p, { levelId: level, star: 0, seed });
  setup.options.waitForMe = false;
  return { p, run: Run.create(setup) };
}

describe('numbers', () => {
  it('are big but readable, never scientific', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(1234)).toBe('1.2K');
    expect(fmt(45678)).toBe('45K');
    expect(fmt(4.5e6)).toBe('4.5M');
    expect(fmt(7.8e9)).toBe('7.8B');
    expect(fmt(3.1e12)).toBe('3.1T');
    expect(fmt(2e15)).toBe('2Qa');
    for (let e = 0; e < 300; e += 7) expect(fmt(Math.pow(10, e) * 3.3)).not.toMatch(/e\+|e-/);
  });
});

describe('stacks', () => {
  it('identical critters on top merge into a stronger one', () => {
    const { run } = freshRun();
    run.s.invites = 5;
    expect(run.invite('raccoon', 0)).toBe(true);
    expect(run.invite('raccoon', 0)).toBe(true);
    const st = run.s.stacks[0]!;
    expect(st.members.length).toBe(1);
    expect(st.members[0]!.lv).toBe(2);
    expect(run.s.rec.merges).toBe(1);
  });

  it('merges cascade like stacked dice', () => {
    const { run } = freshRun();
    run.s.invites = 9;
    run.invite('bunny', 1); // b1
    run.invite('puppy', 1); // b1 p1
    run.invite('puppy', 1); // b1 p2
    run.s.stacks[1]!.members.push({ uid: 999, sp: 'puppy', lv: 1 }); // b1 p2 p1
    run.invite('puppy', 1); // p1 + p1 -> p2, then p2 + p2 -> p3
    const m = run.s.stacks[1]!.members;
    expect(m.map((c) => `${c.sp}${c.lv}`)).toEqual(['bunny1', 'puppy3']);
  });

  it('moving to an empty spot costs a small fee, and undo gives it back', () => {
    const { run } = freshRun();
    run.s.invites = 3;
    run.invite('hedgehog', 2);
    run.s.berries = 100;
    const fee = run.moveFee(2, 0, 3);
    expect(fee).toBeGreaterThan(0);
    expect(run.move(2, 0, 3)).toBe(true);
    expect(run.s.berries).toBe(100 - fee);
    expect(run.s.stacks[2]).toBeNull();
    expect(run.undo()).toBe(true);
    expect(run.s.berries).toBe(100);
    expect(run.s.stacks[2]!.members.length).toBe(1);
  });

  it('a stack cannot grow past its height cap', () => {
    const { run } = freshRun();
    run.s.invites = 9;
    for (const sp of ['raccoon', 'quokka', 'puppy']) run.invite(sp, 4);
    expect(run.s.stacks[4]!.members.length).toBe(3);
    expect(run.invite('bunny', 4)).toBe(false);
  });

  it('a red panda base lets its stack be taller', () => {
    const { run } = freshRun();
    run.s.setup.team.push({ sp: 'redpanda', leader: 'maple' });
    run.s.invites = 9;
    for (const sp of ['redpanda', 'quokka', 'puppy', 'bunny']) run.invite(sp, 5);
    expect(run.s.stacks[5]!.members.length).toBe(4);
  });

  it('combos are recognised when built', () => {
    const combos = activeCombos([{ spot: 0, terrain: 'grass', neighbours: [], members: [{ uid: 1, sp: 'hedgehog', lv: 1 }, { uid: 2, sp: 'raccoon', lv: 1 }, { uid: 3, sp: 'raccoon', lv: 1 }] }]);
    expect(combos.has('pietower')).toBe(true);
    const none = activeCombos([{ spot: 0, terrain: 'grass', neighbours: [], members: [{ uid: 1, sp: 'raccoon', lv: 1 }] }]);
    expect(none.has('pietower')).toBe(false);
  });

  it('taller stacks are scarier than the same critter alone, and cast longer shadows', () => {
    const env = { night: false, mods: [], quirks: {}, mightFor: () => 1, friendFor: () => 1, baseHeightCap: 3 };
    const tall = computeBoard([{ spot: 0, terrain: 'grass', neighbours: [], members: [{ uid: 1, sp: 'puppy', lv: 1 }, { uid: 2, sp: 'puppy', lv: 1 }, { uid: 3, sp: 'cat', lv: 1 }] }], env).stats.get(0)!;
    const lone = computeBoard([{ spot: 0, terrain: 'grass', neighbours: [], members: [{ uid: 3, sp: 'cat', lv: 1 }] }], env).stats.get(0)!;
    expect(tall.type).toBe('startle');
    expect(tall.power).toBeGreaterThan(lone.power * 2);
    expect(tall.shadowLen).toBeGreaterThan(lone.shadowLen);
  });
});

describe('a run', () => {
  it('plays deterministically from its seed and saves/resumes exactly mid-wave', () => {
    const a = freshRun(42).run;
    const b = freshRun(42).run;
    for (let i = 0; i < 600; i++) {
      if (i % 60 === 0) {
        a.call();
        b.call();
      }
      a.step(1 / 30);
      b.step(1 / 30);
    }
    expect(JSON.stringify(a.save())).toBe(JSON.stringify(b.save()));
    const c = Run.load(a.save());
    for (let i = 0; i < 600; i++) {
      if (i % 60 === 0) {
        a.call();
        c.call();
      }
      a.step(1 / 30);
      c.step(1 / 30);
    }
    expect(c.s.wave).toBe(a.s.wave);
    expect(c.s.berries).toBe(a.s.berries);
    expect(c.s.rec.scared).toBe(a.s.rec.scared);
  });

  it('predators flee and stampede; the run ends warmly and pays', () => {
    const { run, p } = freshRun(3);
    run.s.setup.options.autoCall = true;
    run.s.setup.options.autoMerge = true;
    run.s.setup.options.autoTreat = true;
    let maxChain = 0;
    while (!run.s.over && run.s.t < 4000) {
      run.step(1 / 15);
      for (const e of run.events) if (e.t === 'chain') maxChain = Math.max(maxChain, e.n as number);
      run.events.length = 0;
    }
    expect(run.s.over).toBe(true);
    expect(run.s.rec.scared).toBeGreaterThan(50);
    expect(maxChain).toBeGreaterThanOrEqual(2);
    const before = p.acorns;
    const sum = finishRun(p, run.s);
    expect(sum.acorns).toBeGreaterThan(0);
    expect(p.acorns - before).toBe(sum.acorns);
    expect(sum.moments.length).toBeGreaterThan(0);
    expect(p.levels.l1!.best[0]).toBe(sum.wave);
  });

  it('waits for a treat pick, and the pick changes the run', () => {
    const { run } = freshRun(5);
    run.s.setup.options.autoCall = true;
    run.s.setup.options.autoMerge = true;
    while (!run.s.offer && run.s.t < 600) {
      run.step(1 / 15);
      run.events.length = 0;
    }
    expect(run.s.offer).not.toBeNull();
    const t = run.s.t;
    run.step(1 / 15);
    expect(run.s.t).toBe(t);
    expect(run.pickTreat(0)).toBe(true);
    expect(run.s.treats.length).toBe(1);
  });
});

describe('research', () => {
  it('finishes while the game is closed and waits for you', () => {
    const p = defaultProfile(0);
    p.acorns = 1000;
    expect(startResearch(p, 'r-pesky', 0, 0)).toBe(true);
    expect(tickResearch(p, 60_000)).toEqual([]);
    expect(tickResearch(p, 24 * 3600_000)).toEqual(['r-pesky']);
    expect(p.research.done['r-pesky']).toBe(1);
  });
});

describe('holds wear off', () => {
  // a wall of knockback or a stream of coos slows predators a lot, but never holds them forever
  const setupRun = (): { run: Run; p: Record<string, any>; any: any } => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 3 }));
    const any = run as any;
    any.spawn({ at: 0, kind: 'badger', boss: 0, wave: 1 });
    const p = run.s.preds[run.s.preds.length - 1] as unknown as Record<string, any>;
    p.d = 20;
    return { run, p, any };
  };
  it('knockback stops after a few tiles in all', () => {
    const { p, any } = setupRun();
    for (let i = 0; i < 50; i++) any.knockBack(p, 0.4);
    expect(p.d).toBeCloseTo(20 - B.knockMax, 5);
  });
  it('each coo in a row holds for less', () => {
    const { run, p, any } = setupRun();
    run.ensureStats();
    const stat = [...run.stats.values()][0] ?? { coo: 0.8, vs: {} };
    const holds: number[] = [];
    for (let i = 0; i < 4; i++) {
      p.coo = 0;
      any.coo(p, 0, 1, { ...stat, coo: 0.8, vs: {} }, 1);
      holds.push(p.coo);
    }
    expect(holds[1]).toBeLessThan(holds[0]!);
    expect(holds[3]).toBeLessThan(holds[1]!);
  });
});

describe('scared predators vanish where they stand', () => {
  it('no running back: a puff, then gone', () => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 5 }));
    const any = run as any;
    any.spawn({ at: 0, kind: 'badger', boss: 0, wave: 1 });
    const p = run.s.preds[run.s.preds.length - 1] as unknown as Record<string, any>;
    p.d = 12;
    for (let i = 0; i < 5; i++) run.step(1 / 30);
    p.nerve = 0;
    run.step(1 / 30);
    expect(p.state).toBe(1);
    const d = p.d;
    for (let i = 0; i < Math.ceil((B.poofSeconds / 2) * 30); i++) run.step(1 / 30);
    expect(p.d).toBe(d);
    for (let i = 0; i < Math.ceil(B.poofSeconds * 30) + 2; i++) run.step(1 / 30);
    expect(p.state).toBe(2);
  });
});

describe('leopards dropping out of the trees', () => {
  it('each lands somewhere new, and cannot be scared until it has landed', () => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l8', star: 0, seed: 5 }));
    const any = run as any;
    run.s.waveAt = 1e9;
    const spots: number[] = [];
    for (let i = 0; i < 8; i++) {
      any.spawn({ at: 0, kind: 'leopard', boss: 0, wave: 5 });
      const p = run.s.preds[run.s.preds.length - 1]!;
      spots.push(p.d / run.map.routes[p.route]!.length);
      expect(p.land).toBe(B.dropLand);
    }
    for (const f of spots) {
      expect(f).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(f).toBeLessThanOrEqual(0.45 + 1e-9);
    }
    // no two in a row land in the same place
    for (let i = 1; i < spots.length; i++) expect(Math.abs(spots[i]! - spots[i - 1]!)).toBeGreaterThan(0.01);
    const p = run.s.preds[0]!;
    const d = p.d;
    expect(any.targetable(p)).toBe(false);
    p.nerve = 0;
    run.step(B.dropLand / 2);
    expect(p.state).toBe(0); // still landing: not scared off, not walking
    expect(p.d).toBe(d);
    run.step(B.dropLand);
    expect(p.state).toBe(1); // landed, and the scare it had coming lands too
  });
});

describe('how the scaring was done', () => {
  it('each scare type gets its share, and the shares add up to the whole', () => {
    const p = defaultProfile(0);
    const run = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: 9 }));
    run.s.berries = 500;
    for (let i = 0; i < 8; i++) run.call();
    for (let i = 0; i < 30 * 120; i++) {
      run.step(1 / 30);
      if (run.s.offer) run.pickTreat(0);
      if (run.s.over) break;
    }
    run.s.over = true;
    const sum = finishRun(p, run.s);
    expect(sum.scareShare.length).toBeGreaterThan(0);
    const total = sum.scareShare.reduce((a, [, f]) => a + f, 0);
    expect(total).toBeCloseTo(1, 6);
    for (let i = 1; i < sum.scareShare.length; i++) expect(sum.scareShare[i]![1]).toBeLessThanOrEqual(sum.scareShare[i - 1]![1]);
  });
});

describe('the final boss', () => {
  it('ends the run if it reaches the village', () => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 4 }));
    const any = run as any;
    any.spawn({ at: 0, kind: 'badger', boss: 2, wave: 100, big: run.level.bigOne });
    const p = run.s.preds[run.s.preds.length - 1] as unknown as Record<string, any>;
    expect(p.boss).toBe(2);
    p.nerve = p.max = 1e12;
    any.reachVillage(p);
    expect(run.s.over).toBe(true);
    expect(run.s.bigOneWon).toBe(true);
    expect(run.s.cleared).toBe(false);
  });
});

describe('winning a level', () => {
  it('the Big One is never scared off: it makes friends where it stands, everyone else goes home, and the run is won', () => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 6 }));
    const any = run as any;
    run.s.wave = 100;
    for (let i = 0; i < 6; i++) any.spawn({ at: 0, kind: 'badger', boss: 0, wave: 100 });
    any.spawn({ at: 0, kind: 'badger', boss: 2, wave: 100, big: run.level.bigOne });
    run.s.spawnQ.push({ at: run.s.t + 5, kind: 'badger', boss: 0, wave: 100 });
    const big = run.s.preds.find((x) => x.boss === 2)!;
    // past halfway down its path (before that it won't give in)
    big.d = run.map.routes[big.route]!.length * 0.6;
    big.nerve = 0;
    run.step(1 / 30);
    expect(run.s.cleared).toBe(true);
    expect(big.state).toBe(3);
    const at = { x: big.x, y: big.y };
    expect(run.s.preds.filter((x) => x.state === 0)).toHaveLength(0);
    expect(run.s.spawnQ).toHaveLength(0);
    // it sits with you a moment (not puffing away, not moving), then the level counts as cleared
    for (let i = 0; i < 30; i++) run.step(1 / 30);
    expect(run.s.over).toBe(false);
    expect(big.state).toBe(3);
    expect({ x: big.x, y: big.y }).toEqual(at);
    for (let i = 0; i < 30 * B.friendSeconds; i++) run.step(1 / 30);
    expect(run.s.over).toBe(true);
    expect(big.state).toBe(3);
    expect(run.s.bigOneWon).toBeFalsy();
  });
});

describe('the Big One puts up a real fight', () => {
  it('will not give in before it is halfway down its path, however strong the stacks', () => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 6 }));
    const any = run as any;
    run.s.wave = 100;
    any.spawn({ at: 0, kind: 'badger', boss: 2, wave: 100, big: run.level.bigOne });
    const big = run.s.preds.find((x) => x.boss === 2)!;
    const len = run.map.routes[big.route]!.length;
    big.d = len * 0.25;
    big.nerve = -1e9;
    run.step(1 / 30);
    expect(big.state).toBe(0);
    // a quarter of the way down: it still has half its nerve
    expect(big.nerve / big.max).toBeGreaterThan(0.45);
    expect(run.s.cleared).toBe(false);
    big.d = len * 0.5;
    big.nerve = 0;
    run.step(1 / 30);
    expect(big.state).toBe(3);
  });
});

describe('team size', () => {
  it('a team has at least five; the Bigger Picnic Rug makes room for more, by choice', () => {
    const p = defaultProfile(0);
    for (const k of Object.keys(p.species)) p.species[k]!.unlocked = true;
    const all = Object.keys(p.species);
    p.team = all.slice(0, 2);
    // topped up to five, never past
    expect(validTeam(p)).toHaveLength(5);
    p.workshop['w-team'] = 2;
    expect(teamSize(p)).toBe(7);
    p.team = all.slice(0, 5);
    expect(validTeam(p)).toHaveLength(5);
    p.team = all.slice(0, 9);
    expect(validTeam(p)).toEqual(all.slice(0, 7));
    expect(buildSetup(p, { levelId: 'l1', star: 0, seed: 1 }).team).toHaveLength(7);
  });
});

describe('team picker scare', () => {
  it('a stack preview matches the real stats, and a stack of three outscares one alone', () => {
    const p = defaultProfile(0);
    const run = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: 1 }));
    const alone = run.previewStack([{ uid: 1, sp: 'raccoon', lv: 1 }]);
    const three = run.previewStack([1, 2, 3].map((uid) => ({ uid, sp: 'raccoon', lv: 1 })));
    expect(alone.type).toBe('pesky');
    expect(three.power).toBeGreaterThan(alone.power * 2);
    expect(three.targets).toBeGreaterThan(alone.targets);
    expect(scarePerSec(alone)).toBeCloseTo((alone.power * B.scare.pesky.power * alone.focus * alone.rate) / B.scare.pesky.every);
  });
});

describe('time of day', () => {
  it('the picked time sets which way shadows fall; no pick keeps the level own light', () => {
    const p = defaultProfile(0);
    const plain = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: 1 }));
    expect(plain.s.setup.sun).toBeUndefined();
    p.sunPick.l1 = 'noon';
    const setup = buildSetup(p, { levelId: 'l1', star: 0, seed: 1 });
    expect(setup.sun).toBe(270);
    const run = Run.create(setup);
    run.s.invites = 5;
    const spot = run.map.spots.findIndex((sp) => sp.terrain === 'grass');
    expect(run.invite('bunny', spot)).toBe(true);
    const sh = run.shadowOf(spot)!;
    // noon: shadows fall straight up
    expect(sh.dx).toBeCloseTo(0);
    expect(sh.dy).toBeCloseTo(-1);
  });
});

describe('freezes', () => {
  const walk = (freezeEvery: number | null, seconds: number): { d: number; firstStop: number } => {
    const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 3 }));
    const any = run as any;
    run.s.wave = 30;
    run.s.waveAt = 1e9;
    any.spawn({ at: 0, kind: 'badger', boss: 0, wave: 30 });
    const p = run.s.preds[0]!;
    p.nerve = p.max = 1e12;
    any.freezeP(p, 1);
    let firstStop = -1;
    const d0 = p.d;
    let next = freezeEvery ?? 1e9;
    for (let t = 0; t < seconds; t += 0.05) {
      run.step(0.05);
      if (t < 0.35 && firstStop < 0 && p.d > d0 + 1e-6) firstStop = t;
      if (freezeEvery !== null && t >= next) {
        any.freezeP(p, 1);
        next += freezeEvery;
      }
    }
    return { d: p.d - d0, firstStop };
  };
  it('the first freeze stops it dead; a stream of freezes holds it to a fifth of its speed, never zero', () => {
    const free = (() => {
      const run = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 3 }));
      const any = run as any;
      run.s.wave = 30;
      run.s.waveAt = 1e9;
      any.spawn({ at: 0, kind: 'badger', boss: 0, wave: 30 });
      const p = run.s.preds[0]!;
      p.nerve = p.max = 1e12;
      for (let t = 0; t < 12; t += 0.05) run.step(0.05);
      return p.d;
    })();
    const held = walk(0.4, 12);
    expect(held.firstStop).toBe(-1);
    const share = held.d / free;
    expect(share).toBeGreaterThan(0.15);
    expect(share).toBeLessThan(0.25);
  });
});

