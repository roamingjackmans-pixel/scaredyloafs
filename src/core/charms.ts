// Rolling, describing, pricing and wearing collar charms. Seeded: a run's charms come from its own stream, so they're
// the same if the run is replayed from its save.
import { B, levelOffset } from '../data/balance';
import { BAD_PERKS, CHARM_SHAPES, PERKS, PERK_BY_ID, PERK_STYLE_NAMES, RANKS, type CharmShape, type PerkDef, type PerkStyle } from '../data/charms';
import { LEVELS, levelIndex } from '../data/levels';
import { SPECIES_BY_ID } from '../data/species';
import { STYLES, STYLE_BY_ID } from '../data/styles';
import type { Mod } from '../data/types';
import { Rng } from './rng';
import type { Tagged } from './stats';

export interface CharmPerk {
  p: string;
  v: number;
  sp?: string;
  bad?: { p: string; v: number; sp?: string };
}

export interface Charm {
  id: number;
  rank: number; // 1..6
  shape: CharmShape;
  /** the playstyle most of its perks lean to */
  style: PerkStyle;
  name: string;
  perks: CharmPerk[];
  /** where it was found */
  level: string;
  /** a little seed for its look */
  look: number;
  fav?: boolean;
}

const ADJ: Record<PerkStyle, string[]> = {
  control: ['Sticky', 'Muddy', 'Syrupy', 'Honeyed', 'Gloopy'],
  flurry: ['Zippy', 'Swift', 'Buzzy', 'Whirly', 'Speedy'],
  bulwark: ['Sturdy', 'Steady', 'Stalwart', 'Cosy', 'Brave'],
  shadow: ['Moonlit', 'Dusky', 'Shadowy', 'Twilight', 'Starry'],
  cuddle: ['Snuggly', 'Cuddly', 'Bouncy', 'Smiley', 'Huggy'],
  thrift: ['Lucky', 'Thrifty', 'Shiny', 'Jingly', 'Penny'],
};
const NOUN: Record<CharmShape, string> = {
  bell: 'Bell', star: 'Star', heart: 'Heart', bone: 'Bone', fish: 'Fish', acorn: 'Acorn', moon: 'Moon', flower: 'Flower', paw: 'Paw',
  clover: 'Clover', gem: 'Gem', shell: 'Shell', leaf: 'Leaf', carrot: 'Carrot', mushroom: 'Mushroom', drop: 'Raindrop',
};

/** the rank a charm found on this level tends to be */
export function baseRank(levelId: string): number {
  const i = Math.max(0, levelIndex(levelId));
  return 1 + Math.floor((i * 5) / Math.max(1, LEVELS.length - 1));
}

function perkValue(def: PerkDef, rank: number, rng: Rng): number {
  const share = RANKS[rank - 1]!.share;
  const v = (def.max[0] + (def.max[1] - def.max[0]) * rng.next()) * share;
  if (def.pct) return Math.round(v * 100) / 100;
  // snacks and berries come in whole numbers; courage, tiles and restock keep one decimal
  return def.max[1] >= 3 ? Math.max(1, Math.round(v)) : Math.round(v * 10) / 10;
}

// every species that belongs to a playstyle
const STYLE_SPECIES = [...new Set(STYLES.flatMap((s) => s.species))];

function pickSpecies(def: PerkDef, rng: Rng): string | undefined {
  if (def.style === 'thrift') return undefined;
  // "acts faster" can land on any critter (a quick quokka helps a stampede); "scarier" stays with its style's critters
  if (def.anySpecies) return rng.pick(STYLE_SPECIES);
  return rng.pick(STYLE_BY_ID[def.style].species);
}

