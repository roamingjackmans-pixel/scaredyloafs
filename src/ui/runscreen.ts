// The run: the field canvas, the top bar (wave bar with the best-wave flag, pantry, berries), the bottom bar in thumb
// reach (Call, Invite, Boosts, Big Friend, Undo, Speed, Pause), the stack inspector, treats, and the run summary.
// Tap a critter, then tap where it goes; dragging works too but is never needed. Pause any time and keep planning.
import { audio } from '../audio/audio';
import type { App, Screen } from '../app';
import { B } from '../data/balance';
import { BIG_ONE_BY_ID } from '../data/bigones';
import { COMBO_BY_ID } from '../data/combos';
import { LEVEL_BY_ID, REGION_BY_ID } from '../data/levels';
import { PREDATOR_BY_ID } from '../data/predators';
import { SPECIES_BY_ID } from '../data/species';
import { TREAT_BY_ID } from '../data/treats';
import type { ScareType } from '../data/types';
import { SCARE_TYPES } from '../data/types';
import { finishRun, leaderName, type RunSummary } from '../core/meta';
import { fmt, fmtMult } from '../core/num';
import { Run, type TargetMode } from '../core/run';
import { topOf } from '../core/stats';
import { FieldRenderer, type FieldView } from '../render/field';
import { bigOnePortrait } from '../render/sprites/predators';
import { critterPic, pic, styleCritters, typeTag } from './common';
import { btn, clear, h, haptic, icon, put, TYPE_NAME, typeIcon } from './dom';
import { nav } from './nav';
import { playScene } from './story';
import { FLASH_NAMES } from '../flash/names';
import { foundCharms } from './charms';
import { STYLE_BY_ID, type StyleId } from '../data/styles';
import { wornCharms } from '../core/meta';
import { tip, tipAs } from './tips';
import { RunTutorial } from './tutorial';
import { GLOSSARY, TYPE_SHORT, type TipKey } from '../data/glossary';

const SPEEDS = [0.25, 0.5, 1, 2, 3];

export class RunScreen implements Screen {
  el: HTMLElement;
  app: App;
  run: Run;
  r: FieldRenderer;
  canvas: HTMLCanvasElement;
  paused = false;
  speed: number;
  private acc = 0;
  private mode: 'idle' | 'move' | 'invite' = 'idle';
  private picked: { spot: number; idx: number } | null = null;
  private inviteSp: string | null = null;
  private selected: number | null = null;
  private closeSheet: (() => void) | null = null;
  private hudT = 0;
  private chainShown = new Map<number, number>();
  private top!: { wave: HTMLElement; fill: HTMLElement; flag: HTMLElement; snacks: HTMLElement; berries: HTMLElement; boss: HTMLElement; bossFill: HTMLElement; bossMark: HTMLElement; bossName: HTMLElement; mods: HTMLElement };
  private bottom!: { call: HTMLButtonElement; callCost: HTMLElement; invite: HTMLButtonElement; boost: HTMLButtonElement; friend: HTMLButtonElement; undo: HTMLButtonElement; speed: HTMLButtonElement; pause: HTMLButtonElement; bar: HTMLElement };
  private goBtn: HTMLButtonElement;
  private strip: HTMLElement;
  private pausedNote: HTMLElement;
  private ended = false;
  private pantryChip!: HTMLElement;
  private berriesChip!: HTMLElement;
  tutorial: RunTutorial | null = null;
  private sheetDirty = false;
  private styleSeen = new Map<string, number>();
  private down: { x: number; y: number; spot: number | null; t: number } | null = null;
  /** the critter in the stack sheet whose three jobs are showing */
  private roles: number | null = null;
  private dragging = false;
  onFlashEnd?: (s: RunSummary | null) => void;
  flash = false;

  constructor(app: App, run: Run, opts: { flash?: boolean } = {}) {
    this.app = app;
    this.run = run;
    this.flash = !!opts.flash;
    this.speed = this.flash ? 2 : app.profile.settings.speed;
    this.canvas = h('canvas', { 'aria-label': 'The field' });
    this.r = new FieldRenderer(this.canvas);
    this.r.settings = app.profile.settings;
    this.r.setRun(run);
    // worn charms are on every critter on the team: a pixel or two of their metal at each neck
    if (!this.flash) {
      const ranks = wornCharms(app.profile).map((c) => c.rank).slice(0, 2);
      if (ranks.length) for (const m of run.s.setup.team) this.r.charmRanks[m.sp] = ranks;
    }
    this.goBtn = btn(h('span', null, 'Next wave'), () => this.go(), 'primary big', { style: 'position:absolute;left:50%;transform:translateX(-50%);display:none;z-index:12' });
    this.strip = h('div', { class: 'goals', style: 'position:absolute;left:12px;right:12px;z-index:9;text-align:center;pointer-events:none' });
    this.pausedNote = h('div', { class: 'chip', style: 'position:absolute;left:50%;transform:translateX(-50%);z-index:11;display:none;pointer-events:none' }, icon('pause'), 'Paused: plan away');
    this.el = h('div', { style: 'position:absolute;inset:0;pointer-events:none' }, this.buildTop(), this.buildBottom(), this.strip, this.goBtn, this.pausedNote);
    this.bindInput();
    if (!this.flash) this.tutorial = new RunTutorial(this);
    const region = REGION_BY_ID[run.level.region]!;
    audio.playMusic(region.music as 'meadow');
    audio.ambience(region.ambience);
    if (run.s.offer) setTimeout(() => this.openTreats(), 50);
    if (run.s.t > 0 && !this.flash) {
      // resumed mid-run: start paused, with a note
      this.paused = true;
      this.note(`Back on ${run.level.name}, wave ${run.s.wave}. Tap play when you're ready.`, '', 3.5);
    }
  }

  // ------------------------------------------------------------------------------------------------ layout

  private buildTop(): HTMLElement {
    const fill = h('div', { class: 'fill' });
    const flag = tip(h('div', { class: 'flag', title: 'Your best wave' }, icon('flag')), 'best');
    const track = h('div', { class: 'track' }, fill, flag);
    for (const m of B.milestones) track.appendChild(h('div', { class: 'tick', style: `left:${(m / B.wavesPerLevel) * 100}%` }));
    const wave = h('div', { class: 'label' });
    const snacks = h('span', null, '');
    const berries = h('span', null, '');
    const bossFill = h('i');
    // how far its nerve can go down yet: it won't give in before it is halfway down the path
    const bossMark = h('b', { style: 'position:absolute;top:-2px;bottom:-2px;width:2px;background:#fff6e6;border-radius:1px;opacity:.9' });
    const bossName = h('span', null);
    const boss = h('div', { style: 'position:absolute;left:12px;right:12px;top:calc(var(--safe-t) + 58px);display:none;z-index:9;pointer-events:auto', 'data-tip': 'bossNerve', class: 'has-tip' }, h('div', { class: 'row', style: 'justify-content:center;font-weight:900;font-size:.85rem' }, bossName), h('div', { class: 'bar', style: 'height:10px;position:relative;overflow:visible' }, bossFill, bossMark));
    const mods = h('div', { style: 'position:absolute;right:8px;top:calc(var(--safe-t) + 52px);display:flex;flex-direction:column;gap:3px;align-items:flex-end;z-index:9;pointer-events:none' });
    this.top = { wave, fill, flag, snacks, berries, boss, bossFill, bossMark, bossName, mods };
    const menu = btn(h('span', { 'aria-label': 'Menu' }, '☰'), () => this.menu(), '', { style: 'min-width:44px;font-size:1.3rem', title: 'Menu (Esc)' });
    return h(
      'div',
      null,
      h('div', { class: 'topbar' }, tip(h('div', { class: 'wavebar' }, wave, track), 'wave'), (this.pantryChip = tip(h('span', { class: 'chip', title: 'Pantry snacks' }, icon('snack'), snacks), 'pantry')), (this.berriesChip = tip(h('span', { class: 'chip', title: 'Berries' }, icon('berry'), berries), 'berries')), menu),
      boss,
      mods,
    );
  }

