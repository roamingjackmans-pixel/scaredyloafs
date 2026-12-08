// One run on one level: waves, predators, stacks, scares, stampedes, the pantry. Pure rules: no DOM, no drawing, no
// Math.random (seeded streams). The renderer and the balance simulator both drive this same code. RunState is plain
// JSON so a run saves and resumes exactly, mid-wave.
import { B, levelOffset } from '../data/balance';
import { LEVEL_TUNE } from '../data/curve';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { COMBOS } from '../data/combos';
import { LEVEL_BY_ID, levelIndex } from '../data/levels';
import { PREDATOR_BY_ID } from '../data/predators';
import { SPECIES_BY_ID } from '../data/species';
import { TREATS, TREAT_BY_ID } from '../data/treats';
import type { LevelDef, Mod, Rule, RunStat, ScareType, Terrain, TwistKind } from '../data/types';
import { SCARE_TYPES } from '../data/types';
import { STYLES } from '../data/styles';
import { parseMap, routePos, type MapInfo } from './map';
import { Streams } from './rng';
import { computeBoard, stackType, topOf, type BoardStack, type Critter, type StackStats, type StatEnv, type Tagged } from './stats';

export type TargetMode = 'first' | 'bravest' | 'closest';

export interface StackRT {
  spot: number;
  members: Critter[];
  target: TargetMode;
  cd: number;
  gulp: number;
}

export interface Pred {
  uid: number;
  kind: string;
  /** 0 normal, 1 pack leader, 2 Big One */
  boss: 0 | 1 | 2;
  big?: string;
  nerve: number;
  max: number;
  size: number;
  bounty: number;
  speed: number;
  route: number;
  d: number;
  x: number;
  y: number;
  /** 0 walking, 1 scared off (vanishing in a puff), 2 gone, 3 made friends (the Big One: it stays right where it is) */
  state: 0 | 1 | 2 | 3;
  /** seconds since the Big One made friends */
  friendT?: number;
  /** the Big One: where on its path it came in (it won't give in before it has walked half of the rest) */
  from?: number;
  wave: number;
  freeze: number;
  /** coos wear off with use: each second of cooing adds to this, and it fades over a few seconds */
  resist: number;
  /** freeze resistance: each freeze adds 10%, up to 20%, fading when it isn't frozen */
  fr?: number;
  /** while frozen it creeps along at this share of its speed (its freeze resistance when the freeze landed) */
  creep?: number;
  /** tiles of knockback taken so far (each predator can only be pushed back so far: no endless holds) */
  knocked?: number;
  /** seconds left of its puff once scared off */
  poof?: number;
  /** seconds left of dropping in from the trees: it can't be scared or walk until it has landed */
  land?: number;
  coo: number;
  slows: [number, number, number][]; // [source, amount, time left]
  dots: [number, number, number][]; // [per second, time left, source spot]
  mark: number;
  markT: number;
  lastHit: number;
  lastHitT: number;
  hits: number[];
  chain: number;
  link: number;
  bumped: number[];
  under: number; // tiles left underground
  dug: number; // digs used
  leapt: boolean;
  pounceT: number;
  chargeT: number;
  grumbleT: number;
  hidden: boolean;
  packNear: number;
  /** cosmetic: time since spawn, tumble timer */
  age: number;
  tumble: number;
}

export interface RunOptions {
  autoCall: boolean;
  autoCallReserve: number;
  autoMerge: boolean;
  autoTreat: boolean;
  favourites: string[];
  autoBoost: boolean;
  autoBoostType: ScareType | 'auto';
  autoInvite: boolean;
  waitForMe: boolean;
}

export interface RunSetup {
  levelId: string;
  star: number;
  seed: number;
  team: { sp: string; leader: string }[];
  bigFriend?: string;
  /** permanent modifiers from the profile (workshop, research, Big Ones' homes...) */
  meta: Tagged[];
  mightFor: Record<string, number>;
  /** friendship multiplier by "a|b" (sorted) */
  friends: Record<string, number>;
  startWave: number;
  startBerries: number;
  /** combos already in the journal */
  discovered: string[];
  /** treats in the pool */
  treatPool: string[];
  options: RunOptions;
  /** FlashGames modifiers */
  flash?: string[];
  /** best wave on this level and tier, for the flag */
  best: number;
  /** the time of day the player picked: the direction shadows fall, in degrees (sunny levels; none: the level's own) */
  sun?: number;
}

export interface RunEvent {
  t: string;
  [k: string]: unknown;
}

export interface Offer {
  ids: string[];
  rerolls: number;
  picks: number;
}

export interface RunState {
  v: 1;
  setup: RunSetup;
  t: number;
  wave: number;
  waveAt: number;
  waiting: boolean;
  spawnQ: { at: number; kind: string; boss: 0 | 1 | 2; wave: number; big?: string }[];
  berries: number;
  snacks: number;
  snacksMax: number;
  calls: number;
  speciesCalls: Record<string, number>;
  invites: number;
  stacks: (StackRT | null)[];
  preds: Pred[];
  uid: number;
  chains: Record<number, number>;
  chainId: number;
  boosts: Record<ScareType, number>;
  treats: string[];
  offer: Offer | null;
  offerMisses: number;
  /** rule counters */
  counters: { arrive: number; wild: number; copy: number; shield: number; second: number; tunnel: number; family: number; guard?: number };
  bigFriendUses: number;
  effects: { rally: number; rallyX: number; reveal: number; revealX: number; aurora: number; auroraX: number; bumpBoost: number; bumpBoostX: number; gust: number };
  waveDone: Record<number, { spawned: number; left: number }>;
  cleared: boolean;
  over: boolean;
  /** records for the summary */
  rec: {
    scared: number;
    bestChain: number;
    eaten: Record<string, number>;
    byType: Record<string, number>;
    newCombos: string[];
    merges: number;
    topLevel: number;
    bigOneScared: boolean;
    friendRun: Record<string, number>;
    speciesWaves: Record<string, number>;
    observed: Record<string, string[]>;
    bestWaveMoment: number;
  };
  streams: Record<string, [number, number, number, number]>;
  undo: { stacks: (StackRT | null)[]; berries: number; invites: number; wave: number } | null;
  /** last call/arrival per spot, cosmetic */
  lastArrive: number;
  bossReturn: number;
  /** the Big One reached the village: the run is over */
  bigOneWon?: boolean;
}

// ---------------------------------------------------------------------------------------------------------------

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

const STAR_TWISTS = (level: LevelDef, star: number) => (star > 0 ? level.stars[star - 1]!.twists : []);

export class Run {
  s: RunState;
  level: LevelDef;
  map: MapInfo;
  rng: Streams;
  events: RunEvent[] = [];
  stats = new Map<number, StackStats>();
  combos = new Map<string, number[]>();
  private dirty = true;
  private twists = new Map<TwistKind, number>();
  private runMods: Map<RunStat, { x: number; a: number }> = new Map();
  private env!: StatEnv;
  lanterns: { x: number; y: number }[] = [];
  private autoT = 0;
  private shadowDir = new Map<number, { dx: number; dy: number; len: number } | null>();
  /** playstyle bonuses active right now (from the species on the board) */
  styleTiers: { style: string; n: number; tier: number }[] = [];
  private styleKey = '';
  private styleMods: Tagged[] = [];
  private styleRules: Rule[] = [];

  constructor(state: RunState) {
    this.s = state;
    this.level = LEVEL_BY_ID[state.setup.levelId]!;
    this.map = parseMap(this.level);
    this.rng = new Streams(state.setup.seed, state.streams);
    for (const t of [...this.level.twists, ...STAR_TWISTS(this.level, state.setup.star)]) this.twists.set(t.kind, t.n ?? 1);
    this.lanterns = this.map.lanterns.slice();
    if (this.night && this.lanterns.length < 3) {
      // a night star tier on a sunny map: lanterns appear along the first route
      const r = this.map.routes[0]!;
      for (let d = 3; d < r.length - 1; d += 5) {
        const p = routePos(r, d);
        this.lanterns.push({ x: Math.floor(p.x) + (this.lanterns.length % 2 ? 1 : -1), y: Math.floor(p.y) });
      }
    }
    this.refreshMods();
  }

  static create(setup: RunSetup): Run {
    const level = LEVEL_BY_ID[setup.levelId]!;
    const map = parseMap(level);
    const st: RunState = {
      v: 1,
      setup,
      t: 0,
      wave: Math.max(0, setup.startWave - 1),
      waveAt: B.firstWaveDelay,
      waiting: false,
      spawnQ: [],
      berries: 0,
      snacks: 0,
      snacksMax: 0,
      calls: 0,
      speciesCalls: {},
      invites: 0,
      stacks: map.spots.map(() => null),
      preds: [],
      uid: 1,
      chains: {},
      chainId: 1,
      boosts: { loud: 0, spooky: 0, pesky: 0, startle: 0, aww: 0 },
      treats: [],
      offer: null,
      offerMisses: 0,
      counters: { arrive: 0, wild: 0, copy: 0, shield: 0, second: 0, tunnel: 0, family: 0 },
      bigFriendUses: 0,
      effects: { rally: 0, rallyX: 1, reveal: 0, revealX: 1, aurora: 0, auroraX: 1, bumpBoost: 0, bumpBoostX: 1, gust: 0 },
      waveDone: {},
      cleared: false,
      over: false,
      rec: { scared: 0, bestChain: 0, eaten: {}, byType: {}, newCombos: [], merges: 0, topLevel: 1, bigOneScared: false, friendRun: {}, speciesWaves: {}, observed: {}, bestWaveMoment: 0 },
      streams: {},
      undo: null,
      lastArrive: -1,
      bossReturn: 0,
    };
    const run = new Run(st);
    st.snacksMax = Math.round(B.pantry + run.stat('pantry').a);
    st.snacks = st.snacksMax;
    st.berries = Math.round((B.startBerries + run.stat('startBerries').a) * run.stat('startBerries').x) + setup.startBerries;
    st.invites = run.twist('noInvites') ? 0 : Math.round(B.invites + run.stat('invites').a);
    if (setup.flash?.includes('rich')) st.berries += 2000;
    return run;
  }

  // ----------------------------------------------------------------------------------------------- helpers

  get night(): boolean {
    return !!this.level.light.lanterns || this.twists.has('night');
  }

  twist(k: TwistKind): number | undefined {
    return this.twists.get(k);
  }

