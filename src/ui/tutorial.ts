// The tutorials. In a run: one short card per wave over the first ten waves (calling, dragging and dropping,
// stacking, the five types, mixed stacks, then what each stat means, a few at a time), each pausing the game while
// it's up. In the village: a tour you take by tapping each building and button in turn. Both remember where you
// got to (profile.seen.tips), can be skipped any time, and can be replayed from Settings → Play.
import { B } from '../data/balance';
import { GLOSSARY, type TipKey } from '../data/glossary';
import { SPECIES_BY_ID } from '../data/species';
import { SCARE_TYPES } from '../data/types';
import type { Profile } from '../core/profile';
import { topOf } from '../core/stats';
import { isBuilt, LOTS } from '../render/village';
import { Coach, type CoachCard } from './coach';
import { h, TYPE_NAME, typeIcon } from './dom';
import type { RunScreen } from './runscreen';
import type { VillageScreen } from './village';

// ------------------------------------------------------------------------------------------------ progress

const has = (p: Profile, k: string): boolean => p.seen.tips.includes(k);
const mark = (p: Profile, k: string): void => {
  if (!has(p, k)) p.seen.tips.push(k);
};

/** a new player gets the field tutorial in their first run; anyone can ask for it again */
export function wantsRunTutorial(p: Profile): boolean {
  return !has(p, 'run:done') && (p.totals.runs === 0 || has(p, 'run:replay'));
}

/** play the field tutorial again (from the next wave of the current run, or the next run) */
export function replayRunTutorial(p: Profile): void {
  p.seen.tips = p.seen.tips.filter((t) => !t.startsWith('run:'));
  p.seen.tips.push('run:replay');
}

export function replayTownTour(p: Profile): void {
  p.seen.tips = p.seen.tips.filter((t) => !t.startsWith('town:'));
  mark(p, 'town:offered');
}

/** a stat's name and meaning as a little paragraph */
function explain(key: TipKey): HTMLElement {
  const g = GLOSSARY[key];
  return h('p', null, h('b', null, `${g.name}: `), g.text);
}

// ------------------------------------------------------------------------------------------------ in a run

interface RunStep {
  id: string;
  /** shows once this many waves of the tutorial have started */
  wave: number;
  ready?: () => boolean;
  /** finishes by itself when the player does this */
  waitFor?: 'call' | 'move' | 'inspect' | 'together';
  card: () => Omit<CoachCard, 'step' | 'onSkip' | 'onNext'>;
}

export class RunTutorial {
  private coach = new Coach();
  private steps: RunStep[];
  private current: RunStep | null = null;
  private pausedByUs = false;
  /** stacks were already together when the neighbours card opened (then it waits for Got it) */
  private wasTogether = false;
  private base: number;
  active: boolean;

  constructor(private screen: RunScreen) {
    const p = screen.app.profile;
    this.active = wantsRunTutorial(p);
    this.base = Math.max(0, screen.run.s.setup.startWave - 1);
    this.steps = this.build();
  }

  /** started again from Settings in the middle of a run: count waves from here */
  restart(): void {
    this.coach.hide();
    this.current = null;
    this.active = true;
    this.base = Math.max(0, this.screen.run.s.wave);
  }

  private get p(): Profile {
    return this.screen.app.profile;
  }

  private stacks(): { spot: number; n: number }[] {
    return this.screen.run.s.stacks.filter((s) => !!s).map((s) => ({ spot: s!.spot, n: s!.members.length }));
  }

  /** empty spots right next to a stack: where a new critter would make neighbours */
  emptyNextDoor(): Set<number> {
    const run = this.screen.run;
    const out = new Set<number>();
    for (const st of run.s.stacks) {
      if (!st) continue;
      for (const n of run.map.spots[st.spot]!.neighbours) if (!run.s.stacks[n]) out.add(n);
    }
    return out;
  }

  /** two stacks are neighbours somewhere on the board */
  private anyTogether(): boolean {
    const run = this.screen.run;
    return run.s.stacks.some((st) => st && run.map.spots[st.spot]!.neighbours.some((n) => !!run.s.stacks[n]));
  }

