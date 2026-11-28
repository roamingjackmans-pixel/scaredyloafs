// Progress between runs: workshop, research, unlocks, leaders, friendships, visitors, records, rewards. Pure rules on
// the Profile (no DOM). Every run pays; nothing is lost; nothing decays.
import { DAY_TIME_BY_ID } from '../data/daytime';
import { B, levelOffset } from '../data/balance';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { COMBO_BY_ID } from '../data/combos';
import { MILESTONE_DECOR } from '../data/decor';
import { LEVELS, LEVEL_BY_ID, REGIONS, levelIndex } from '../data/levels';
import { PREDATOR_BY_ID } from '../data/predators';
import { RESEARCH, RESEARCH_BY_ID } from '../data/research';
import { COLORINGS, SPECIES, SPECIES_BY_ID } from '../data/species';
import { TREATS } from '../data/treats';
import type { Feature, ResearchDef, RunStat, ScareType, WorkshopTrack } from '../data/types';
import { SCARE_TYPES } from '../data/types';
import { WORKSHOP, WORKSHOP_BY_ID } from '../data/workshop';
import { fmt } from './num';
import type { LevelRecord, Profile, RunRecord } from './profile';
import { Rng, hashStr } from './rng';
import { charmMods, charmsForRun, rollCharm, sellPrice, type Charm } from './charms';
import { CHARM_SLOTS, CHEST_SIZE } from '../data/charms';
import { PICNIC } from '../data/picnic';
import { pairKey, type RunSetup, type RunState } from './run';
import type { Tagged } from './stats';

// ---------------------------------------------------------------------------------------------------------- levels

export function levelRec(p: Profile, id: string): LevelRecord {
  return (p.levels[id] ??= { best: [0, 0, 0, 0], cleared: [false, false, false, false], runs: 0, milestones: [] });
}

export function isCleared(p: Profile, id: string, star = 0): boolean {
  return !!p.levels[id]?.cleared[star];
}

export function isUnlocked(p: Profile, id: string): boolean {
  if (p.dev?.unlocked) return true;
  const i = levelIndex(id);
  return i === 0 || (i > 0 && isCleared(p, LEVELS[i - 1]!.id));
}

/** the furthest unlocked level */
export function frontier(p: Profile): string {
  let last = LEVELS[0]!.id;
  for (const l of LEVELS) if (isUnlocked(p, l.id)) last = l.id;
  return last;
}

export function clearedCount(p: Profile): number {
  return LEVELS.filter((l) => isCleared(p, l.id)).length;
}

// ---------------------------------------------------------------------------------------------------------- features

export function features(p: Profile): Set<Feature> {
  const out = new Set<Feature>();
  if (isCleared(p, 'l1') || p.dev?.unlocked) out.add('autoCall');
  for (const r of RESEARCH) if (r.unlocks && (p.research.done[r.id] ?? 0) > 0) out.add(r.unlocks);
  if (p.dev?.unlocked) for (const f of ['autoMerge', 'favourites', 'autoBoost', 'scouting', 'autoInvite', 'queue'] as Feature[]) out.add(f);
  return out;
}

// ---------------------------------------------------------------------------------------------------------- workshop

export function trackLevel(p: Profile, id: string): number {
  return p.workshop[id] ?? 0;
}

export function trackMaxed(p: Profile, t: WorkshopTrack): boolean {
  const max = t.costs ? t.costs.length : t.max;
  return max !== undefined && trackLevel(p, t.id) >= max;
}

export function trackUnlocked(p: Profile, t: WorkshopTrack): boolean {
  return !t.unlock || isCleared(p, t.unlock) || !!p.dev?.unlocked;
}

export function trackCost(p: Profile, t: WorkshopTrack): number {
  const lv = trackLevel(p, t.id);
  if (t.costs) return t.costs[lv] ?? Infinity;
  return Math.ceil(t.base * Math.pow(t.r, lv) * (t.currency === 'acorns' ? metaStat(p, 'workshopCost').x * B.workshopPrice : 1));
}

export function canBuy(p: Profile, t: WorkshopTrack): boolean {
  if (trackMaxed(p, t) || !trackUnlocked(p, t)) return false;
  return (t.currency === 'acorns' ? p.acorns : p.pebbles) >= trackCost(p, t);
}

export function buyTrack(p: Profile, id: string): boolean {
  const t = WORKSHOP_BY_ID[id];
  if (!t || !canBuy(p, t)) return false;
  const c = trackCost(p, t);
  if (t.currency === 'acorns') p.acorns -= c;
  else p.pebbles -= c;
  p.workshop[id] = trackLevel(p, id) + 1;
  return true;
}

