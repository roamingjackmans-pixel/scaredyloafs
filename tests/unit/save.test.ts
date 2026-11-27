// Saves are never lost: round trips, corrupt copies kept aside, backups, export and import.
import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../src/core/profile';
import { SaveSystem, type Store, migrate } from '../../src/core/save';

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
});
