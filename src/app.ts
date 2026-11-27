// The app: profile and saves, the frame loop (full rate while playing, slower when paused or idle, nothing when
// hidden), settings applied live, and the screens. Saves every few seconds and whenever the page hides.
import { audio } from './audio/audio';
import { B } from './data/balance';
import { RESEARCH_BY_ID } from './data/research';
import { tickResearch } from './core/meta';
import { defaultProfile, type Profile } from './core/profile';
import { requestPersist, SaveSystem } from './core/save';
import { btn, h, Layers } from './ui/dom';
import { CloudSync, type SyncStatus } from './net/sync';
import { fmt } from './core/num';

export interface Screen {
  el: HTMLElement;
  /** advance (real seconds) */
  update?(dt: number): void;
  /** draw; return true while something is moving (full frame rate) */
  render?(dt: number): boolean;
  resize?(): void;
  key?(e: KeyboardEvent): boolean;
  leave?(): void;
  /** the page lost focus or was hidden */
  blur?(): void;
  /** frames a second while busy (default 60; the village is happy at 30) */
  fps?: number;
  /** saveable state changed (mid-run) */
  persist?(): void;
}

export class App {
  root: HTMLElement;
  sceneEl: HTMLElement;
  uiEl: HTMLElement;
  layers: Layers;
  saves = new SaveSystem();
  profile!: Profile;
  screen: Screen | null = null;
  private last = 0;
  private acc = 0;
  private saveT = 0;
  private researchT = 0;
  private frameSkip = 0;
  private dimEl: HTMLElement;
  private playMs = 0;
  awayFinished: string[] = [];
  /** set by screens: draw at full rate */
  busy = true;

  constructor(root: HTMLElement) {
    this.root = root;
    this.sceneEl = h('div', { id: 'scene' });
    this.uiEl = h('div', { id: 'ui', style: 'position:absolute;inset:0;pointer-events:none' });
    this.dimEl = h('div', { id: 'dim' });
    root.append(this.sceneEl, this.uiEl, this.dimEl);
    this.layers = new Layers(root);
  }

  /** FlashGames runs never read or write the player's saves */
  noSave = false;
  /** the optional account sync (null in FlashGames mode) */
  sync: CloudSync | null = null;
  private syncListeners = new Set<(s: SyncStatus) => void>();
  private pendingAdopt: { p: Profile; why: string } | null = null;

  onSync(fn: (s: SyncStatus) => void): () => void {
    this.syncListeners.add(fn);
    return () => this.syncListeners.delete(fn);
  }

  private startSync(): void {
    this.sync = new CloudSync({
      getProfile: () => this.profile,
      adopt: (p, why) => this.adopt(p, why),
      notify: (s) => {
        for (const fn of this.syncListeners) fn(s);
      },
      choose: (local, cloud) =>
        new Promise((resolve) => {
          let close: () => void = () => {};
          const pick = (v: 'local' | 'cloud'): void => {
            close();
            resolve(v);
          };
          close = this.layers.modal(
            h(
              'div',
              null,
              h('h2', { style: 'margin-top:0' }, 'Which save?'),
              h('p', null, `Your account has a save with ${fmt(cloud.runs)} runs (${new Date(cloud.updated).toLocaleString()}). This device has one with ${fmt(local.runs)} runs (${new Date(local.updated).toLocaleString()}).`),
              h('p', { class: 'muted' }, 'The one you don\'t pick is kept on this device as a backup.'),
              h('div', { class: 'list' }, btn(`Use my account's save (${fmt(cloud.runs)} runs)`, () => pick('cloud'), 'primary big wide'), btn(`Keep this device's save (${fmt(local.runs)} runs)`, () => pick('local'), 'big wide')),
            ),
            { dismiss: false },
          );
        }),
    });
    setTimeout(() => void this.sync?.start(), 150);
  }

  /**
   * A newer save arrived from the account (another device played since): keep the current one as a backup and
   * switch to it, even mid-run, so a run started on the PC carries on on the phone and the old copy here can never
   * overwrite it. One account, one save.
   */
  adopt(p: Profile, why: string): void {
    const sc = this.screen as (Screen & { flash?: boolean; discard?: () => void }) | null;
    const inRun = !!sc && 'run' in sc && !sc.flash;
    // the run on screen belongs to the old save: it must not write itself into the new one
    if (inRun) sc.discard?.();
    this.saves.backupNow(this.profile);
    this.profile = p;
    this.applySettings();
    // keep its own timestamp, so it isn't sent straight back up as if it were new
    this.saves.save(p, p.updated || Date.now(), 0);
    this.layers.toast(inRun ? `Carrying on from ${why}.` : `Loaded ${why}.`, 'combo', 3.5);
    this.onProfileReplaced?.();
  }

  /** apply a newer save that arrived during a run, once the run is left */
  applyPendingAdopt(): void {
    const pa = this.pendingAdopt;
    if (!pa) return;
    this.pendingAdopt = null;
    this.adopt(pa.p, pa.why);
  }