/** the summed effect of a track at a level: a multiplier (compound) or an added amount */
export function trackEffect(t: WorkshopTrack, lv: number): { x?: number; a?: number } {
  if (lv <= 0) return t.compound ? { x: 1 } : { a: 0 };
  if (t.compound) {
    const bumps = Math.floor(lv / 25);
    const x = Math.pow(1 + t.per.a, lv) * (t.per.a > 0 ? Math.pow(1.1, bumps) : 1);
    return { x };
  }
  let a = t.per.a * lv;
  if (t.cap && a > t.cap) a = t.cap * Math.sqrt(a / t.cap);
  return { a };
}

// ---------------------------------------------------------------------------------------------------------- research

export function researchSlots(p: Profile): number {
  const f = features(p);
  return 2 + (f.has('slot3') ? 1 : 0) + (f.has('slot4') ? 1 : 0);
}

function acornScale(unlock?: string): number {
  const i = unlock ? Math.max(0, levelIndex(unlock)) : 0;
  return Math.pow(B.acornGrowth, levelOffset(i));
}

export function researchCost(p: Profile, r: ResearchDef): number {
  const lv = p.research.done[r.id] ?? 0;
  return Math.ceil(r.cost * Math.pow(1.5, lv) * acornScale(r.unlock));
}

export function researchMs(p: Profile, r: ResearchDef): number {
  const lv = p.research.done[r.id] ?? 0;
  const min = Math.min(B.researchMaxMinutes, r.minutes * Math.pow(1.5, lv));
  return (min * 60000) / metaStat(p, 'researchSpeed').x;
}

export function researchAvailable(p: Profile, r: ResearchDef): boolean {
  const lv = p.research.done[r.id] ?? 0;
  if (lv >= (r.levels ?? 1)) return false;
  if (r.unlock && !isCleared(p, r.unlock) && !p.dev?.unlocked) return false;
  if (r.requires?.some((q) => !(p.research.done[q] ?? 0))) return false;
  // not already running or queued
  if (p.research.slots.some((j) => j?.id === r.id)) return false;
  if (p.research.queues.some((q) => q.includes(r.id))) return false;
  return true;
}

export function startResearch(p: Profile, id: string, slot: number, now = Date.now()): boolean {
  const r = RESEARCH_BY_ID[id];
  if (!r || !researchAvailable(p, r) || slot >= researchSlots(p)) return false;
  const cost = researchCost(p, r);
  if (p.acorns < cost) return false;
  while (p.research.slots.length < researchSlots(p)) p.research.slots.push(null);
  while (p.research.queues.length < researchSlots(p)) p.research.queues.push([]);
  if (p.research.slots[slot]) {
    // queue it (paid now, so the queue never stalls on acorns)
    if (!features(p).has('queue') || p.research.queues[slot]!.length >= B.researchQueue - 1) return false;
    p.acorns -= cost;
    p.research.queues[slot]!.push(id);
    return true;
  }
  p.acorns -= cost;
  p.research.slots[slot] = { id, level: (p.research.done[id] ?? 0) + 1, start: now, dur: researchMs(p, r) };
  return true;
}

export function cancelQueued(p: Profile, slot: number, idx: number): void {
  const id = p.research.queues[slot]?.[idx];
  if (!id) return;
  const r = RESEARCH_BY_ID[id]!;
  p.research.queues[slot]!.splice(idx, 1);
  p.acorns += researchCost(p, r); // a full refund
}

/** Finish research whose time is up (real time, so it also runs while the game is closed). */
export function tickResearch(p: Profile, now = Date.now()): string[] {
  const done: string[] = [];
  for (let i = 0; i < p.research.slots.length; i++) {
    let job = p.research.slots[i];
    while (job && job.start + job.dur <= now) {
      p.research.done[job.id] = Math.max(p.research.done[job.id] ?? 0, job.level);
      done.push(job.id);
      const end = job.start + job.dur;
      const next = p.research.queues[i]?.shift();
      if (next) {
        const r = RESEARCH_BY_ID[next]!;
        job = { id: next, level: (p.research.done[next] ?? 0) + 1, start: end, dur: researchMs(p, r) };
      } else job = null;
      p.research.slots[i] = job;
    }
  }
  return done;
}

// ---------------------------------------------------------------------------------------------------------- mods

