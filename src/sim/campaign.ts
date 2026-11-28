// The headless balance simulator: bots at three skill levels play the real rules (src/core/run.ts) through the
// campaign, spending acorns, running research on a simulated clock, adopting visitors and choosing teams. It measures
// time per level, runs per level, walls, and how often something becomes affordable.
import { B } from '../data/balance';
import { LEVELS } from '../data/levels';
import { RESEARCH } from '../data/research';
import { SPECIES_BY_ID } from '../data/species';
import { WORKSHOP } from '../data/workshop';
import type { ScareType } from '../data/types';
import { adoptVisitor, buildSetup, buyTrack, canBuy, features, finishRun, frontier, isCleared, levelRec, researchAvailable, researchCost, researchSlots, startResearch, teamSize, tickResearch, trackCost, trackMaxed, trackUnlocked, unlockedSpecies } from '../core/meta';
import { defaultProfile, type Profile } from '../core/profile';
import { Run } from '../core/run';
import { stackType, topOf } from '../core/stats';
import { charmScore } from '../core/charms';
import { charmSlots, settlePending, validTeam } from '../core/meta';

export type Skill = 'careless' | 'steady' | 'clever';

export interface BotConfig {
  skill: Skill;
  /** game speed the bot plays at (real time = game time / speed) */
  speed: number;
  /** real seconds spent between runs (menus, upgrades, a breather) */
  between: number;
  dt: number;
}

export const BOTS: Record<Skill, BotConfig> = {
  careless: { skill: 'careless', speed: 1.5, between: 40, dt: 1 / 10 },
  steady: { skill: 'steady', speed: 2, between: 50, dt: 1 / 10 },
  clever: { skill: 'clever', speed: 2, between: 60, dt: 1 / 10 },
};

export interface RunLog {
  level: string;
  wave: number;
  cleared: boolean;
  gameSec: number;
  realSec: number;
  acorns: number;
  combos: number;
  chain: number;
}

export interface LevelLog {
  level: string;
  runs: number;
  hours: number;
  firstWave: number;
  waves: number[];
}

export interface CampaignResult {
  skill: Skill;
  levels: LevelLog[];
  runs: RunLog[];
  totalHours: number;
  purchases: number[]; // real seconds at each workshop purchase
  combos: number;
  profile: Profile;
}

const PREFERRED_BASES = new Set(['babypanda', 'redpanda', 'capybara', 'cat', 'lamb', 'fennec', 'puppy', 'quokka']);

/** in-run play beyond the automation: the clever bot rearranges stacks */
function cleverTick(run: Run, prefer: ScareType[]): void {
  const s = run.s;
  for (const st of s.stacks) {
    if (!st || st.members.length < 2) continue;
    const m = st.members;
    // best top: the highest level critter of a preferred type
    let bestI = m.length - 1;
    let bestScore = -1;
    m.forEach((c, i) => {
      const t = SPECIES_BY_ID[c.sp]!.top.type;
      const score = c.lv * 10 + (prefer.indexOf(t) >= 0 ? 5 - prefer.indexOf(t) : 0);
      if (score > bestScore) {
        bestScore = score;
        bestI = i;
      }
    });
    if (bestI !== m.length - 1) {
      run.reorder(st.spot, bestI, 1);
      return;
    }
    // a good base at the bottom
    if (m.length >= 3 && !PREFERRED_BASES.has(m[0]!.sp)) {
      const j = m.findIndex((c, i) => i > 0 && i < m.length - 1 && PREFERRED_BASES.has(c.sp));
      if (j > 0) {
        run.reorder(st.spot, j, -1);
        return;
      }
    }
  }
}

function useBigFriend(run: Run): void {
  if (!run.bigFriendReady()) return;
  const s = run.s;
  const big = s.preds.some((p) => p.state === 0 && p.boss > 0 && p.d > 4);
  if (big || s.snacks < s.snacksMax * 0.5) run.useBigFriend();
}