  boot(opts: { flash?: boolean } = {}): void {
    document.getElementById('boot')?.remove();
    this.noSave = !!opts.flash;
    this.profile = this.noSave ? defaultProfile() : this.saves.load();
    const now = Date.now();
    this.awayFinished = tickResearch(this.profile, now);
    this.profile.lastVisit = now;
    this.applySettings();
    // the IndexedDB mirror rescues a save when localStorage was cleared on its own
    if (this.saves.loadedFrom === 'new' && !this.noSave)
      void this.saves.loadMirror().then((p) => {
        if (p && p.totals.runs > 0 && this.profile.totals.runs === 0) {
          this.profile = p;
          this.applySettings();
          this.layers.toast('Your save was restored from a backup copy.', '', 4);
          this.onProfileReplaced?.();
        }
      });
    if (!this.noSave) this.startSync();
    window.addEventListener('resize', () => this.screen?.resize?.());
    window.visualViewport?.addEventListener('resize', () => this.screen?.resize?.());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hidden();
      else this.shown();
    });
    window.addEventListener('blur', () => this.screen?.blur?.());
    window.addEventListener('pagehide', () => {
      this.saveNow();
      this.sync?.flush();
    });
    window.addEventListener('beforeunload', () => this.saveNow());
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (this.screen?.key?.(e)) e.preventDefault();
      else if (e.key === 'Escape' && this.layers.closeTop()) e.preventDefault();
    });
    requestAnimationFrame((t) => this.frame(t));
  }

  onProfileReplaced?: () => void;

  show(s: Screen): void {
    this.screen?.leave?.();
    if (!('run' in s)) setTimeout(() => this.applyPendingAdopt(), 0);
    this.layers.closeAll();
    while (this.sceneEl.firstChild) this.sceneEl.removeChild(this.sceneEl.firstChild);
    this.uiEl.innerHTML = '';
    this.screen = s;
    this.uiEl.appendChild(s.el);
    s.resize?.();
    this.busy = true;
  }

  private frame(t: number): void {
    requestAnimationFrame((n) => this.frame(n));
    const dt = Math.min(0.1, Math.max(0, (t - (this.last || t)) / 1000));
    this.last = t;
    if (document.hidden) return;
    this.playMs += dt * 1000;
    // slower drawing when nothing is moving (about 20 frames a second), and 30 for calm screens
    const every = !this.busy ? 3 : this.screen?.fps === 30 ? 2 : 1;
    if (every > 1) {
      this.acc += dt;
      if (++this.frameSkip < every) return;
      this.frameSkip = 0;
    }
    const step = every === 1 ? dt : Math.min(0.1, this.acc);
    this.acc = 0;
    this.screen?.update?.(step);
    this.busy = this.screen?.render?.(step) ?? false;
    this.saveT += step;
    if (this.saveT >= B.autosaveSeconds) {
      this.saveT = 0;
      this.saveNow();
    }
    this.researchT += step;
    if (this.researchT >= 1) {
      this.researchT = 0;
      const done = tickResearch(this.profile);
      for (const id of done) this.layers.toast(`Research done: ${RESEARCH_BY_ID[id]?.name ?? id}`, 'combo', 3);
      if (done.length) this.onResearchDone?.();
    }
  }

  onResearchDone?: () => void;

  saveNow(): void {
    if (!this.profile || this.noSave) return;
    this.screen?.persist?.();
    this.saves.save(this.profile, Date.now(), this.playMs);
    this.playMs = 0;
    this.sync?.markDirty();
    if (!this.profile.seen.persistAsked) {
      this.profile.seen.persistAsked = true;
      void requestPersist();
    }
  }

  private hidden(): void {
    this.screen?.blur?.();
    this.saveNow();
    this.sync?.flush();
    audio.suspend();
  }

  private shown(): void {
    audio.resume();
    this.last = 0;
    // another device may have played while this one was in the background
    void this.sync?.syncNow(true);
    const done = tickResearch(this.profile);
    if (done.length) {
      this.layers.toast(`While you were away the Schoolhouse finished: ${done.map((d) => RESEARCH_BY_ID[d]?.name ?? d).join(', ')}`, 'combo', 4);
      this.onResearchDone?.();
    }
  }

  applySettings(): void {
    const s = this.profile.settings;
    const html = document.documentElement;
    html.style.setProperty('--text', String(s.textSize));
    html.dataset.palette = s.palette;
    html.classList.toggle('reduce', s.reducedMotion);
    this.dimEl.style.opacity = String(Math.max(0, Math.min(0.6, 1 - s.brightness)) + (s.palette === 'night' ? 0.08 : 0));
    audio.vol = { music: s.music, sfx: s.sfx, ambience: s.ambience };
    audio.mono = s.mono;
    audio.apply();
    this.screen?.resize?.();
  }
}