/** every permanent modifier, tagged by layer */
export function metaMods(p: Profile): Tagged[] {
  const out: Tagged[] = [];
  for (const t of WORKSHOP) {
    const lv = trackLevel(p, t.id);
    if (!lv) continue;
    const e = trackEffect(t, lv);
    if (e.x !== undefined) out.push({ mod: { k: t.per.k, x: e.x }, layer: `ws-${t.id}` });
    else if (e.a) out.push({ mod: { k: t.per.k, a: e.a }, layer: `ws-${t.id}` });
  }
  for (const r of RESEARCH) {
    const lv = p.research.done[r.id] ?? 0;
    if (!lv || !r.mods) continue;
    for (const m of r.mods) out.push({ mod: { ...m, ...(m.x !== undefined ? { x: Math.pow(m.x, lv) } : {}), ...(m.a !== undefined ? { a: m.a * lv } : {}) }, layer: `rs-${r.id}` });
  }
  for (const id of p.bigOnes) {
    const b = BIG_ONE_BY_ID[id];
    if (b) for (const m of b.home.mods) out.push({ mod: m, layer: `home-${id}` });
  }
  return out;
}

/** a run-wide stat from the profile alone (for costs and timers shown outside runs) */
export function metaStat(p: Profile, k: RunStat): { x: number; a: number } {
  const out = { x: 1, a: 0 };
  for (const t of metaMods(p)) {
    if (t.mod.k !== k) continue;
    if (t.mod.x !== undefined) out.x *= t.mod.x;
    if (t.mod.a !== undefined) out.a += t.mod.a;
  }
  return out;
}

/** the most species a team can hold (at least B.teamMin; the Bigger Picnic Rug adds room) */
export function teamSize(p: Profile): number {
  return B.teamMin + Math.round(metaStat(p, 'teamSize').a);
}

export function heightCap(p: Profile): number {
  return B.heightCap + Math.round(metaStat(p, 'heightCap' as RunStat).a);
}

export function leaderOf(p: Profile, sp: string): string {
  return p.species[sp]?.leader ?? SPECIES_BY_ID[sp]!.leaders[0]!.id;
}

export function mightFor(p: Profile): Record<string, number> {
  const out: Record<string, number> = {};
  for (const sp of SPECIES) {
    const c = p.critters[leaderOf(p, sp.id)];
    let m = 1;
    if (c) {
      m *= Math.pow(1 + B.leaderMight, c.level - 1);
      if (c.coloring) m *= B.rareMight;
    }
    out[sp.id] = m;
  }
  return out;
}

export function friendLevel(points: number): 0 | 1 | 2 {
  return points >= B.bestFriends ? 2 : points >= B.friends ? 1 : 0;
}

export function friendsMult(p: Profile): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.friends)) {
    const lv = friendLevel(v);
    if (lv) out[k] = lv === 2 ? B.bestFriendMult : B.friendMult;
  }
  return out;
}

export function treatPool(p: Profile): string[] {
  return TREATS.filter((t) => !t.unlock || isCleared(p, t.unlock) || p.dev?.unlocked).map((t) => t.id);
}

export function unlockedSpecies(p: Profile): string[] {
  return SPECIES.filter((s) => p.species[s.id]?.unlocked).map((s) => s.id);
}

/** the critters the player has picked so far, without topping up (the team picker shows gaps while swapping) */
export function pickedTeam(p: Profile): string[] {
  const unlocked = new Set(unlockedSpecies(p));
  return p.team.filter((sp, i) => unlocked.has(sp) && p.team.indexOf(sp) === i).slice(0, teamSize(p));
}

/** the fewest species a team can have right now: five, or every critter found if there are fewer */
export function minTeam(p: Profile): number {
  return Math.min(B.teamMin, unlockedSpecies(p).length);
}

/** the team a run uses: the picked critters (up to the team size), topped up to at least five */
export function validTeam(p: Profile): string[] {
  const unlocked = new Set(unlockedSpecies(p));
  const t = p.team.filter((sp, i) => unlocked.has(sp) && p.team.indexOf(sp) === i).slice(0, teamSize(p));
  const min = minTeam(p);
  for (const sp of unlockedSpecies(p)) if (t.length < min && !t.includes(sp)) t.push(sp);
  return t;
}

// ---------------------------------------------------------------------------------------------------------- runs

export interface StartOptions {
  levelId: string;
  star: number;
  seed: number;
  scouting?: boolean;
}

export function scoutStart(p: Profile, levelId: string, star: number): number {
  const best = levelRec(p, levelId).best[star] ?? 0;
  return Math.max(1, Math.floor(best * B.scoutFrac));
}

/** berries a scouted run starts with: roughly what the skipped waves would have paid */
export function scoutBerries(startWave: number): number {
  let b = 0;
  for (let w = 1; w < startWave; w++) {
    const count = Math.min(B.waveCount.cap, Math.floor(B.waveCount.base + B.waveCount.perWave * w));
    b += (count * B.bountyBase * 1.5 + B.waveBonus) * Math.pow(B.bountyGrowth, w - 1);
  }
  return Math.round(b * 0.75);
}

