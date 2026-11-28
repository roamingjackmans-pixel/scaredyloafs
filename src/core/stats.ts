// How a stack works: its members' roles, levels and species, plus every modifier layer (workshop, research, Big Ones,
// leaders, treats, boosts, combos, friendships, Together). Computed when the board changes, not every frame.
//
// Layers: mods tagged 'treat' or 'boost' add up inside their layer (two ×1.3 treats make ×1.6); every other layer
// multiplies (each combo is its own layer, so a discovery is a real jump). Additive mods (`a`) always sum.
import { B } from '../data/balance';
import { COMBOS } from '../data/combos';
import { SPECIES_BY_ID } from '../data/species';
import type { ComboDef, Mod, Rule, ScareType, ShadowShape, StackCond, Terrain, When } from '../data/types';
import { SCARE_TYPES } from '../data/types';

export interface Critter {
  uid: number;
  sp: string;
  lv: number;
  /** a wildcard: merges with any critter of its level */
  wild?: boolean;
}

export interface Tagged {
  mod: Mod;
  layer: string;
  /** strength scale (role mods of a short stack) */
  s?: number;
}

/** Things that hold for the whole run and are known when stats are computed. */
export interface StatEnv {
  night: boolean;
  /** run-wide mods (meta, treats, boosts) */
  mods: Tagged[];
  /** quirk mods and rules per species (from the team's leaders) */
  quirks: Record<string, { mods: Mod[]; rule?: Rule }>;
  /** might multiplier per species (leader level, rare colouring) */
  mightFor: (sp: string) => number;
  /** friendship multiplier for a pair of species (1 when not friends) */
  friendFor: (a: string, b: string) => number;
  baseHeightCap: number;
}

export interface StackStats {
  type: ScareType;
  shape: ShadowShape;
  height: number;
  power: number;
  rate: number;
  reach: number;
  shadowLen: number;
  shadowWid: number;
  loom: number;
  slow: number;
  slowDur: number;
  freeze: number;
  coo: number;
  spread: number;
  spreadReach: number;
  targets: number;
  pierce: number;
  splashLoud: number;
  splashStartle: number;
  focus: number;
  mark: number;
  courage: number;
  berries: number;
  spot: number;
  slowAura: number;
  bump: number;
  knock: number;
  heightCap: number;
  /** power × against a predator kind */
  vs: Record<string, number>;
  together: number;
  neighbours: number;
  combos: string[];
  friendship: number;
  rules: Rule[];
}

interface Bag {
  mult: Map<string, number>;
  add: Map<string, number>;
  layered: Map<string, Map<string, number>>;
}

const ADDITIVE_LAYERS = new Set(['treat', 'boost', 'charm']);

function newBag(): Bag {
  return { mult: new Map(), add: new Map(), layered: new Map() };
}

function put(bag: Bag, mod: Mod, layer: string, s = 1): void {
  if (mod.a !== undefined) bag.add.set(mod.k, (bag.add.get(mod.k) ?? 0) + mod.a * s);
  if (mod.x !== undefined) {
    const x = 1 + (mod.x - 1) * s;
    if (ADDITIVE_LAYERS.has(layer)) {
      let m = bag.layered.get(layer);
      if (!m) bag.layered.set(layer, (m = new Map()));
      m.set(mod.k, (m.get(mod.k) ?? 0) + (x - 1));
    } else bag.mult.set(mod.k, (bag.mult.get(mod.k) ?? 1) * x);
  }
}

function multOf(bag: Bag, key: string): number {
  let m = bag.mult.get(key) ?? 1;
  for (const layer of bag.layered.values()) {
    const v = layer.get(key);
    if (v !== undefined) m *= Math.max(0, 1 + v);
  }
  return m;
}

const addOf = (bag: Bag, key: string): number => bag.add.get(key) ?? 0;

export interface StackCtx {
  type: ScareType;
  terrain: Terrain;
  height: number;
  lone: boolean;
  full: boolean;
  species: Set<string>;
  night: boolean;
}

export function whenHolds(w: When | undefined, c: StackCtx): boolean {
  if (!w) return true;
  if (w.type && w.type !== c.type) return false;
  if (w.night !== undefined && w.night !== c.night) return false;
  if (w.terrain && w.terrain !== c.terrain) return false;
  if (w.minHeight && c.height < w.minHeight) return false;
  if (w.lone !== undefined && w.lone !== c.lone) return false;
  if (w.full !== undefined && w.full !== c.full) return false;
  if (w.species && !c.species.has(w.species)) return false;
  return true;
}

/** a key applies to this stack: plain, or suffixed with this stack's type */
function keyFor(k: string, type: ScareType): string | null {
  const dot = k.indexOf('.');
  if (dot < 0) return k;
  return k.slice(dot + 1) === type ? k.slice(0, dot) : null;
}