  /** run stat: x multiplies, a adds (meta + treats) */
  stat(k: RunStat): { x: number; a: number } {
    return this.runMods.get(k) ?? { x: 1, a: 0 };
  }

  private refreshMods(): void {
    const s = this.s;
    const tagged: Tagged[] = [...s.setup.meta, ...this.styleMods];
    for (const id of s.treats) {
      const t = TREAT_BY_ID[id];
      if (t?.mods) for (const m of t.mods) tagged.push({ mod: m, layer: 'treat' });
    }
    for (const type of SCARE_TYPES) if (s.boosts[type]) tagged.push({ mod: { k: `power.${type}`, x: 1 + B.boostStep * s.boosts[type] }, layer: 'boost' });
    const fx = s.effects;
    if (fx.reveal > 0) tagged.push({ mod: { k: 'power.spooky', x: fx.revealX }, layer: 'effect-reveal' });
    if (fx.rally > 0) tagged.push({ mod: { k: 'rate', x: fx.rallyX }, layer: 'effect-rally' });
    if (fx.aurora > 0) tagged.push({ mod: { k: 'power', x: fx.auroraX }, layer: 'effect-aurora' });
    // twists that change stacks
    const snow = this.twist('snow');
    if (snow) tagged.push({ mod: { k: 'rate', x: 0.94 }, layer: 'twist-snow' });
    const wind = this.twist('wind');
    if (wind) {
      tagged.push({ mod: { k: 'reach', x: 1 + (wind - 1) * 0.8, when: { type: 'loud' } }, layer: 'twist-wind' });
      tagged.push({ mod: { k: 'reach', x: 1 + (wind - 1) * 0.8, when: { type: 'pesky' } }, layer: 'twist-wind2' });
      tagged.push({ mod: { k: 'shadow', x: 1.1 }, layer: 'twist-wind3' });
    }
    const hives = this.twist('hives');
    if (hives) tagged.push({ mod: { k: 'power', x: hives, when: { terrain: 'hive' } }, layer: 'twist-hive-all' });
    // run stats
    const rm = new Map<RunStat, { x: number; a: number }>();
    const runKeys = new Set<string>(['charmSlots', 'callCost', 'bounty', 'pantry', 'restock', 'startBerries', 'invites', 'inviteEvery', 'rerolls', 'treatChoices', 'boostCost', 'predSpeed', 'predNerve', 'bossNerve', 'bumpAll', 'waveBonus', 'shuffleFee', 'acorns', 'pebbles', 'xp', 'friendship', 'bigFriendCharge', 'stampedeBerries', 'researchSpeed', 'workshopCost', 'might', 'teamSize']);
    const stackTagged: Tagged[] = [];
    const treatAdd = new Map<string, number>();
    for (const t of tagged) {
      if (runKeys.has(t.mod.k)) {
        const k = t.mod.k as RunStat;
        const cur = rm.get(k) ?? { x: 1, a: 0 };
        if (t.mod.a !== undefined) cur.a += t.mod.a;
        if (t.mod.x !== undefined) {
          if (t.layer === 'treat' || t.layer === 'charm') treatAdd.set(`${t.layer}:${k}`, (treatAdd.get(`${t.layer}:${k}`) ?? 0) + (t.mod.x - 1));
          else cur.x *= t.mod.x;
        }
        rm.set(k, cur);
      } else stackTagged.push(t);
    }
    for (const [lk, v] of treatAdd) {
      const k = lk.slice(lk.indexOf(':') + 1) as RunStat;
      const cur = rm.get(k) ?? { x: 1, a: 0 };
      cur.x *= Math.max(0.05, 1 + v);
      rm.set(k, cur);
    }
    this.runMods = rm;
    const quirks: StatEnv['quirks'] = {};
    for (const m of s.setup.team) {
      const sp = SPECIES_BY_ID[m.sp];
      const leader = sp?.leaders.find((l) => l.id === m.leader);
      if (leader) quirks[m.sp] = { mods: (leader.quirk.mods ?? []).map((x) => ({ ...x, when: { ...x.when, species: m.sp } })), rule: leader.quirk.rule };
    }
    const might = this.stat('might').x;
    const flashMight = s.setup.flash?.includes('tiny') ? 0.6 : 1;
    this.env = {
      night: this.night,
      mods: stackTagged,
      quirks,
      mightFor: (sp) => (s.setup.mightFor[sp] ?? 1) * might * flashMight,
      friendFor: (a, b) => s.setup.friends[pairKey(a, b)] ?? 1,
      baseHeightCap: B.heightCap,
    };
    this.dirty = true;
  }

  heightCapBase(): number {
    return B.heightCap;
  }

  /** the stats a stack of these critters would have on its own spot (no neighbours), with this run's upgrades,
   * charms and leaders: the team picker uses it to compare critters */
  previewStack(members: Critter[], terrain: Terrain = 'grass'): StackStats {
    this.ensureStats();
    return computeBoard([{ spot: 0, terrain, neighbours: [], members }], this.env).stats.get(0)!;
  }

  /** the board as the stats code sees it */
  board(): BoardStack[] {
    const out: BoardStack[] = [];
    for (const st of this.s.stacks) {
      if (!st || !st.members.length) continue;
      const spot = this.map.spots[st.spot]!;
      out.push({ spot: st.spot, terrain: spot.terrain, neighbours: spot.neighbours, members: st.members });
    }
    return out;
  }

  ensureStats(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.updateStyles();
    this.dirty = false;
    const { stats, combos } = computeBoard(this.board(), this.env);
    this.stats = stats;
    this.combos = combos;
    for (const id of combos.keys()) {
      if (!this.s.setup.discovered.includes(id) && !this.s.rec.newCombos.includes(id)) {
        this.s.rec.newCombos.push(id);
        this.events.push({ t: 'combo', id, spots: combos.get(id) });
      }
    }
    this.shadowDir.clear();
    let top = 1;
    for (const st of this.s.stacks) if (st) for (const c of st.members) top = Math.max(top, c.lv);
    this.s.rec.topLevel = Math.max(this.s.rec.topLevel, top);
  }

  /** playstyle bonuses: how many of each style's species are on the board */
  private updateStyles(): void {
    const onBoard = new Set<string>();
    for (const st of this.s.stacks) if (st) for (const c of st.members) onBoard.add(c.sp);
    const tiers: { style: string; n: number; tier: number }[] = [];
    const mods: Tagged[] = [];
    const rules: Rule[] = [];
    for (const style of STYLES) {
      const n = style.species.filter((sp) => onBoard.has(sp)).length;
      let tier = 0;
      for (const t of style.tiers)
        if (n >= t.n) {
          tier++;
          for (const m of t.mods) mods.push({ mod: m, layer: `style-${style.id}-${t.n}` });
          if (t.rule) rules.push(t.rule);
        }
      if (n >= 2) tiers.push({ style: style.id, n, tier });
    }
    const key = tiers.map((t) => `${t.style}${t.tier}`).join(',');
    this.styleTiers = tiers;
    if (key === this.styleKey) return;
    const before = this.styleKey;
    this.styleKey = key;
    this.styleMods = mods;
    this.styleRules = rules;
    this.refreshMods();
    if (before !== '' || key !== '') this.events.push({ t: 'style', tiers });
  }

  markDirty(): void {
    this.dirty = true;
  }

  callCost(): number {
    return Math.ceil(B.callBase * Math.pow(B.callGrowth, this.s.calls) * this.stat('callCost').x);
  }

  boostCost(type: ScareType): number {
    return Math.ceil(B.boostBase * Math.pow(B.boostGrowth, this.s.boosts[type]) * this.stat('boostCost').x);
  }

  shuffleFee(): number {
    return Math.ceil(this.callCost() * B.shuffleFee * this.stat('shuffleFee').x);
  }

  /** current wave's nerve curve position */
  curvePos(wave: number): number {
    // FlashGames runs use the first level's curve on any map, so the day's run is fair for everyone
    if (this.s.setup.flash?.includes('flat')) return wave - 1;
    return levelOffset(levelIndex(this.level.id)) + wave - 1;
  }

  nerveFor(kind: string, wave: number): number {
    const def = PREDATOR_BY_ID[kind]!;
    const star = this.s.setup.star > 0 ? this.level.stars[this.s.setup.star - 1]!.nerve : 1;
    const brave = this.twist('brave') ?? 1;
    const tune = this.s.setup.flash?.includes('flat') ? B.flatTune : (this.level.tune ?? 1) * (LEVEL_TUNE[this.level.id] ?? 1);
    const flash = this.s.setup.flash?.includes('brave') ? 1.6 : 1;
    const warm = wave >= B.warmup.waves ? 1 : B.warmup.from + ((1 - B.warmup.from) * (wave - 1)) / (B.warmup.waves - 1);
    return B.nerveBase * def.nerve * Math.pow(B.nerveGrowth, this.curvePos(wave)) * star * brave * tune * this.stat('predNerve').x * flash * warm;
  }

  bountyFor(kind: string, wave: number): number {
    return B.bountyBase * PREDATOR_BY_ID[kind]!.bounty * Math.pow(B.bountyGrowth, wave - 1) * this.stat('bounty').x;
  }

  waveBonus(wave: number): number {
    return B.waveBonus * Math.pow(B.bountyGrowth, wave - 1) * this.stat('waveBonus').x;
  }

  heightCapOf(spot: number): number {
    this.ensureStats();
    return this.stats.get(spot)?.heightCap ?? this.capForEmpty();
  }

  private capForEmpty(): number {
    let a = 0;
    for (const t of this.env.mods) if (t.mod.k === 'heightCap' && !t.mod.when) a += t.mod.a ?? 0;
    return B.heightCap + Math.round(a);
  }

  stackAt(spot: number): StackRT | null {
    return this.s.stacks[spot] ?? null;
  }

  emptySpots(): number[] {
    return this.s.stacks.map((st, i) => (st ? -1 : i)).filter((i) => i >= 0);
  }

  roomySpots(): number[] {
    const out: number[] = [];
    for (const st of this.s.stacks) if (st && st.members.length < this.heightCapOf(st.spot)) out.push(st.spot);
    return out;
  }

  boardFull(): boolean {
    return this.emptySpots().length === 0 && this.roomySpots().length === 0;
  }

  private newCritter(sp: string, lv: number, wild = false): Critter {
    return { uid: this.s.uid++, sp, lv, ...(wild ? { wild: true } : {}) };
  }

