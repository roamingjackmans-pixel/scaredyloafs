// Picnic Plates, the Pantry's card game (rules and numbers in src/data/picnic.ts). Pick up to five snack cards and
// serve them as a plate: the best combo in them scores (chips + the cards' numbers) × mult, and picnic pals change
// the scoring. Four plates a game, a few swaps, a pal to choose after each of the first three plates. A game is
// seeded and plain JSON, so it saves mid-game and plays out the same on any device.
import { COMBO_BY, PAL_BY_SP, PALS, PICNIC, SNACKS, type ComboId, type Snack } from '../data/picnic';
import { rollCharm, type Charm } from './charms';
import { acornsForWaves, frontier, metaStat } from './meta';
import type { Profile } from './profile';
import { Rng } from './rng';

export interface Card {
  id: number;
  snack: Snack;
  n: number;
}

export interface PlateResult {
  combo: ComboId;
  cards: Card[];
  scoring: number[];
  chips: number;
  mult: number;
  total: number;
}

export interface PicnicGame {
  seed: number;
  deck: Card[];
  discard: Card[];
  hand: Card[];
  plate: number;
  swaps: number;
  score: number;
  pals: string[];
  offer: string[] | null;
  log: PlateResult[];
  over: boolean;
}

export interface PicnicState {
  tickets: number;
  played: number;
  best: number;
  seed: number;
  game: PicnicGame | null;
}

export function defaultPicnic(now: number): PicnicState {
  return { tickets: 1, played: 0, best: 0, seed: (Math.floor(now / 1000) % 1000000007) + 1, game: null };
}

function fullDeck(): Card[] {
  const out: Card[] = [];
  let id = 1;
  for (const snack of SNACKS) for (let n = 1; n <= PICNIC.values; n++) out.push({ id: id++, snack, n });
  return out;
}

export function handSize(g: PicnicGame): number {
  let n = PICNIC.hand;
  for (const sp of g.pals) {
    const e = PAL_BY_SP[sp]?.effect;
    if (e?.kind === 'hand') n += e.a;
  }
  return n;
}

function draw(g: PicnicGame): void {
  while (g.hand.length < handSize(g)) {
    if (!g.deck.length) {
      if (!g.discard.length) return;
      // shuffle the used cards back in (seeded by how far the game has got)
      g.deck = new Rng(g.seed * 97 + g.plate * 13 + g.swaps * 7 + g.discard.length).shuffle(g.discard);
      g.discard = [];
    }
    g.hand.push(g.deck.pop()!);
  }
  g.hand.sort((a, b) => a.n - b.n || SNACKS.indexOf(a.snack) - SNACKS.indexOf(b.snack));
}

export function newGame(seed: number): PicnicGame {
  const g: PicnicGame = { seed, deck: new Rng(seed).shuffle(fullDeck()), discard: [], hand: [], plate: 0, swaps: PICNIC.swaps, score: 0, pals: [], offer: null, log: [], over: false };
  draw(g);
  return g;
}

/** the best combo in up to five cards, and which of them score */
export function bestCombo(cards: Card[]): { combo: ComboId; scoring: Card[] } {
  if (!cards.length) return { combo: 'single', scoring: [] };
  const byN = new Map<number, Card[]>();
  for (const c of cards) byN.set(c.n, [...(byN.get(c.n) ?? []), c]);
  const groups = [...byN.values()].sort((a, b) => b.length - a.length || b[0]!.n - a[0]!.n);
  const five = cards.length === 5;
  const sameSnack = five && cards.every((c) => c.snack === cards[0]!.snack);
  const ns = [...byN.keys()].sort((a, b) => a - b);
  const run = five && ns.length === 5 && ns[4]! - ns[0]! === 4;
  if (run && sameSnack) return { combo: 'picnicRun', scoring: cards };
  if (groups[0]!.length >= 4) return { combo: 'four', scoring: groups[0]!.slice(0, 4) };
  if (groups[0]!.length === 3 && groups[1]?.length === 2) return { combo: 'table', scoring: cards };
  if (sameSnack) return { combo: 'basket', scoring: cards };
  if (run) return { combo: 'run', scoring: cards };
  if (groups[0]!.length === 3) return { combo: 'three', scoring: groups[0]! };
  if (groups[0]!.length === 2 && groups[1]?.length === 2) return { combo: 'twoPair', scoring: [...groups[0]!, ...groups[1]!] };
  if (groups[0]!.length === 2) return { combo: 'pair', scoring: groups[0]! };
  const top = [...cards].sort((a, b) => b.n - a.n)[0]!;
  return { combo: 'single', scoring: [top] };
}

/** what a plate would score with these pals */
export function scorePlate(cards: Card[], pals: string[]): PlateResult {
  const { combo, scoring } = bestCombo(cards);
  const def = COMBO_BY[combo];
  let chips = def.chips + scoring.reduce((a, c) => a + c.n, 0);
  let mult = def.mult;
  let x = 1;
  for (const sp of pals) {
    const e = PAL_BY_SP[sp]?.effect;
    if (!e) continue;
    if (e.kind === 'snackMult') mult += e.a * scoring.filter((c) => c.snack === e.snack).length;
    else if (e.kind === 'snackChips') chips += e.a * scoring.filter((c) => c.snack === e.snack).length;
    else if (e.kind === 'comboMult' && e.combos.includes(combo)) mult += e.a;
    else if (e.kind === 'chips') chips += e.a;
    else if (e.kind === 'perCard') mult += e.a * cards.length;
    else if (e.kind === 'comboX' && e.combos.includes(combo)) x *= e.x;
    else if (e.kind === 'x') x *= e.x;
    else if (e.kind === 'small' && cards.length <= e.max) x *= e.x;
  }
  const m = Math.round(mult * x * 10) / 10;
  return { combo, cards, scoring: scoring.map((c) => c.id), chips, mult: m, total: Math.round(chips * m) };
}