  /** spots to glow while a card is about them */
  get hintSpots(): Set<number> | null {
    return this.current?.id === 'neighbours' ? this.emptyNextDoor() : null;
  }

  private tallest(): number | null {
    const st = this.stacks().sort((a, b) => b.n - a.n)[0];
    return st ? st.spot : null;
  }

  private spotXY(spot: number, lift = 0.3): { x: number; y: number } {
    const sp = this.screen.run.map.spots[spot]!;
    return this.screen.r.toClient(sp.x + 0.5, sp.y + lift);
  }

  private sheetTag(key: TipKey): Element | null {
    return document.querySelector(`.stack-sheet [data-tip="${key}"]`);
  }

  private showMe(): { label: string; onClick: () => void } | undefined {
    return { label: 'Show me', onClick: () => {
      const t = this.tallest();
      if (t !== null) this.screen.inspect(t);
    } };
  }

  private build(): RunStep[] {
    const s = this.screen;
    const statStep = (id: string, wave: number, title: string, keys: TipKey[], extra: (HTMLElement | string)[] = []): RunStep => ({
      id,
      wave,
      ready: () => this.stacks().length > 0,
      card: () => ({
        title,
        body: [...keys.map(explain), ...extra, document.querySelector('.stack-sheet') ? null : h('p', { class: 'muted' }, 'Tap a stack (or Show me) to see these on a real stack.')],
        ring: () => keys.map((k) => this.sheetTag(k)),
        next: 'Got it',
        alt: document.querySelector('.stack-sheet') ? undefined : this.showMe(),
      }),
    });
    return [
      {
        id: 'call',
        wave: 0,
        waitFor: 'call',
        card: () => ({
          title: 'Bring a critter',
          body: ['Tap Call to bring a critter from your team. Each call costs a few berries, and every predator you scare off earns more.', h('p', { class: 'muted' }, 'The game is paused while a tip is open. Take your time.')],
          ring: () => s.callButton,
          paw: () => {
            const r = s.callButton.getBoundingClientRect();
            return { x0: r.left + r.width / 2, y0: r.top + r.height / 2 };
          },
          next: 'Got it',
        }),
      },
      {
        id: 'drag',
        wave: 2,
        waitFor: 'move',
        ready: () => this.stacks().length >= 2 || (this.waves() >= 4 && this.stacks().length >= 1),
        card: () => ({
          title: 'Drag and drop',
          body: [
            'Press on a critter, slide it onto another critter, and let go: now they stand on each other\'s shoulders as one stack.',
            'Or tap a critter, then tap where it should go. Moving onto another critter is free; moving to an empty spot costs a few berries.',
          ],
          paw: () => {
            const st = this.stacks();
            if (!st.length) return null;
            const a = this.spotXY(st[0]!.spot, 0.1);
            const toSpot = st[1]?.spot ?? this.screen.run.emptySpots()[0];
            if (toSpot === undefined) return null;
            const b = this.spotXY(toSpot, 0.1);
            return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
          },
          next: 'Got it',
        }),
      },
      {
        id: 'stacking',
        wave: 3,
        card: () => ({
          title: 'What stacking does',
          body: [
            explain('stacking'),
            h('p', null, `A spot holds ${B.heightCap} critters at first; the Stepladder in the Workshop lets stacks grow taller.`),
            h('p', null, h('b', null, 'Merging: '), 'drop a critter on top of an identical one (same kind, same level) and they become one critter a level higher, much scarier, which frees up room too.'),
          ],
          next: 'Got it',
        }),
      },
      {
        id: 'types',
        wave: 4,
        card: () => ({
          title: 'Five ways to scare',
          body: [
            'Every kind of critter has its own way of scaring, shown by its icon and colour:',
            h('div', { class: 'coach-types' }, SCARE_TYPES.flatMap((t) => [typeIcon(t, true), h('span', null, h('b', null, `${TYPE_NAME[t]}: `), GLOSSARY[t as TipKey].text)])),
          ],
          next: 'Got it',
        }),
      },
      {
        id: 'mixed',
        wave: 5,
        card: () => {
          const st = this.screen.run.s.stacks.find((x) => x && x.members.length >= 2);
          const example = st ? `Right now your ${SPECIES_BY_ID[topOf(st.members).sp]!.name.toLowerCase()} is on top of a stack, so that stack is ${TYPE_NAME[SPECIES_BY_ID[topOf(st.members).sp]!.top.type]}.` : null;
          return {
            title: 'Mixed stacks',
            body: [explain('stackType'), explain('top'), explain('middle'), explain('base'), example],
            next: 'Got it',
            alt: st ? { label: 'Show me', onClick: () => this.screen.inspect(st.spot) } : undefined,
          };
        },
      },
      {
        id: 'stampede',
        wave: 3,
        // right after the first stampede (or a little later anyway)
        ready: () => this.screen.run.s.rec.bestChain >= 2 || this.waves() >= 9,
        card: () => ({
          title: this.screen.run.s.rec.bestChain >= 2 ? 'That was a stampede!' : 'Stampedes',
          body: [
            explain('stampede'),
            h('p', null, 'Cuddle Stampede critters (quokka, puppy, lamb, duckling) and charms that make bumps harder turn puffs into long chains.'),
          ],
          next: 'Got it',
        }),
      },
      {
        id: 'neighbours',
        wave: 6,
        waitFor: 'together',
        // best with a free spot beside a stack to point at; shown a little later anyway if there isn't one
        ready: () => this.stacks().length > 0 && (this.emptyNextDoor().size > 0 || this.waves() >= 8),
        card: () => ({
          title: 'Stacks work better together',
          body: [
            'Stacks close to each other (two squares apart or less) cheer each other on: each neighbour makes a stack scarier and braver. A stack with no neighbours says "On its own".',
            h('p', null, h('b', null, 'To put stacks together: '), this.screen.run.s.invites > 0 ? 'tap one of the glowing spots near a stack and invite a critter there. Or drag a critter onto it.' : 'drag a critter onto one of the glowing spots near a stack. (Invites, which refill every few waves, let you pick a spot for free.)'),
          ],
          paw: () => {
            const spot = [...this.emptyNextDoor()][0];
            if (spot === undefined) return null;
            const b = this.spotXY(spot, 0.4);
            if (this.screen.run.s.invites > 0) return { x0: b.x, y0: b.y };
            const from = this.stacks().find((st) => !this.screen.run.map.spots[st.spot]!.neighbours.includes(spot)) ?? this.stacks()[0];
            if (!from) return null;
            const a = this.spotXY(from.spot, 0.1);
            return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
          },
          next: 'Got it',
        }),
      },
      {
        id: 'inspect',
        wave: 7,
        waitFor: 'inspect',
        ready: () => this.stacks().length > 0,
        card: () => ({
          title: "A stack's stats",
          body: ['Tap any stack to see its stats and who\'s in it. You can reorder it there for free, or pick a critter up.'],
          paw: () => {
            const t = this.tallest();
            if (t === null) return null;
            const xy = this.spotXY(t, 0.1);
            return { x0: xy.x, y0: xy.y };
          },
          next: 'Got it',
          alt: this.showMe(),
        }),
      },
      statStep('scare', 7, 'Scare and Acts', ['scare', 'acts']),
      statStep('reach', 8, 'Reach and Aim', ['reach', 'aim']),
      statStep('shadow', 9, 'Shadow and Courage', ['shadow', 'courage']),
      {
        id: 'pantry',
        wave: 10,
        card: () => ({
          title: 'Snacks and berries',
          body: [
            explain('pantry'),
            explain('berries'),
            h('p', null, h('b', null, 'Any number, any time: '), 'hold it on a phone, or hover it with a mouse, to see what it means.'),
            h('p', { class: 'muted' }, 'That\'s the tutorial. Replay it any time from Settings → Play.'),
          ],
          ring: () => [this.screen.pantryEl, this.screen.berriesEl],
          next: 'All done',
        }),
      },
    ];
  }

