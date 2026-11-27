// Shared bits for screens: portraits as DOM canvases, names, and small formatting helpers.
import { BIG_ONE_BY_ID } from '../data/bigones';
import { PREDATOR_BY_ID } from '../data/predators';
import { SPECIES_BY_ID } from '../data/species';
import type { ScareType } from '../data/types';
import { critterPortrait } from '../render/sprites/critters';
import { bigOnePortrait, predatorPortrait } from '../render/sprites/predators';
import { h, typeIcon } from './dom';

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