export interface BoardStack {
  spot: number;
  terrain: Terrain;
  neighbours: number[]; // spot ids
  members: Critter[];
}

/** the scare a stack puts on one predator each second (its act's strength and pace by type; Spooky while in its
 * shadow; Loud hits everyone in reach, so it's worth more in a crowd) */
export function scarePerSec(st: StackStats): number {
  const sc = B.scare;
  const t = st.type;
  if (t === 'spooky') return st.power * sc.spooky.perSec * st.rate;
  const d = sc[t];
  return (st.power * d.power * st.focus * st.rate) / d.every;
}

export function topOf(members: Critter[]): Critter {
  return members[members.length - 1]!;
}

export function stackType(members: Critter[]): ScareType {
  return SPECIES_BY_ID[topOf(members).sp]!.top.type;
}

export function critterMight(c: Critter, env: StatEnv): number {
  return (SPECIES_BY_ID[c.sp]?.might ?? 1) * Math.pow(B.mergeMult, c.lv - 1) * env.mightFor(c.sp);
}

// ---------------------------------------------------------------------------------------------------------------
// combos

export function stackMatches(cond: StackCond, st: BoardStack): boolean {
  const m = st.members;
  if (!m.length) return false;
  const h = m.length;
  const top = topOf(m).sp;
  const base = m[0]!.sp;
  const list = (v: string | string[] | undefined): string[] | undefined => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);
  const tops = list(cond.top);
  if (tops && !tops.includes(top)) return false;
  const bases = list(cond.base);
  if (bases && (h < 2 || !bases.includes(base))) return false;
  if (cond.mid) {
    const mids = m.slice(1, -1).map((c) => c.sp);
    for (const sp of cond.mid) if (!mids.includes(sp)) return false;
  }
  if (cond.has) for (const sp of cond.has) if (!m.some((c) => c.sp === sp)) return false;
  if (cond.count && m.filter((c) => c.sp === cond.count!.species).length < cond.count.n) return false;
  if (cond.topType) {
    const t = SPECIES_BY_ID[top]!.top.type;
    if (Array.isArray(cond.topType) ? !cond.topType.includes(t) : cond.topType !== t) return false;
  }
  if (cond.baseType && (h < 2 || SPECIES_BY_ID[base]!.top.type !== cond.baseType)) return false;
  if (cond.minHeight && h < cond.minHeight) return false;
  if (cond.same && !m.every((c) => c.sp === m[0]!.sp)) return false;
  if (cond.distinct && new Set(m.map((c) => c.sp)).size < cond.distinct) return false;
  if (cond.terrain && st.terrain !== cond.terrain) return false;
  if (cond.minLevel && !m.every((c) => c.lv >= cond.minLevel!)) return false;
  return true;
}