  private buildBottom(): HTMLElement {
    const callCost = h('span', { class: 'cost' });
    const call = btn(h('span', { class: 'stack' }, h('span', null, 'Call'), h('span', { class: 'row', style: 'gap:3px' }, icon('berry'), callCost)), () => this.call(), 'call', { title: 'Call a critter (C)' });
    const invite = btn('', () => this.openInvite(), '', { title: 'Invite exactly who you want (I)' });
    const boost = btn(h('span', { class: 'stack' }, h('span', null, 'Boosts'), h('small', null, 'per type')), () => this.openBoosts(), '', { title: 'Boosts (B)' });
    const friend = btn('', () => this.openBigFriend(), '', { title: 'Big Friend (F)' });
    const undo = btn(h('span', { class: 'stack' }, icon('undo'), h('small', null, 'Undo')), () => this.undo(), '', { title: 'Undo the last move (U)' });
    const speed = btn('', () => this.cycleSpeed(), '', { title: 'Speed (1-5)' });
    const pause = btn('', () => this.togglePause(), '', { title: 'Pause (Space)' });
    tip(call, 'call');
    tip(invite, 'invite');
    tip(boost, 'boosts');
    tip(friend, 'bigFriend');
    tip(undo, 'undo');
    tip(speed, 'speed');
    tip(pause, 'pause');
    const bar = h('div', { class: `bottombar ${this.app.profile.settings.handed === 'left' ? 'left' : ''}` }, call, invite, boost, friend, undo, speed, pause);
    this.bottom = { call, callCost, invite, boost, friend, undo, speed, pause, bar };
    return bar;
  }

  resize(): void {
    const vw = window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const topH = 56 + safe('top');
    // (on a wide screen the controls float a little above the bottom edge)
    const botH = (this.bottom.bar.getBoundingClientRect().height || 130) + (wideScreen() ? 18 : 4);
    const box = { x: 0, y: topH, w: vw, h: Math.max(200, vh - topH - botH) };
    const wide = wideScreen();
    if (wide) {
      // the field is centred; it moves left only when a stack's panel (on the right) would cover it
      const fieldW = (box.h * 192) / (256 + this.r.pad);
      if ((vw + fieldW) / 2 > vw - 436) box.w = vw - 436;
    }
    if (!this.canvas.isConnected) this.app.sceneEl.appendChild(this.canvas);
    this.r.resize(box, window.devicePixelRatio || 1, true, wide ? { w: vw, h: vh } : undefined);
    // the controls sit under the field
    this.bottom.bar.style.left = wide ? `${this.r.offX + this.r.cssW / 2}px` : '';
    this.placeNotes(wide, vw);
    const room = box.y + box.h - (this.r.offY + this.r.cssH);
    this.strip.style.top = `${this.r.offY + this.r.cssH + 6}px`;
    this.strip.style.display = room > 34 ? '' : 'none';
    this.goBtn.style.bottom = `${botH + 8}px`;
    this.pausedNote.style.top = `${topH + 6}px`;
    this.r.settings = this.app.profile.settings;
    this.bottom.bar.classList.toggle('left', this.app.profile.settings.handed === 'left');
    this.refreshHud(true);
  }

  // ------------------------------------------------------------------------------------------------ loop