  private snapshot(): void {
    this.s.undo = { stacks: JSON.parse(JSON.stringify(this.s.stacks)), berries: this.s.berries, invites: this.s.invites, wave: this.s.wave };
  }

  private observe(kind: string, id: string): void {
    const list = (this.s.rec.observed[kind] ??= []);
    if (!list.includes(id)) {
      list.push(id);
      this.events.push({ t: 'observe', kind, id });
    }
  }

  // ----------------------------------------------------------------------------------------------- placing

  /** Put a critter on a spot: joins the top (merging when identical) or starts a stack. Returns false if full. */
  private place(c: Critter, spot: number, how: 'call' | 'invite' | 'move'): boolean {
    let st = this.s.stacks[spot];
    if (st && st.members.length >= this.heightCapOf(spot)) {
      // a merge doesn't need room
      const top = topOf(st.members);
      if (!this.canMerge(top, c)) return false;
    }
    if (!st) {
      st = { spot, members: [], target: 'first', cd: 0.4, gulp: 0 };
      this.s.stacks[spot] = st;
    }
    st.members.push(c);
    this.events.push({ t: 'arrive', spot, uid: c.uid, how, sp: c.sp, lv: c.lv });
    this.mergeTop(st);
    this.dirty = true;
    return true;
  }

  canMerge(a: Critter, b: Critter): boolean {
    return a.lv === b.lv && (a.sp === b.sp || !!a.wild || !!b.wild) && a.uid !== b.uid;
  }

  private mergeTop(st: StackRT): void {
    while (st.members.length >= 2) {
      const a = st.members[st.members.length - 2]!;
      const b = st.members[st.members.length - 1]!;
      if (!this.canMerge(a, b)) break;
      st.members.pop();
      st.members.pop();
      const sp = a.wild && !b.wild ? b.sp : a.sp;
      const merged = this.newCritter(sp, a.lv + 1, !!a.wild && !!b.wild);
      st.members.push(merged);
      this.s.rec.merges++;
      this.events.push({ t: 'merge', spot: st.spot, uid: merged.uid, sp, lv: merged.lv });
      const rule = this.findRule('mergeBerries', sp);
      if (rule) this.s.berries += rule.n;
    }
  }

  private findRule<K extends Rule['kind']>(kind: K, sp?: string): Extract<Rule, { kind: K }> | null {
    for (const r of this.styleRules) if (r.kind === kind) return r as Extract<Rule, { kind: K }>;
    for (const id of this.s.treats) {
      const r = TREAT_BY_ID[id]?.rule;
      if (r && r.kind === kind) return r as Extract<Rule, { kind: K }>;
    }
    if (sp) {
      const q = this.env.quirks[sp]?.rule;
      if (q && q.kind === kind) return q as Extract<Rule, { kind: K }>;
    }
    return null;
  }

  private treatRule<K extends Rule['kind']>(kind: K): Extract<Rule, { kind: K }> | null {
    return this.findRule(kind);
  }