  /** waves of the tutorial so far */
  private waves(): number {
    return Math.max(0, this.screen.run.s.wave - this.base);
  }

  private blocked(): boolean {
    const s = this.screen;
    if (s.run.s.offer || s.run.s.over) return true;
    if (document.querySelector('.modal, .treat-modal')) return true;
    if (document.querySelector('.sheet:not(.stack-sheet)')) return true;
    return s.busy();
  }

  update(): void {
    if (!this.active) return;
    if (this.current) {
      // a card waiting for neighbours finishes as soon as two stacks touch
      if (this.current.waitFor === 'together' && !this.wasTogether && this.anyTogether()) this.complete(this.current);
      return;
    }
    if (this.blocked()) return;
    const left = this.steps.filter((st) => !has(this.p, `run:${st.id}`));
    if (!left.length) {
      this.finish();
      return;
    }
    // the first card whose wave has come and that makes sense right now (a card waiting for something to happen,
    // like a first stampede, doesn't hold up the ones after it)
    const next = left.find((st) => this.waves() >= st.wave && (!st.ready || st.ready()));
    if (next) this.open(next);
  }

  private open(step: RunStep): void {
    this.current = step;
    this.wasTogether = this.anyTogether();
    const n = this.steps.indexOf(step) + 1;
    const c = step.card();
    this.coach.show({
      ...c,
      step: `Tip ${n} of ${this.steps.length}`,
      onNext: () => this.complete(step),
      onSkip: () => this.skip(),
    });
    if (!this.screen.paused) {
      this.screen.setPaused(true);
      this.pausedByUs = true;
    }
  }

