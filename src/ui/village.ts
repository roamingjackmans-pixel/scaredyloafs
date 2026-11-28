// The village hub: tap a building to open it, tap a critter to brush it, place decorations, and head off to defend.
// Always shows a near goal or two.
import { audio } from '../audio/audio';
import type { App, Screen } from '../app';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { CHATTER } from '../data/story';
import { DECOR_BY_ID } from '../data/decor';
import { LEVEL_BY_ID } from '../data/levels';
import { RESEARCH } from '../data/research';
import { WORKSHOP } from '../data/workshop';
import { settlePending, canBuy, frontier, isCleared, leaderName, levelRec, nearGoals, researchAvailable, researchCost, researchSlots } from '../core/meta';
import { tip } from './tips';
import { TownTour } from './tutorial';
import { fmt } from '../core/num';
import { BUILT_AFTER, canPlace, freeLot, isBuilt, isFountain, lotAt, LOTS, VillageRenderer, type Lot } from '../render/village';
import { btn, h, icon } from './dom';
import { nav } from './nav';
import { wideScreen } from './runscreen';
import { charmsPanel } from './charms';
import { brushCritter, decorPanel, gardenPanel, journalPanel, levelsPanel, lookoutPanel, nurseryPanel, pantryPanel, schoolPanel, settingsPanel, workshopPanel } from './panels';

export class VillageScreen implements Screen {
  el: HTMLElement;
  app: App;
  canvas: HTMLCanvasElement;
  r: VillageRenderer;
  private labels: HTMLElement;
  private goalsEl: HTMLElement;
  private chips: HTMLElement;
  private playBtn: HTMLButtonElement;
  private placing: { id: string; uid?: number } | null = null;
  private placeBar: HTMLElement;
  private chatterEl: HTMLElement;
  private refreshT = 0;
  private cloudBtn: HTMLButtonElement;
  private offSync: () => void = () => {};
  tour: TownTour;
  fps = 30;

  constructor(app: App) {
    this.app = app;
    this.canvas = h('canvas', { 'aria-label': 'The village' });
    this.cloudBtn = tip(btn('', () => settingsPanel(app, () => this.refresh(), 4), '', { 'aria-label': 'Account and cloud save' }), 'account');
    const showSync = (s: string): void => {
      const label = { 'signed-out': 'Sign in', syncing: 'Syncing', synced: 'Synced', waiting: 'Saved', offline: 'Offline', unavailable: 'Saved here', error: 'Saved here' }[s] ?? 'Account';
      this.cloudBtn.replaceChildren(h('span', { style: 'font-size:.8rem;font-weight:800' }, `☁ ${label}`));
    };
    showSync(app.sync?.status ?? 'signed-out');
    this.offSync = app.onSync(showSync);
    this.r = new VillageRenderer(this.canvas);
    this.clearLots();
    this.placeHomes();
    // charms from a run whose summary was closed without choosing are kept (or sold if the chest is full)
    const waiting = app.profile.charms.pending.length;
    if (waiting) {
      settlePending(app.profile);
      app.saveNow();
      setTimeout(() => app.layers.toast(`${waiting} collar charm${waiting > 1 ? 's' : ''} from your last run went into your Charm Chest.`, 'combo', 3.5), 600);
    }
    this.r.syncWalkers(app.profile);
    this.labels = h('div', { style: 'position:absolute;inset:0;pointer-events:none' });
    this.chips = h('div', { class: 'row', style: 'gap:6px' });
    this.goalsEl = h('div', { class: 'goals' });
    this.chatterEl = h('div', { class: 'card', style: 'display:none;font-size:.9rem;padding:8px 12px' });
    this.playBtn = btn('', () => this.play(), 'primary big wide');
    this.placeBar = h('div', { class: 'row', style: 'display:none;justify-content:center' });
    this.el = h(
      'div',
      { class: 'village-ui' },
      this.labels,
      h('div', { class: 'village-top' }, this.chips, h('div', { class: 'grow' }), btn(icon('book'), () => this.opened('journal', () => journalPanel(app)), '', { 'aria-label': 'Field Journal', title: 'Field Journal' }), btn(icon('home'), () => this.openDecor(), '', { 'aria-label': 'Decorate', title: 'Decorate' }), btn('Style', () => this.opened('style', () => decorPanel(app, (id) => this.startPlacing(id), () => this.refresh(), 2)), '', { 'aria-label': 'Town style', title: 'Town style' }), this.cloudBtn, btn(icon('gear'), () => settingsPanel(app, () => this.refresh()), '', { 'aria-label': 'Settings', title: 'Settings' })),
      h('div', { class: 'village-bottom' }, this.placeBar, this.chatterEl, this.goalsEl, h('div', { class: 'row' }, this.playBtn, btn('Places & team', () => this.choose(), 'big'))),
    );
    this.canvas.addEventListener('click', (e) => this.tap(e.clientX, e.clientY));
    this.tour = new TownTour(this);
    audio.playMusic('village');
    audio.ambience('birds');
    app.onResearchDone = () => this.refresh();
    this.showChatter();
    this.refresh();
    setTimeout(() => {
      if (app.screen === this && !app.layers.open()) this.tour.maybeStart();
    }, 700);
    const p = app.profile;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const installed = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
    if (ios && !installed && !p.seen.installNote && p.totals.runs >= 1) {
      p.seen.installNote = true;
      setTimeout(() => app.layers.toast('Tip: adding Scaredy Loafs to your Home Screen (Share, then Add to Home Screen) keeps your save safest on iPhone.', '', 7), 1500);
    }
  }