  /** species most common on the board (for copycat / family) */
  private commonSpecies(n: number): string[] {
    const count = new Map<string, number>();
    for (const st of this.s.stacks) if (st) for (const c of st.members) count.set(c.sp, (count.get(c.sp) ?? 0) + 2 ** (c.lv - 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([sp]) => sp);
  }

  canCall(): boolean {
    return !this.s.over && this.s.berries >= this.callCost() && !this.boardFull();
  }

  call(): boolean {
    if (!this.canCall()) return false;
    const s = this.s;
    const cost = this.callCost();
    const rng = this.rng.get('call');
    let pool = s.setup.team.map((m) => m.sp);
    const copy = this.treatRule('copycat');
    if (copy && s.counters.copy < copy.n) {
      const c = this.commonSpecies(1);
      if (c.length) pool = c;
      s.counters.copy++;
    } else {
      const fam = this.treatRule('familyCalls');
      if (fam) {
        const c = this.commonSpecies(fam.n);
        if (c.length >= fam.n) pool = c;
      }
    }
    const sp = rng.pick(pool);
    let lv = 1;
    const arrive = this.treatRule('arriveLevel');
    if (arrive && s.counters.arrive < arrive.n) {
      lv += arrive.levels;
      s.counters.arrive++;
    }
    s.speciesCalls[sp] = (s.speciesCalls[sp] ?? 0) + 1;
    const every = this.env.quirks[sp]?.rule;
    if (every?.kind === 'levelUpEvery' && s.speciesCalls[sp]! % every.n === 0) lv += 1;
    if (s.setup.flash?.includes('lucky') && rng.chance(0.25)) lv += 1;
    let wild = false;
    const w = this.treatRule('wildcardCalls');
    if (w && s.counters.wild < w.n) {
      wild = true;
      s.counters.wild++;
    }
    const c = this.newCritter(sp, lv, wild);
    // a random empty spot, else on top of a random stack with room (or one it merges with)
    const spotRng = this.rng.get('spot');
    const empty = this.emptySpots();
    let spot: number;
    if (empty.length) spot = spotRng.pick(empty);
    else {
      const roomy = this.roomySpots();
      const merges = this.s.stacks.filter((st) => st && this.canMerge(topOf(st.members), c)).map((st) => st!.spot);
      spot = spotRng.pick(roomy.length ? roomy : merges);
    }
    s.berries -= cost;
    s.calls++;
    const refund = every?.kind === 'speciesCallCost' ? every.x : 1;
    if (refund < 1) s.berries += Math.floor(cost * (1 - refund));
    this.place(c, spot, 'call');
    s.lastArrive = spot;
    s.undo = null;
    return true;
  }

  invite(sp: string, spot: number): boolean {
    const s = this.s;
    if (s.over || s.invites <= 0 || !s.setup.team.some((m) => m.sp === sp)) return false;
    this.snapshot();
    const q = this.env.quirks[sp]?.rule;
    const lv = 1 + (q?.kind === 'inviteLevel' ? q.levels : 0);
    if (!this.place(this.newCritter(sp, lv), spot, 'invite')) {
      s.undo = null;
      return false;
    }
    s.invites--;
    return true;
  }

  /** Can the critter at (from, idx) go to spot `to`? Returns the fee, or -1. */
  moveFee(from: number, idx: number, to: number): number {
    const a = this.s.stacks[from];
    if (!a || idx < 0 || idx >= a.members.length || from === to) return -1;
    const c = a.members[idx]!;
    const b = this.s.stacks[to];
    if (b) {
      if (b.members.length < this.heightCapOf(to) || this.canMerge(topOf(b.members), c)) return 0;
      return -1;
    }
    return this.shuffleFee();
  }

  move(from: number, idx: number, to: number): boolean {
    const fee = this.moveFee(from, idx, to);
    if (fee < 0 || this.s.berries < fee) return false;
    this.snapshot();
    const a = this.s.stacks[from]!;
    const [c] = a.members.splice(idx, 1);
    if (!a.members.length) this.s.stacks[from] = null;
    else this.mergeTop(a);
    this.s.berries -= fee;
    this.place(c!, to, 'move');
    this.events.push({ t: 'bonk', spot: from });
    this.dirty = true;
    return true;
  }

  reorder(spot: number, idx: number, dir: -1 | 1): boolean {
    const st = this.s.stacks[spot];
    const j = idx + dir;
    if (!st || j < 0 || j >= st.members.length) return false;
    if (!this.reorderFits(st, idx, j)) return false;
    this.snapshot();
    [st.members[idx], st.members[j]] = [st.members[j]!, st.members[idx]!];
    this.mergeTop(st);
    this.dirty = true;
    this.events.push({ t: 'shuffle', spot });
    return true;
  }

  /** a stack can only be reordered if it still fits its spot (a baby panda's extra height only counts as the base) */
  reorderFits(st: StackRT, i: number, j: number): boolean {
    const m = st.members;
    [m[i], m[j]] = [m[j]!, m[i]!];
    this.dirty = true;
    const ok = m.length <= this.heightCapOf(st.spot);
    [m[i], m[j]] = [m[j]!, m[i]!];
    this.dirty = true;
    return ok;
  }

  sendHome(spot: number, idx: number): boolean {
    const st = this.s.stacks[spot];
    if (!st || idx < 0 || idx >= st.members.length) return false;
    this.snapshot();
    const [c] = st.members.splice(idx, 1);
    if (!st.members.length) this.s.stacks[spot] = null;
    else this.mergeTop(st);
    this.s.berries += Math.floor(this.callCost() * B.sendHomeRefund * c!.lv);
    this.events.push({ t: 'home', spot, sp: c!.sp });
    this.dirty = true;
    return true;
  }

  undo(): boolean {
    const u = this.s.undo;
    if (!u || u.wave !== this.s.wave) return false;
    this.s.stacks = u.stacks;
    this.s.berries = u.berries;
    this.s.invites = u.invites;
    this.s.undo = null;
    this.dirty = true;
    this.events.push({ t: 'undo' });
    return true;
  }

  setTarget(spot: number, mode: TargetMode): void {
    const st = this.s.stacks[spot];
    if (st) st.target = mode;
  }

  boost(type: ScareType): boolean {
    const cost = this.boostCost(type);
    if (this.s.over || this.s.berries < cost) return false;
    this.s.berries -= cost;
    this.s.boosts[type]++;
    this.refreshMods();
    this.events.push({ t: 'boost', type });
    return true;
  }

  // ----------------------------------------------------------------------------------------------- treats

  private treatFits(id: string): boolean {
    const t = TREAT_BY_ID[id]!;
    if (!t.tags.length) return true;
    const onBoard = new Set(this.board().map((b) => stackType(b.members)));
    return t.tags.some((g) => onBoard.has(g));
  }

  private rollOffer(): string[] {
    const s = this.s;
    const rng = this.rng.get('treat');
    const n = 3 + Math.round(this.stat('treatChoices').a);
    const pool = s.setup.treatPool.filter((id) => {
      const t = TREAT_BY_ID[id];
      if (!t) return false;
      if (t.needsTwist && !this.twist(t.needsTwist)) return false;
      if (t.rule?.kind === 'bigFriendRecharge' && !s.setup.bigFriend) return false;
      return !s.treats.includes(id) || !!t.now;
    });
    const out: string[] = [];
    const weights = pool.map((id) => TREAT_BY_ID[id]!.weight ?? 1);
    while (out.length < n && out.length < pool.length) {
      const i = rng.weighted(weights);
      if (!out.includes(pool[i]!)) out.push(pool[i]!);
      weights[i] = 0;
    }
    // bad-luck protection: after two offers with nothing that fits, guarantee one that does
    if (!out.some((id) => TREAT_BY_ID[id]!.tags.length && this.treatFits(id))) {
      s.offerMisses++;
      if (s.offerMisses >= 2) {
        const fits = pool.filter((id) => TREAT_BY_ID[id]!.tags.length && this.treatFits(id) && !out.includes(id));
        if (fits.length) {
          out[out.length - 1] = rng.pick(fits);
          s.offerMisses = 0;
        }
      }
    } else s.offerMisses = 0;
    return out;
  }

  private openOffer(): void {
    const picks = this.s.counters.second > 0 ? 2 : 1;
    if (this.s.counters.second > 0) this.s.counters.second--;
    this.s.offer = { ids: this.rollOffer(), rerolls: 1 + Math.round(this.stat('rerolls').a), picks };
    this.events.push({ t: 'offer' });
    if (this.s.setup.options.autoTreat) this.autoPickTreat();
  }

  reroll(): boolean {
    const o = this.s.offer;
    if (!o || o.rerolls <= 0) return false;
    o.rerolls--;
    o.ids = this.rollOffer();
    return true;
  }

  pickTreat(i: number): boolean {
    const o = this.s.offer;
    if (!o) return false;
    const id = o.ids[i];
    if (!id) return false;
    const t = TREAT_BY_ID[id]!;
    this.s.treats.push(id);
    if (t.now?.berries) this.s.berries += t.now.berries;
    if (t.now?.snacks) this.s.snacks = Math.min(this.s.snacksMax + 20, this.s.snacks + t.now.snacks);
    if (t.now?.invites && !this.twist('noInvites')) this.s.invites += t.now.invites;
    if (t.rule?.kind === 'secondTreat') this.s.counters.second++;
    if (t.rule?.kind === 'snackShield') this.s.counters.shield += t.rule.n;
    if (t.rule?.kind === 'bigFriendRecharge') this.s.bigFriendUses = Math.max(0, this.s.bigFriendUses - 1);
    o.picks--;
    o.ids.splice(i, 1);
    if (o.picks <= 0 || !o.ids.length) this.s.offer = null;
    this.refreshMods();
    this.events.push({ t: 'treat', id });
    return true;
  }

  skipTreat(): void {
    this.s.offer = null;
  }

  autoPickTreat(): void {
    const o = this.s.offer;
    if (!o) return;
    const fav = this.s.setup.options.favourites;
    let best = -1;
    let bestRank = Infinity;
    o.ids.forEach((id, i) => {
      const r = fav.indexOf(id);
      const rank = r >= 0 ? r : 1000 + (this.treatFits(id) ? 0 : 100) + i;
      if (rank < bestRank) {
        bestRank = rank;
        best = i;
      }
    });
    while (this.s.offer && best >= 0) {
      this.pickTreat(best);
      best = this.s.offer ? 0 : -1;
    }
  }

  // ----------------------------------------------------------------------------------------------- Big Friend

  bigFriendReady(): boolean {
    const s = this.s;
    if (!s.setup.bigFriend || s.over) return false;
    const uses = 1 + Math.round(this.stat('bigFriendCharge').a);
    return s.bigFriendUses < uses && s.wave >= Math.min(B.bigFriendFromWave, s.setup.startWave + 1);
  }

  useBigFriend(): boolean {
    if (!this.bigFriendReady()) return false;
    const s = this.s;
    const def = BIG_ONE_BY_ID[s.setup.bigFriend!]!;
    const ab = def.ability;
    s.bigFriendUses++;
    const walking = s.preds.filter((p) => p.state === 0);
    // on the level's Big One a trick's nerve loss works over a few seconds, so it can't be won over in an instant
    const cut = (p: Pred, share: number): void => {
      if (p.boss === 2) p.dots.push([(p.max * share) / 3, 3, -1]);
      else p.nerve -= p.max * share;
    };
    switch (ab.kind) {
      case 'yawn':
        for (const p of walking) {
          p.dots.push([(p.max * ab.n) / 3, 3, -1]);
          p.slows.push([-1, 0.5, ab.sec ?? 6]);
        }
        break;
      case 'push':
        for (const p of walking) p.d = Math.max(0, p.d - ab.n);
        break;
      case 'freezeAll':
        for (const p of walking) {
          p.freeze = Math.max(p.freeze, ab.n);
          p.creep = 0;
          cut(p, 0.25);
        }
        break;
      case 'feast':
        s.berries += Math.round(this.waveBonus(Math.max(1, s.wave)) * ab.n);
        break;
      case 'rally':
        s.effects.rally = ab.sec ?? 8;
        s.effects.rallyX = ab.n;
        break;
      case 'reveal':
        s.effects.reveal = ab.sec ?? 12;
        s.effects.revealX = ab.n;
        break;
      case 'aurora':
        s.effects.aurora = ab.sec ?? 10;
        s.effects.auroraX = ab.n;
        break;
      case 'calm':
        for (const p of walking) cut(p, ab.n);
        break;
      case 'tunnel':
        s.counters.tunnel += ab.n;
        break;
      case 'restock':
        s.snacks = Math.max(s.snacks, s.snacksMax);
        for (const p of walking) cut(p, ab.n);
        break;
      case 'stampede': {
        // (never the Big One: it can't be sent off in one go)
        const brave = walking.filter((p) => p.boss !== 2 && !p.hidden && p.under <= 0).sort((a, b) => b.nerve - a.nerve)[0];
        s.effects.bumpBoost = 6;
        s.effects.bumpBoostX = ab.n;
        if (brave) this.scareOff(brave, -1, s.chainId++, 0);
        break;
      }
      case 'giftLevel':
        for (const st of s.stacks)
          if (st) {
            topOf(st.members).lv += ab.n;
            this.mergeTop(st);
          }
        this.dirty = true;
        break;
    }
    this.refreshMods();
    for (const p of walking) if (p.nerve <= 0 && p.state === 0) this.scareOff(p, -1, s.chainId++, 0);
    this.events.push({ t: 'bigfriend', id: def.id, kind: ab.kind });
    return true;
  }

  /** start the next wave now (when waiting, or early) */
  go(): void {
    const s = this.s;
    if (s.over || s.wave >= B.wavesPerLevel) return;
    if (s.waiting || s.wave === 0 || this.waveCleared(s.wave)) {
      s.waiting = false;
      this.startWave();
    }
  }

  // ----------------------------------------------------------------------------------------------- waves

  private startWave(): void {
    const s = this.s;
    s.wave++;
    const w = s.wave;
    const rng = this.rng.get('wave');
    const crowd = (this.twist('crowd') ?? 1) * (s.setup.flash?.includes('crowd') ? 1.6 : 1) * (s.setup.flash?.includes('conga') ? 3 : 1);
    const isBoss = w >= B.wavesPerLevel;
    const roster = this.level.roster.filter((r) => (r.from ?? 1) <= w);
    const weights = roster.map((r) => r.weight);
    let count = Math.min(B.waveCount.cap, Math.floor(B.waveCount.base + B.waveCount.perWave * w));
    count = Math.round(count * crowd);
    const q: RunState['spawnQ'] = [];
    const span = B.spawnSeconds;
    if (isBoss) {
      const big = BIG_ONE_BY_ID[this.level.bigOne]!;
      q.push({ at: s.t + 3, kind: big.kind, boss: 2, wave: w, big: big.id });
      const escorts = big.trick.kind === 'summon' ? big.trick.n : 3;
      for (let i = 0; i < escorts; i++) q.push({ at: s.t + 1 + i * 0.8, kind: big.trick.kind === 'summon' ? big.kind : roster[rng.weighted(weights)]!.pred, boss: 0, wave: w });
      count = Math.round(count * 0.6);
    }
    for (let i = 0; i < count; i++) {
      const r = roster[rng.weighted(weights)]!;
      const def = PREDATOR_BY_ID[r.pred]!;
      const pack = def.traits.some((t) => t.kind === 'pack');
      const base = (i / count) * span;
      const at = s.t + (pack ? Math.floor(base / 2.5) * 2.5 + (i % 3) * 0.35 : base + rng.range(-0.4, 0.4));
      q.push({ at: Math.max(s.t, at), kind: r.pred, boss: 0, wave: w });
    }
    if (w % B.packEvery === 0 && !isBoss) {
      const r = roster[rng.weighted(weights)]!;
      q.push({ at: s.t + span * 0.7, kind: r.pred, boss: 1, wave: w });
    }
    q.sort((a, b) => a.at - b.at);
    s.spawnQ.push(...q);
    s.waveDone[w] = { spawned: q.length, left: q.length };
    s.waveAt = s.t + B.waveSeconds;
    // bamboo: gates swap every few waves
    const bam = this.twist('bamboo');
    if (bam && w > 1 && (w - 1) % bam === 0) this.events.push({ t: 'bamboo', phase: this.gatePhase() });
    // invites refill
    const every = Math.max(3, B.inviteEvery + Math.round(this.stat('inviteEvery').a));
    if (!this.twist('noInvites') && w > 1 && (w - 1) % every === 0) s.invites = Math.min(s.invites + 1, 9);
    const guard = this.findRule('guardPerWave');
    s.counters.guard = guard ? guard.n : 0;
    this.events.push({ t: 'wave', n: w });
    if (w > s.setup.best && s.setup.best > 0 && s.rec.bestWaveMoment === 0) {
      s.rec.bestWaveMoment = w;
      this.events.push({ t: 'newbest', n: w });
    }
    // friendship and species time on the board
    const onBoard = new Set<string>();
    for (const st of s.stacks) if (st) for (const c of st.members) onBoard.add(c.sp);
    for (const sp of onBoard) s.rec.speciesWaves[sp] = (s.rec.speciesWaves[sp] ?? 0) + 1;
    const pairs = new Set<string>();
    for (const b of this.board()) {
      const here = new Set(b.members.map((c) => c.sp));
      for (const n of b.neighbours) {
        const o = s.stacks[n];
        if (o) for (const c of o.members) here.add(c.sp);
      }
      const l = [...here];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) pairs.add(pairKey(l[i]!, l[j]!));
    }
    for (const p of pairs) s.rec.friendRun[p] = Math.min(B.friendRunCap, (s.rec.friendRun[p] ?? 0) + B.friendPerWave);
  }

  gatePhase(): number {
    const bam = this.twist('bamboo');
    if (!bam) return 0;
    return Math.floor(Math.max(0, this.s.wave - 1) / bam) % 2;
  }