  /** the player pressed Pause or Play themselves while a card was up */
  playerPaused(): void {
    this.pausedByUs = false;
  }

  /** the player did something a card was waiting for */
  did(what: 'call' | 'move' | 'inspect'): void {
    if (!this.active) return;
    const cur = this.current;
    if (cur?.waitFor === what) {
      this.complete(cur);
      return;
    }
    // stat cards that asked to see a stack: refresh them so the ring finds the open sheet
    if (what === 'inspect' && cur && !cur.waitFor) {
      const n = this.steps.indexOf(cur) + 1;
      this.coach.show({ ...cur.card(), step: `Tip ${n} of ${this.steps.length}`, onNext: () => this.complete(cur), onSkip: () => this.skip() });
    }
  }

  private complete(step: RunStep): void {
    mark(this.p, `run:${step.id}`);
    this.coach.hide();
    this.current = null;
    if (this.pausedByUs) {
      this.pausedByUs = false;
      this.screen.setPaused(false);
    }
    this.screen.app.saveNow();
  }

  private finish(): void {
    mark(this.p, 'run:done');
    this.p.seen.tips = this.p.seen.tips.filter((t) => t !== 'run:replay');
    this.active = false;
    this.screen.app.saveNow();
  }

  private skip(): void {
    for (const st of this.steps) mark(this.p, `run:${st.id}`);
    this.complete(this.current ?? this.steps[0]!);
    this.finish();
    this.screen.note('Tutorial skipped. You can replay it from Settings → Play.', '', 3);
  }

  hide(): void {
    this.coach.hide();
    this.current = null;
  }
}

// ------------------------------------------------------------------------------------------------ in the village

type TownKind = 'workshop' | 'school' | 'nursery' | 'lookout' | 'pantry' | 'garden' | 'chest' | 'style' | 'journal' | 'places';

interface TownStep {
  id: string;
  title: string;
  /** shown before: what to tap (omit for a card that just explains) */
  ask?: string;
  open?: TownKind;
  /** what it is, once it's open (or straight away for explain-only cards) */
  text: (HTMLElement | string)[];
  ring?: () => Element | null | (Element | null)[];
  /** a building to point at (the step waits until it's built) */
  lot?: string;
  /** for other steps: finished runs needed first, so each visit brings only a little that's new */
  minRuns?: number;
}

export class TownTour {
  private coach = new Coach();
  private steps: TownStep[];
  private i = 0;
  private phase: 'ask' | 'explain' = 'ask';
  active = false;