export function buildSetup(p: Profile, o: StartOptions): RunSetup {
  const f = features(p);
  const a = p.auto;
  const easy = a.easyChair;
  const scouting = (o.scouting ?? a.scouting) && f.has('scouting') && (levelRec(p, o.levelId).best[o.star] ?? 0) >= 10;
  const startWave = scouting ? scoutStart(p, o.levelId, o.star) : 1;
  const team = validTeam(p);
  return {
    levelId: o.levelId,
    star: o.star,
    seed: o.seed,
    team: team.map((sp) => ({ sp, leader: leaderOf(p, sp) })),
    bigFriend: p.bigFriend && p.bigOnes.includes(p.bigFriend) ? p.bigFriend : undefined,
    meta: [...metaMods(p), ...wornCharms(p).flatMap((c) => charmMods(c))],
    mightFor: mightFor(p),
    friends: friendsMult(p),
    startWave,
    startBerries: startWave > 1 ? scoutBerries(startWave) : 0,
    discovered: [...p.journal.combos],
    treatPool: treatPool(p),
    best: levelRec(p, o.levelId).best[o.star] ?? 0,
    sun: DAY_TIME_BY_ID[p.sunPick?.[o.levelId] ?? '']?.sun,
    options: {
      autoCall: f.has('autoCall') && (a.autoCall || easy),
      autoCallReserve: a.reserve,
      autoMerge: f.has('autoMerge') && (a.autoMerge || easy),
      autoTreat: f.has('favourites') && (a.autoTreat || easy),
      favourites: a.favourites,
      autoBoost: f.has('autoBoost') && (a.autoBoost || easy),
      autoBoostType: a.autoBoostType,
      autoInvite: f.has('autoInvite') && (a.autoInvite || easy),
      waitForMe: p.settings.waitForMe && !easy,
    },
  };
}

export function acornsForWaves(levelId: string, from: number, to: number, oldBest: number, mult: number): number {
  const off = levelOffset(levelIndex(levelId));
  let total = 0;
  for (let w = from; w <= to; w++) total += B.acornBase * Math.pow(B.acornGrowth, off + w - 1) * (w > oldBest ? B.acornNewBest : 1);
  return Math.floor(total * mult);
}

// ---------------------------------------------------------------------------------------------------------- charms

export function charmSlots(): number {
  return CHARM_SLOTS;
}

/** the charms being worn: up to four, and each one works for every critter on the team */
export function wornCharms(p: Profile): Charm[] {
  const byId = new Map(p.charms.chest.map((c) => [c.id, c]));
  return p.charms.worn
    .slice(0, CHARM_SLOTS)
    .map((id) => byId.get(id))
    .filter((c): c is Charm => !!c);
}

export function isWorn(p: Profile, id: number): boolean {
  return p.charms.worn.includes(id);
}

/** wear a charm: in the given slot (swapping out what was there), or the first free one; false when all four are full */
export function wearCharm(p: Profile, id: number, slot?: number): boolean {
  if (!p.charms.chest.some((c) => c.id === id)) return false;
  const worn = p.charms.worn.filter((x) => x !== id && p.charms.chest.some((c) => c.id === x));
  if (slot !== undefined && slot >= 0 && slot < CHARM_SLOTS) {
    if (slot < worn.length) worn[slot] = id;
    else worn.push(id);
  } else if (worn.length < CHARM_SLOTS) worn.push(id);
  else return false;
  p.charms.worn = worn.slice(0, CHARM_SLOTS);
  return true;
}

export function takeOffCharm(p: Profile, id: number): void {
  p.charms.worn = p.charms.worn.filter((x) => x !== id);
}

/** keep a found charm (false when the chest is full) */
export function keepCharm(p: Profile, id: number): boolean {
  const i = p.charms.pending.findIndex((c) => c.id === id);
  if (i < 0 || p.charms.chest.length >= CHEST_SIZE) return false;
  p.charms.chest.push(p.charms.pending.splice(i, 1)[0]!);
  return true;
}

/** sell a charm (from the chest or the finds), for acorns */
export function sellCharm(p: Profile, id: number): number {
  let c = p.charms.pending.find((x) => x.id === id);
  if (c) p.charms.pending = p.charms.pending.filter((x) => x.id !== id);
  else {
    c = p.charms.chest.find((x) => x.id === id);
    if (!c || c.fav) return 0;
    p.charms.chest = p.charms.chest.filter((x) => x.id !== id);
    takeOffCharm(p, id);
  }
  const price = sellPrice(c);
  p.acorns += price;
  p.charms.sold++;
  return price;
}