export function playRun(p: Profile, levelId: string, star: number, seed: number, bot: BotConfig): { run: Run; gameSec: number } {
  const setup = buildSetup(p, { levelId, star, seed });
  // bots always use the automation they have, and the careless bot uses only that
  setup.options.autoCall = true;
  setup.options.autoMerge = true;
  setup.options.autoTreat = true;
  setup.options.autoInvite = bot.skill !== 'careless';
  setup.options.autoBoost = bot.skill !== 'careless';
  setup.options.waitForMe = false;
  const run = Run.create(setup);
  const prefer = preferredTypes(p);
  let think = 0;
  while (!run.s.over && run.s.t < 3 * 3600) {
    run.step(bot.dt);
    run.events.length = 0;
    think -= bot.dt;
    if (think <= 0) {
      think = bot.skill === 'clever' ? 1 : 3;
      if (bot.skill === 'clever') cleverTick(run, prefer);
      if (bot.skill !== 'careless') useBigFriend(run);
      if (!run.s.setup.options.autoMerge) run.autoMergeOnce();
    }
    if (run.s.offer) run.autoPickTreat();
  }
  return { run, gameSec: run.s.t };
}

/** scare types the profile is strongest in (workshop levels), strongest first */
function preferredTypes(p: Profile): ScareType[] {
  const types: ScareType[] = ['pesky', 'loud', 'spooky', 'startle', 'aww'];
  const lv = (t: ScareType): number => p.workshop[`w-${t}`] ?? 0;
  return types.sort((a, b) => lv(b) - lv(a));
}

function spend(p: Profile, bot: BotConfig, now: number, purchases: number[]): void {
  // research first (it runs while playing)
  tickResearch(p, now);
  const slots = researchSlots(p);
  for (let i = 0; i < slots; i++) {
    if (p.research.slots[i]) continue;
    const avail = RESEARCH.filter((r) => researchAvailable(p, r) && researchCost(p, r) <= p.acorns * (bot.skill === 'careless' ? 0.3 : 0.5));
    if (!avail.length) continue;
    // features first, then the cheapest
    avail.sort((a, b) => (b.unlocks ? 1 : 0) - (a.unlocks ? 1 : 0) || researchCost(p, a) - researchCost(p, b));
    startResearch(p, avail[0]!.id, i, now);
  }
  // pebble upgrades
  // (the bots play with five species: a bigger team is a player's choice, so it never shifts the pacing)
  for (const t of WORKSHOP.filter((w) => w.currency === 'pebbles' && w.id !== 'w-team')) while (canBuy(p, t)) buyTrack(p, t.id);
  // acorns: the cheapest track over and over (clever: weighted to its preferred types)
  const prefer = preferredTypes(p);
  for (let guard = 0; guard < 2000; guard++) {
    const opts = WORKSHOP.filter((t) => t.currency === 'acorns' && trackUnlocked(p, t) && !trackMaxed(p, t));
    if (!opts.length) break;
    const score = (t: (typeof opts)[number]): number => {
      let c = trackCost(p, t);
      if (bot.skill === 'clever' && t.group === 'scare') {
        const ty = t.id.slice(2) as ScareType;
        const i = prefer.indexOf(ty);
        if (i >= 0) c *= [0.5, 0.7, 1, 1.4, 1.8][i]!;
      }
      if (bot.skill === 'careless') c *= 1 + ((t.id.length * 7) % 5) * 0.3;
      return c;
    };
    opts.sort((a, b) => score(a) - score(b));
    const t = opts[0]!;
    if (!canBuy(p, t)) break;
    buyTrack(p, t.id);
    purchases.push(now / 1000);
  }
  // keep every charm found, then hang the best ones on the team
  if (p.charms.chest.length > 900) {
    const team = validTeam(p);
    p.charms.chest.sort((a, b) => charmScore(b, team) - charmScore(a, team));
    p.charms.chest.length = 600;
  }
  settlePending(p);
  wearBest(p);
  // adopt every visitor; use the newest Big Friend; set the team
  while (p.visitors.pending.length) adoptVisitor(p, 0);
  if (p.bigOnes.length) p.bigFriend = p.bigOnes[p.bigOnes.length - 1]!;
  const unlocked = unlockedSpecies(p);
  const n = Math.min(teamSize(p), B.teamMin);
  if (bot.skill === 'clever') {
    // favour species that cover the types it is strongest in, plus one of each other type
    const byType = (t: ScareType) => unlocked.filter((sp) => SPECIES_BY_ID[sp]!.top.type === t);
    const team: string[] = [];
    for (const t of prefer) for (const sp of byType(t)) if (team.length < n && !team.includes(sp) && team.filter((x) => SPECIES_BY_ID[x]!.top.type === t).length < 2) team.push(sp);
    for (const sp of unlocked) if (team.length < n && !team.includes(sp)) team.push(sp);
    p.team = team;
  } else if (bot.skill === 'steady') p.team = unlocked.slice(-n);
  else p.team = unlocked.slice(0, n);
}