  update(dt: number): void {
    const run = this.run;
    if (this.ended) return;
    if (!this.paused && !run.s.offer && !run.s.over) {
      this.acc += dt * this.speed;
      const step = 1 / 60;
      let n = 0;
      while (this.acc >= step && n < 14) {
        run.step(step);
        this.acc -= step;
        n++;
      }
      if (n >= 14) this.acc = 0;
    }
    if (run.events.length) {
      this.handleEvents();
      this.r.consume(run.events, run);
      run.events.length = 0;
    }
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.12;
      this.refreshHud();
    }
    if (run.s.over && !this.ended) this.finish();
    else this.tutorial?.update();
  }

  render(dt: number): boolean {
    this.r.render(dt, this.view(), this.paused || !!this.run.s.offer);
    return !this.paused || this.mode !== 'idle';
  }

  private view(): FieldView {
    let targets: Set<number> | null = null;
    let merges: Set<number> | null = null;
    const run = this.run;
    if (this.mode === 'move' && this.picked) {
      targets = new Set();
      merges = new Set();
      const c = run.s.stacks[this.picked.spot]?.members[this.picked.idx];
      for (const sp of run.map.spots) {
        const fee = run.moveFee(this.picked.spot, this.picked.idx, sp.id);
        if (fee >= 0) {
          targets.add(sp.id);
          const st = run.s.stacks[sp.id];
          if (c && st && run.canMerge(topOf(st.members), c)) merges.add(sp.id);
        }
      }
    } else if (this.mode === 'invite' && this.inviteSp) {
      targets = new Set();
      merges = new Set();
      for (const sp of run.map.spots) {
        const st = run.s.stacks[sp.id];
        if (!st || st.members.length < run.heightCapOf(sp.id)) targets.add(sp.id);
        if (st && topOf(st.members).sp === this.inviteSp && topOf(st.members).lv === 1) {
          targets.add(sp.id);
          merges.add(sp.id);
        }
      }
    }
    if (!targets && this.mode === 'idle') {
      const hint = this.tutorial?.hintSpots ?? null;
      if (hint?.size) targets = hint;
      else if (this.selected !== null && this.closeSheet) {
        // a lone stack's sheet is open: the empty spots that touch it glow (put a critter there to work together)
        const sp = run.map.spots[this.selected];
        if (sp && !sp.neighbours.some((n) => !!run.s.stacks[n])) targets = new Set(sp.neighbours.filter((n) => !run.s.stacks[n]));
      }
    }
    return { selected: this.picked?.spot ?? this.selected, targets, merges, hover: null, showRanges: this.app.profile.settings.showRanges };
  }

  // ------------------------------------------------------------------------------------------------ HUD

  private refreshHud(force = false): void {
    const run = this.run;
    const s = run.s;
    const w = Math.max(0, s.wave);
    this.top.wave.innerHTML = '';
    this.top.wave.append(h('span', null, h('b', null, `Wave ${w}`), w >= B.wavesPerLevel ? ' Big One!' : `/${B.wavesPerLevel}`), h('span', null, s.setup.best > 0 ? `best ${s.setup.best}` : ''));
    this.top.fill.style.width = `${(Math.min(w, B.wavesPerLevel) / B.wavesPerLevel) * 100}%`;
    this.top.flag.style.display = s.setup.best > 0 ? '' : 'none';
    this.top.flag.style.left = `${(Math.min(s.setup.best, B.wavesPerLevel) / B.wavesPerLevel) * 100}%`;
    this.top.snacks.textContent = `${Math.max(0, Math.ceil(s.snacks))}/${s.snacksMax}`;
    tip(this.pantryChip, 'pantry', `${Math.max(0, Math.ceil(s.snacks))} of ${s.snacksMax} snacks left.`);
    this.top.berries.textContent = fmt(s.berries);
    const cost = run.callCost();
    this.bottom.callCost.textContent = fmt(cost);
    tip(this.bottom.call, 'call', `The next call costs ${fmt(cost)} berries.`);
    this.bottom.call.classList.toggle('off', !run.canCall());
    // buttons are only redrawn when what they show changes: redrawing a button under a finger loses the tap
    redrawIf(this.bottom.invite, `${s.invites}`, () => [h('span', { class: 'stack' }, icon('invite'), h('small', null, `Invite ${s.invites}`))]);
    this.bottom.invite.classList.toggle('off', s.invites <= 0);
    const bf = s.setup.bigFriend ? BIG_ONE_BY_ID[s.setup.bigFriend] : null;
    if (bf) {
      const label = run.bigFriendReady() ? bf.name : s.bigFriendUses ? 'Resting' : `Wave ${B.bigFriendFromWave}`;
      redrawIf(this.bottom.friend, `${bf.id}|${label}`, () => [h('span', { class: 'stack' }, pic(bigOnePortrait(bf.id, 1), 'sm'), h('small', null, label))]);
      this.bottom.friend.classList.toggle('off', !run.bigFriendReady());
    } else {
      redrawIf(this.bottom.friend, 'none', () => [h('span', { class: 'stack' }, icon('friend'), h('small', null, 'No friend yet'))]);
      this.bottom.friend.classList.add('off');
    }
    this.bottom.undo.classList.toggle('off', !s.undo || s.undo.wave !== s.wave);
    redrawIf(this.bottom.speed, `${this.speed}`, () => [h('span', { class: 'stack' }, icon('speed'), h('small', null, `${this.speed}×`))]);
    redrawIf(this.bottom.pause, this.paused ? 'play' : 'pause', () => [h('span', { class: 'stack' }, icon(this.paused ? 'play' : 'pause'), h('small', null, this.paused ? 'Play' : 'Pause'))]);
    this.bottom.pause.classList.toggle('mint', this.paused);
    const nextTreat = B.treatEvery - (Math.max(0, s.wave) % B.treatEvery);
    const nextMs = B.milestones.find((m) => m > Math.max(s.wave, s.setup.best));
    const bits: string[] = [];
    if (s.wave < B.wavesPerLevel) bits.push(nextTreat === B.treatEvery && s.wave > 0 ? 'Picnic after this wave' : `Picnic in ${nextTreat} wave${nextTreat === 1 ? '' : 's'}`);
    if (s.setup.best > s.wave) bits.push(`best wave ${s.setup.best}`);
    else if (nextMs) bits.push(`milestone at wave ${nextMs}`);
    bits.push(`${run.level.name}${s.setup.star ? ' ' + '★'.repeat(s.setup.star) : ''}`);
    this.strip.textContent = bits.join(' · ');
    this.goBtn.style.display = s.waiting || (s.wave === 0 && this.app.profile.settings.waitForMe) ? '' : 'none';
    this.pausedNote.style.display = this.paused && !s.offer ? '' : 'none';
    // a Big One's nerve
    const big = s.preds.find((p) => p.boss === 2 && p.state === 0);
    this.top.boss.style.display = big ? '' : 'none';
    if (big) {
      this.top.bossName.textContent = `${BIG_ONE_BY_ID[big.big!]!.name}'s nerve`;
      this.top.bossFill.style.width = `${Math.max(0, (big.nerve / big.max) * 100)}%`;
      // the final wave's Big One: a red bar (it must not reach the village)
      this.top.bossFill.style.background = '#d9534f';
      const hold = run.stubbornShare(big);
      this.top.bossMark.style.display = hold > 0.005 ? '' : 'none';
      this.top.bossMark.style.left = `calc(${(hold * 100).toFixed(1)}% - 1px)`;
    }
    if (force || this.hudT < 0.05) {
      clear(this.top.mods);
      const fx = s.effects;
      const fxTag = (text: string): HTMLElement => tip(h('span', { class: 'tag', style: 'pointer-events:auto' }, text), 'effect');
      if (fx.rally > 0) this.top.mods.appendChild(fxTag(`Cheered on ${Math.ceil(fx.rally)}s`));
      if (fx.reveal > 0) this.top.mods.appendChild(fxTag(`Revealed ${Math.ceil(fx.reveal)}s`));
      if (fx.aurora > 0) this.top.mods.appendChild(fxTag(`Moonlight ${Math.ceil(fx.aurora)}s`));
      const out = new Set<string>();
      for (const stk of s.stacks) if (stk) for (const c of stk.members) out.add(c.sp);
      for (const t of run.styleTiers) {
        const st = STYLE_BY_ID[t.style as StyleId];
        this.top.mods.appendChild(tip(h('span', { class: 'tag', style: `border:2px solid ${st.color};pointer-events:auto` }, `${st.name} ${t.n}/4`), 'style', `${st.name}: ${st.tiers.filter((x) => x.n <= t.n).map((x) => x.text).join(' ')} Its critters (✓ on the board): ${styleCritters(st, out)}.`));
      }
      if (s.setup.flash?.length) for (const m of s.setup.flash) if (FLASH_NAMES[m]) this.top.mods.appendChild(h('span', { class: 'tag' }, FLASH_NAMES[m]!));
    }
    if (this.sheetDirty && this.selected !== null && this.closeSheet && !this.picked) {
      this.sheetDirty = false;
      this.renderStackSheet();
    }
    // B: a treat pick must always be on screen while the run waits for it
    if (s.offer && !s.over && !document.querySelector('.treat-modal')) this.openTreats();
  }

  // ------------------------------------------------------------------------------------------------ actions

  call(): void {
    if (!this.run.call()) {
      if (this.run.boardFull()) this.note('Every spot is full: merge two identical critters to make room.');
      else this.note('Not enough berries yet.');
      return;
    }
    audio.play('squeak');
    this.tutorial?.did('call');
  }

  go(): void {
    this.run.go();
    if (this.paused) this.togglePause();
  }

  undo(): void {
    if (this.run.undo()) audio.play('boop');
  }

  cycleSpeed(dir = 1): void {
    const i = SPEEDS.indexOf(this.speed);
    this.speed = SPEEDS[(i + dir + SPEEDS.length) % SPEEDS.length]!;
    this.app.profile.settings.speed = this.speed;
    this.refreshHud(true);
  }

  setSpeed(i: number): void {
    this.speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i))]!;
    this.app.profile.settings.speed = this.speed;
    this.refreshHud(true);
  }

  togglePause(): void {
    this.paused = !this.paused;
    // the player took charge of pausing: a tutorial card closing won't undo it
    this.tutorial?.playerPaused();
    audio.play('tap');
    this.refreshHud(true);
  }

  blur(): void {
    if (!this.flash && !this.run.s.over) this.paused = true;
    this.persist();
  }

  persist(): void {
    if (this.flash || this.ended) return;
    this.app.profile.run = this.run.save();
  }

  // ------------------------------------------------------------------------------------------------ input

  private bindInput(): void {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      const t = this.r.toTile(e.clientX, e.clientY);
      this.down = { x: e.clientX, y: e.clientY, spot: this.r.spotAt(t.x, t.y, this.run), t: performance.now() };
      this.dragging = false;
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* fine */
      }
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.down || this.dragging) return;
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 18 && this.down.spot !== null && this.mode === 'idle') {
        const st = this.run.s.stacks[this.down.spot];
        if (st) {
          // drag the top critter
          this.dragging = true;
          this.pick(this.down.spot, st.members.length - 1);
        }
      }
    });
    c.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      if (!d) return;
      const t = this.r.toTile(e.clientX, e.clientY);
      const spot = this.r.spotAt(t.x, t.y, this.run);
      if (this.dragging) {
        this.dragging = false;
        if (spot !== null && spot !== this.picked?.spot) this.dropOn(spot);
        else this.cancelMode();
        return;
      }
      this.tap(spot);
    });
    c.addEventListener('pointercancel', () => {
      this.down = null;
      this.dragging = false;
    });
  }

  private tap(spot: number | null): void {
    const run = this.run;
    if (this.mode === 'move') {
      if (spot === null || spot === this.picked?.spot) this.cancelMode();
      else this.dropOn(spot);
      return;
    }
    if (this.mode === 'invite') {
      if (spot === null) {
        this.cancelMode();
        return;
      }
      if (this.inviteSp && run.invite(this.inviteSp, spot)) {
        audio.play('arrive');
        haptic(this.app.profile.settings.haptics);
      } else this.note('That spot is full.');
      this.cancelMode();
      return;
    }
    if (spot === null) {
      this.deselect();
      return;
    }
    const st = run.s.stacks[spot];
    if (st) this.select(spot);
    else if (run.s.invites > 0) this.openInvite(spot);
    else {
      this.deselect();
      this.note('An empty spot. Calls bring critters to empty spots like this one.');
    }
  }

  private dropOn(spot: number): void {
    const p = this.picked;
    if (!p) return;
    const fee = this.run.moveFee(p.spot, p.idx, spot);
    if (fee < 0) {
      this.note('That stack is as tall as it can go.');
      return;
    }
    if (this.run.s.berries < fee) {
      this.note(`Moving to an empty spot costs ${fee} berries.`);
      return;
    }
    if (this.run.move(p.spot, p.idx, spot)) {
      audio.play('boop');
      haptic(this.app.profile.settings.haptics);
      this.cancelMode();
      this.tutorial?.did('move');
      return;
    }
    this.cancelMode();
  }

  pick(spot: number, idx: number): void {
    this.mode = 'move';
    this.picked = { spot, idx };
    this.closeSheet?.();
    this.closeSheet = null;
    const c = this.run.s.stacks[spot]?.members[idx];
    if (c) this.note(`Tap where the ${SPECIES_BY_ID[c.sp]!.name.toLowerCase()} goes. Tap it again to cancel.`, '', 2);
  }

  private cancelMode(): void {
    this.mode = 'idle';
    this.picked = null;
    this.inviteSp = null;
  }

  private select(spot: number): void {
    this.selected = spot;
    this.renderStackSheet();
    this.tutorial?.did('inspect');
  }

  private deselect(): void {
    this.selected = null;
    this.closeSheet?.();
    this.closeSheet = null;
  }

  // ------------------------------------------------------------------------------------------------ the stack inspector

  private renderStackSheet(): void {
    const run = this.run;
    const spot = this.selected;
    if (spot === null) return;
    const st = run.s.stacks[spot];
    if (!st) {
      this.deselect();
      return;
    }
    run.ensureStats();
    const stat = run.stats.get(spot)!;
    const content = h('div');
    const tm = (m: TargetMode, label: string): HTMLButtonElement => btn(label, () => {
      run.setTarget(spot, m);
      this.renderStackSheet();
    }, st.target === m ? 'primary' : '', { style: 'min-height:36px;padding:4px 10px;font-size:.85rem' });
    put(content, 
      h('div', { class: 'sheet-head' }, tip(typeIcon(stat.type, true), stat.type as TipKey), tip(h('h2', null, `${TYPE_NAME[stat.type]} stack`), 'stackType', `${TYPE_NAME[stat.type]}: ${GLOSSARY[stat.type as TipKey].text}`), btn(icon('close'), () => this.deselect(), 'ghost', { 'aria-label': 'Close' })),
      h(
        'div',
        { class: 'statline' },
        statTag('scare', `Scare ${fmt(stat.power)}`),
        statTag('acts', `Acts ${fmtMult(stat.rate)}`),
        stat.type !== 'spooky' ? statTag('reach', `Reach ${stat.reach.toFixed(1)}`) : null,
        statTag('shadow', `Shadow ${(run.shadowOf(spot)?.len ?? 0).toFixed(1)}`),
        statTag('courage', `Courage ${stat.courage.toFixed(1)}`),
        stat.together > 1.001 ? statTag('together', `Together ${fmtMult(stat.together)}`, 'mult') : statTag('alone', 'On its own'),
        stat.friendship > 1 ? statTag('friends', `Friends ${fmtMult(stat.friendship)}`, 'mult') : null,
        stat.spot > 0 ? statTag('spots', `Spots ${stat.spot.toFixed(1)}`) : null,
        statTag('height', `Height ${st.members.length}/${stat.heightCap}`),
      ),
      stat.together <= 1.001 ? h('p', { class: 'muted', style: 'margin:0 0 6px;font-size:.85rem' }, run.map.spots[spot]!.neighbours.length ? 'On its own: put a critter on one of the glowing spots near this one, and they\'ll work together.' : 'No other spot is near this one, so it always works on its own.') : null,
      // found combos: tap one for what it is and what it gives
      stat.combos.length ? h('div', { class: 'statline' }, stat.combos.map((id) => {
        const c = COMBO_BY_ID[id];
        const tag = h('span', { class: 'tag mult' }, `★ ${c?.name ?? id}`);
        return c ? tipAs(tag, 'combo', c.name, c.text, c.scope === 'board' ? 'This one helps every stack on the field.' : undefined) : tip(tag, 'combo');
      })) : null,
      stat.type !== 'spooky' ? h('div', { class: 'row', style: 'margin:4px 0 8px' }, tip(h('span', { class: 'muted', style: 'font-size:.85rem' }, 'Aim at'), 'aim'), tm('first', 'First'), tm('bravest', 'Bravest'), tm('closest', 'Closest')) : h('p', { class: 'muted', style: 'font-size:.85rem' }, 'Spooky stacks scare through their shadow, which falls away from the light.'),
    );
    const list = h('div', { class: 'members' });
    st.members.forEach((c, i) => {
      const sp = SPECIES_BY_ID[c.sp]!;
      const h0 = st.members.length;
      const role = i === h0 - 1 ? 'Top' : i === 0 ? 'Base' : 'Middle';
      const now: 'top' | 'middle' | 'base' = i === h0 - 1 ? 'top' : i === 0 ? 'base' : 'middle';
      const open = this.roles === c.uid;
      const roleText = i === h0 - 1 ? `${sp.top.name}: ${sp.top.text}` : i === 0 ? `${sp.base.name}: ${sp.base.text}` : `${sp.middle.name}: ${sp.middle.text}`;
      const leader = run.s.setup.team.find((m) => m.sp === c.sp)?.leader;
      const row = (
        h(
          'div',
          { class: `member ${this.picked?.spot === spot && this.picked.idx === i ? 'picked' : ''}` },
          critterPic(c.sp, 'sm'),
          h('div', { class: 'grow member-info', role: 'button', tabindex: '0', 'aria-expanded': String(open), title: 'Tap to see what it does as a top, a middle and a base', on: { click: () => {
            this.roles = open ? null : c.uid;
            this.renderStackSheet();
          }, keydown: (e: Event) => {
            if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') {
              e.preventDefault();
              this.roles = open ? null : c.uid;
              this.renderStackSheet();
            }
          } } }, tip(h('div', { class: 'role' }, role), h0 === 1 ? 'solo' : now), h('div', { style: 'font-weight:800' }, `${c.wild ? 'Wildcard ' : ''}${sp.name} `, tip(h('span', null, `Lv ${c.lv}`), 'level'), leader ? h('span', { class: 'muted', style: 'font-weight:600;font-size:.8rem' }, ` · ${leaderName(leader)}'s cousin`) : null), h('div', { class: 'muted', style: 'font-size:.78rem' }, roleText)),
          btn('▲', () => {
            if (run.reorder(spot, i, 1)) audio.play('bonk');
            else this.note('That would make the stack too tall for this spot: the extra height comes from the critter at the bottom.');
            this.renderStackSheet();
          }, '', { 'aria-label': 'Move up', disabled: i === h0 - 1 }),
          btn('▼', () => {
            if (run.reorder(spot, i, -1)) audio.play('bonk');
            else this.note('That would make the stack too tall for this spot: the extra height comes from the critter at the bottom.');
            this.renderStackSheet();
          }, '', { 'aria-label': 'Move down', disabled: i === 0 }),
          btn('Move', () => this.pick(spot, i), 'mint'),
        )
      );
      if (open) {
        const job = (k: 'top' | 'middle' | 'base', label: string): HTMLElement =>
          h('div', { class: `job ${k === now ? 'now' : ''}` }, h('b', null, `${label}${k === now ? ' (now)' : ''}: `), `${sp[k].name}: ${sp[k].text}`);
        // the list is drawn bottom-up (the top critter first), so the panel goes in before its row to show under it
        list.appendChild(h('div', { class: 'jobs' }, job('top', 'As the top'), job('middle', 'In the middle'), job('base', 'As the base'), h0 === 1 ? h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:.8rem' }, 'On its own it only does its top job. Stack critters under it to add the others.') : null));
      }
      list.appendChild(row);
    });
    content.appendChild(list);
    content.appendChild(
      h(
        'div',
        { class: 'row', style: 'margin-top:8px;justify-content:space-between' },
        h('span', { class: 'muted', style: 'font-size:.8rem' }, `Moving onto an empty spot: ${run.shuffleFee()} berries. Reordering is free.`),
        btn('Send top home', () => {
          if (run.sendHome(spot, st.members.length - 1)) audio.play('boop');
          this.renderStackSheet();
        }, 'ghost', { style: 'font-size:.85rem' }),
      ),
    );
    // what the stack gets, under the critters and their Move controls
    content.appendChild(this.perkList(st.members));
    if (this.closeSheet) {
      const sheet = document.querySelector('.sheet.stack-sheet');
      if (sheet) {
        clear(sheet);
        sheet.appendChild(content);
        return;
      }
    }
    this.closeSheet = this.app.layers.sheet(content, { cls: 'stack-sheet', onClose: () => {
      this.closeSheet = null;
      this.selected = null;
    } });
  }

  /** what a stack gets from its critters, and which perks add up (middles) or count once (top, base, leader quirks) */
  private perkList(members: { sp: string }[]): HTMLElement {
    const n = members.length;
    const top = SPECIES_BY_ID[topOf(members as never).sp]!;
    const line = (label: string, text: string, note?: string): HTMLElement =>
      h('li', null, h('b', null, `${label}: `), text, note ? h('span', { class: 'muted' }, ` (${note})`) : null);
    const items: HTMLElement[] = [line('Top', top.top.name, 'the stack\'s action, once')];
    if (n === 2) items.push(line('Pair', `${top.middle.name} at ${Math.round(B.pairAction * 100)}%`, 'a pair\'s top helps out a little'));
    if (n >= 3) {
      const mids = new Map<string, number>();
      for (const c of members.slice(1, n - 1)) mids.set(c.sp, (mids.get(c.sp) ?? 0) + 1);
      for (const [sp, k] of mids) {
        const d = SPECIES_BY_ID[sp]!;
        items.push(line('Middle', `${d.middle.name}${k > 1 ? ` ×${k}` : ''}`, k > 1 ? `adds up: ${k} ${d.plural.toLowerCase()} in the middle, ${k} times the trick` : 'each middle critter adds its own'));
      }
    }
    if (n > 1) items.push(line('Base', SPECIES_BY_ID[members[0]!.sp]!.base.name, 'once'));
    const count = new Map<string, number>();
    for (const c of members) count.set(c.sp, (count.get(c.sp) ?? 0) + 1);
    for (const [sp, k] of count) {
      const leader = this.run.s.setup.team.find((m) => m.sp === sp)?.leader;
      const d = SPECIES_BY_ID[sp]!;
      const q = d.leaders.find((l) => l.id === leader)?.quirk;
      if (!q) continue;
      items.push(line(`${leaderName(leader!)}'s quirk`, q.name, k > 1 ? `once per stack: ${k} ${d.plural.toLowerCase()} don't make it ${k} times stronger` : 'once per stack'));
    }
    return h('div', { class: 'perks' }, tip(h('div', { class: 'perks-head' }, 'What this stack gets'), 'perks'), h('ul', null, items));
  }

  // ------------------------------------------------------------------------------------------------ sheets

  openInvite(spot?: number): void {
    const run = this.run;
    if (run.s.invites <= 0) {
      this.note('No invites left. They refill every few waves.');
      return;
    }
    const list = h('div', { class: 'list' });
    let close: () => void = () => {};
    for (const m of run.s.setup.team) {
      const sp = SPECIES_BY_ID[m.sp]!;
      list.appendChild(
        h(
          'button',
          {
            class: 'item btn',
            style: 'justify-content:flex-start;text-align:left;width:100%',
            type: 'button',
            on: {
              click: () => {
                close();
                if (spot !== undefined) {
                  if (run.invite(m.sp, spot)) audio.play('arrive');
                  else this.note('That spot is full.');
                } else {
                  this.mode = 'invite';
                  this.inviteSp = m.sp;
                  this.note(`Tap a spot for the ${sp.name.toLowerCase()}.`, '', 2);
                }
              },
            },
          },
          critterPic(m.sp),
          h('div', { class: 'grow' }, h('h4', null, sp.name, ' ', typeTag(sp.top.type)), h('p', null, `${leaderName(m.leader)}: ${sp.leaders.find((l) => l.id === m.leader)?.quirk.text ?? ''}`)),
        ),
      );
    }
    close = this.app.layers.sheet(h('div', null, h('div', { class: 'sheet-head' }, icon('invite'), h('h2', null, `Invite (${run.s.invites} left)`), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })), h('p', { class: 'muted' }, spot !== undefined ? 'Who should come to this spot?' : 'Choose who comes, then tap where they go.'), list));
  }

  openBoosts(): void {
    const run = this.run;
    let close: () => void = () => {};
    const draw = (): HTMLElement => {
      const list = h('div', { class: 'list' });
      for (const t of SCARE_TYPES) {
        const cost = run.boostCost(t);
        const lv = run.s.boosts[t];
        const onBoard = [...run.stats.values()].filter((s) => s.type === t).length;
        list.appendChild(
          h(
            'div',
            { class: `item ${onBoard ? '' : 'locked'}` },
            tip(typeIcon(t, true), t as TipKey),
            h('div', { class: 'grow' }, h('h4', null, `${TYPE_NAME[t]} `, lv ? tip(h('span', { class: 'mult' }, fmtMult(1 + B.boostStep * lv)), 'boostLevel') : null), h('p', null, TYPE_SHORT[t]), h('p', { class: 'muted', style: 'font-size:.8rem' }, `${onBoard} stack${onBoard === 1 ? '' : 's'} on the board · next +${Math.round(B.boostStep * 100)}%`)),
            btn(h('span', { class: 'row', style: 'gap:3px' }, icon('berry'), fmt(cost)), () => {
              if (run.boost(t)) {
                audio.play('buy');
                body.replaceChildren(draw());
              } else this.note('Not enough berries yet.');
            }, run.s.berries >= cost ? 'primary' : ''),
          ),
        );
      }
      return list;
    };
    const body = h('div', null, draw());
    close = this.app.layers.sheet(h('div', null, h('div', { class: 'sheet-head' }, h('h2', null, 'Boosts'), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })), h('p', { class: 'muted' }, 'Spend berries to make every stack of a type scarier for the rest of this run.'), body));
  }

  openBigFriend(): void {
    const run = this.run;
    const id = run.s.setup.bigFriend;
    if (!id) {
      this.note('Scare off a level\'s Big One to make your first Big Friend.');
      return;
    }
    const b = BIG_ONE_BY_ID[id]!;
    let close: () => void = () => {};
    const ready = run.bigFriendReady();
    close = this.app.layers.sheet(
      h(
        'div',
        null,
        h('div', { class: 'sheet-head' }, pic(bigOnePortrait(id, 2), 'lg'), h('h2', null, `${b.name}: ${b.ability.name}`), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })),
        h('p', null, b.ability.text),
        h('p', { class: 'muted' }, ready ? 'Once per run.' : run.s.bigFriendUses ? `${b.name} is having a rest after helping.` : `${b.name} can help from wave ${B.bigFriendFromWave}.`),
        btn(`Ask ${b.name}!`, () => {
          close();
          if (run.useBigFriend()) {
            audio.play('bigfriend');
            haptic(this.app.profile.settings.haptics, 30);
            this.note(`${b.name}: ${b.ability.name}!`, 'big', 2.5);
          }
        }, 'primary big wide', { disabled: !ready }),
      ),
    );
  }

  private openTreats(): void {
    const run = this.run;
    const o = run.s.offer;
    if (!o) return;
    if (document.querySelector('.treat-modal')) return;
    audio.play('treat');
    let close: () => void = () => {};
    const body = h('div', { class: 'treat-modal' });
    const draw = (): void => {
      const offer = run.s.offer;
      if (!offer) {
        close();
        return;
      }
      clear(body);
      body.append(
        h('h2', { style: 'margin:0 0 4px;text-align:center' }, 'Picnic time!'),
        h('p', { class: 'muted', style: 'text-align:center;margin-top:0' }, offer.picks > 1 ? `Pick ${offer.picks} treats.` : 'Pick a treat for the rest of this run.'),
      );
      const list = h('div', { class: 'list' });
      offer.ids.forEach((id, i) => {
        const t = TREAT_BY_ID[id]!;
        list.appendChild(
          h(
            'button',
            { class: 'item btn', type: 'button', style: 'justify-content:flex-start;text-align:left;width:100%;min-height:68px', on: { click: () => {
              run.pickTreat(i);
              audio.play('pop');
              if (run.s.offer) draw();
              else close();
            } } },
            h('div', { style: 'display:flex;gap:2px;flex:none' }, t.tags.length && t.tags.length < 5 ? t.tags.map((g) => typeIcon(g)) : icon('star')),
            h('div', { class: 'grow' }, h('h4', null, t.name), h('p', null, t.text)),
          ),
        );
      });
      body.appendChild(list);
      body.appendChild(h('div', { class: 'row', style: 'justify-content:space-between;margin-top:10px' }, btn(`Reroll (${offer.rerolls})`, () => {
        if (run.reroll()) {
          audio.play('page');
          draw();
        }
      }, '', { disabled: offer.rerolls <= 0 }), btn('No thanks', () => {
        run.skipTreat();
        close();
      }, 'ghost')));
    };
    draw();
    close = this.app.layers.modal(body, { dismiss: false });
  }

  menu(): void {
    const wasPaused = this.paused;
    this.paused = true;
    this.refreshHud(true);
    let close: () => void = () => {};
    const s = this.run.s;
    const content = h(
      'div',
      null,
      h('h2', { style: 'margin-top:0' }, `${this.run.level.name}${s.setup.star ? ` ${'★'.repeat(s.setup.star)}` : ''}`),
      h('p', { class: 'muted' }, `Wave ${s.wave} · ${fmt(s.rec.scared)} sent home · biggest stampede ×${s.rec.bestChain}`),
      h(
        'div',
        { class: 'list' },
        btn('Keep playing', () => {
          close();
          this.paused = wasPaused;
        }, 'primary big wide'),
        btn('Settings', () => {
          close();
          nav.settings(() => this.resize());
        }, 'wide'),
        btn('How to play', () => {
          close();
          nav.help();
        }, 'wide'),
        this.flash ? null : btn('Back to the village (the run waits for you)', () => {
          close();
          this.persist();
          this.app.saveNow();
          nav.village();
        }, 'wide'),
        btn(this.flash ? 'End the run' : 'Head home now (end the run and keep everything)', () => {
          close();
          this.endNow();
        }, 'ghost wide'),
      ),
    );
    close = this.app.layers.modal(content, { onClose: () => this.refreshHud(true) });
  }

  private endNow(): void {
    const s = this.run.s;
    s.over = true;
    this.finish();
  }

  // ------------------------------------------------------------------------------------------------ events

  private handleEvents(): void {
    const run = this.run;
    const s = this.app.profile.settings;
    for (const e of run.events) {
      if (this.selected !== null && (e.spot === this.selected || e.t === 'treat' || e.t === 'boost' || e.t === 'combo' || e.t === 'undo')) this.sheetDirty = true;
      switch (e.t) {
        case 'arrive':
          audio.play('arrive');
          break;
        case 'merge':
          audio.play('merge', e.lv as number);
          haptic(s.haptics, 10);
          break;
        case 'act': {
          const st = run.s.stacks[e.spot as number];
          const sp = st ? topOf(st.members).sp : '';
          if (e.type === 'loud') audio.play(sp === 'duckling' ? 'quack' : 'bark');
          else if (e.type === 'startle') audio.play(sp === 'cat' ? 'hiss' : 'boing');
          else if (e.type === 'aww') audio.play('aww');
          break;
        }
        case 'throw':
          audio.play('throw');
          break;
        case 'scare':
          audio.play('yelp');
          break;
        case 'bump':
          audio.play('bump', e.link as number);
          break;
        case 'chain': {
          const n = e.n as number;
          const shown = this.chainShown.get(e.chain as number) ?? 0;
          const marks = [3, 5, 8, 12, 16, 20, 25, 30, 40, 50];
          const m = marks.filter((x) => x <= n).pop() ?? 0;
          if (m > shown) {
            this.chainShown.set(e.chain as number, m);
            this.note(`Stampede ×${n}!`, m >= 5 ? 'big' : '', 1.6);
            if (m >= 5) {
              audio.play('chain');
              haptic(s.haptics, 18);
              if (s.shake && !s.reducedMotion && m >= 8) this.shake();
            }
          }
          break;
        }
        case 'eat':
          audio.play('eat');
          break;
        case 'grumble':
          audio.play('grumble');
          break;
        case 'wave':
          audio.play('wave');
          if ((e.n as number) % 10 === 0 && (e.n as number) < B.wavesPerLevel) this.note(`Wave ${e.n}: a pack leader is coming.`);
          if ((e.n as number) === B.wavesPerLevel) this.note(`Wave 100: here comes ${BIG_ONE_BY_ID[run.level.bigOne]!.name}!`, 'big', 3);
          break;
        case 'newbest':
          this.note(`New best wave: ${e.n}!`, 'combo', 2.4);
          audio.play('levelup');
          break;
        case 'combo': {
          const c = COMBO_BY_ID[e.id as string];
          if (c) {
            this.note(`New combo found: ${c.name}!`, 'combo', 3.2);
            audio.play('combo');
            haptic(s.haptics, 25);
          }
          break;
        }
        case 'observe': {
          const p = PREDATOR_BY_ID[e.kind as string];
          const b = p?.journal.behaviours.find((x) => x.id === e.id);
          if (p && b && !(this.app.profile.journal.observed[p.id] ?? []).includes(b.id) && !this.flash) this.note(`Field Journal: ${p.plural}. ${b.text}`, '', 3.5);
          break;
        }
        case 'offer':
          if (!this.flash || !run.s.setup.options.autoTreat) setTimeout(() => this.openTreats(), 30);
          break;
        case 'treat':
          break;
        case 'waiting':
          break;
        case 'bigone':
          audio.play('cleared');
          this.note(`${BIG_ONE_BY_ID[e.id as string]?.name ?? 'The Big One'} made friends with you!`, 'combo', 3);
          break;
        case 'bamboo':
          this.note('The bamboo grew: the path has changed.');
          break;
        case 'style': {
          const tiers = e.tiers as { style: StyleId; n: number; tier: number }[];
          for (const t of tiers) {
            const prev = this.styleSeen.get(t.style) ?? 0;
            if (t.tier > prev) {
              const def = STYLE_BY_ID[t.style].tiers[t.tier - 1]!;
              this.note(`${STYLE_BY_ID[t.style].name} ${t.n}/4: ${def.name}!`, 'combo', 2.6);
              audio.play('levelup');
            }
            this.styleSeen.set(t.style, t.tier);
          }
          this.refreshHud(true);
          break;
        }
        case 'guard':
          this.note('Stone Wall! Sent back to the forest.', '', 1.4);
          break;
      }
    }
  }

  /** an optional, small shake (off by default; Settings → Comfort) */
  private shake(): void {
    const c = this.canvas;
    const start = performance.now();
    const base = c.style.transform;
    const tick = (): void => {
      const k = (performance.now() - start) / 300;
      if (k >= 1) {
        c.style.transform = base;
        return;
      }
      c.style.transform = `translate(${Math.round(Math.sin(k * 40) * 3 * (1 - k))}px, 0)`;
      requestAnimationFrame(tick);
    };
    tick();
  }

  // ------------------------------------------------------------------------------------------------ the end

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.tutorial?.hide();
    this.closeSheet?.();
    this.app.layers.closeAll();
    if (this.flash) {
      this.onFlashEnd?.(null);
      return;
    }
    const p = this.app.profile;
    p.run = null;
    const sum = finishRun(p, this.run.s);
    this.app.saveNow();
    void this.app.sync?.syncNow();
    const level = LEVEL_BY_ID[sum.level]!;
    const after = (): void => this.showSummary(sum);
    if (sum.firstClear && sum.star === 0 && level.sceneAfter) {
      playScene(this.app.root, p, level.sceneAfter, () => {
        const fin = sum.unlocks.find((u) => u.kind === 'scene' && u.id.endsWith('-finale'));
        if (fin) playScene(this.app.root, p, fin.id, after);
        else after();
      });
    } else setTimeout(after, this.run.s.cleared ? 400 : 900);
  }

  private showSummary(sum: RunSummary): void {
    const p = this.app.profile;
    const level = LEVEL_BY_ID[sum.level]!;
    const best = sum.moments[0];
    const earned = h(
      'div',
      { class: 'earned' },
      tip(h('span', { class: 'chip' }, icon('acorn'), `+${fmt(sum.acorns)}`), 'acorns'),
      sum.pebbles ? tip(h('span', { class: 'chip' }, icon('pebble'), `+${fmt(sum.pebbles)}`), 'pebbles') : null,
      sum.decor.length ? h('span', { class: 'chip' }, icon('home'), `+${sum.decor.length} decoration${sum.decor.length > 1 ? 's' : ''}`) : null,
    );
    const lines: (HTMLElement | null)[] = [];
    for (const m of sum.moments.slice(1, 6)) lines.push(h('li', null, m.text));
    for (const ms of sum.milestones) lines.push(h('li', null, `Wave ${ms.wave} milestone: +${fmt(ms.acorns)} acorns, +${ms.pebbles} pebbles${ms.decor ? ', and a decoration' : ''}`));
    for (const u of sum.unlocks) {
      if (u.kind === 'species') lines.push(h('li', null, `New critters can join your team: ${SPECIES_BY_ID[u.id]!.plural}!`));
      if (u.kind === 'level') lines.push(h('li', null, `A new place to visit: ${LEVEL_BY_ID[u.id]!.name}.`));
      if (u.kind === 'feature' && u.id === 'autoCall') lines.push(h('li', null, 'Auto-call is ready (switch it on in the run\'s Easy Chair settings).'));
      if (u.kind === 'treats') lines.push(h('li', null, 'New picnic treats join the basket.'));
    }
    const top = sum.topType as ScareType | undefined;
    const found = sum.charms.length ? foundCharms(this.app, sum.charms) : null;
    // how the scaring was done: each scare type's share of the run
    const share = sum.scareShare.length
      ? h(
          'div',
          { class: 'card scare-share', style: 'margin:6px 0' },
          h('h3', { style: 'margin:0 0 6px' }, 'How the scaring was done'),
          sum.scareShare.map(([t, f]) =>
            h(
              'div',
              { class: 'share-row' },
              tip(typeIcon(t as ScareType, true), t as TipKey),
              h('span', { class: 'share-name' }, TYPE_NAME[t as ScareType] ?? t),
              h('span', { class: 'share-bar' }, h('i', { style: `width:${Math.max(2, Math.round(f * 100))}%` })),
              h('b', { class: 'share-pct' }, `${f >= 0.095 ? Math.round(f * 100) : (Math.round(f * 1000) / 10).toFixed(1)}%`),
            ),
          ),
        )
      : null;
    // charms are further down: say so up top, and the button below takes you to them until you've seen them
    let charmsSeen = !found;
    const jump = (): void => found?.el.scrollIntoView({ behavior: this.app.profile.settings.reducedMotion ? 'auto' : 'smooth', block: 'start' });
    const charmBanner = found
      ? btn(`${sum.charms.length} collar charm${sum.charms.length > 1 ? 's' : ''} found! Keep or sell ${sum.charms.length > 1 ? 'them' : 'it'} below ↓`, jump, 'mint wide', { style: 'margin:6px 0' })
      : null;
    const actions = h('div', { class: 'row', style: 'margin-top:10px;position:sticky;bottom:-16px;background:var(--panel2);padding:8px 0' });
    const settle = (): void => {
      found?.settle();
      this.app.saveNow();
    };
    const content = h(
      'div',
      { class: 'summary' },
      h('p', { class: 'muted', style: 'text-align:center;margin:0' }, sum.cleared ? `${level.name} cleared` : this.run.s.bigOneWon ? `${BIG_ONE_BY_ID[level.bigOne]?.name ?? 'The Big One'} made it to the village. So close! It'll be waiting at wave 100 next time.` : this.run.s.snacks > 0 ? 'You headed home for a rest.' : 'The big ones had a feast and wandered off for a nap.'),
      h('div', { class: 'moment' }, best?.text ?? `Wave ${sum.wave}`),
      h('div', { class: 'plus' }, sum.plus > 0 && sum.oldBest > 0 ? `Wave ${sum.wave}: +${sum.plus} vs your best!` : sum.oldBest > 0 ? `Wave ${sum.wave} (your best is ${Math.max(sum.oldBest, sum.wave)})` : `Wave ${sum.wave}`),
      earned,
      charmBanner,
      lines.length ? h('ul', { style: 'margin:4px 0 8px;padding-left:20px;line-height:1.5' }, lines) : null,
      h(
        'div',
        { class: 'card', style: 'margin:6px 0' },
        sum.eaten.length ? h('p', null, `Snacks eaten: ${sum.eaten.map(([k, n]) => `${PREDATOR_BY_ID[k]!.plural} ${n}`).join(', ')}.`) : h('p', null, 'Nobody got a single snack. Wonderful.'),
        sum.lever ? h('p', { class: 'muted' }, sum.lever) : null,
        sum.next ? h('p', { class: 'muted' }, `Next upgrade: ${sum.next}.`) : null,
      ),
      share,
      found?.el ?? null,
      actions,
    );
    const drawActions = (): void => {
      if (!charmsSeen) {
        actions.replaceChildren(btn('See your charms first ↓', jump, 'primary big grow'));
        return;
      }
      actions.replaceChildren(
        btn('Village', () => {
          settle();
          close();
          nav.village();
        }, 'primary big grow'),
        btn('Again', () => {
          settle();
          close();
          nav.startRun(sum.level, sum.star);
        }, 'big grow'),
      );
    };
    drawActions();
    if (found && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          charmsSeen = true;
          io.disconnect();
          drawActions();
        }
      }, { threshold: 0.15 });
      io.observe(found.el);
    } else if (found) {
      charmsSeen = true;
      drawActions();
    }
    audio.play(sum.cleared ? 'cleared' : 'treat');
    const close = this.app.layers.modal(content, { dismiss: false });
    void p;
  }

  // ------------------------------------------------------------------------------------------------ keys

  key(e: KeyboardEvent): boolean {
    if (this.app.layers.open() && e.key !== 'Escape') return false;
    switch (e.key) {
      case ' ':
        this.togglePause();
        return true;
      case 'c':
      case 'C':
        this.call();
        return true;
      case 'i':
      case 'I':
        this.openInvite();
        return true;
      case 'b':
      case 'B':
        this.openBoosts();
        return true;
      case 'f':
      case 'F':
        this.openBigFriend();
        return true;
      case 'u':
      case 'U':
        this.undo();
        return true;
      case 'w':
      case 'W':
        this.go();
        return true;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
        this.setSpeed(Number(e.key) - 1);
        return true;
      case 'Escape':
        if (this.mode !== 'idle') {
          this.cancelMode();
          return true;
        }
        if (this.app.layers.closeTop()) return true;
        this.menu();
        return true;
      case 'Tab': {
        const spots = this.run.s.stacks.filter(Boolean).map((s) => s!.spot);
        if (!spots.length) return false;
        const i = this.selected === null ? -1 : spots.indexOf(this.selected);
        this.select(spots[(i + (e.shiftKey ? -1 : 1) + spots.length) % spots.length]!);
        return true;
      }
    }
    return false;
  }

  leave(): void {
    this.canvas.remove();
    this.closeSheet?.();
    this.tutorial?.hide();
    this.placeNotes(false, 0);
  }

  /** on a wide screen, pop-up notes go in the space beside the field instead of over it */
  private placeNotes(wide: boolean, vw: number): void {
    const t = this.app.layers.toasts.style;
    const left = this.r.offX;
    const right = vw - (this.r.offX + this.r.cssW);
    // the left first: the playstyle tags live at the top right
    const side = !wide ? null : left >= 260 ? 'left' : right >= 260 ? 'right' : null;
    if (!side) {
      t.left = t.right = t.width = t.alignItems = '';
      return;
    }
    const room = (side === 'left' ? left : right) - 32;
    t.width = `${Math.min(320, room)}px`;
    t.left = side === 'left' ? '16px' : 'auto';
    t.right = side === 'right' ? '16px' : 'auto';
    t.alignItems = side === 'left' ? 'flex-start' : 'flex-end';
  }

  /** a newer save from another device replaced this one: this run must never write itself back */
  discard(): void {
    this.ended = true;
    this.tutorial?.hide();
  }

  /** a pop-up note during the run: only when the player has them switched on (Settings → Play) */
  note(text: string, cls = '', life = 2.4): void {
    if (this.flash || !this.app.profile.settings.runNotes) return;
    this.app.layers.toast(text, cls, life);
  }

  // ---- for the tutorial
  get callButton(): HTMLButtonElement {
    return this.bottom.call;
  }

  get pantryEl(): HTMLElement {
    return this.pantryChip;
  }

  get berriesEl(): HTMLElement {
    return this.berriesChip;
  }

  /** open a stack's sheet */
  inspect(spot: number): void {
    this.select(spot);
  }

  setPaused(v: boolean): void {
    if (this.paused === v) return;
    this.paused = v;
    this.refreshHud(true);
  }

  /** in the middle of moving or inviting a critter */
  busy(): boolean {
    return this.mode !== 'idle';
  }
}

function safe(side: 'top' | 'bottom'): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue(side === 'top' ? '--safe-t' : '--safe-b');
  return parseFloat(v) || 0;
}

// re-export the Run type for the flash mode
export { Run };
void REGION_BY_ID;

/** a stack stat as a tag that explains itself */
function statTag(key: TipKey, text: string, cls = ''): HTMLElement {
  return tip(h('span', { class: `tag ${cls}` }, text), key);
}

/** a desktop or landscape tablet: wide enough for the desktop layout (phones keep theirs) */
export function wideScreen(): boolean {
  return window.innerWidth >= 900 && window.innerWidth > window.innerHeight;
}

/** replace an element's contents only when its key changes (so a button isn't rebuilt under a finger mid-tap) */
function redrawIf(el: HTMLElement, key: string, build: () => Node[]): void {
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  el.replaceChildren(...build());
}