/** finds not dealt with on the summary are kept (or sold if the chest is full) */
export function settlePending(p: Profile): number {
  let sold = 0;
  for (const c of [...p.charms.pending]) if (!keepCharm(p, c.id)) sold += sellCharm(p, c.id);
  return sold;
}

export interface Moment {
  kind: 'cleared' | 'combo' | 'chain' | 'best' | 'levelup' | 'friends' | 'visitor' | 'scared';
  text: string;
}

export interface RunSummary {
  level: string;
  star: number;
  wave: number;
  oldBest: number;
  plus: number;
  cleared: boolean;
  firstClear: boolean;
  bigOne?: string;
  acorns: number;
  pebbles: number;
  milestones: { wave: number; acorns: number; pebbles: number; decor?: string }[];
  scared: number;
  chain: number;
  merges: number;
  topLevel: number;
  newCombos: string[];
  leaderUps: { leader: string; level: number }[];
  newFriends: { a: string; b: string; level: number }[];
  visitor?: { leader: string; coloring?: string };
  unlocks: { kind: 'species' | 'level' | 'feature' | 'treats' | 'scene'; id: string }[];
  decor: string[];
  moments: Moment[];
  topType?: ScareType;
  /** each scare type's share of the run's scaring, biggest first (fractions that add up to 1) */
  scareShare: [string, number][];
  eaten: [string, number][];
  lever?: string;
  next?: string;
  minutes: number;
  observed: number;
  charms: Charm[];
}

export function leverFor(kind: string): string {
  const d = PREDATOR_BY_ID[kind]!;
  const weak = SCARE_TYPES.filter((t) => (d.resist?.[t] ?? 1) > 1).sort((a, b) => (d.resist![b] ?? 1) - (d.resist![a] ?? 1))[0];
  const name = d.plural;
  if (d.traits.some((t) => t.kind === 'hidden')) return `${name} hide: stacks that spot hidden predators (and lanterns) let you scare them.`;
  if (weak) return `${name} are easier to scare with ${typeName(weak)}.`;
  if (d.traits.some((t) => t.kind === 'stubborn')) return `${name} recover their nerve when left alone: keep the pressure on with stacks all along the path.`;
  if (d.traits.some((t) => t.kind === 'charge')) return `${name} speed up when pestered: freezes and coos hold them still instead.`;
  if (d.traits.some((t) => t.kind === 'pack')) return `${name} are braver together: Aww and shadows work well, Loud less so.`;
  return `Slows (Pesky) and freezes (Startle) keep ${name.toLowerCase()} in reach for longer.`;
}

export function typeName(t: ScareType): string {
  return { loud: 'Loud', spooky: 'Spooky', pesky: 'Pesky', startle: 'Startle', aww: 'Aww' }[t];
}

/** the cheapest workshop upgrade, for "next goal" lines */
export function nextUpgrade(p: Profile): { track: WorkshopTrack; cost: number } | null {
  let best: { track: WorkshopTrack; cost: number } | null = null;
  for (const t of WORKSHOP) {
    if (t.currency !== 'acorns' || trackMaxed(p, t) || !trackUnlocked(p, t)) continue;
    const c = trackCost(p, t);
    if (!best || c < best.cost) best = { track: t, cost: c };
  }
  return best;
}

export function xpForLevel(level: number): number {
  return Math.round(B.xpLevel.base * Math.pow(B.xpLevel.growth, level - 1));
}

