// Playstyle balance: each style's four species, played by a bot that builds that style (the right tops on top, the
// right bases at the bottom), on several maps, at the same power. Also measures what one Starlight charm whose perks
// suit the style adds. Used by tests/sim/styles.sim.ts and the balance report.
import { PERKS } from '../data/charms';
import { SPECIES_BY_ID } from '../data/species';
import { STYLES, type StyleDef } from '../data/styles';
import { charmMods, type Charm } from '../core/charms';
import { buildSetup } from '../core/meta';
import { defaultProfile } from '../core/profile';
import { Run } from '../core/run';

/** which of a style's species belong on top, and which make good bases */
export const STYLE_PLAN: Record<string, { tops: string[]; bases: string[] }> = {
  control: { tops: ['raccoon', 'otter'], bases: ['piglet', 'lamb'] },
  flurry: { tops: ['hamster', 'chipmunk', 'ferret', 'cat'], bases: ['cat', 'ferret'] },
  bulwark: { tops: ['hedgehog', 'babypanda', 'capybara', 'duckling'], bases: ['babypanda', 'capybara'] },
  shadow: { tops: ['bunny', 'owlet', 'redpanda'], bases: ['fennec', 'redpanda'] },
  cuddle: { tops: ['quokka', 'puppy', 'lamb', 'duckling'], bases: ['quokka', 'duckling'] },
};

/** move a Spooky stack to the empty spot whose shadow covers the most path (bottom critter first, so order holds) */
export function placeShadows(run: Run): boolean {
  run.ensureStats();
  for (const st of run.s.stacks) {
    if (!st || run.stats.get(st.spot)?.type !== 'spooky') continue;
    const here = run.shadowCoverage(st.spot, st.spot);
    let best = -1;
    let bestCov = here * 1.35 + 2;
    for (const to of run.emptySpots()) {
      const cov = run.shadowCoverage(st.spot, to);
      if (cov > bestCov) {
        bestCov = cov;
        best = to;
      }
    }
    if (best < 0 || run.s.berries < run.shuffleFee()) continue;
    const from = st.spot;
    while (run.s.stacks[from]) if (!run.move(from, 0, best)) break;
    run.s.undo = null;
    return true;
  }
  return false;
}

function arrange(run: Run, plan: { tops: string[]; bases: string[] }): void {
  if (placeShadows(run)) return;
  for (const st of run.s.stacks) {
    if (!st || st.members.length < 2) continue;
    const m = st.members;
    const topI = m.length - 1;
    if (!plan.tops.includes(m[topI]!.sp)) {
      const j = m.findIndex((c) => plan.tops.includes(c.sp));
      if (j >= 0 && j < topI) {
        run.reorder(st.spot, j, 1);
        return;
      }
    }
    if (m.length >= 3 && !plan.bases.includes(m[0]!.sp)) {
      const j = m.findIndex((c, i) => i > 0 && i < topI && plan.bases.includes(c.sp));
      if (j > 0) {
        run.reorder(st.spot, j, -1);
        return;
      }
    }
  }
}

/** the best Starlight charm for a style: its three strongest perks at full value */
const BEST: Record<string, string[]> = {
  control: ['c-sp', 'c-slow', 'c-pesky'],
  flurry: ['f-sp', 'f-rate', 'f-pesky'],
  bulwark: ['b-sp', 'b-boss', 'b-courage'],
  shadow: ['s-spooky', 's-len', 's-sp'],
  cuddle: ['u-aww', 'u-bump', 'u-sp'],
};

export function bestCharm(style: StyleDef): Charm {
  const perks = BEST[style.id]!.map((id) => PERKS.find((p) => p.id === id)!).map((p) => ({ p: p.id, v: p.max[1], sp: p.species ? STYLE_PLAN[style.id]!.tops[0] : undefined }));
  return { id: -1, rank: 6, shape: 'star', style: style.id, name: 'test', perks, level: 'l18', look: 0 };
}

export function playStyle(style: StyleDef, level: string, seed: number, power: number, charm?: Charm): number {
  const p = defaultProfile(0);
  for (const sp of style.species) p.species[sp]!.unlocked = true;
  const setup = buildSetup(p, { levelId: level, star: 0, seed });
  setup.team = style.species.map((sp) => ({ sp, leader: SPECIES_BY_ID[sp]!.leaders.find((l) => l.starter)!.id }));
  setup.flash = ['flat'];
  setup.meta.push({ mod: { k: 'power', x: power }, layer: 'sim' });
  if (charm) setup.meta.push(...charmMods(charm));
  Object.assign(setup.options, { autoCall: true, autoMerge: true, autoTreat: true, autoInvite: true, autoBoost: true, waitForMe: false });
  const run = Run.create(setup);
  const plan = STYLE_PLAN[style.id]!;
  let think = 0;
  while (!run.s.over && run.s.t < 3 * 3600) {
    run.step(1 / 10);
    run.events.length = 0;
    think -= 0.1;
    if (think <= 0) {
      think = 1;
      arrange(run, plan);
    }
  }
  return run.s.cleared ? 100 : run.s.wave;
}

export interface StyleResult {
  style: string;
  name: string;
  avg: number;
  byLevel: Record<string, number>;
  withCharm: number;
  charmGain: number;
}

export const STYLE_LEVELS = ['l2', 'l10', 'l13'];

export function styleBalance(power = 0.5, seeds = 6): StyleResult[] {
  return STYLES.map((style) => {
    const byLevel: Record<string, number> = {};
    let total = 0;
    let n = 0;
    let charmTotal = 0;
    const charm = bestCharm(style);
    for (const level of STYLE_LEVELS) {
      let sum = 0;
      for (let s = 1; s <= seeds; s++) {
        const w = playStyle(style, level, s * 101, power);
        sum += w;
        total += w;
        n++;
        charmTotal += playStyle(style, level, s * 101, power, charm);
      }
      byLevel[level] = sum / seeds;
    }
    const avg = total / n;
    const withCharm = charmTotal / n;
    return { style: style.id, name: style.name, avg, byLevel, withCharm, charmGain: withCharm / avg - 1 };
  });
}
