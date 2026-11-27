// Short, skippable story scenes: one line at a time, tap to go on, Skip any time.
import { SCENE_BY_ID } from '../data/story';
import type { Profile } from '../core/profile';
import { audio } from '../audio/audio';
import { btn, h } from './dom';
import { facePic } from './common';

export function playScene(root: HTMLElement, profile: Profile, id: string, done: () => void): void {
  const scene = SCENE_BY_ID[id];
  if (!scene) {
    done();
    return;
  }
  if (!profile.journal.scenes.includes(id)) profile.journal.scenes.push(id);
  let i = 0;
  const face = h('div', { style: 'width:72px;flex:none;display:flex;justify-content:center' });
  const who = h('div', { class: 'who' });
  const line = h('div', { class: 'line' });
  const el = h(
    'div',
    { class: 'story', role: 'dialog', 'aria-label': scene.title },
    h('div', { class: 'title' }, scene.title),
    h('div', { class: 'bubble' }, face, h('div', { class: 'grow' }, who, line)),
    h('div', { class: 'row', style: 'justify-content:space-between;margin-top:10px' }, btn('Skip', () => finish(), 'ghost'), btn('Next', () => next(), 'primary big')),
  );
  const show = (): void => {
    const l = scene.lines[i]!;
    face.innerHTML = '';
    const f = facePic(l.face, 'lg');
    if (f) face.appendChild(f);
    who.textContent = l.who;
    who.style.display = l.who ? '' : 'none';
    line.textContent = l.text;
    line.style.fontStyle = l.who ? '' : 'italic';
    audio.play('page');
  };
  const next = (): void => {
    i++;
    if (i >= scene.lines.length) finish();
    else show();
  };
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    el.remove();
    window.removeEventListener('keydown', onKey, true);
    done();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') finish();
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') next();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  el.querySelector('.bubble')!.addEventListener('click', next);
  window.addEventListener('keydown', onKey, true);
  root.appendChild(el);
  show();
}
