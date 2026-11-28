// Saves that are never lost. The profile is written to localStorage every few seconds and when the page hides, and
// mirrored to IndexedDB; three rolling backups rotate every ten minutes of play. Loading takes the newest copy that
// parses and checks out. A copy that fails to load is never deleted or overwritten: it is kept aside under
// `scaredyloafs.unreadable.*` and the game falls back to the newest good copy.
import { BIG_ONE_BY_ID } from '../data/bigones';
import { defaultProfile, PROFILE_VERSION, type Profile } from './profile';
import { hashStr } from './rng';

const KEY = 'scaredyloafs.save';
const BACKUPS = ['scaredyloafs.bak.0', 'scaredyloafs.bak.1', 'scaredyloafs.bak.2'];
const UNREADABLE = 'scaredyloafs.unreadable.';
const PREFIX = 'SCAREDYLOAFS-SAVE-1:';

interface Envelope {
  app: 'scaredyloafs';
  v: number;
  saved: number;
  sum: number;
  data: string;
}

export interface Store {
  get(k: string): string | null;
  set(k: string, v: string): void;
  keys(): string[];
}

function localStore(): Store {
  const ok = (() => {
    try {
      localStorage.setItem('scaredyloafs.probe', '1');
      localStorage.removeItem('scaredyloafs.probe');
      return true;
    } catch {
      return false;
    }
  })();
  const mem = new Map<string, string>();
  return {
    get: (k) => {
      try {
        return ok ? localStorage.getItem(k) : (mem.get(k) ?? null);
      } catch {
        return mem.get(k) ?? null;
      }
    },
    set: (k, v) => {
      mem.set(k, v);
      try {
        if (ok) localStorage.setItem(k, v);
      } catch {
        /* full or blocked: the in-memory copy and IndexedDB still have it */
      }
    },
    keys: () => {
      try {
        return ok ? Object.keys(localStorage) : [...mem.keys()];
      } catch {
        return [...mem.keys()];
      }
    },
  };
}

export function wrap(p: Profile, now = Date.now()): string {
  const data = JSON.stringify(p);
  const env: Envelope = { app: 'scaredyloafs', v: p.v, saved: now, sum: hashStr(data), data };
  return JSON.stringify(env);
}

/** parse a stored envelope; null if it doesn't check out */
export function unwrap(raw: string | null): { profile: Profile; saved: number } | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Envelope;
    if (env.app !== 'scaredyloafs' || typeof env.data !== 'string') return null;
    if (hashStr(env.data) !== env.sum) return null;
    const data = JSON.parse(env.data) as Partial<Profile>;
    if (typeof data !== 'object' || !data) return null;
    return { profile: migrate(data), saved: env.saved };
  } catch {
    return null;
  }
}

/** fill in anything an older save doesn't have, and run version steps */
export function migrate(data: Partial<Profile>): Profile {
  const base = defaultProfile(data.created ?? Date.now());
  const merged = deepFill(data as Record<string, unknown>, base as unknown as Record<string, unknown>) as unknown as Profile;
  // version steps (missing fields were filled from the defaults above)
  // v2: collar charms (an empty chest; nothing worn, nothing waiting)
  if ((merged.v ?? 1) < 2) {
    // never throw away charms a save already has (a development build could have written them under v1)
    if (!data.charms) merged.charms = { chest: [], worn: [], next: 1, pending: [], sold: 0 };
    merged.v = 2;
  }
  // v3: four charms for the whole team instead of one or two per pet; Double Collars is gone and its pebbles come back
  if ((merged.v ?? 1) < 3) {
    const worn = merged.charms.worn as unknown;
    if (!Array.isArray(worn)) {
      const inChest = new Set(merged.charms.chest.map((c) => c.id));
      const ids = Object.values((worn ?? {}) as Record<string, number[]>).flat().filter((id, i, all) => inChest.has(id) && all.indexOf(id) === i);
      merged.charms.worn = ids.slice(0, 4);
    }
    if ((merged.workshop['w-collars'] ?? 0) > 0) {
      merged.pebbles += 45;
      delete merged.workshop['w-collars'];
    }
    merged.v = 3;
  }
  // v4: settings.runNotes (pop-up notes in a run, off by default; filled from the defaults above)
  if ((merged.v ?? 1) < 4) merged.v = 4;
  // v5: the Bigger Picnic Rug (extra team slots) is gone: its pebbles come back, and the team keeps its first five
  if ((merged.v ?? 1) < 5) {
    const rug = merged.workshop['w-team'] ?? 0;
    if (rug > 0) merged.pebbles += [0, 25, 105][Math.min(2, rug)]!;
    delete merged.workshop['w-team'];
    merged.v = 5;
  }
  // v6: sunPick (the time of day picked on each level; empty: every level keeps its usual light)
  if ((merged.v ?? 1) < 6) merged.v = 6;
  // v7: decor.homesOut. Every Big One already befriended had its home set out, so a home that is put away now stays away
  if ((merged.v ?? 1) < 7) {
    merged.decor.homesOut = [...new Set([...(merged.decor.homesOut ?? []), ...merged.bigOnes.map((id) => BIG_ONE_BY_ID[id]?.home.decor).filter((x): x is string => !!x)])];
    merged.v = 7;
  }
  merged.v = PROFILE_VERSION;
  return merged;
}

