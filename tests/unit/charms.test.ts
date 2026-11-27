// Collar charms: rolls are sane at every rank, downsides never cancel their own perk, longer runs find more,
// quality rises with progress, and a worn charm really changes a run.
import { describe, expect, it } from 'vitest';
import { PERK_BY_ID, RANKS } from '../../src/data/charms';
import { LEVELS } from '../../src/data/levels';
import { baseRank, charmMatches, charmMods, charmsForRun, rollCharm, sellPrice, type Charm } from '../../src/core/charms';
import { buildSetup, keepCharm, sellCharm, wearCharm, wornCharms } from '../../src/core/meta';
import { defaultProfile } from '../../src/core/profile';
import { Rng } from '../../src/core/rng';
import { Run } from '../../src/core/run';
import { CHEST_SIZE } from '../../src/data/charms';

describe('collar charms', () => {
  it('roll 1-3 good perks with at most one downside each, never cancelling themselves', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 2000; i++) {
      const lv = LEVELS[i % LEVELS.length]!.id;
      const c = rollCharm(rng, lv, 50 + (i % 50), i);
      expect(c.perks.length).toBeGreaterThanOrEqual(1);
      expect(c.perks.length).toBeLessThanOrEqual(3);
      expect(c.rank).toBeGreaterThanOrEqual(1);
      expect(c.rank).toBeLessThanOrEqual(RANKS.length);
      expect(new Set(c.perks.map((p) => p.p)).size).toBe(c.perks.length);
      for (const p of c.perks) {
        expect(PERK_BY_ID[p.p]).toBeTruthy();
        expect(Number.isFinite(p.v) && p.v > 0).toBe(true);
        if (p.bad) {
          const good = PERK_BY_ID[p.p]!.mods(1, p.sp).map((m) => m.k);
          const bad = PERK_BY_ID[p.bad.p]!.mods(0.1).map((m) => m.k);
          expect(good.some((k) => bad.includes(k) && !String(k).includes('.') && PERK_BY_ID[p.p]!.mods(1, p.sp)[0]!.when === undefined)).toBe(false);
        }
      }
      expect(sellPrice(c)).toBeGreaterThan(0);
    }
  });

  it('start as scrap and get better further into the game', () => {
    expect(baseRank('l1')).toBe(1);
    expect(baseRank('l18')).toBe(6);
    expect(baseRank('l9')).toBeGreaterThan(baseRank('l3'));
  });

  it('longer runs find more: about 2 for 20 minutes and 10 for 4 hours', () => {
    expect(charmsForRun(20 * 60, false)).toBe(2);
    expect(charmsForRun(240 * 60, false)).toBe(10);
    expect(charmsForRun(2 * 60, false)).toBe(0);
    expect(charmsForRun(30 * 60, true)).toBeGreaterThan(charmsForRun(30 * 60, false));
  });

  it('keep, sell, hang; the chest holds 1000', () => {
    const p = defaultProfile(0);
    const rng = new Rng(3);
    for (let i = 0; i < 3; i++) p.charms.pending.push(rollCharm(rng, 'l5', 50, p.charms.next++));
    const [a, b, c] = p.charms.pending.map((x) => x.id);
    expect(keepCharm(p, a!)).toBe(true);
    expect(sellCharm(p, b!)).toBeGreaterThan(0);
    expect(p.acorns).toBeGreaterThan(0);
    expect(wearCharm(p, a!)).toBe(true);
    expect(p.charms.worn).toEqual([a]);
    for (let i = p.charms.chest.length; i < CHEST_SIZE; i++) p.charms.chest.push({ ...p.charms.chest[0]!, id: 10000 + i });
    expect(keepCharm(p, c!)).toBe(false);
  });

  it('a worn charm changes the run it is worn in', () => {
    const p = defaultProfile(0);
    const charm = { id: 1, rank: 6, shape: 'star' as const, style: 'thrift' as const, name: 't', perks: [{ p: 't-start', v: 150 }], level: 'l1', look: 0 };
    p.charms.chest.push(charm);
    wearCharm(p, 1);
    const run = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: 1 }));
    const plain = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 1 }));
    expect(run.s.berries).toBe(plain.s.berries + 150);
    expect(charmMods(charm).every((t) => t.layer === 'charm')).toBe(true);
  });

  it('the chest search finds charms by kind and by one specific perk', () => {
    const mk = (id: number, perks: Charm['perks']): Charm => ({ id, rank: 3, shape: 'bell', style: 'flurry', name: 'Zippy Bell', perks, level: 'l1', look: 0 });
    const quickQuokka = mk(1, [{ p: 'f-sp', v: 0.3, sp: 'quokka' }]);
    const scaryQuokkaAndFast = mk(2, [{ p: 'u-sp', v: 0.3, sp: 'quokka' }, { p: 'f-rate', v: 0.1 }]);
    const pantry = mk(3, [{ p: 'b-pantry', v: 8 }]);
    const slow = mk(4, [{ p: 'c-slow', v: 0.2 }]);
    const berries = mk(5, [{ p: 't-berries', v: 0.1, bad: { p: 'x-slow', v: 0.05 } }]);
    const all = [quickQuokka, scaryQuokkaAndFast, pantry, slow, berries];
    const find = (q: string): number[] => all.filter((c) => charmMatches(c, q)).map((c) => c.id);
    expect(find('quokka faster')).toEqual([1]);
    expect(find('the quokka attacks faster')).toEqual([1]);
    expect(find('defense')).toEqual([3, 4]);
    expect(find('extra hp for my base')).toEqual([3]);
    expect(find('slow down enemies')).toEqual([4]);
    expect(find('Zippy')).toEqual([1, 2, 3, 4, 5]);
    expect(find('')).toHaveLength(5);
  });

  it('speed perks for one critter can name any critter with a playstyle', () => {
    const rng = new Rng(7);
    const named = new Set<string>();
    for (let i = 0; i < 3000; i++) for (const cp of rollCharm(rng, 'l12', 50, i).perks) if (cp.p === 'f-sp' && cp.sp) named.add(cp.sp);
    expect(named.has('quokka')).toBe(true);
    expect(named.size).toBeGreaterThan(10);
  });

  it('four charms at most, worn by the whole team', () => {
    const p = defaultProfile(0);
    for (let i = 1; i <= 6; i++) p.charms.chest.push({ id: i, rank: 2, shape: 'bell', style: 'thrift', name: 'c', perks: [{ p: 't-start', v: 10 }], level: 'l1', look: 0 });
    for (let i = 1; i <= 4; i++) expect(wearCharm(p, i)).toBe(true);
    expect(wearCharm(p, 5)).toBe(false);
    expect(wearCharm(p, 5, 1)).toBe(true);
    expect(p.charms.worn).toEqual([1, 5, 3, 4]);
    expect(wornCharms(p)).toHaveLength(4);
    const run = Run.create(buildSetup(p, { levelId: 'l1', star: 0, seed: 1 }));
    const plain = Run.create(buildSetup(defaultProfile(0), { levelId: 'l1', star: 0, seed: 1 }));
    expect(run.s.berries).toBe(plain.s.berries + 40);
  });
});