  /** a decoration standing where a building now is (the Charm Chest arrived later) moves to a free patch, or is put away */
  private clearLots(): void {
    const p = this.app.profile;
    const blocked = p.decor.placed.filter((d) => {
      const def = DECOR_BY_ID[d.id];
      if (!def) return false;
      for (let j = 0; j < def.h; j++) for (let i = 0; i < def.w; i++) if (lotAt(d.x + i, d.y + j)) return true;
      return false;
    });
    for (const d of blocked) {
      const def = DECOR_BY_ID[d.id]!;
      p.decor.placed = p.decor.placed.filter((x) => x.uid !== d.uid);
      const spot = freeLot(p, def.w, def.h);
      if (spot) p.decor.placed.push({ ...d, x: spot.x, y: spot.y });
      else p.decor.owned[d.id] = (p.decor.owned[d.id] ?? 0) + 1;
    }
  }

  /** a Big One's home goes somewhere free when it moves in: once only, so a home the player puts away stays away */
  private placeHomes(): void {
    const p = this.app.profile;
    p.decor.homesOut ??= [];
    for (const id of p.bigOnes) {
      const b = BIG_ONE_BY_ID[id];
      if (!b) continue;
      const dec = b.home.decor;
      if (p.decor.homesOut.includes(dec)) continue;
      if (p.decor.placed.some((d) => d.id === dec)) {
        p.decor.homesOut.push(dec);
        continue;
      }
      if ((p.decor.owned[dec] ?? 0) <= 0) continue;
      const def = DECOR_BY_ID[dec]!;
      const spot = freeLot(p, def.w, def.h) ?? freeLot(p, 1, 1);
      if (!spot) continue;
      p.decor.owned[dec]!--;
      p.decor.placed.push({ uid: p.decor.uid++, id: dec, x: spot.x, y: spot.y });
      p.decor.homesOut.push(dec);
    }
  }

  private showChatter(): void {
    const p = this.app.profile;
    const lines = CHATTER.filter((c) => !c.after || isCleared(p, c.after));
    if (!lines.length || p.totals.runs === 0) return;
    const c = lines[p.chatter % lines.length]!;
    p.chatter++;
    this.chatterEl.style.display = '';
    this.chatterEl.replaceChildren(h('b', null, `${c.who}: `), c.text);
    setTimeout(() => (this.chatterEl.style.display = 'none'), 9000);
  }

  refresh(): void {
    const p = this.app.profile;
    this.chips.replaceChildren(tip(h('span', { class: 'chip', title: 'Acorns' }, icon('acorn'), fmt(p.acorns)), 'acorns'), tip(h('span', { class: 'chip', title: 'Shiny pebbles' }, icon('pebble'), fmt(p.pebbles)), 'pebbles'));
    const goals = nearGoals(p);
    this.goalsEl.replaceChildren(...goals.slice(0, 3).map((g) => h('div', null, '• ', g)));
    if (p.run) {
      const L = LEVEL_BY_ID[p.run.setup.levelId]!;
      this.playBtn.replaceChildren(h('span', { class: 'stack' }, h('span', null, 'Continue your run'), h('small', null, `${L.name}, wave ${p.run.wave}`)));
    } else {
      const lv = p.lastLevel && LEVEL_BY_ID[p.lastLevel] ? p.lastLevel : frontier(p);
      const f = frontier(p);
      const target = isCleared(p, lv) && lv !== f ? f : lv;
      const L = LEVEL_BY_ID[target]!;
      const best = levelRec(p, target).best[0] ?? 0;
      this.playBtn.replaceChildren(h('span', { class: 'stack' }, h('span', null, 'Off to defend!'), h('small', null, `${L.name}${best ? `, best wave ${best}` : ''}`)));
    }
    this.r.invalidate();
    this.r.syncWalkers(p);
    this.layoutLabels();
  }