/** Pay out a finished run and record everything. Returns the summary shown to the player. */
export function finishRun(p: Profile, s: RunState, now = Date.now()): RunSummary {
  // every finished run earns a ticket for Picnic Plates, the Pantry's card game
  p.picnic.tickets = Math.min(PICNIC.ticketsMax, p.picnic.tickets + 1);
  const lv = s.setup.levelId;
  const star = s.setup.star;
  const rec = levelRec(p, lv);
  const oldBest = rec.best[star] ?? 0;
  const wave = s.cleared ? B.wavesPerLevel : Math.max(0, s.wave);
  const firstClear = s.cleared && !rec.cleared[star];
  const acornMult = metaStat(p, 'acorns').x * (1 + 0.25 * star);
  let acorns = acornsForWaves(lv, s.setup.startWave, wave, oldBest, acornMult);
  if (s.cleared) acorns = Math.floor(acorns * 1.5);
  let pebbles = 0;
  const unlocks: RunSummary['unlocks'] = [];
  const decor: string[] = [];
  const moments: Moment[] = [];
  // records
  rec.runs++;
  if (wave > oldBest) {
    rec.best[star] = wave;
    if (star === 0) pebbles += Math.max(0, Math.floor(wave / 5) - Math.floor(oldBest / 5)) * B.pebbleNewBest;
  }
  // milestones (star 0)
  const milestones: RunSummary['milestones'] = [];
  if (star === 0) {
    const scale = Math.pow(B.acornGrowth, levelOffset(levelIndex(lv)));
    B.milestones.forEach((m, i) => {
      if (wave >= m && !rec.milestones.includes(m)) {
        rec.milestones.push(m);
        const ms = { wave: m, acorns: Math.floor(B.milestoneAcorns[i]! * scale), pebbles: B.milestonePebbles[i]!, decor: undefined as string | undefined };
        if (m === 25 || m === 75) {
          const list = MILESTONE_DECOR[m];
          ms.decor = list[levelIndex(lv) % list.length];
          decor.push(ms.decor!);
        }
        milestones.push(ms);
        acorns += ms.acorns;
        pebbles += ms.pebbles;
      }
    });
  }
  // star tier first clear
  if (s.cleared && star > 0 && !rec.cleared[star]) {
    pebbles += LEVEL_BY_ID[lv]!.stars[star - 1]!.pebbles;
    if (star === 3) {
      const region = LEVEL_BY_ID[lv]!.region;
      const trophy = region === 'meadow' ? 'trophy1' : region === 'bamboo' ? 'trophy2' : 'trophy3';
      decor.push(trophy);
    } else decor.push('starlamp');
  }
  if (s.cleared) rec.cleared[star] = true;
  // first clear: the Big One, the recruit, the next level
  const level = LEVEL_BY_ID[lv]!;
  let bigOne: string | undefined;
  if (firstClear && star === 0) {
    bigOne = level.bigOne;
    if (!p.bigOnes.includes(bigOne)) {
      p.bigOnes.push(bigOne);
      p.totals.bigOnes++;
      if (!p.bigFriend) p.bigFriend = bigOne;
      const home = BIG_ONE_BY_ID[bigOne]!.home.decor;
      p.decor.owned[home] = (p.decor.owned[home] ?? 0) + 1;
      pebbles += 10;
    }
    if (level.recruit && !p.species[level.recruit]?.unlocked) {
      const sp = SPECIES_BY_ID[level.recruit]!;
      p.species[sp.id] = { unlocked: true, leader: (sp.leaders.find((l) => l.starter) ?? sp.leaders[0]!).id };
      const lid = p.species[sp.id]!.leader;
      p.critters[lid] ??= { sp: sp.id, xp: 0, level: 1, adopted: true, hearts: 0 };
      if (!p.journal.critters.includes(sp.id)) p.journal.critters.push(sp.id);
      if (p.team.length < B.teamMin) p.team.push(sp.id);
      unlocks.push({ kind: 'species', id: sp.id });
    }
    const next = LEVELS[levelIndex(lv) + 1];
    if (next) unlocks.push({ kind: 'level', id: next.id });
    if (lv === 'l1') unlocks.push({ kind: 'feature', id: 'autoCall' });
    if (TREATS.some((t) => t.unlock === lv)) unlocks.push({ kind: 'treats', id: lv });
    if (level.sceneAfter) unlocks.push({ kind: 'scene', id: level.sceneAfter });
    const region = REGIONS.find((r) => r.id === level.region)!;
    const regionLevels = LEVELS.filter((l) => l.region === region.id);
    if (regionLevels[regionLevels.length - 1]!.id === lv && region.finale) unlocks.push({ kind: 'scene', id: region.finale });
    moments.push({ kind: 'cleared', text: `You scared off ${BIG_ONE_BY_ID[bigOne]!.name}! ${BIG_ONE_BY_ID[bigOne]!.name} is coming to the village.` });
  } else if (s.cleared) moments.push({ kind: 'cleared', text: `${level.name} cleared at ${star} star${star === 1 ? '' : 's'}!` });
  // combos found
  for (const id of s.rec.newCombos) if (!p.journal.combos.includes(id)) p.journal.combos.push(id);
  for (const id of s.rec.newCombos) moments.push({ kind: 'combo', text: `New combo found: ${COMBO_BY_ID[id]?.name ?? id}!` });
  // observed behaviours
  let observed = 0;
  for (const [kind, ids] of Object.entries(s.rec.observed)) {
    const list = (p.journal.observed[kind] ??= []);
    for (const id of ids) if (!list.includes(id)) {
      list.push(id);
      observed++;
    }
    if (!p.journal.preds.includes(kind)) p.journal.preds.push(kind);
  }
  for (const r of s.setup.team) for (const e of LEVEL_BY_ID[lv]!.roster) if (!p.journal.preds.includes(e.pred) && wave >= (e.from ?? 1)) p.journal.preds.push(e.pred);
  if (s.rec.bestChain >= 5) moments.push({ kind: 'chain', text: `Your biggest stampede: ×${s.rec.bestChain}!` });
  if (wave > oldBest && oldBest > 0) moments.push({ kind: 'best', text: `A new best on ${level.name}: wave ${wave}!` });
  else if (oldBest === 0 && wave > 0) moments.push({ kind: 'best', text: `Your first visit to ${level.name}: wave ${wave}!` });
  // leaders
  const leaderUps: RunSummary['leaderUps'] = [];
  const xpMult = metaStat(p, 'xp').x;
  const played = Math.max(1, wave - s.setup.startWave + 1);
  for (const m of s.setup.team) {
    const c = (p.critters[m.leader] ??= { sp: m.sp, xp: 0, level: 1, adopted: true, hearts: 0 });
    const share = Math.min(1, (s.rec.speciesWaves[m.sp] ?? 0) / played);
    c.xp += Math.round(played * B.xpPerWave * xpMult * (1 + 0.5 * share));
    let up = false;
    while (c.xp >= xpForLevel(c.level)) {
      c.xp -= xpForLevel(c.level);
      c.level++;
      up = true;
    }
    if (up) leaderUps.push({ leader: m.leader, level: c.level });
  }
  for (const u of leaderUps) moments.push({ kind: 'levelup', text: `${leaderName(u.leader)} grew to level ${u.level}!` });
  // friendships
  const newFriends: RunSummary['newFriends'] = [];
  const team = new Set(s.setup.team.map((m) => m.sp));
  const fMult = metaStat(p, 'friendship').x;
  for (const [k, v] of Object.entries(s.rec.friendRun)) {
    const [a, b] = k.split('|') as [string, string];
    if (!team.has(a) || !team.has(b)) continue;
    const before = friendLevel(p.friends[k] ?? 0);
    p.friends[k] = (p.friends[k] ?? 0) + v * fMult;
    const after = friendLevel(p.friends[k]!);
    if (after > before) newFriends.push({ a, b, level: after });
  }
  for (const f of newFriends) moments.push({ kind: 'friends', text: `${leaderName(leaderOf(p, f.a))} and ${leaderName(leaderOf(p, f.b))} are ${f.level === 2 ? 'Best Friends' : 'Friends'} now!` });
  // a visitor
  const visitor = rollVisitor(p, s.setup.seed ^ p.totals.runs);
  if (visitor) moments.push({ kind: 'visitor', text: `${leaderName(visitor.leader)}${visitor.coloring ? ` (${COLORINGS.find((c) => c.id === visitor.coloring)!.name})` : ''} wandered into the village.` });
  moments.push({ kind: 'scared', text: `${fmt(s.rec.scared)} predators sent home for a nap.` });
  // collar charms: more for longer runs, better from harder places
  settlePending(p);
  const charms: Charm[] = [];
  const crng = new Rng(hashStr(`charms-${s.setup.seed}-${p.totals.runs}`));
  const nCharms = charmsForRun(s.t, s.cleared);
  for (let i = 0; i < nCharms; i++) charms.push(rollCharm(crng, lv, wave, p.charms.next++, star));
  p.charms.pending.push(...charms);
  if (charms.length) moments.push({ kind: 'visitor', text: `${charms.length} collar charm${charms.length > 1 ? 's' : ''} found!` });
  // garden grows a step every finished run
  for (const plot of p.garden.plots) plot.stage = Math.min(4, plot.stage + 1);
  // pay
  acorns = Math.floor(acorns);
  p.acorns += acorns;
  p.pebbles += pebbles;
  for (const dd of decor) p.decor.owned[dd] = (p.decor.owned[dd] ?? 0) + 1;
  p.totals.acorns += acorns;
  p.totals.pebbles += pebbles;
  p.totals.runs++;
  p.totals.scared += s.rec.scared;
  p.totals.merges += s.rec.merges;
  p.totals.bestChain = Math.max(p.totals.bestChain, s.rec.bestChain);
  const minutes = s.t / 60;
  const hist: RunRecord = { level: lv, star, wave, best: Math.max(oldBest, wave), acorns, pebbles, scared: s.rec.scared, chain: s.rec.bestChain, cleared: s.cleared, at: now, team: s.setup.team.map((m) => m.sp), minutes };
  p.history.unshift(hist);
  p.history.length = Math.min(p.history.length, 40);
  p.lastLevel = lv;
  p.lastStar = star;
  // the summary's levers
  const eaten = Object.entries(s.rec.eaten).sort((a, b) => b[1] - a[1]);
  const topType = (Object.entries(s.rec.byType).sort((a, b) => b[1] - a[1])[0]?.[0] as ScareType) ?? undefined;
  const scareTotal = Object.values(s.rec.byType).reduce((a, b) => a + b, 0);
  const scareShare: [string, number][] = scareTotal > 0 ? Object.entries(s.rec.byType).filter(([, v]) => v > 0).map(([t, v]) => [t, v / scareTotal] as [string, number]).sort((a, b) => b[1] - a[1]) : [];
  const nu = nextUpgrade(p);
  const order: Moment['kind'][] = ['cleared', 'combo', 'chain', 'best', 'levelup', 'friends', 'visitor', 'scared'];
  moments.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return {
    level: lv, star, wave, oldBest, plus: wave - oldBest, cleared: s.cleared, firstClear, bigOne, acorns, pebbles, milestones,
    scared: s.rec.scared, chain: s.rec.bestChain, merges: s.rec.merges, topLevel: s.rec.topLevel, newCombos: s.rec.newCombos, leaderUps, newFriends,
    visitor: visitor ?? undefined, unlocks, decor, moments, topType, scareShare, eaten,
    lever: eaten[0] && !s.cleared ? leverFor(eaten[0][0]) : undefined,
    next: nu ? `${nu.track.name} for ${fmt(nu.cost)} acorns` : undefined,
    minutes, observed, charms,
  };
}

