// Shared bits for screens: portraits as DOM canvases, names, and small formatting helpers.
import { BIG_ONE_BY_ID } from '../data/bigones';
import { PREDATOR_BY_ID } from '../data/predators';
import { SPECIES_BY_ID } from '../data/species';
import type { ScareType } from '../data/types';
import { critterPortrait } from '../render/sprites/critters';
import { bigOnePortrait, predatorPortrait } from '../render/sprites/predators';
import type { StyleDef } from '../data/styles';
import { h, TYPE_NAME, typeIcon } from './dom';

/** a playstyle's four critters with their scare types, ticking the ones in `have` ("Raccoon (Pesky) ✓, Otter (Pesky)...") */
export function styleCritters(st: StyleDef, have?: Set<string>): string {
  return st.species
    .map((sp) => {
      const d = SPECIES_BY_ID[sp];
      return d ? `${d.name} (${TYPE_NAME[d.top.type]})${have?.has(sp) ? ' ✓' : ''}` : sp;
    })
    .join(', ');
}

/** a fresh canvas element showing a cached sprite (DOM nodes can't be shared) */
export function pic(src: HTMLCanvasElement, cls = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.className = `pic ${cls}`;
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}

export function critterPic(sp: string, cls = '', coloring?: string): HTMLCanvasElement {
  return pic(critterPortrait(sp, 3, coloring), cls);
}

export function facePic(face: string | undefined, cls = ''): HTMLCanvasElement | null {
  if (!face) return null;
  if (SPECIES_BY_ID[face]) return critterPic(face, cls);
  if (BIG_ONE_BY_ID[face]) return pic(bigOnePortrait(face, 1, 'sheepish'), cls);
  if (PREDATOR_BY_ID[face]) return pic(predatorPortrait(face, 1), cls);
  return null;
}

export function typeTag(t: ScareType, extra?: string): HTMLElement {
  const names: Record<ScareType, string> = { loud: 'Loud', spooky: 'Spooky', pesky: 'Pesky', startle: 'Startle', aww: 'Aww' };
  return h('span', { class: 'tag' }, typeIcon(t), names[t], extra ? ` ${extra}` : '');
}

export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}