/** roll one charm */
export function rollCharm(rng: Rng, levelId: string, wave: number, id: number, star = 0): Charm {
  let rank = baseRank(levelId);
  const r = rng.next();
  if (r < 0.2) rank -= 1;
  else if (r > 0.8) rank += 1;
  if (wave >= 75 && rng.chance(0.3)) rank += 1;
  if (star > 0 && rng.chance(0.25 * star)) rank += 1;
  rank = Math.max(1, Math.min(RANKS.length, rank));
  const nGood = rng.weighted(rank <= 2 ? [60, 35, 5] : rank <= 4 ? [35, 45, 20] : [15, 50, 35]) + 1;
  const styles: PerkStyle[] = ['control', 'flurry', 'bulwark', 'shadow', 'cuddle', 'thrift'];
  const style = rng.weighted([18, 18, 18, 18, 18, 10]);
  const main = styles[style]!;
  const perks: CharmPerk[] = [];
  const used = new Set<string>();
  for (let i = 0; i < nGood; i++) {
    const st = rng.chance(0.72) ? main : rng.pick(styles);
    const pool = PERKS.filter((p) => p.style === st && !used.has(p.id) && (p.minRank ?? 1) <= rank);
    if (!pool.length) continue;
    const def = rng.pick(pool);
    used.add(def.id);
    const perk: CharmPerk = { p: def.id, v: perkValue(def, rank, rng) };
    if (def.species) perk.sp = pickSpecies(def, rng);
    if (rng.chance(0.3)) {
      // a downside never touches the very stat its good perk raises
      const goodKeys = new Set(def.mods(1, perk.sp).map((m) => `${m.k}|${m.when?.type ?? ''}`));
      const pool = BAD_PERKS.filter((b) => !b.mods(0.1).some((m) => goodKeys.has(`${m.k}|${m.when?.type ?? ''}`) || goodKeys.has(`${m.k}|`)));
      const bad = rng.pick(pool);
      perk.bad = { p: bad.id, v: perkValue(bad, rank, rng) };
    }
    perks.push(perk);
  }
  const shape = rng.pick(CHARM_SHAPES);
  // the charm is named for the style most of its perks belong to
  const count = new Map<PerkStyle, number>();
  for (const cp of perks) count.set(perkStyle(cp.p), (count.get(perkStyle(cp.p)) ?? 0) + 1);
  const lean = [...count.entries()].sort((a, b) => b[1] - a[1] || (a[0] === main ? -1 : 1))[0]?.[0] ?? main;
  return { id, rank, shape, style: lean, name: `${rng.pick(ADJ[lean])} ${NOUN[shape]}`, perks, level: levelId, look: rng.int(1e6) };
}

/** how many charms a run gives: about 2 for a 20-minute run and 10 for a 4-hour one (game time, so speed doesn't matter) */
export function charmsForRun(gameSeconds: number, cleared: boolean): number {
  const m = gameSeconds / 60;
  let n = m < 4 ? 0 : m < 20 ? 1 : Math.round(2 + (8 * Math.log(m / 20)) / Math.log(12));
  if (cleared) n += 1;
  return Math.min(12, n);
}

export function perkText(cp: { p: string; v: number; sp?: string }): string {
  const def = PERK_BY_ID[cp.p];
  if (!def) return cp.p;
  const v = def.pct ? `${Math.round(cp.v * 100)}%` : String(cp.v);
  return def.text.replace('{v}', v).replace('{sp}', cp.sp ? SPECIES_BY_ID[cp.sp]?.name ?? cp.sp : 'Some');
}

export function perkStyle(p: string): PerkStyle {
  return PERK_BY_ID[p]?.style ?? 'thrift';
}

export function rankName(rank: number): string {
  return RANKS[rank - 1]?.name ?? 'Scrap';
}

/** the mods a worn charm adds (in the shared 'charm' layer: charms add up like treats) */
export function charmMods(c: Charm): Tagged[] {
  const out: Tagged[] = [];
  const push = (cp: { p: string; v: number; sp?: string }): void => {
    const def = PERK_BY_ID[cp.p];
    if (!def) return;
    for (const m of def.mods(cp.v, cp.sp)) out.push({ mod: m as Mod, layer: 'charm' });
  };
  for (const cp of c.perks) {
    push(cp);
    if (cp.bad) push(cp.bad);
  }
  return out;
}

/** acorns for selling a charm: worth more from harder places and higher ranks */
export function sellPrice(c: Charm): number {
  const scale = Math.pow(B.acornGrowth, levelOffset(Math.max(0, levelIndex(c.level))));
  return Math.max(1, Math.round(4 * scale * c.rank * (1 + c.perks.length)));
}