function pick(g: PicnicGame, ids: number[]): Card[] | null {
  const uniq = [...new Set(ids)];
  if (uniq.length < 1 || uniq.length > PICNIC.maxCards) return null;
  const cards = uniq.map((id) => g.hand.find((c) => c.id === id));
  return cards.every((c) => !!c) ? (cards as Card[]) : null;
}

/** serve a plate; returns its score */
export function serve(g: PicnicGame, ids: number[], pool: string[]): PlateResult | null {
  if (g.over || g.offer) return null;
  const cards = pick(g, ids);
  if (!cards) return null;
  const r = scorePlate(cards, g.pals);
  g.score += r.total;
  g.log.push(r);
  g.hand = g.hand.filter((c) => !cards.includes(c));
  g.discard.push(...cards);
  g.plate++;
  if (g.plate >= PICNIC.plates) {
    g.over = true;
    return r;
  }
  draw(g);
  if (g.pals.length < PICNIC.pals) g.offer = palOffer(g, pool);
  return r;
}

/** swap cards for new ones */
export function swap(g: PicnicGame, ids: number[]): boolean {
  if (g.over || g.offer || g.swaps <= 0) return false;
  const cards = pick(g, ids);
  if (!cards) return false;
  g.swaps--;
  g.hand = g.hand.filter((c) => !cards.includes(c));
  g.discard.push(...cards);
  draw(g);
  return true;
}

/** three pals to choose from: critters you have, never one you already brought */
export function palOffer(g: PicnicGame, pool: string[]): string[] {
  const have = new Set(g.pals);
  let options = pool.filter((sp) => PAL_BY_SP[sp] && !have.has(sp));
  if (options.length < 3) options = [...new Set([...options, ...PALS.map((p) => p.sp).filter((sp) => !have.has(sp))])];
  return new Rng(g.seed * 7919 + g.plate * 31 + 3).shuffle([...options]).slice(0, 3);
}

/** bring a pal along (or none) */
export function choosePal(g: PicnicGame, sp: string | null): void {
  if (!g.offer) return;
  if (sp && g.offer.includes(sp) && !g.pals.includes(sp)) {
    g.pals.push(sp);
    const e = PAL_BY_SP[sp]!.effect;
    if (e.kind === 'swaps') g.swaps += e.a;
    if (e.kind === 'hand') draw(g);
  }
  g.offer = null;
}

export function tierFor(score: number): number {
  let t = 0;
  PICNIC.tiers.forEach((tier, i) => {
    if (score >= tier.score) t = i;
  });
  return t;
}

/** the critters a player could bring as pals: the ones they have */
export function palPool(p: Profile): string[] {
  return Object.entries(p.species)
    .filter(([, s]) => s.unlocked)
    .map(([id]) => id)
    .filter((id) => !!PAL_BY_SP[id]);
}

/** spend a ticket on a new game (or carry on the one in progress) */
export function startPicnic(p: Profile): PicnicGame | null {
  if (p.picnic.game) return p.picnic.game;
  if (p.picnic.tickets <= 0) return null;
  p.picnic.tickets--;
  p.picnic.game = newGame(p.picnic.seed++);
  return p.picnic.game;
}

export interface PicnicReward {
  tier: number;
  acorns: number;
  charm: Charm | null;
  sold: number;
}

/** what a score is worth: a share of a 30-wave run's acorns at your furthest place, and maybe a collar charm */
export function picnicReward(p: Profile, score: number, seed: number): { tier: number; acorns: number; charm: Charm | null } {
  const tier = tierFor(score);
  const t = PICNIC.tiers[tier]!;
  const lv = frontier(p);
  const acorns = Math.max(1, Math.floor(acornsForWaves(lv, 1, 30, 999, metaStat(p, 'acorns').x) * t.share));
  const rng = new Rng(seed * 131 + 17);
  const charm = rng.chance(t.charm) ? rollCharm(rng, lv, 60, p.charms.next) : null;
  return { tier, acorns, charm };
}

/** a finished game pays out: acorns, and a charm into the chest (sold if the chest is full) */
export function finishPicnic(p: Profile, chestSize: number, sell: (c: Charm) => number): PicnicReward | null {
  const g = p.picnic.game;
  if (!g || !g.over) return null;
  const r = picnicReward(p, g.score, g.seed);
  p.acorns += r.acorns;
  let sold = 0;
  if (r.charm) {
    p.charms.next++;
    if (p.charms.chest.length < chestSize) p.charms.chest.push(r.charm);
    else sold = sell(r.charm);
  }
  p.picnic.played++;
  p.picnic.best = Math.max(p.picnic.best, g.score);
  p.picnic.game = null;
  return { ...r, sold };
}

/** finishing a run earns a ticket (a few can be saved up) */
export function earnTicket(p: Profile): void {
  p.picnic.tickets = Math.min(PICNIC.ticketsMax, p.picnic.tickets + 1);
}