  constructor(private screen: VillageScreen) {
    this.steps = this.build();
  }

  private get p(): Profile {
    return this.screen.app.profile;
  }

  private byLabel(label: string): () => Element | null {
    return () => [...document.querySelectorAll('.bld-label')].find((e) => e.textContent?.startsWith(label)) ?? null;
  }

  private byAria(label: string): () => Element | null {
    return () => document.querySelector(`.village-ui [aria-label="${label}"]`);
  }

  private build(): TownStep[] {
    const bld = (id: TownKind, label: string, text: string[]): TownStep => {
      const lot = LOTS.find((l) => l.label === label);
      return { id, title: `New: the ${label}`, ask: `A new building went up: the ${label}! Tap it to look inside.`, open: id, text, ring: this.byLabel(label), lot: lot?.kind };
    };
    return [
      {
        id: 'welcome',
        title: 'Welcome to the village',
        text: ['This is home between runs: where your critters live, and where everything you earn turns into something lasting. A new building goes up after each run, and you\'ll get a little look at each one as it arrives.'],
      },
      {
        id: 'money',
        title: 'Acorns and pebbles',
        text: [explain('acorns'), explain('pebbles')],
        ring: () => [...document.querySelectorAll('.village-top .chip')],
      },
      bld('workshop', 'Workshop', ['Upgrades that last forever, paid for with acorns. Not sure what to buy? "Buy the cheapest" is always a fine choice.']),
      {
        id: 'places',
        minRuns: 1,
        title: 'Places and team',
        ask: 'Tap Places & team.',
        open: 'places',
        text: ['Choose where to defend next, harder star tiers of places you\'ve cleared, and which critters come along.'],
        ring: () => [...document.querySelectorAll('.village-bottom button')].find((b) => b.textContent?.includes('Places')) ?? null,
      },
      {
        id: 'play',
        title: 'Off to defend!',
        text: [
          'This button starts a run where you left off (or carries on a run you paused). Everything saves by itself on this device.',
          h('p', null, h('b', null, 'Any number, any time: '), 'hold it on a phone, or hover it with a mouse, to see what it means.'),
          h('p', { class: 'muted' }, 'Replay this tour any time from Settings → Play.'),
        ],
        ring: () => [...document.querySelectorAll('.village-bottom button')].find((b) => b.textContent?.includes('defend') || b.textContent?.includes('Continue')) ?? null,
      },
      bld('school', 'Schoolhouse', ['Research. It keeps going while the game is closed (a few hours at most), and finished lessons wait for you. Line a few up before you go.']),
      {
        id: 'journal',
        minRuns: 2,
        title: 'Field Journal',
        ask: 'Tap the book, at the top.',
        open: 'journal',
        text: ['Everything you\'ve learned: critters, predators, Big Ones, hidden combos (no hints, just discoveries) and the story so far.'],
        ring: this.byAria('Field Journal'),
      },
      bld('chest', 'Charm Chest', ['Runs find collar charms with perks. Your team wears four at once, and each one works for all your critters. Everything else waits in the chest: search it for things like "defense" or "quokka faster", and sell what you don\'t need.']),
      {
        id: 'style',
        minRuns: 3,
        title: 'Town style and decorations',
        ask: 'Tap Style, at the top.',
        open: 'style',
        text: ['Change the ground, paths, roofs and more with pebbles. The little house button at the top places decorations around the village.'],
        ring: this.byAria('Town style'),
      },
      bld('nursery', 'Nursery', ['Named critters who visit after runs move in here. Each kind of critter can have a named leader with a little quirk of its own: choose who leads here.']),
      bld('pantry', 'Pantry', ['Picnic Plates, a calm card game: pick up to five snack cards and serve them for combos, and bring critters along as picnic pals who change the scoring. Every finished run earns a ticket; good baskets pay acorns and can hold a collar charm.']),
      bld('garden', 'Garden', ['Each plot grows a step every time you finish a run. Pick what\'s ready for decorations. Nothing here ever wilts.']),
      bld('lookout', 'Lookout Tree', ['Your records, stats and past runs, and your friends if you sign in.']),
    ];
  }

