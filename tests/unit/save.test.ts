// Saves are never lost: round trips, corrupt copies kept aside, backups, export and import.
import { describe, expect, it } from 'vitest';
import { defaultProfile, PROFILE_VERSION } from '../../src/core/profile';
import { SaveSystem, type Store, migrate } from '../../src/core/save';
import { BIG_ONE_BY_ID } from '../../src/data/bigones';

function memStore(): Store & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), keys: () => [...map.keys()] };
}

describe('saves', () => {
  it('round-trip', () => {
    const store = memStore();
    const s = new SaveSystem(store);
    const p = defaultProfile(1);
    p.acorns = 1234;
    s.save(p, 1000, 0);
    const q = new SaveSystem(store).load();
    expect(q.acorns).toBe(1234);
  });

  it('a corrupt main save is kept aside, never wiped, and the newest backup loads', () => {
    const store = memStore();
    const s = new SaveSystem(store);
    const p = defaultProfile(1);
    p.acorns = 77;
    s.save(p, 1000, 0); // also the first backup
    store.set('scaredyloafs.save', '{"app":"scaredyloafs","broken');
    const s2 = new SaveSystem(store);
    const q = s2.load();
    expect(q.acorns).toBe(77);
    expect(s2.loadedFrom).toBe('backup');
    expect(s2.unreadableKeys().length).toBe(1);
    expect(store.get(s2.unreadableKeys()[0]!)).toContain('broken');
  });

  it('keeps three rolling backups', () => {
    const store = memStore();
    const s = new SaveSystem(store);
    const p = defaultProfile(1);
    for (let i = 0; i < 5; i++) {
      p.acorns = i;
      s.save(p, i, 11 * 60000);
    }
    expect(['scaredyloafs.bak.0', 'scaredyloafs.bak.1', 'scaredyloafs.bak.2'].every((k) => store.get(k))).toBe(true);
  });

  it('exports and imports as text', () => {
    const s = new SaveSystem(memStore());
    const p = defaultProfile(1);
    p.pebbles = 42;
    p.acorns = 1e20;
    const text = s.exportText(p);
    expect(text.startsWith('SCAREDYLOAFS-SAVE-1:')).toBe(true);
    const q = s.importText(text)!;
    expect(q.pebbles).toBe(42);
    expect(q.acorns).toBe(1e20);
    expect(s.importText('hello')).toBeNull();
  });

  it('migrates older saves by filling in what is missing', () => {
    const old = { acorns: 5, species: {}, totals: { runs: 3 } } as unknown as Parameters<typeof migrate>[0];
    const p = migrate(old);
    expect(p.acorns).toBe(5);
    expect(p.totals.runs).toBe(3);
    expect(p.settings.music).toBeGreaterThan(0);
    expect(p.research.slots.length).toBe(2);
  });

  it('v1 saves gain an empty charm chest and become v2, keeping any charms they already have', () => {
    const old = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, unknown>;
    old.v = 1;
    delete old.charms;
    const m = migrate(old);
    expect(m.v).toBe(PROFILE_VERSION);
    expect(m.charms.chest).toEqual([]);
    const kept = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, any>;
    kept.v = 1;
    kept.charms.chest = [{ id: 5, rank: 2, shape: 'bell', style: 'thrift', name: 'Lucky Bell', perks: [{ p: 't-start', v: 20 }], level: 'l1', look: 1 }];
    expect(migrate(kept).charms.chest).toHaveLength(1);
  });

  it('v2 saves move to four team charms and get Double Collars\' pebbles back', () => {
    const old = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, any>;
    old.v = 2;
    old.pebbles = 5;
    old.workshop['w-collars'] = 1;
    old.charms.chest = [1, 2, 3, 4, 5, 6].map((id) => ({ id, rank: 2, shape: 'bell', style: 'thrift', name: 'c', perks: [{ p: 't-start', v: 10 }], level: 'l1', look: 0 }));
    old.charms.worn = { bunny: [1, 2], hamster: [3, 2], otter: [4, 5, 6], fox: [99] };
    const m = migrate(old);
    expect(m.v).toBe(PROFILE_VERSION);
    expect(m.charms.worn).toEqual([1, 2, 3, 4]);
    expect(m.pebbles).toBe(50);
    expect(m.workshop['w-collars']).toBeUndefined();
  });

  it("v4 saves get the Bigger Picnic Rug's pebbles back", () => {
    const old = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, any>;
    old.v = 4;
    old.pebbles = 1;
    old.workshop['w-team'] = 2;
    const m = migrate(old);
    expect(m.v).toBe(PROFILE_VERSION);
    expect(m.pebbles).toBe(106);
    expect(m.workshop['w-team']).toBeUndefined();
  });

  it('v5 saves gain an empty time-of-day record (every level keeps its usual light)', () => {
    const old = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, any>;
    old.v = 5;
    delete old.sunPick;
    const m = migrate(old);
    expect(m.v).toBe(PROFILE_VERSION);
    expect(m.sunPick).toEqual({});
  });

  it("v6 saves count every befriended Big One's home as already set out, so a put-away home stays away", () => {
    const old = JSON.parse(JSON.stringify(defaultProfile(0))) as Record<string, any>;
    old.v = 6;
    old.bigOnes = ['bramble', 'olddig'];
    delete old.decor.homesOut;
    const m = migrate(old);
    expect(m.v).toBe(7);
    expect(m.decor.homesOut.sort()).toEqual(['burrow', BIG_ONE_BY_ID.bramble!.home.decor].sort());
  });
});