  private openRoutes(): number[] {
    const phase = this.gatePhase();
    const out: number[] = [];
    this.map.routes.forEach((r, i) => {
      if (!r.gates.length || !this.twist('bamboo') || r.gates.every((g) => g === phase)) out.push(i);
    });
    return out.length ? out : this.map.routes.map((_, i) => i);
  }

  private spawn(e: RunState['spawnQ'][number]): void {
    const s = this.s;
    const def = PREDATOR_BY_ID[e.kind]!;
    const routes = this.openRoutes();
    const route = routes[(s.uid + e.wave) % routes.length]!;
    let nerve = this.nerveFor(e.kind, e.wave);
    let size = def.size;
    let bounty = this.bountyFor(e.kind, e.wave);
    let speed = def.speed;
    if (e.boss === 1) {
      nerve *= B.packLeaderNerve * this.stat('bossNerve').x;
      size = B.packLeaderSize;
      bounty *= 6;
      speed *= 0.85;
    } else if (e.boss === 2) {
      const big = BIG_ONE_BY_ID[e.big!]!;
      nerve = this.nerveFor(e.kind, B.wavesPerLevel) * B.bigOneNerve * big.nerve * this.stat('bossNerve').x;
      size = 20;
      bounty *= 60;
      speed = big.speed;
    }
    speed *= (this.twist('swift') ?? 1) * this.stat('predSpeed').x * (s.setup.flash?.includes('zoomies') ? 1.5 : 1) * (s.setup.flash?.includes('conga') ? 0.5 : 1);
    const p: Pred = {
      uid: s.uid++, kind: e.kind, boss: e.boss, big: e.big, nerve, max: nerve, size, bounty, speed, route, d: 0, x: 0, y: 0, state: 0, wave: e.wave,
      freeze: 0, resist: 0, coo: 0, slows: [], dots: [], mark: 0, markT: 0, lastHit: -1, lastHitT: -99, hits: [], chain: 0, link: 0, bumped: [],
      under: 0, dug: 0, leapt: false, pounceT: 3, chargeT: 0, grumbleT: 3 + (s.uid % 5), hidden: false, packNear: 0, age: 0, tumble: 0,
    };
    const drop = def.traits.find((t) => t.kind === 'drop');
    if (drop && drop.kind === 'drop') {
      // each one lands somewhere new (spread by its uid, not the run's random stream), and takes a moment to land:
      // a stream of them dropping into one spot and scared off at once looked like one leopard coming back
      const u = ((p.uid * 0.6180339887) % 1) * 2 - 1;
      p.d = this.map.routes[route]!.length * Math.max(0.05, Math.min(0.9, drop.at + (drop.spread ?? 0) * u));
      p.land = B.dropLand;
      this.observe(e.kind, 'drop');
    }
    if (e.boss === 2) p.from = p.d;
    const pos = routePos(this.map.routes[route]!, p.d);
    p.x = pos.x;
    p.y = pos.y;
    s.preds.push(p);
    this.events.push({ t: 'spawn', uid: p.uid, kind: p.kind, boss: p.boss, drop: p.land ? 1 : 0 });
  }

  // ----------------------------------------------------------------------------------------------- the tick

  step(dt: number): void {
    const s = this.s;
    if (s.over || s.offer) return;
    this.ensureStats();
    s.t += dt;
    // effects
    const fx = s.effects;
    let modsChanged = false;
    for (const k of ['rally', 'reveal', 'aurora'] as const) {
      if (fx[k] > 0) {
        fx[k] -= dt;
        if (fx[k] <= 0) {
          fx[k] = 0;
          modsChanged = true;
        }
      }
    }
    if (fx.bumpBoost > 0) fx.bumpBoost = Math.max(0, fx.bumpBoost - dt);
    const bliz = this.twist('blizzard');
    if (bliz) {
      const phase = s.t % bliz;
      fx.gust = phase > bliz - 8 ? 1 : 0;
    }
    if (modsChanged) this.refreshMods();
    // waves
    const finalWave = s.wave >= B.wavesPerLevel;
    if (!s.waiting && s.t >= s.waveAt && !finalWave) {
      if (s.setup.options.waitForMe && s.wave > 0) {
        // hold the next wave for the player once the current one is resolved
        if (this.waveCleared(s.wave)) {
          s.waiting = true;
          this.events.push({ t: 'waiting' });
        }
      } else this.startWave();
    }
    while (s.spawnQ.length && s.spawnQ[0]!.at <= s.t) this.spawn(s.spawnQ.shift()!);
    if (s.bossReturn > 0 && s.t >= s.bossReturn) {
      s.bossReturn = 0;
      const big = BIG_ONE_BY_ID[this.level.bigOne]!;
      s.spawnQ.push({ at: s.t, kind: big.kind, boss: 2, wave: B.wavesPerLevel, big: big.id });
      s.waveDone[B.wavesPerLevel] = { spawned: 1, left: 1 };
    }
    this.movePreds(dt);
    this.spotting();
    this.stacksAct(dt);
    this.shadows(dt);
    this.resolve();
    this.automation(dt);
  }

  waveCleared(w: number): boolean {
    const d = this.s.waveDone[w];
    return !d || d.left <= 0;
  }

  private speedOf(p: Pred): number {
    const def = PREDATOR_BY_ID[p.kind]!;
    const cold = def.traits.some((t) => t.kind === 'coldproof');
    let v = p.speed;
    const route = this.map.routes[p.route]!;
    const ch = route.chars[routePos(route, p.d).i];
    if (!cold) {
      const snow = this.twist('snow');
      if (snow) v *= snow;
      const ice = this.twist('ice');
      if (ice && ch === 'i') {
        v *= ice;
        this.observe(p.kind, 'ice');
      }
      if (this.s.effects.gust) v *= 0.9;
    }
    const pud = this.twist('puddles');
    if (pud && ch === 'p') v *= pud;
    if (p.chargeT > 0) {
      const c = def.traits.find((t) => t.kind === 'charge');
      if (c && c.kind === 'charge') v *= c.speed;
    }
    let slow = 1;
    for (const [, amt] of p.slows) slow *= 1 - amt;
    v *= Math.max(B.slowFloor, slow);
    return v;
  }

  private movePreds(dt: number): void {
    const s = this.s;
    for (const p of s.preds) {
      if (p.state === 2) continue;
      p.age += dt;
      if (p.tumble > 0) p.tumble -= dt;
      const route = this.map.routes[p.route]!;
      const def = PREDATOR_BY_ID[p.kind]!;
      // timers
      for (const sl of p.slows) sl[2] -= dt;
      if (p.slows.length) p.slows = p.slows.filter((x) => x[2] > 0);
      if (p.markT > 0) {
        p.markT -= dt;
        if (p.markT <= 0) p.mark = 0;
      }
      if (p.resist > 0) p.resist = Math.max(0, p.resist - (B.scare.aww.resist / B.scare.aww.resistFade) * dt);
      if (p.fr && p.freeze <= 0) p.fr = Math.max(0, p.fr - (B.scare.startle.resist / B.scare.startle.resistFade) * dt);
      if (p.chargeT > 0) p.chargeT -= dt;
      if (p.state === 3) {
        // made friends: it sits down where it is and stays
        p.friendT = (p.friendT ?? 0) + dt;
        continue;
      }
      if (p.state === 1) {
        // scared off: it vanishes where it stands in a little puff (off home!), startling everyone right next to it
        p.poof = (p.poof ?? B.poofSeconds) - dt;
        if (p.poof <= 0) p.state = 2;
        continue;
      }
      if (p.land && p.land > 0) {
        // dropping in from the trees: it lands where it is, then sets off
        p.land = Math.max(0, p.land - dt);
        continue;
      }
      // dots (Aww)
      if (p.dots.length) {
        for (const dd of p.dots) {
          const amt = dd[0] * Math.min(dt, dd[1]);
          p.nerve -= amt;
          dd[1] -= dt;
          if (dd[2] >= 0) this.creditType(dd[2], amt);
        }
        p.dots = p.dots.filter((x) => x[1] > 0);
      }
      // stubborn: nerve recovers when left alone
      for (const tr of def.traits) {
        if (tr.kind === 'stubborn' && s.t - p.lastHitT > tr.delay && p.nerve < p.max) {
          p.nerve = Math.min(p.max, p.nerve + p.max * tr.regen * dt);
          if (p.lastHitT > 0) this.observe(p.kind, 'stubborn');
        }
        if (tr.kind === 'grumble') {
          p.grumbleT -= dt;
          if (p.grumbleT <= 0) {
            p.grumbleT = tr.every * (0.8 + ((p.uid * 7) % 5) * 0.1);
            if (!p.hidden) this.grumble(p, tr.radius);
          }
        }
      }
      if (p.boss === 2) {
        const big = BIG_ONE_BY_ID[p.big!]!;
        if (big.trick.kind === 'grumble') {
          p.grumbleT -= dt;
          if (p.grumbleT <= 0) {
            p.grumbleT = big.trick.n;
            this.grumble(p, 2.6);
          }
        } else if (big.trick.kind === 'regen' && s.t - p.lastHitT > 1.5) p.nerve = Math.min(p.max, p.nerve + p.max * big.trick.n * dt);
      }
      if (p.coo > 0) {
        p.coo -= dt;
        continue;
      }
      if (p.freeze > 0) {
        p.freeze -= dt;
        // a predator that has been frozen before creeps along at its freeze resistance (no pounces or leaps meanwhile)
        const creep = p.creep ?? 0;
        if (creep <= 0) continue;
        const cv = this.speedOf(p) * dt * creep;
        if (p.under > 0) p.under = Math.max(0, p.under - cv);
        p.d += cv;
        const cpos = routePos(route, p.d);
        p.x = cpos.x;
        p.y = cpos.y;
        if (p.d >= route.length) this.reachVillage(p);
        continue;
      }
      let v = this.speedOf(p) * dt;
      // pounce / leap / dig
      for (const tr of def.traits) {
        if (tr.kind === 'pounce') {
          p.pounceT -= dt;
          if (p.pounceT <= 0) {
            p.pounceT = tr.every;
            v += tr.tiles;
            this.observe(p.kind, 'pounce');
            this.events.push({ t: 'pounce', uid: p.uid });
          }
        } else if (tr.kind === 'leap' && !p.leapt && p.d >= route.length * tr.at) {
          p.leapt = true;
          v += tr.tiles;
          this.observe(p.kind, 'leap');
          this.events.push({ t: 'pounce', uid: p.uid });
        } else if (tr.kind === 'dig' && p.dug === 0 && p.d >= route.length * 0.28) {
          p.dug = 1;
          p.under = tr.tiles;
          this.observe(p.kind, 'dig');
          this.events.push({ t: 'dig', uid: p.uid });
        }
      }
      if (p.boss === 2) {
        const big = BIG_ONE_BY_ID[p.big!]!;
        if (big.trick.kind === 'leap') {
          p.pounceT -= dt;
          if (p.pounceT <= 0) {
            p.pounceT = 7;
            v += big.trick.n;
            this.events.push({ t: 'pounce', uid: p.uid });
          }
        } else if (big.trick.kind === 'hide' && p.dug < big.trick.n && p.d >= route.length * (0.2 + 0.3 * p.dug)) {
          p.dug++;
          p.under = 2.5;
          this.events.push({ t: 'dig', uid: p.uid });
        }
      }
      if (p.under > 0) p.under = Math.max(0, p.under - v);
      p.d += v;
      const pos = routePos(route, p.d);
      p.x = pos.x;
      p.y = pos.y;
      if (p.d >= route.length) this.reachVillage(p);
    }
  }

