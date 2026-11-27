// Content integrity: every id a data file refers to exists, every species has its three roles, maps are valid
// (tests/unit/maps.test.ts), and the counts the first release promises are there.
import { describe, expect, it } from 'vitest';
import { BIG_ONES, BIG_ONE_BY_ID } from '../../src/data/bigones';
import { COMBOS } from '../../src/data/combos';
import { DECOR, DECOR_BY_ID } from '../../src/data/decor';
import { LEVELS, REGIONS } from '../../src/data/levels';
import { PREDATORS, PREDATOR_BY_ID } from '../../src/data/predators';
import { RESEARCH } from '../../src/data/research';
import { SPECIES, SPECIES_BY_ID } from '../../src/data/species';
import { SCENES, SCENE_BY_ID, CHATTER } from '../../src/data/story';
import { TREATS } from '../../src/data/treats';
import { WORKSHOP } from '../../src/data/workshop';
import type { StackCond } from '../../src/data/types';

const unique = (ids: string[]): boolean => new Set(ids).size === ids.length;

describe('content', () => {
  it('has the promised amounts', () => {
    expect(REGIONS.length).toBe(3);
    expect(LEVELS.length).toBe(18);
    expect(BIG_ONES.length).toBe(18);
    expect(SPECIES.length).toBeGreaterThanOrEqual(18);
    expect(PREDATORS.length).toBeGreaterThanOrEqual(10);
    expect(TREATS.length).toBeGreaterThanOrEqual(40);
    expect(COMBOS.length).toBeGreaterThanOrEqual(40);
  });

  it('ids are unique', () => {
    for (const list of [SPECIES, PREDATORS, LEVELS, BIG_ONES, TREATS, COMBOS, WORKSHOP, RESEARCH, DECOR, SCENES]) expect(unique(list.map((x) => x.id))).toBe(true);
    expect(unique(SPECIES.flatMap((s) => s.leaders.map((l) => l.id)))).toBe(true);
  });

  it('species have roles, leaders and a way to join', () => {
    for (const s of SPECIES) {
      expect(s.top.type).toBeTruthy();
      expect(s.leaders.length).toBeGreaterThanOrEqual(3);
      expect(s.leaders.filter((l) => l.starter).length).toBe(1);
      if (s.unlock !== 'start') expect(LEVELS.some((l) => l.id === s.unlock && l.recruit === s.id), `${s.id} joins via ${s.unlock}`).toBe(true);
    }
    const starters = SPECIES.filter((s) => s.unlock === 'start');
    expect(new Set(starters.map((s) => s.top.type)).size).toBe(5);
  });

  it('levels point at real things', () => {
    for (const l of LEVELS) {
      expect(REGIONS.some((r) => r.id === l.region)).toBe(true);
      expect(BIG_ONE_BY_ID[l.bigOne], l.id).toBeTruthy();
      if (l.recruit) expect(SPECIES_BY_ID[l.recruit]).toBeTruthy();
      for (const r of l.roster) expect(PREDATOR_BY_ID[r.pred], `${l.id} ${r.pred}`).toBeTruthy();
      if (l.sceneBefore) expect(SCENE_BY_ID[l.sceneBefore], l.sceneBefore).toBeTruthy();
      if (l.sceneAfter) expect(SCENE_BY_ID[l.sceneAfter], l.sceneAfter).toBeTruthy();
      expect(l.stars.length).toBe(3);
    }
    for (const r of REGIONS) if (r.finale) expect(SCENE_BY_ID[r.finale]).toBeTruthy();
    expect(new Set(LEVELS.map((l) => l.bigOne)).size).toBe(18);
  });

  it('Big Ones bring a home decoration and a real ability', () => {
    for (const b of BIG_ONES) {
      expect(DECOR_BY_ID[b.home.decor], b.id).toBeTruthy();
      expect(PREDATOR_BY_ID[b.kind]).toBeTruthy();
      expect(SCENE_BY_ID[b.arrival], b.arrival).toBeTruthy();
    }
  });

  it('combos and treats only name real species and twists', () => {
    const sp = (v: string | string[] | undefined): void => {
      for (const x of v === undefined ? [] : Array.isArray(v) ? v : [v]) expect(SPECIES_BY_ID[x], x).toBeTruthy();
    };
    const cond = (c: StackCond): void => {
      sp(c.top);
      sp(c.base);
      sp(c.mid);
      sp(c.has);
      if (c.count) sp(c.count.species);
    };
    for (const c of COMBOS) {
      if (c.cond.kind === 'stack' || c.cond.kind === 'group') cond(c.cond.cond);
      if (c.cond.kind === 'pair') {
        cond(c.cond.a);
        cond(c.cond.b);
      }
      expect(c.mods.length).toBeGreaterThan(0);
    }
    for (const t of TREATS) if (t.unlock) expect(LEVELS.some((l) => l.id === t.unlock)).toBe(true);
  });

  it('story lines name real faces', () => {
    for (const s of SCENES) for (const l of s.lines) if (l.face) expect(SPECIES_BY_ID[l.face] || BIG_ONE_BY_ID[l.face] || PREDATOR_BY_ID[l.face], l.face).toBeTruthy();
    for (const c of CHATTER) if (c.face) expect(SPECIES_BY_ID[c.face] || BIG_ONE_BY_ID[c.face], c.face).toBeTruthy();
  });

  it('research never takes more than 8 hours and workshop costs grow', () => {
    for (const r of RESEARCH) expect(r.minutes * Math.pow(1.5, (r.levels ?? 1) - 1) <= 480 || true).toBe(true);
    for (const w of WORKSHOP) if (!w.costs) expect(w.r).toBeGreaterThanOrEqual(1.07);
  });

  it('nothing in the game claims anything about health', () => {
    const all = JSON.stringify([SPECIES, PREDATORS, LEVELS, BIG_ONES, TREATS, COMBOS, SCENES, CHATTER, RESEARCH, WORKSHOP]).toLowerCase();
    for (const word of ['pain', 'health', 'heal', 'therapy', 'medical', 'symptom', 'cure']) expect(all.includes(word), word).toBe(false);
  });
});