  /** a step is ready when its building is up, or once enough runs are done */
  private available(st: TownStep): boolean {
    return st.lot ? isBuilt(this.p, st.lot) : this.p.totals.runs >= (st.minRuns ?? 0);
  }

  private pending(): number[] {
    return this.steps.map((s, i) => (!has(this.p, `town:${s.id}`) && this.available(s) ? i : -1)).filter((i) => i >= 0);
  }

  /** introduce whatever is new in the village (the first visit: a short welcome; later: each new building) */
  maybeStart(): void {
    const p = this.p;
    if (!this.pending().length) return;
    if (p.totals.runs > 1 && !has(p, 'town:offered') && !p.seen.tips.some((t) => t.startsWith('town:'))) {
      // someone who has played before: ask first
      mark(p, 'town:offered');
      this.coach.show({
        title: 'New: tutorials',
        body: ['A short tour of the village, and tips over the first ten waves of your next run (how to drag and drop, what stacking does, and what every stat means). Would you like them?'],
        next: 'Yes, please',
        onNext: () => {
          replayRunTutorial(p);
          this.start();
        },
        onSkip: () => {
          mark(p, 'town:done');
          mark(p, 'run:done');
          this.coach.hide();
          this.screen.app.saveNow();
          this.screen.app.layers.toast('No problem. Both are in Settings → Play whenever you like.', '', 3);
        },
        skipLabel: 'No, thanks',
      });
      return;
    }
    this.start();
  }

  private queue: number[] = [];

  start(): void {
    this.queue = this.pending();
    if (!this.queue.length) return;
    this.active = true;
    this.i = this.queue.shift()!;
    this.phase = 'ask';
    this.render();
  }

  private render(): void {
    const st = this.steps[this.i];
    if (!st) {
      this.finish();
      return;
    }
    const step = this.queue.length ? `${this.queue.length} more after this` : '';
    if (st.open && this.phase === 'ask') {
      this.coach.show({
        step,
        title: st.title,
        body: [st.ask!],
        ring: st.ring,
        paw: () => {
          if (st.lot) {
            const l = LOTS.find((x) => x.kind === st.lot)!;
            const c = this.screen.r.toClient(l.x + 1, l.y + 1);
            return { x0: c.x, y0: c.y };
          }
          const el = [st.ring?.()].flat()[0];
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x0: r.left + r.width / 2, y0: r.top + r.height / 2 };
        },
        onSkip: () => this.skip(),
        skipLabel: 'Skip the tour',
      });
      return;
    }
    this.coach.show({
      step,
      title: st.title,
      body: st.text,
      ring: st.open ? undefined : st.ring,
      next: this.queue.length ? 'Next' : 'All done',
      onNext: () => this.next(),
      onSkip: () => this.skip(),
      skipLabel: 'Skip the tour',
    });
  }

  /** a building or button was opened */
  opened(kind: string): void {
    if (!this.active) return;
    const st = this.steps[this.i];
    if (st?.open === kind && this.phase === 'ask') {
      this.phase = 'explain';
      this.render();
    }
  }

  private next(): void {
    const st = this.steps[this.i];
    if (st) mark(this.p, `town:${st.id}`);
    this.screen.app.layers.closeAll();
    this.screen.app.saveNow();
    if (!this.queue.length) {
      this.finish();
      return;
    }
    this.i = this.queue.shift()!;
    this.phase = 'ask';
    this.render();
  }

  private finish(): void {
    this.coach.hide();
    this.active = false;
    if (this.steps.every((s) => has(this.p, `town:${s.id}`))) mark(this.p, 'town:done');
    this.screen.app.saveNow();
  }

  private skip(): void {
    this.screen.app.layers.closeAll();
    for (const st of this.steps) mark(this.p, `town:${st.id}`);
    this.finish();
    this.screen.app.layers.toast('Tour skipped. You can replay it from Settings → Play.', '', 3);
  }

  hide(): void {
    this.coach.hide();
    this.active = false;
  }
}