/** wear the four charms that suit the team best (the bots' choice) */
export function wearBest(p: Profile): void {
  const team = validTeam(p);
  const ranked = [...p.charms.chest].sort((a, b) => charmScore(b, team) - charmScore(a, team));
  p.charms.worn = ranked.slice(0, charmSlots()).map((c) => c.id);
}

export function campaign(bot: BotConfig, opts: { maxHours: number; levels?: number; seed?: number; onLevel?: (l: LevelLog) => void }): CampaignResult {
  const p = defaultProfile(0);
  p.settings.waitForMe = false;
  let now = 0; // ms
  const runs: RunLog[] = [];
  const levels: LevelLog[] = [];
  const purchases: number[] = [];
  const maxLevels = opts.levels ?? LEVELS.length;
  let cur: LevelLog | null = null;
  let levelStart = 0;
  let seed = opts.seed ?? 1;
  while (now / 3600000 < opts.maxHours) {
    const lv = frontier(p);
    const idx = LEVELS.findIndex((l) => l.id === lv);
    if (idx >= maxLevels || (idx === LEVELS.length - 1 && isCleared(p, lv))) break;
    if (!cur || cur.level !== lv) {
      cur = { level: lv, runs: 0, hours: 0, firstWave: 0, waves: [] };
      levelStart = now;
    }
    spend(p, bot, now, purchases);
    const { run, gameSec } = playRun(p, lv, 0, seed++, bot);
    const realSec = gameSec / bot.speed + bot.between;
    now += realSec * 1000;
    tickResearch(p, now);
    const sum = finishRun(p, run.s, now);
    runs.push({ level: lv, wave: sum.wave, cleared: sum.cleared, gameSec, realSec, acorns: sum.acorns, combos: p.journal.combos.length, chain: sum.chain });
    cur.runs++;
    cur.waves.push(sum.wave);
    if (cur.runs === 1) cur.firstWave = sum.wave;
    if (sum.cleared) {
      cur.hours = (now - levelStart) / 3600000;
      levels.push(cur);
      opts.onLevel?.(cur);
      cur = null;
    }
  }
  if (cur) {
    cur.hours = (now - levelStart) / 3600000;
    levels.push(cur);
  }
  void features;
  void levelRec;
  void stackType;
  void topOf;
  void B;
  return { skill: bot.skill, levels, runs, totalHours: now / 3600000, purchases, combos: p.journal.combos.length, profile: p };
}

/** Play the frontier level until it is cleared (or a run cap). Mutates the profile and clock. */
export function playLevel(p: Profile, bot: BotConfig, clock: { now: number; seed: number }, maxRuns = 60): LevelLog {
  const lv = frontier(p);
  const log: LevelLog = { level: lv, runs: 0, hours: 0, firstWave: 0, waves: [] };
  const start = clock.now;
  const purchases: number[] = [];
  while (log.runs < maxRuns) {
    spend(p, bot, clock.now, purchases);
    const { run, gameSec } = playRun(p, lv, 0, clock.seed++, bot);
    clock.now += (gameSec / bot.speed + bot.between) * 1000;
    tickResearch(p, clock.now);
    const sum = finishRun(p, run.s, clock.now);
    log.runs++;
    log.waves.push(sum.wave);
    if (log.runs === 1) log.firstWave = sum.wave;
    if (sum.cleared) break;
  }
  log.hours = (clock.now - start) / 3600000;
  return log;
}

/**
 * The pacing targets (owner's choice, 2026-11-27, after Workshop prices went ×5): L1 0.5 h (a gentle start), L2 1.5 h,
 * then L3 3.6 h and 6% longer each level (×1.8 the first release's pace), flat at 18 h: about 94 h for 18 levels.
 * scripts/calibrate-par.mjs repeats this formula.
 */
export function targetHours(i: number): number {
  if (i === 0) return 0.5;
  if (i === 1) return 1.5;
  return Math.min(18, 3.6 * Math.pow(1.06, i - 2));
}