  private layoutLabels(): void {
    const p = this.app.profile;
    const dots: Record<string, boolean> = {
      workshop: WORKSHOP.some((t) => canBuy(p, t)),
      school: p.research.slots.slice(0, researchSlots(p)).some((s) => !s) && RESEARCH.some((r) => researchAvailable(p, r) && researchCost(p, r) <= p.acorns),
      nursery: p.visitors.pending.length > 0,
      garden: p.garden.plots.some((x) => x.stage >= 4),
    };
    this.labels.replaceChildren(
      ...LOTS.filter((l) => isBuilt(p, l.kind)).map((l) => {
        const c = this.r.toClient(l.x + 1, l.y + 2.05);
        // a building's name tag opens it too (it's what the eye goes to, and what the tour rings)
        return h('button', { class: 'bld-label', type: 'button', style: `left:${c.x}px;top:${c.y}px`, on: { click: () => this.openLot(l) } }, l.label, dots[l.kind] ? h('span', { class: 'dot', 'aria-label': 'something new' }) : null);
      }),
    );
  }

  resize(): void {
    if (!this.canvas.isConnected) this.app.sceneEl.appendChild(this.canvas);
    const vw = window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const bottom = (this.el.querySelector('.village-bottom') as HTMLElement | null)?.getBoundingClientRect().height ?? 150;
    const top = 52 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0);
    if (wideScreen()) {
      // a desktop: the map takes the full height, and steps aside if the buttons' card would cover it
      const h = Math.max(220, vh - top - 16);
      const mapW = (h * 192) / 256;
      const card = 372;
      const w = (vw + mapW) / 2 > vw - card ? vw - card : vw;
      this.r.resize({ x: 0, y: top, w, h }, window.devicePixelRatio || 1, { w: vw, h: vh });
    } else this.r.resize({ x: 0, y: top, w: vw, h: Math.max(220, vh - top - bottom + 30) }, window.devicePixelRatio || 1, { w: vw, h: vh });
    this.layoutLabels();
  }

  update(dt: number): void {
    this.refreshT += dt;
    if (this.refreshT > 5) {
      this.refreshT = 0;
      this.layoutLabels();
    }
  }

  render(dt: number): boolean {
    this.r.render(dt, this.app.profile, this.app.profile.settings.reducedMotion);
    return !this.app.profile.settings.reducedMotion;
  }

  private tap(cx: number, cy: number): void {
    const t = this.r.toTile(cx, cy);
    const p = this.app.profile;
    if (this.placing) {
      this.placeAt(Math.floor(t.x), Math.floor(t.y));
      return;
    }
    const lot = lotAt(Math.floor(t.x), Math.floor(t.y));
    if (lot && !isBuilt(p, lot.kind)) {
      const left = (BUILT_AFTER[lot.kind] ?? 0) - p.totals.runs;
      this.app.layers.toast(`Something new goes up here after ${left === 1 ? 'your next run' : `${left} more runs`}.`, '', 2.5);
      return;
    }
    if (lot) {
      this.openLot(lot);
      return;
    }
    if (isFountain(Math.floor(t.x), Math.floor(t.y))) {
      audio.play('boop');
      this.app.layers.toast('The village fountain. Someone has thrown a button in it for luck.', '', 2.5);
      return;
    }
    const w = this.r.walkerAt(t.x, t.y);
    if (w) {
      w.hearts = 1.5;
      w.hop = 0.5;
      w.nap = 0;
      w.wait = 2;
      brushCritter(this.app, w.id);
      audio.play('squeak');
      const c = p.critters[w.id]!;
      if (c.hearts % 5 === 1) this.app.layers.toast(`You brushed ${leaderName(w.id)}. So soft.`, '', 1.8);
      return;
    }
    const dec = p.decor.placed.find((d) => {
      const def = DECOR_BY_ID[d.id];
      return def && t.x >= d.x && t.x < d.x + def.w && t.y >= d.y && t.y < d.y + def.h;
    });
    if (dec) {
      const def = DECOR_BY_ID[dec.id]!;
      let close: () => void = () => {};
      close = this.app.layers.sheet(
        h('div', null, h('h2', { style: 'margin-top:0' }, def.name), h('p', { class: 'muted' }, `From: ${def.from}`), h('div', { class: 'row' }, btn('Move', () => {
          close();
          this.startPlacing(dec.id, dec.uid);
        }, 'primary'), btn('Put away', () => {
          close();
          p.decor.placed = p.decor.placed.filter((x) => x.uid !== dec.uid);
          p.decor.owned[dec.id] = (p.decor.owned[dec.id] ?? 0) + 1;
          this.refresh();
        }), btn('Leave it', () => close(), 'ghost'))),
        { modalBack: true },
      );
    }
  }

  /** open a building */
  private openLot(lot: Lot): void {
    if (!isBuilt(this.app.profile, lot.kind)) return;
    audio.play('tap');
    const ch = (): void => this.refresh();
    if (lot.kind === 'workshop') workshopPanel(this.app, ch);
    else if (lot.kind === 'school') schoolPanel(this.app, ch);
    else if (lot.kind === 'nursery') nurseryPanel(this.app, ch);
    else if (lot.kind === 'lookout') lookoutPanel(this.app);
    else if (lot.kind === 'pantry') pantryPanel(this.app, ch);
    else if (lot.kind === 'garden') gardenPanel(this.app, ch);
    else if (lot.kind === 'chest') charmsPanel(this.app, ch);
    this.tour.opened(lot.kind);
  }

  private openDecor(): void {
    decorPanel(this.app, (id) => this.startPlacing(id), () => this.refresh());
  }

  private startPlacing(id: string, uid?: number): void {
    this.placing = { id, uid };
    const def = DECOR_BY_ID[id]!;
    this.placeBar.style.display = '';
    this.placeBar.replaceChildren(h('span', { class: 'chip' }, `Tap where the ${def.name.toLowerCase()} goes`), btn('Cancel', () => this.stopPlacing(), 'ghost'));
  }

  private stopPlacing(): void {
    this.placing = null;
    this.placeBar.style.display = 'none';
    this.r.highlight = null;
  }

  private placeAt(x: number, y: number): void {
    const p = this.app.profile;
    const pl = this.placing!;
    const def = DECOR_BY_ID[pl.id]!;
    if (!canPlace(p, x, y, def.w, def.h, pl.uid)) {
      this.r.highlight = { x, y, w: def.w, h: def.h, ok: false };
      this.app.layers.toast('Not there: try an open patch of grass.', '', 1.5);
      return;
    }
    if (pl.uid !== undefined) {
      const d = p.decor.placed.find((q) => q.uid === pl.uid);
      if (d) {
        d.x = x;
        d.y = y;
      }
    } else {
      if ((p.decor.owned[pl.id] ?? 0) <= 0) return;
      p.decor.owned[pl.id]!--;
      p.decor.placed.push({ uid: p.decor.uid++, id: pl.id, x, y });
    }
    audio.play('pop');
    this.stopPlacing();
    this.refresh();
  }

  private play(): void {
    const p = this.app.profile;
    if (p.run) {
      nav.resumeRun();
      return;
    }
    const lv = p.lastLevel && LEVEL_BY_ID[p.lastLevel] ? p.lastLevel : frontier(p);
    const f = frontier(p);
    const target = isCleared(p, lv) && lv !== f ? f : lv;
    nav.startRun(target, target === p.lastLevel ? p.lastStar : 0);
  }

  private choose(): void {
    const p = this.app.profile;
    if (p.run) {
      this.app.layers.toast('Your run is waiting for you. Finish it (or head home from its menu) to pick a new place.', '', 3);
      return;
    }
    levelsPanel(this.app, (level, star) => nav.startRun(level, star));
    this.tour.opened('places');
  }

  /** open something, and let the tour know */
  private opened(kind: string, open: () => void): void {
    open();
    this.tour.opened(kind);
  }

  key(e: KeyboardEvent): boolean {
    if (e.key === 'Enter' && !this.app.layers.open()) {
      this.play();
      return true;
    }
    if (e.key === 'Escape' && this.placing) {
      this.stopPlacing();
      return true;
    }
    return false;
  }

  leave(): void {
    this.tour.hide();
    this.offSync();
    this.canvas.remove();
    this.app.onResearchDone = undefined;
  }
}
