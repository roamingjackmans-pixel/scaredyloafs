// The first screen: one tap to play (it resumes a run exactly, or starts the next one), plus a "where you were" card.
import { audio } from '../audio/audio';
import type { App, Screen } from '../app';
import { LEVEL_BY_ID } from '../data/levels';
import { RESEARCH_BY_ID } from '../data/research';
import { frontier, isCleared, levelRec } from '../core/meta';
import { fmt } from '../core/num';
import { critterPortrait } from '../render/sprites/critters';
import { pic } from './common';
import { btn, h, icon } from './dom';
import { nav } from './nav';
import { canInstall, promptInstall } from './install';

export class TitleScreen implements Screen {
  el: HTMLElement;
  constructor(app: App) {
    const p = app.profile;
    const where: (HTMLElement | null)[] = [];
    const fresh = p.totals.runs === 0 && !p.run;
    if (p.run) {
      const L = LEVEL_BY_ID[p.run.setup.levelId]!;
      where.push(h('p', null, h('b', null, 'Your run is waiting: '), `${L.name}, wave ${p.run.wave}, ${fmt(p.run.berries)} berries in the basket.`));
    } else if (!fresh) {
      const last = p.history[0];
      if (last) where.push(h('p', null, h('b', null, 'Last time: '), `${LEVEL_BY_ID[last.level]?.name ?? ''}, wave ${last.wave} (best ${last.best}).`));
    }
    if (app.awayFinished.length) where.push(h('p', null, h('b', null, 'While you rested, the Schoolhouse finished: '), app.awayFinished.map((id) => RESEARCH_BY_ID[id]?.name ?? id).join(', '), '.'));
    if (p.visitors.pending.length) where.push(h('p', null, `${p.visitors.pending.length} visitor${p.visitors.pending.length > 1 ? 's are' : ' is'} waiting at the Nursery.`));
    if (!fresh && p.garden.plots.some((x) => x.stage >= 4)) where.push(h('p', null, 'Something in the garden is in bloom.'));
    const next = (): string => {
      if (p.run) return 'Continue';
      if (fresh) return 'Play';
      const f = frontier(p);
      const lv = p.lastLevel && isCleared(p, p.lastLevel) && p.lastLevel !== f ? f : p.lastLevel || f;
      const best = levelRec(p, lv).best[0] ?? 0;
      return best ? `Play ${LEVEL_BY_ID[lv]!.name}` : 'Play';
    };
    const crew = h('div', { class: 'row', style: 'justify-content:center;gap:2px' }, ['raccoon', 'quokka', 'puppy', 'bunny', 'hedgehog'].map((sp) => pic(critterPortrait(sp, 4), 'crew')));
    this.el = h(
      'div',
      { class: 'screen title-screen' },
      crew,
      h('h1', { class: 'logo' }, 'Scaredy', h('span', null, 'Loafs')),
      h('p', { class: 'muted', style: 'max-width:340px;margin:0' }, 'Tiny critters stand on each other\'s shoulders to look big and scary.'),
      where.length ? h('div', { class: 'card where' }, h('p', { style: 'margin-top:0;font-weight:900' }, fresh ? 'Welcome!' : 'Good to see you.'), where) : null,
      btn(next(), () => {
        audio.unlock();
        audio.play('squeak');
        if (p.run) nav.resumeRun();
        else if (fresh) nav.startRun('l1', 0);
        else {
          const f = frontier(p);
          const lv = p.lastLevel && isCleared(p, p.lastLevel) && p.lastLevel !== f ? f : p.lastLevel || f;
          nav.startRun(lv, p.lastLevel === lv ? p.lastStar : 0);
        }
      }, 'primary big', { style: 'min-width:240px;font-size:1.35rem;min-height:64px' }),
      fresh ? null : btn(h('span', { class: 'row' }, icon('home'), 'The village'), () => {
        audio.unlock();
        nav.village();
      }, 'big', { style: 'min-width:240px' }),
      canInstall() ? btn('Install as an app (plays offline)', () => void promptInstall(), 'ghost', { style: 'min-width:240px' }) : null,
      h('div', { class: 'version' }, typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : ''),
    );
    audio.playMusic('title');
  }
}
