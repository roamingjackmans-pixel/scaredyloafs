// The debug panel (open the game with ?debug): skip time, add currency, jump to any level or wave, reveal the journal.
import type { App } from '../app';
import { COMBOS } from '../data/combos';
import { LEVELS } from '../data/levels';
import { PREDATORS } from '../data/predators';
import { SCENES } from '../data/story';
import { SPECIES } from '../data/species';
import { buildSetup, finishRun, levelRec, tickResearch } from '../core/meta';
import { Run } from '../core/run';
import { btn, h } from './dom';
import { nav } from './nav';
import { RunScreen } from './runscreen';

export function mountDebug(app: App): void {
  const open = (): void => {
    const p = app.profile;
    let close: () => void = () => {};
    const level = h('select', { 'aria-label': 'Level' }, LEVELS.map((l) => h('option', { value: l.id }, `${l.id} ${l.name}`))) as HTMLSelectElement;
    const wave = h('input', { type: 'text', value: '50', 'aria-label': 'Wave', style: 'width:70px' }) as HTMLInputElement;
    const run = (): Run | null => (app.screen instanceof RunScreen ? app.screen.run : null);
    close = app.layers.sheet(
      h(
        'div',
        null,
        h('h2', { style: 'margin-top:0' }, 'Debug'),
        h('div', { class: 'row' }, btn('+1K acorns', () => (p.acorns += 1000)), btn('+1M acorns', () => (p.acorns += 1e6)), btn('+1T acorns', () => (p.acorns += 1e12)), btn('+100 pebbles', () => (p.pebbles += 100))),
        h('div', { class: 'row', style: 'margin-top:6px' }, btn('Skip 1 hour', () => skip(1)), btn('Skip 8 hours', () => skip(8))),
        h('div', { class: 'row', style: 'margin-top:6px' }, btn('Unlock everything', () => {
          p.dev = { unlocked: true };
          for (const s of SPECIES) p.species[s.id]!.unlocked = true;
          for (const s of SPECIES) for (const l of s.leaders) p.critters[l.id] ??= { sp: s.id, xp: 0, level: 1, adopted: true, hearts: 0 };
        }), btn('Reveal journal', () => {
          p.journal.combos = COMBOS.map((c) => c.id);
          p.journal.preds = PREDATORS.map((x) => x.id);
          for (const d of PREDATORS) p.journal.observed[d.id] = d.journal.behaviours.map((b) => b.id);
          p.journal.scenes = SCENES.map((s) => s.id);
          p.journal.critters = SPECIES.map((s) => s.id);
        })),
        h('div', { class: 'row', style: 'margin-top:6px' }, level, h('span', null, 'wave'), wave, btn('Start there', () => {
          close();
          p.run = null;
          const setup = buildSetup(p, { levelId: level.value, star: 0, seed: Date.now() >>> 0 });
          setup.startWave = Math.max(1, Number(wave.value) || 1);
          setup.startBerries = 400 * setup.startWave;
          const r = Run.create(setup);
          p.run = r.save();
          app.show(new RunScreen(app, r));
        }), btn('Mark cleared', () => {
          const rec = levelRec(p, level.value);
          rec.cleared[0] = true;
          rec.best[0] = 100;
        })),
        h('div', { class: 'row', style: 'margin-top:6px' }, btn('Run: +10K berries', () => {
          const r = run();
          if (r) r.s.berries += 10000;
        }), btn('Run: next wave now', () => run()?.go()), btn('Run: end it', () => {
          const r = run();
          if (r) r.s.over = true;
        }), btn('Run: clear level', () => {
          const r = run();
          if (r) {
            r.s.cleared = true;
            r.s.wave = 100;
            r.s.over = true;
          }
        })),
        h('div', { class: 'row', style: 'margin-top:6px' }, btn('Village', () => {
          close();
          nav.village();
        }), btn('Wipe run', () => {
          p.run = null;
        }), btn('Simulate finish (no UI)', () => {
          const r = run();
          if (r) {
            r.s.over = true;
            finishRun(p, r.s);
          }
        })),
      ),
      { modalBack: true },
    );
    const skip = (hours: number): void => {
      for (const s of p.research.slots) if (s) s.start -= hours * 3600000;
      const done = tickResearch(p);
      app.layers.toast(`Skipped ${hours}h: ${done.length} research done`);
    };
  };
  document.body.appendChild(btn('🛠', open, '', { style: 'position:fixed;left:6px;bottom:200px;z-index:200;opacity:.7', 'aria-label': 'Debug' }));
}