function deepFill(obj: Record<string, unknown>, def: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...obj };
  for (const [k, dv] of Object.entries(def)) {
    const v = out[k];
    if (v === undefined || v === null) {
      if (!(k === 'run' && v === null)) out[k] = dv;
    } else if (dv && typeof dv === 'object' && !Array.isArray(dv) && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = deepFill(v as Record<string, unknown>, dv as Record<string, unknown>);
    }
  }
  return out;
}

export class SaveSystem {
  store: Store;
  private lastBackup = 0;
  private playMs = 0;
  private idbTimer = 0;
  loadedFrom: 'main' | 'backup' | 'idb' | 'new' = 'new';
  unreadableKept = false;

  constructor(store: Store = localStore()) {
    this.store = store;
  }

  load(): Profile {
    const main = this.store.get(KEY);
    const got = unwrap(main);
    if (got) {
      this.loadedFrom = 'main';
      return got.profile;
    }
    if (main) this.keepUnreadable(main);
    let best: { profile: Profile; saved: number } | null = null;
    for (const k of BACKUPS) {
      const b = unwrap(this.store.get(k));
      if (b && (!best || b.saved > best.saved)) best = b;
    }
    if (best) {
      this.loadedFrom = 'backup';
      return best.profile;
    }
    this.loadedFrom = 'new';
    return defaultProfile();
  }

  /** IndexedDB copy: used when localStorage was cleared but IndexedDB wasn't (some browsers clear them apart) */
  async loadMirror(): Promise<Profile | null> {
    const raw = await idbGet();
    const got = unwrap(raw);
    return got?.profile ?? null;
  }

  private keepUnreadable(raw: string): void {
    const already = this.store.keys().some((k) => k.startsWith(UNREADABLE) && this.store.get(k) === raw);
    if (!already) this.store.set(UNREADABLE + Date.now(), raw);
    this.unreadableKept = true;
  }

  save(p: Profile, now = Date.now(), playedMs = 0): void {
    p.updated = now;
    const text = wrap(p, now);
    // never overwrite a copy we couldn't read: it was moved aside in load()
    this.store.set(KEY, text);
    this.playMs += playedMs;
    if (this.playMs - this.lastBackup >= 10 * 60000 || this.lastBackup === 0) {
      this.lastBackup = this.playMs || 1;
      this.rotate(text);
    }
    if (typeof indexedDB !== 'undefined') {
      clearTimeout(this.idbTimer);
      this.idbTimer = setTimeout(() => void idbSet(text), 1500) as unknown as number;
    }
  }

  private rotate(text: string): void {
    for (let i = BACKUPS.length - 1; i > 0; i--) {
      const prev = this.store.get(BACKUPS[i - 1]!);
      if (prev) this.store.set(BACKUPS[i]!, prev);
    }
    this.store.set(BACKUPS[0]!, text);
  }

  /** a copy of the current save, before something replaces it (import) */
  backupNow(p: Profile): void {
    this.rotate(wrap(p));
  }

  exportText(p: Profile): string {
    const json = JSON.stringify(p);
    return PREFIX + toBase64(json);
  }

  /** parse an exported save (text or a file's contents) */
  importText(text: string): Profile | null {
    const t = text.trim();
    try {
      if (t.startsWith(PREFIX)) return migrate(JSON.parse(fromBase64(t.slice(PREFIX.length))) as Partial<Profile>);
      const parsed = JSON.parse(t);
      if (parsed?.app === 'scaredyloafs') return unwrap(t)?.profile ?? null;
      if (parsed && typeof parsed === 'object' && 'acorns' in parsed && 'species' in parsed) return migrate(parsed as Partial<Profile>);
    } catch {
      /* not a save */
    }
    return null;
  }

  unreadableKeys(): string[] {
    return this.store.keys().filter((k) => k.startsWith(UNREADABLE));
  }
}

function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(s: string): string {
  const bin = atob(s.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ---- IndexedDB mirror

function idb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('scaredyloafs', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('saves');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(text: string): Promise<void> {
  const db = await idb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(text, 'main');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

async function idbGet(): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await idb();
  if (!db) return null;
  const out = await new Promise<string | null>((resolve) => {
    try {
      const req = db.transaction('saves', 'readonly').objectStore('saves').get('main');
      req.onsuccess = () => resolve((req.result as string) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  db.close();
  return out;
}

/** ask the browser to keep our storage (once) */
export async function requestPersist(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}