/** words each playstyle answers to in a chest search ("defense" finds sturdy pantries and slowed predators) */
const SEARCH_WORDS: Record<PerkStyle, string> = {
  control: 'slow slows slower control sticky trap tar defense defence defensive',
  flurry: 'speed fast faster quick attack rate flurry',
  bulwark: 'defense defence defensive hp health pantry snacks courage knock wall bulwark tank',
  shadow: 'shadow shadows spooky night moon dark',
  cuddle: 'aww cute coo stampede bump cuddle loud',
  thrift: 'berries acorns calls economy money thrift',
};
const SYNONYMS: Record<string, string[]> = {
  attack: ['act', 'scar'], attacks: ['act', 'scar'], attacking: ['act'], hits: ['act', 'scar'], hit: ['act', 'scar'],
  hp: ['snack', 'pantry'], health: ['snack', 'pantry'], base: ['pantry', 'snack'],
  speed: ['faster', 'act'], fast: ['faster'], quicker: ['faster'], slower: ['slow'], enemies: ['predator', 'slow'], enemy: ['predator'],
  stronger: ['scarier', 'stronger'], damage: ['scarier'], power: ['scarier'], spooky: ['shadow', 'spooky'],
};
// little words a search can leave out ("slow down enemies", "extra hp for my base")
const FILLER = new Set(['the', 'an', 'of', 'for', 'my', 'your', 'on', 'and', 'with', 'down', 'up', 'more', 'extra', 'to', 'all', 'that', 'perk', 'perks', 'charm', 'charms', 'makes', 'make']);

function hasWord(t: string, w: string): boolean {
  return t.includes(w) || t.includes(w.replace(/s$/, '')) || (SYNONYMS[w] ?? []).some((s) => t.includes(s));
}

/**
 * A chest search matches when every word is in the charm's name, rank or style, or in one and the same good perk:
 * "quokka faster" finds a quick quokka, not a charm with a quokka perk and some other speed perk. Downsides don't count.
 */
export function charmMatches(c: Charm, query: string): boolean {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !FILLER.has(w));
  if (!words.length) return true;
  const head = `${c.name} ${rankName(c.rank)} ${PERK_STYLE_NAMES[c.style]}`.toLowerCase();
  if (words.every((w) => hasWord(head, w))) return true;
  return c.perks.some((cp) => {
    const sp = cp.sp ? SPECIES_BY_ID[cp.sp] : undefined;
    const st = perkStyle(cp.p);
    const t = `${perkText(cp)} ${sp ? `${sp.name} ${sp.plural}` : ''} ${PERK_STYLE_NAMES[st]} ${SEARCH_WORDS[st]}`.toLowerCase();
    return words.every((w) => hasWord(head, w) || hasWord(t, w));
  });
}

/** searchable text: name, rank, style names, perk texts, species */
export function charmSearchText(c: Charm): string {
  const parts = [c.name, rankName(c.rank), PERK_STYLE_NAMES[c.style]];
  for (const cp of c.perks) {
    parts.push(perkText(cp), PERK_STYLE_NAMES[perkStyle(cp.p)]);
    if (cp.sp) parts.push(SPECIES_BY_ID[cp.sp]?.plural ?? '');
    if (cp.bad) parts.push(perkText(cp.bad));
  }
  return parts.join(' ').toLowerCase();
}

/** a rough score of how much a charm helps a team (for "best charms" and the bots) */
export function charmScore(c: Charm, team: string[]): number {
  const teamStyles = new Set<string>();
  for (const s of STYLES) if (s.species.filter((sp) => team.includes(sp)).length >= 2) teamStyles.add(s.id);
  let score = 0;
  for (const cp of c.perks) {
    const st = perkStyle(cp.p);
    // a perk for one critter fits whenever that critter is on the team
    const fits = cp.sp ? team.includes(cp.sp) : st === 'thrift' || teamStyles.has(st);
    score += (fits ? 1 : 0.15) * (PERK_BY_ID[cp.p]?.pct ? cp.v : 0.3);
    if (cp.bad) {
      const bst = perkStyle(cp.bad.p);
      if (bst === 'thrift' || teamStyles.has(bst)) score -= (PERK_BY_ID[cp.bad.p]?.pct ? cp.bad.v : 0.1) * 1.2;
    }
  }
  return score;
}