/** Which combos are active, and on which stacks (spot ids). */
export function activeCombos(stacks: BoardStack[], combos: ComboDef[] = COMBOS): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const bySpot = new Map(stacks.map((s) => [s.spot, s]));
  for (const combo of combos) {
    const c = combo.cond;
    let hit: number[] = [];
    if (c.kind === 'stack') hit = stacks.filter((s) => stackMatches(c.cond, s)).map((s) => s.spot);
    else if (c.kind === 'pair') {
      const set = new Set<number>();
      for (const s of stacks) {
        if (!stackMatches(c.a, s)) continue;
        for (const n of s.neighbours) {
          const o = bySpot.get(n);
          if (o && stackMatches(c.b, o)) {
            set.add(s.spot);
            set.add(o.spot);
          }
        }
      }
      hit = [...set];
    } else if (c.kind === 'group') {
      const ok = new Set(stacks.filter((s) => stackMatches(c.cond, s)).map((s) => s.spot));
      const seen = new Set<number>();
      for (const start of ok) {
        if (seen.has(start)) continue;
        const comp: number[] = [];
        const q = [start];
        seen.add(start);
        while (q.length) {
          const cur = q.pop()!;
          comp.push(cur);
          for (const n of bySpot.get(cur)!.neighbours)
            if (ok.has(n) && !seen.has(n)) {
              seen.add(n);
              q.push(n);
            }
        }
        if (comp.length >= c.n) hit.push(...comp);
      }
    } else {
      let ok = stacks.length > 0;
      if (c.allTypes) {
        const types = new Set(stacks.map((s) => stackType(s.members)));
        ok &&= SCARE_TYPES.every((t) => types.has(t));
      }
      if (c.distinctTops) ok &&= new Set(stacks.map((s) => topOf(s.members).sp)).size >= c.distinctTops;
      if (c.stacks) ok &&= stacks.length >= c.stacks;
      if (c.minHeightAll) ok &&= stacks.every((s) => s.members.length >= c.minHeightAll!);
      if (ok) hit = stacks.map((s) => s.spot);
    }
    if (hit.length) out.set(combo.id, hit);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// the stats themselves

/** Mods a stack's own members bring: roles (scaled for short stacks) and leader quirks. */
function roleMods(members: Critter[], env: StatEnv): Tagged[] {
  const h = members.length;
  const out: Tagged[] = [];
  const base = SPECIES_BY_ID[members[0]!.sp]!;
  const top = SPECIES_BY_ID[topOf(members).sp]!;
  // a critter on its own is just a top (owner's rule): no base bonus and no middle trick
  if (h > 1) for (const m of base.base.mods) out.push({ mod: m, layer: 'role-base' });
  for (const m of top.top.mods) out.push({ mod: m, layer: 'role-top' });
  if (h === 2) for (const m of top.middle.mods) out.push({ mod: m, layer: 'role-mid0', s: B.pairAction });
  else
    for (let i = 1; i < h - 1; i++)
      for (const m of SPECIES_BY_ID[members[i]!.sp]!.middle.mods) out.push({ mod: m, layer: `role-mid${i}` });
  const seen = new Set<string>();
  for (const c of members) {
    if (seen.has(c.sp)) continue;
    seen.add(c.sp);
    const q = env.quirks[c.sp];
    if (q) for (const m of q.mods) out.push({ mod: m, layer: `quirk-${c.sp}` });
  }
  return out;
}

/** The "give" side of Together and courage auras, needed before neighbours can be computed. */
function giveOf(st: BoardStack, env: StatEnv): { give: number; aura: number } {
  const bag = newBag();
  const type = stackType(st.members);
  const ctx: StackCtx = { type, terrain: st.terrain, height: st.members.length, lone: false, full: false, species: new Set(st.members.map((c) => c.sp)), night: env.night };
  for (const t of [...roleMods(st.members, env), ...env.mods]) {
    if (t.mod.when?.vs) continue;
    const k = keyFor(t.mod.k, type);
    if ((k === 'togetherGive' || k === 'courageAura') && whenHolds(t.mod.when, ctx)) put(bag, t.mod, t.layer, t.s);
  }
  return { give: multOf(bag, 'togetherGive'), aura: addOf(bag, 'courageAura') };
}

export function computeBoard(stacks: BoardStack[], env: StatEnv, comboOverride?: Map<string, number[]>): { stats: Map<number, StackStats>; combos: Map<string, number[]> } {
  const combos = comboOverride ?? activeCombos(stacks);
  const bySpot = new Map(stacks.map((s) => [s.spot, s]));
  const gives = new Map(stacks.map((s) => [s.spot, giveOf(s, env)]));
  const comboMods = new Map<number, Tagged[]>();
  for (const [id, spots] of combos) {
    const def = COMBOS.find((c) => c.id === id)!;
    const targets = def.scope === 'board' ? stacks.map((s) => s.spot) : spots;
    for (const sp of targets) {
      let l = comboMods.get(sp);
      if (!l) comboMods.set(sp, (l = []));
      for (const m of def.mods) l.push({ mod: m, layer: `combo-${id}` });
    }
  }
  const stats = new Map<number, StackStats>();
  for (const st of stacks) stats.set(st.spot, stackStats(st, env, bySpot, gives, comboMods.get(st.spot) ?? [], combos));
  return { stats, combos };
}

function stackStats(
  st: BoardStack,
  env: StatEnv,
  bySpot: Map<number, BoardStack>,
  gives: Map<number, { give: number; aura: number }>,
  combo: Tagged[],
  combos: Map<string, number[]>,
): StackStats {
  const m = st.members;
  const h = m.length;
  const top = SPECIES_BY_ID[topOf(m).sp]!;
  const type = top.top.type;
  const neigh = st.neighbours.filter((n) => bySpot.has(n));
  const species = new Set(m.map((c) => c.sp));
  // height cap first (it decides "full")
  const capBag = newBag();
  const pre: StackCtx = { type, terrain: st.terrain, height: h, lone: neigh.length === 0, full: false, species, night: env.night };
  const all = [...roleMods(m, env), ...env.mods, ...combo];
  for (const t of all) if (keyFor(t.mod.k, type) === 'heightCap' && whenHolds(t.mod.when, pre)) put(capBag, t.mod, t.layer, t.s);
  const heightCap = Math.min(8, env.baseHeightCap + Math.round(addOf(capBag, 'heightCap')));
  const ctx: StackCtx = { ...pre, full: h >= heightCap };

  const bag = newBag();
  const vs: Record<string, number> = {};
  for (const t of all) {
    const k = keyFor(t.mod.k, type);
    if (!k || !whenHolds(t.mod.when, ctx)) continue;
    if (t.mod.when?.vs) {
      if (k !== 'power') continue;
      const kinds = Array.isArray(t.mod.when.vs) ? t.mod.when.vs : [t.mod.when.vs];
      for (const kind of kinds) vs[kind] = (vs[kind] ?? 1) * (1 + ((t.mod.x ?? 1) - 1) * (t.s ?? 1));
      continue;
    }
    put(bag, { ...t.mod, k: k as Mod['k'] }, t.layer, t.s);
  }

  // Together: each neighbour gives 8% × its give, scaled by this stack's own "together" multiplier
  let give = 0;
  let aura = 0;
  for (const n of neigh.slice(0, B.togetherMax)) {
    const g = gives.get(n)!;
    give += g.give;
    aura += g.aura;
  }
  const together = 1 + B.together * give * multOf(bag, 'together');

  // friendship: the best pair in the stack, or with a neighbour
  let friendship = 1;
  const sps = [...species];
  for (let i = 0; i < sps.length; i++) for (let j = i + 1; j < sps.length; j++) friendship = Math.max(friendship, env.friendFor(sps[i]!, sps[j]!));
  for (const n of neigh) {
    const o = bySpot.get(n)!;
    for (const a of sps) for (const c of o.members) if (c.sp !== a) friendship = Math.max(friendship, env.friendFor(a, c.sp));
  }

  let raw = 0;
  for (let i = 0; i < h; i++) {
    const w = h === 1 ? 1 : i === 0 ? B.roleWeight.base : B.roleWeight.middle;
    raw += critterMight(m[i]!, env) * w;
  }
  const heightMult = 1 + B.heightMult * (h - 1);
  const sc = B.scare;
  const shapeDef = B.shapes[top.top.shadow];
  const reachBase = type === 'loud' ? sc.loud.reach : type === 'pesky' ? sc.pesky.reach : type === 'startle' ? sc.startle.reach : type === 'aww' ? sc.aww.reach : 1.5;
  const lenBase = (B.shadow.base + B.shadow.perHeight * h) * shapeDef.len * (type === 'spooky' ? sc.spooky.shadowBonus : 1);

  const power = raw * heightMult * multOf(bag, 'power') * together * friendship;
  const rules: Rule[] = [];
  for (const sp of species) {
    const r = env.quirks[sp]?.rule;
    if (r && !(r.kind === 'levelUpEvery' || r.kind === 'speciesCallCost' || r.kind === 'inviteLevel')) rules.push(r);
  }
  return {
    type,
    shape: top.top.shadow,
    height: h,
    power,
    rate: multOf(bag, 'rate'),
    reach: (reachBase + addOf(bag, 'reach')) * multOf(bag, 'reach'),
    shadowLen: lenBase * multOf(bag, 'shadow'),
    shadowWid: B.shadow.width * shapeDef.wid * multOf(bag, 'shadowWidth'),
    loom: B.loom * multOf(bag, 'loom'),
    slow: Math.min(0.8, sc.pesky.slow * multOf(bag, 'slow')),
    slowDur: sc.pesky.slowDur * multOf(bag, 'slowDur'),
    freeze: (sc.startle.freeze + addOf(bag, 'freeze')) * multOf(bag, 'freeze'),
    coo: (sc.aww.coo + addOf(bag, 'coo')) * multOf(bag, 'coo'),
    spread: Math.min(1, sc.aww.spread * multOf(bag, 'spread')),
    spreadReach: (sc.aww.spreadReach + addOf(bag, 'spreadReach')) * multOf(bag, 'spreadReach'),
    targets: 1 + Math.round(addOf(bag, 'targets')),
    pierce: Math.round(addOf(bag, 'pierce')),
    splashLoud: addOf(bag, 'splashLoud'),
    splashStartle: addOf(bag, 'splashStartle'),
    focus: multOf(bag, 'focus'),
    mark: addOf(bag, 'mark'),
    courage: (1 + addOf(bag, 'courage') + neigh.length * B.togetherCourage + aura) * multOf(bag, 'courage'),
    berries: multOf(bag, 'berries'),
    spot: addOf(bag, 'spot'),
    slowAura: Math.min(0.5, addOf(bag, 'slowAura')),
    bump: multOf(bag, 'bump'),
    knock: addOf(bag, 'knock'),
    heightCap,
    vs,
    together,
    neighbours: neigh.length,
    combos: [...combos.entries()].filter(([, spots]) => spots.includes(st.spot)).map(([id]) => id),
    friendship,
    rules,
  };
}