  private grumble(p: Pred, radius: number): void {
    if (this.treatRule('grumbleImmune')) return;
    this.observe(p.kind, 'grumble');
    this.events.push({ t: 'grumble', uid: p.uid });
    for (const st of this.s.stacks) {
      if (!st) continue;
      const sp = this.map.spots[st.spot]!;
      if (Math.hypot(sp.x + 0.5 - p.x, sp.y + 0.5 - p.y) > radius) continue;
      const courage = this.stats.get(st.spot)?.courage ?? 1;
      if (courage >= 20) continue;
      st.gulp = Math.max(st.gulp, B.gulpSeconds / Math.max(0.3, courage));
      this.events.push({ t: 'gulp', spot: st.spot });
    }
  }

  private reachVillage(p: Pred): void {
    const s = this.s;
    p.state = 2;
    this.leave(p);
    // the level's Big One getting through ends the run (owner's rule): one try at it per run
    if (p.boss === 2 && !s.cleared) {
      s.bigOneWon = true;
      s.over = true;
      this.events.push({ t: 'over', reason: 'bigone' });
      return;
    }
    if (s.counters.tunnel > 0) {
      s.counters.tunnel--;
      this.events.push({ t: 'tunnel', uid: p.uid });
      return;
    }
    if ((s.counters.guard ?? 0) > 0 && p.boss !== 2) {
      s.counters.guard!--;
      this.events.push({ t: 'guard', uid: p.uid });
      return;
    }
    let eat = p.size;
    if (s.counters.shield > 0) {
      const saved = Math.min(eat, s.counters.shield);
      s.counters.shield -= saved;
      eat -= saved;
    }
    s.snacks -= eat;
    s.rec.eaten[p.kind] = (s.rec.eaten[p.kind] ?? 0) + p.size;
    this.events.push({ t: 'eat', uid: p.uid, kind: p.kind, n: eat, village: this.map.routes[p.route]!.village });
    if (s.snacks <= 0) {
      s.snacks = 0;
      s.over = true;
      this.events.push({ t: 'over', reason: 'feast' });
    }
  }

  private leave(p: Pred): void {
    const d = this.s.waveDone[p.wave];
    if (d) {
      d.left--;
      if (d.left === 0) this.onWaveCleared(p.wave);
    }
  }

  private onWaveCleared(w: number): void {
    const s = this.s;
    if (w >= B.wavesPerLevel && !s.cleared) return;
    s.berries += Math.round(this.waveBonus(w));
    s.snacks = Math.min(s.snacksMax, s.snacks + B.restock + this.stat('restock').a);
    const interest = this.treatRule('interest');
    if (interest) s.berries += Math.round(Math.min(s.berries * interest.frac, this.waveBonus(w) * interest.cap));
    this.events.push({ t: 'cleared', n: w });
    if (w % B.treatEvery === 0 && w < B.wavesPerLevel) this.openOffer();
  }

  /** which predators are hidden this tick */
  private spotting(): void {
    const s = this.s;
    const tall = this.twist('tallgrass');
    const fog = this.twist('fog');
    const revealAll = s.effects.reveal > 0 || !!this.treatRule('revealAll') || s.setup.flash?.includes('spotlight');
    const spotters: { x: number; y: number; r: number }[] = [];
    for (const [spot, st] of this.stats) if (st.spot > 0) spotters.push({ x: this.map.spots[spot]!.x + 0.5, y: this.map.spots[spot]!.y + 0.5, r: st.spot + 0.5 });
    for (const l of this.lanterns) spotters.push({ x: l.x + 0.5, y: l.y + 0.5, r: 2.2 });
    for (const p of s.preds) {
      if (p.state !== 0) {
        p.hidden = false;
        continue;
      }
      const def = PREDATOR_BY_ID[p.kind]!;
      const route = this.map.routes[p.route]!;
      const onGrass = route.chars[routePos(route, p.d).i] === 'G';
      const hider = def.traits.some((t) => t.kind === 'hidden');
      let hide = (hider && (onGrass || !!fog)) || (!!tall && onGrass);
      if (hide && revealAll) hide = false;
      if (hide) for (const sp of spotters) if (Math.hypot(sp.x - p.x, sp.y - p.y) <= sp.r) {
        hide = false;
        break;
      }
      if (hide && !p.hidden) this.observe(p.kind, 'hidden');
      p.hidden = hide;
    }
  }

  /** can this predator be scared right now? */
  private targetable(p: Pred): boolean {
    return p.state === 0 && !p.hidden && p.under <= 0 && p.d > 0.2 && !(p.land && p.land > 0);
  }

  private creditType(spot: number, amt: number): void {
    const st = this.stats.get(spot);
    if (!st) return;
    this.s.rec.byType[st.type] = (this.s.rec.byType[st.type] ?? 0) + amt;
  }

  /** scare a predator: returns the nerve taken */
  private hurt(p: Pred, amt: number, spot: number, type: ScareType, st?: StackStats): number {
    if (!this.targetable(p) && type !== 'spooky') return 0;
    const def = PREDATOR_BY_ID[p.kind]!;
    let m = 1;
    const aur = this.s.effects.aurora > 0;
    const res = def.resist?.[type] ?? 1;
    if (aur) m *= Math.max(1, res);
    else {
      m *= res;
      if (res !== 1) this.observe(p.kind, def.journal.behaviours.some((b) => b.id === type) ? type : 'resist');
      if (res > 1 && type === 'pesky' && def.traits.some((t) => t.kind === 'sweets')) this.observe(p.kind, 'sweets');
    }
    if (p.packNear > 0) m /= 1 + p.packNear;
    m *= 1 + p.mark;
    if (st) {
      m *= st.vs[p.kind] ?? 1;
      if (this.map.spots[spot]?.terrain === 'hive' && def.traits.some((t) => t.kind === 'bees')) {
        m *= 2;
        this.observe(p.kind, 'bees');
      }
      if (!p.hits.includes(spot)) {
        p.hits.push(spot);
        const fh = st.rules.find((r) => r.kind === 'firstHitBonus') ?? this.treatRule('firstHitBonus');
        if (fh && fh.kind === 'firstHitBonus') m *= fh.x;
      }
    }
    const took = amt * m;
    p.nerve -= took;
    p.lastHit = spot;
    p.lastHitT = this.s.t;
    this.s.rec.byType[type] = (this.s.rec.byType[type] ?? 0) + took;
    return took;
  }

  private stacksAct(dt: number): void {
    const s = this.s;
    // pack bravery
    for (const p of s.preds) {
      p.packNear = 0;
      if (p.state !== 0) continue;
      const tr = PREDATOR_BY_ID[p.kind]!.traits.find((t) => t.kind === 'pack');
      if (!tr || tr.kind !== 'pack') continue;
      let n = 0;
      for (const o of s.preds) if (o !== p && o.state === 0 && o.kind === p.kind && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < tr.radius * 1.4) n++;
      p.packNear = n * tr.nerveNear;
      if (n >= 2) this.observe(p.kind, 'pack');
    }
    const reachX = (this.twist('fog') ? 0.9 : 1) * (s.effects.gust ? 0.85 : 1);
    for (const st of s.stacks) {
      if (!st) continue;
      const stat = this.stats.get(st.spot);
      if (!stat) continue;
      const spot = this.map.spots[st.spot]!;
      const cx = spot.x + 0.5;
      const cy = spot.y + 0.5;
      const reach = stat.reach * reachX;
      // slow aura
      if (stat.slowAura > 0)
        for (const p of s.preds)
          if (p.state === 0 && Math.hypot(p.x - cx, p.y - cy) <= reach) {
            const ex = p.slows.find((x) => x[0] === -100 - st.spot);
            if (ex) ex[2] = 0.3;
            else p.slows.push([-100 - st.spot, stat.slowAura, 0.3]);
          }
      if (st.gulp > 0) {
        st.gulp -= dt;
        continue;
      }
      if (stat.type === 'spooky') continue; // Spooky works through its shadow
      st.cd -= dt * stat.rate;
      if (st.cd > 0) continue;
      const targets = this.pickTargets(st, stat, cx, cy, reach);
      if (!targets.length) {
        st.cd = 0;
        continue;
      }
      const sc = B.scare;
      const every = stat.type === 'loud' ? sc.loud.every : stat.type === 'pesky' ? sc.pesky.every : stat.type === 'startle' ? sc.startle.every : sc.aww.every;
      st.cd = every;
      this.act(st, stat, targets, cx, cy, reach);
    }
  }

  private pickTargets(st: StackRT, stat: StackStats, cx: number, cy: number, reach: number): Pred[] {
    const inReach: Pred[] = [];
    for (const p of this.s.preds) if (this.targetable(p) && Math.hypot(p.x - cx, p.y - cy) <= reach) inReach.push(p);
    if (!inReach.length) return inReach;
    if (stat.type === 'loud') return inReach;
    const mode = st.target;
    const key = (p: Pred): number => (mode === 'first' ? -(p.d / this.map.routes[p.route]!.length) : mode === 'bravest' ? -p.nerve : Math.hypot(p.x - cx, p.y - cy));
    inReach.sort((a, b) => key(a) - key(b));
    return inReach.slice(0, stat.targets);
  }