export function leaderName(id: string): string {
  for (const sp of SPECIES) {
    const l = sp.leaders.find((x) => x.id === id);
    if (l) return l.name;
  }
  return id;
}

export function leaderSpecies(id: string): string {
  for (const sp of SPECIES) if (sp.leaders.some((x) => x.id === id)) return sp.id;
  return '';
}

/** Named critters wander in after runs: a 35% chance, guaranteed every 3rd run without one. Free to adopt. */
export function rollVisitor(p: Profile, seed: number): { leader: string; coloring?: string } | null {
  const rng = new Rng(hashStr(`visitor-${seed}-${p.totals.runs}`));
  const v = p.visitors;
  v.sinceLast++;
  if (v.sinceLast < B.visitorPity && !rng.chance(B.visitorChance)) return null;
  const pending = new Set(v.pending.map((x) => x.leader));
  const fresh: string[] = [];
  const colourable: string[] = [];
  for (const sp of SPECIES) {
    if (!p.species[sp.id]?.unlocked) continue;
    for (const l of sp.leaders) {
      if (pending.has(l.id)) continue;
      const c = p.critters[l.id];
      if (!c) fresh.push(l.id);
      else if (!c.coloring) colourable.push(l.id);
    }
  }
  let leader: string | undefined;
  let coloring: string | undefined;
  const rare = rng.chance(v.rareChance);
  if (fresh.length && !(rare && colourable.length && rng.chance(0.3))) leader = rng.pick(fresh);
  else if (colourable.length) {
    leader = rng.pick(colourable);
    coloring = rng.pick(COLORINGS).id;
  }
  if (!leader) return null;
  if (rare && !coloring) coloring = rng.pick(COLORINGS).id;
  if (coloring) v.rareChance = B.rareChance;
  else v.rareChance = Math.min(1, v.rareChance + B.rarePity);
  v.sinceLast = 0;
  const out = { leader, ...(coloring ? { coloring } : {}) };
  v.pending.push(out);
  return out;
}

export function adoptVisitor(p: Profile, i: number): boolean {
  const v = p.visitors.pending[i];
  if (!v) return false;
  p.visitors.pending.splice(i, 1);
  const sp = leaderSpecies(v.leader);
  const c = p.critters[v.leader];
  if (c) {
    if (v.coloring) c.coloring = v.coloring;
  } else p.critters[v.leader] = { sp, xp: 0, level: 1, adopted: true, hearts: 0, ...(v.coloring ? { coloring: v.coloring } : {}) };
  return true;
}

export function friendshipKey(a: string, b: string): string {
  return pairKey(a, b);
}

/** the next nearby goals, for the village and the run HUD */
export function nearGoals(p: Profile): string[] {
  const out: string[] = [];
  // (no shopping reminders here: the owner asked for none)
  const f = frontier(p);
  const rec = levelRec(p, f);
  const best = rec.best[0] ?? 0;
  const nextMs = B.milestones.find((m) => m > best);
  if (nextMs) out.push(`${LEVEL_BY_ID[f]!.name}: reach wave ${nextMs} (best ${best})`);
  const found = p.journal.combos.length;
  out.push(`Field Journal: ${found} of ${Object.keys(COMBO_BY_ID).length} combos found`);
  return out;
}