  private act(st: StackRT, stat: StackStats, targets: Pred[], cx: number, cy: number, reach: number): void {
    const sc = B.scare;
    const S = stat.power;
    const closest = targets.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
    const focus = (p: Pred): number => (p === closest ? stat.focus : 1);
    const splash = (p: Pred): void => {
      if (stat.splashLoud > 0)
        for (const o of this.s.preds) if (o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 1) this.hurt(o, S * sc.loud.power * stat.splashLoud, st.spot, 'loud', stat);
      if (stat.splashStartle > 0 && p.state === 0) this.freezeP(p, sc.startle.freeze * stat.splashStartle);
      if (stat.knock > 0 && p.state === 0) this.knockBack(p, stat.knock * (p.boss ? 0.3 : 1));
      if (stat.mark > 0) {
        p.mark = Math.max(p.mark, stat.mark);
        p.markT = 3;
      }
    };
    const pierce = (p: Pred, amt: number, type: ScareType): void => {
      if (stat.pierce <= 0) return;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const others = this.s.preds
        .filter((o) => o !== p && this.targetable(o))
        .filter((o) => {
          const ox = o.x - cx;
          const oy = o.y - cy;
          const along = (ox * dx + oy * dy) / len;
          const across = Math.abs(ox * dy - oy * dx) / len;
          return along > len - 0.2 && along < len + 2.5 && across < 0.6;
        })
        .slice(0, stat.pierce);
      for (const o of others) this.hurt(o, amt * 0.7, st.spot, type, stat);
    };
    const flash = this.s.setup.flash ?? [];
    switch (stat.type) {
      case 'loud': {
        const amt = S * sc.loud.power;
        for (const p of targets) {
          this.hurt(p, amt * focus(p), st.spot, 'loud', stat);
          splash(p);
        }
        const echo = stat.rules.find((r) => r.kind === 'echo') ?? this.treatRule('echo');
        if (echo && echo.kind === 'echo') for (const p of targets) this.hurt(p, amt * echo.frac, st.spot, 'loud', stat);
        this.events.push({ t: 'act', spot: st.spot, type: 'loud', r: reach });
        break;
      }
      case 'pesky': {
        const amt = S * sc.pesky.power;
        for (const p of targets) {
          this.hurt(p, amt * focus(p), st.spot, 'pesky', stat);
          if (PREDATOR_BY_ID[p.kind]!.traits.some((t) => t.kind === 'charge')) {
            p.chargeT = 1.8;
            this.observe(p.kind, 'charge');
          }
          const shrug = p.boss === 2 && BIG_ONE_BY_ID[p.big!]!.trick.kind === 'shrug';
          if (!shrug) {
            const ex = p.slows.find((x) => x[0] === st.spot);
            if (ex) {
              ex[1] = Math.max(ex[1], stat.slow);
              ex[2] = stat.slowDur;
            } else p.slows.push([st.spot, stat.slow, stat.slowDur]);
          }
          splash(p);
          pierce(p, amt, 'pesky');
          this.events.push({ t: 'throw', spot: st.spot, uid: p.uid, sp: topOf(st.members).sp });
        }
        const bounce = stat.rules.find((r) => r.kind === 'bounce');
        if (bounce && bounce.kind === 'bounce')
          for (const p of targets) {
            const o = this.s.preds.find((q) => q !== p && this.targetable(q) && Math.hypot(q.x - p.x, q.y - p.y) < 1.8);
            if (o) {
              this.hurt(o, amt * bounce.frac, st.spot, 'pesky', stat);
              this.events.push({ t: 'throw', spot: st.spot, uid: o.uid, sp: topOf(st.members).sp, from: p.uid });
            }
          }
        break;
      }
      case 'startle': {
        const amt = S * sc.startle.power;
        for (const p of targets) {
          this.hurt(p, amt * focus(p), st.spot, 'startle', stat);
          this.freezeP(p, stat.freeze);
          splash(p);
          pierce(p, amt, 'startle');
        }
        this.events.push({ t: 'act', spot: st.spot, type: 'startle', uid: targets[0]!.uid });
        break;
      }
      case 'aww': {
        const amt = S * sc.aww.power;
        const cooFreeze = stat.rules.find((r) => r.kind === 'cooFreeze') ?? this.treatRule('cooFreeze');
        for (const p of targets) {
          this.coo(p, st.spot, amt * focus(p), stat, 1);
          if (cooFreeze && cooFreeze.kind === 'cooFreeze') this.freezeP(p, cooFreeze.sec);
          splash(p);
          for (const o of this.s.preds)
            if (o !== p && this.targetable(o) && Math.hypot(o.x - p.x, o.y - p.y) <= stat.spreadReach) this.coo(o, st.spot, amt * stat.spread, stat, 0.5);
        }
        this.events.push({ t: 'act', spot: st.spot, type: 'aww', uid: targets[0]!.uid });
        break;
      }
    }
    if (flash.includes('echoes')) for (const p of targets) this.hurt(p, S * 0.3, st.spot, stat.type, stat);
  }

  private coo(p: Pred, spot: number, amt: number, stat: StackStats, cooScale: number): void {
    const def = PREDATOR_BY_ID[p.kind]!;
    const res = this.s.effects.aurora > 0 ? Math.max(1, def.resist?.aww ?? 1) : def.resist?.aww ?? 1;
    if (res !== 1) this.observe(p.kind, def.journal.behaviours.some((b) => b.id === 'aww') ? 'aww' : 'resist');
    const total = amt * res * (1 + p.mark) * (stat.vs[p.kind] ?? 1) / (1 + p.packNear);
    p.dots.push([total / B.scare.aww.dot, B.scare.aww.dot, spot]);
    // resistance builds with every second of cooing, so a predator can't be held more than about a third of the time
    const want = stat.coo * cooScale * (p.boss ? 0.4 : 1) * Math.max(0, 1 - p.resist);
    const extra = want - Math.max(0, p.coo);
    if (extra > 0) {
      p.coo = Math.max(0, p.coo) + extra;
      p.resist = Math.min(1, p.resist + extra * B.scare.aww.resist);
    }
    p.lastHit = spot;
    p.lastHitT = this.s.t;
  }

  /** push a predator back along its path, up to its knockback allowance */
  private knockBack(p: Pred, tiles: number): void {
    const room = Math.max(0, B.knockMax - (p.knocked ?? 0));
    const k = Math.min(tiles, room, p.d);
    if (k <= 0) return;
    p.d -= k;
    p.knocked = (p.knocked ?? 0) + k;
  }

  private freezeP(p: Pred, sec: number): void {
    const def = PREDATOR_BY_ID[p.kind]!;
    let f = sec * (def.resist?.startle ?? 1);
    if (def.traits.some((t) => t.kind === 'shrug')) {
      f *= 0.5;
      this.observe(p.kind, 'shrug');
    }
    if (p.boss === 2) {
      const big = BIG_ONE_BY_ID[p.big!]!;
      f *= big.trick.kind === 'shrug' ? 0.15 : 0.4;
    } else if (p.boss === 1) f *= 0.6;
    p.freeze = Math.max(p.freeze, f);
    // each freeze makes it 10% harder to stop, never more than 20%: the first stops it dead, later ones let it creep
    const fr = p.fr ?? 0;
    p.creep = fr;
    p.fr = Math.min(B.scare.startle.resistMax, fr + B.scare.startle.resist);
  }

  // ----------------------------------------------------------------------------------------------- shadows

  /** Shadow direction and length for a stack (null: no shadow, e.g. far from lanterns at night). */
  shadowOf(spot: number): { dx: number; dy: number; len: number; wid: number; twin: boolean } | null {
    this.ensureStats();
    const st = this.stats.get(spot);
    if (!st) return null;
    return this.shadowFor(spot, st);
  }

  /** route points (every 0.3 tiles), for measuring how much path a shadow would cover */
  private routeSamples: { x: number; y: number }[] | null = null;

  /** how many route points the stack now at `from` would shade if it stood at `to` (players and bots plan with it) */
  shadowCoverage(from: number, to: number): number {
    this.ensureStats();
    const st = this.stats.get(from);
    if (!st) return 0;
    const sh = this.shadowFor(to, st);
    if (!sh) return 0;
    if (!this.routeSamples) {
      this.routeSamples = [];
      for (const r of this.map.routes) for (let d = 0.5; d < r.length - 0.5; d += 0.3) {
        const p = routePos(r, d);
        this.routeSamples.push({ x: p.x, y: p.y });
      }
    }
    let n = 0;
    for (const p of this.routeSamples) if (this.inShadow(to, p.x, p.y, sh)) n++;
    return n;
  }

  private shadowFor(spot: number, st: StackStats): { dx: number; dy: number; len: number; wid: number; twin: boolean } | null {
    const sp = this.map.spots[spot]!;
    let dir = this.shadowDir.get(spot);
    if (dir === undefined) {
      const light = this.level.light;
      if (this.night) {
        let best: { x: number; y: number } | null = null;
        let bd = Infinity;
        for (const l of this.lanterns) {
          const d = Math.hypot(l.x - sp.x, l.y - sp.y);
          if (d < bd) {
            bd = d;
            best = l;
          }
        }
        if (!best || bd > B.lanternReach || bd < 0.01) dir = null;
        else {
          const dx = sp.x - best.x;
          const dy = sp.y - best.y;
          const n = Math.hypot(dx, dy);
          // closer to the lantern: a longer shadow
          dir = { dx: dx / n, dy: dy / n, len: (light.length ?? 1) * (1.25 - (0.45 * bd) / B.lanternReach) };
        }
      } else {
        const a = ((this.s.setup.sun ?? light.sun ?? 90) * Math.PI) / 180;
        dir = { dx: Math.cos(a), dy: Math.sin(a), len: light.length ?? 1 };
      }
      this.shadowDir.set(spot, dir);
    }
    if (!dir) return null;
    this.shadowDir.set(spot, dir);
    let len = st.shadowLen * dir.len;
    const fog = this.twist('fog');
    if (fog) len *= fog;
    if (this.s.effects.gust) len *= 0.6;
    return { dx: dir.dx, dy: dir.dy, len, wid: st.shadowWid, twin: st.shape === 'twin' };
  }

  /** is a point inside a stack's shadow? */
  inShadow(spot: number, x: number, y: number, sh = this.shadowOf(spot)): boolean {
    if (!sh) return false;
    const sp = this.map.spots[spot]!;
    const ox = x - (sp.x + 0.5);
    const oy = y - (sp.y + 0.7);
    const test = (dx: number, dy: number, wid: number): boolean => {
      const u = ox * dx + oy * dy;
      const v = -ox * dy + oy * dx;
      const hl = sh.len / 2;
      const hw = wid / 2 + 0.25;
      const du = (u - hl) / (hl + 0.25);
      return du * du + (v / hw) * (v / hw) <= 1;
    };
    if (!sh.twin) return test(sh.dx, sh.dy, sh.wid);
    const r = 0.24;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return test(sh.dx * c - sh.dy * s, sh.dx * s + sh.dy * c, sh.wid * 0.6) || test(sh.dx * c + sh.dy * s, -sh.dx * s + sh.dy * c, sh.wid * 0.6);
  }

  private shadows(dt: number): void {
    const s = this.s;
    for (const st of s.stacks) {
      if (!st) continue;
      const stat = this.stats.get(st.spot);
      if (!stat) continue;
      const sh = this.shadowOf(st.spot);
      if (!sh) continue;
      const strength = stat.type === 'spooky' ? B.scare.spooky.perSec : stat.loom;
      if (st.gulp > 0 && stat.type === 'spooky') continue;
      const amt = stat.power * strength * dt * (stat.type === 'spooky' ? stat.rate : 1);
      let looming = false;
      for (const p of s.preds) {
        if (!this.targetable(p)) continue;
        if (!this.inShadow(st.spot, p.x, p.y, sh)) continue;
        looming = true;
        this.hurt(p, amt, st.spot, 'spooky', stat);
        if (stat.type === 'spooky' && stat.mark > 0) {
          p.mark = Math.max(p.mark, stat.mark);
          p.markT = 1;
        }
      }
      if (looming && stat.type === 'spooky') {
        st.cd -= dt;
        if (st.cd <= 0) {
          st.cd = 1.4;
          this.events.push({ t: 'act', spot: st.spot, type: 'spooky' });
        }
      }
    }
  }

  // ----------------------------------------------------------------------------------------------- scaring off

  /** the Big One won't give in before it is `B.bigOneHalfway` of the way down its path (from where it came in): until
   * then its nerve can't drop below the share of that stretch it still has to walk, however strong the stacks are */
  private stubborn(p: Pred): void {
    const floor = p.max * this.stubbornShare(p);
    if (p.nerve < floor) p.nerve = floor;
  }

  /** the share of its nerve the Big One won't go below yet (0 once it is halfway down its path) */
  stubbornShare(p: Pred): number {
    if (p.boss !== 2) return 0;
    const from = p.from ?? 0;
    const stretch = Math.max(0.5, (this.map.routes[p.route]!.length - from) * B.bigOneHalfway);
    return Math.max(0, Math.min(1, 1 - (p.d - from) / stretch));
  }

  private resolve(): void {
    const s = this.s;
    for (const p of s.preds) if (p.boss === 2 && p.state === 0) this.stubborn(p);
    for (const p of s.preds) if (p.state === 0 && p.nerve <= 0 && !(p.land && p.land > 0)) this.scareOff(p, p.lastHit, s.chainId++, 0);
    // stampedes
    const snow = this.twist('snowballs');
    for (const f of s.preds) {
      if (f.state !== 1) continue;
      const r = B.poofRadius + (f.size - 1) * 0.08 + (snow ? 0.15 : 0);
      for (const p of s.preds) {
        if (p.state !== 0 || p === f || p.under > 0 || (p.land && p.land > 0) || f.bumped.includes(p.uid)) continue;
        if (Math.abs(p.x - f.x) > r || Math.abs(p.y - f.y) > r) continue;
        if (Math.hypot(p.x - f.x, p.y - f.y) > r) continue;
        f.bumped.push(p.uid);
        const origin = this.stats.get(f.lastHit);
        let bump = B.bump * f.max * this.stat('bumpAll').x * (origin?.bump ?? 1) * (s.effects.bumpBoost > 0 ? s.effects.bumpBoostX : 1);
        if (snow) bump *= snow;
        if (s.setup.flash?.includes('bowling')) bump *= 2;
        if (p.boss) bump *= 0.5;
        p.nerve -= bump;
        if (p.boss === 2) this.stubborn(p);
        this.knockBack(p, B.bumpKnock * (snow ? 2 : 1) * (p.boss ? 0.3 : 1));
        p.tumble = 0.6;
        p.lastHitT = s.t;
        this.events.push({ t: 'bump', uid: p.uid, by: f.uid, link: f.link + 1 });
        if (p.nerve <= 0) this.scareOff(p, f.lastHit, f.chain, f.link + 1);
      }
    }
    // tidy up
    if (s.preds.length > 60 || s.t % 5 < 0.02) s.preds = s.preds.filter((p) => p.state !== 2);
    if (s.wave >= B.wavesPerLevel && s.cleared && !s.over && !s.preds.some((p) => p.state === 0 || (p.state === 3 && (p.friendT ?? 0) < B.friendSeconds))) {
      s.over = true;
      this.events.push({ t: 'over', reason: 'cleared' });
    }
  }

  private scareOff(p: Pred, spot: number, chain: number, link: number): void {
    const s = this.s;
    if (p.boss === 2) {
      this.befriend(p, spot);
      return;
    }
    p.state = 1;
    p.poof = B.poofSeconds;
    p.freeze = 0;
    p.coo = 0;
    p.chain = chain;
    const startRule = this.treatRule('stampedeStart');
    p.link = link + (link === 0 && startRule ? startRule.links : 0);
    p.lastHit = spot;
    s.rec.scared++;
    const st = this.stats.get(spot);
    const pay = p.bounty * (st?.berries ?? 1) * (1 + B.stampedeLink * p.link) * this.stat('stampedeBerries').x;
    s.berries += Math.round(pay);
    const len = Math.max(s.chains[chain] ?? 0, link + 1);
    s.chains[chain] = len;
    if (len > s.rec.bestChain) s.rec.bestChain = len;
    this.events.push({ t: 'scare', uid: p.uid, kind: p.kind, link, chain, n: len, berries: Math.round(pay), boss: p.boss });
    if (link > 0) this.events.push({ t: 'chain', chain, n: len, x: p.x, y: p.y });
    this.leave(p);
  }

  /** the Big One's nerve ran out: it is never scared off. It sits down right where it is and makes friends (owner's
   * rule), everyone else heads home, and the level counts as cleared once it has settled in */
  private befriend(p: Pred, spot: number): void {
    const s = this.s;
    p.state = 3;
    p.friendT = 0;
    p.nerve = 0;
    p.freeze = 0;
    p.coo = 0;
    p.slows = [];
    p.dots = [];
    p.tumble = 0;
    p.lastHit = spot;
    s.rec.scared++;
    s.rec.bigOneScared = true;
    s.cleared = true;
    this.leave(p);
    this.events.push({ t: 'bigone', id: p.big, uid: p.uid });
    // with the Big One won over, everyone else heads home: the field clears
    s.spawnQ = [];
    for (const o of s.preds) {
      if (o === p || o.state !== 0) continue;
      o.state = 1;
      o.poof = B.poofSeconds;
      o.freeze = 0;
      o.coo = 0;
      this.leave(o);
      this.events.push({ t: 'scare', uid: o.uid, kind: o.kind, link: 0, chain: s.chainId++, n: 1, berries: 0, boss: o.boss });
    }
  }

  // ----------------------------------------------------------------------------------------------- automation

  private automation(dt: number): void {
    const s = this.s;
    const o = s.setup.options;
    if (s.offer && o.autoTreat) this.autoPickTreat();
    this.autoT -= dt;
    if (this.autoT > 0) return;
    this.autoT = 0.35;
    if (o.autoMerge && this.autoMergeOnce()) return;
    if (o.autoInvite && s.invites > 0 && this.autoInviteOnce()) return;
    if (o.autoCall && s.berries >= this.callCost() + o.autoCallReserve && this.call()) return;
    if (o.autoBoost) {
      const type = o.autoBoostType === 'auto' ? this.strongestType() : o.autoBoostType;
      if (type && (this.boardFull() || this.callCost() > this.boostCost(type) * 1.6) && s.berries >= this.boostCost(type) + o.autoCallReserve) this.boost(type);
    }
  }

  strongestType(): ScareType | null {
    this.ensureStats();
    const sum = new Map<ScareType, number>();
    for (const st of this.stats.values()) sum.set(st.type, (sum.get(st.type) ?? 0) + st.power);
    let best: ScareType | null = null;
    let bv = 0;
    for (const [t, v] of sum) if (v > bv) {
      bv = v;
      best = t;
    }
    return best;
  }

  /** merge two identical tops: the smaller stack's top goes onto the taller stack */
  autoMergeOnce(): boolean {
    const tops: StackRT[] = this.s.stacks.filter((x): x is StackRT => !!x);
    for (let i = 0; i < tops.length; i++)
      for (let j = 0; j < tops.length; j++) {
        if (i === j) continue;
        const a = tops[i]!;
        const b = tops[j]!;
        if (!this.canMerge(topOf(a.members), topOf(b.members))) continue;
        if (a.members.length > b.members.length) continue;
        const ok = this.move(a.spot, a.members.length - 1, b.spot);
        if (ok) {
          this.s.undo = null;
          return true;
        }
      }
    return false;
  }

  /** invite onto a stack whose top it merges with (lowest level first) */
  autoInviteOnce(): boolean {
    const team = new Set(this.s.setup.team.map((m) => m.sp));
    const cands = this.s.stacks
      .filter((x): x is StackRT => !!x && team.has(topOf(x.members).sp) && topOf(x.members).lv === 1)
      .sort((a, b) => b.members.length - a.members.length);
    const st = cands[0];
    if (!st) return false;
    const ok = this.invite(topOf(st.members).sp, st.spot);
    if (ok) this.s.undo = null;
    return ok;
  }

  // ----------------------------------------------------------------------------------------------- misc

  /** total scare output per second, for display and bots */
  powerSummary(): number {
    this.ensureStats();
    let t = 0;
    for (const st of this.stats.values()) t += st.power;
    return t;
  }

  save(): RunState {
    this.s.streams = this.rng.save();
    return JSON.parse(JSON.stringify(this.s));
  }

  static load(state: RunState): Run {
    return new Run(state);
  }

  /** the critter's might, for display */
  comboDefs() {
    return COMBOS;
  }

  allTreats() {
    return TREATS;
  }

  modsForDisplay(): Mod[] {
    return this.env.mods.map((t) => t.mod);
  }
}
