// Small DOM helpers: element builder, icons (shape AND colour per scare type, so they stay colour-blind safe), sheets,
// modals, toasts. Every button fires on release (a click), so sliding off cancels.
import type { ScareType } from '../data/types';

type Child = Node | string | number | null | undefined | false | Child[];
type Attrs = Record<string, unknown> & { class?: string; style?: string; on?: Record<string, (e: Event) => void> };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs)
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'on') for (const [ev, fn] of Object.entries(v as Record<string, (e: Event) => void>)) el.addEventListener(ev, fn);
      else if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k === 'html') el.innerHTML = String(v);
      else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, String(v));
    }
  append(el, kids);
  return el;
}

export function put(el: Node, ...kids: Child[]): void {
  append(el, kids);
}

function append(el: Node, kids: Child[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
  }
}

export function btn(label: Child, onClick: () => void, cls = '', attrs: Attrs = {}): HTMLButtonElement {
  return h('button', { class: `btn ${cls}`, type: 'button', ...attrs, on: { click: () => onClick() } }, label);
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// ------------------------------------------------------------------------------------------------ icons (SVG)

const SVG = 'http://www.w3.org/2000/svg';
function svg(viewBox: string, body: string, color: string, title?: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', viewBox);
  s.setAttribute('class', 'ico');
  s.setAttribute('aria-hidden', title ? 'false' : 'true');
  if (title) s.setAttribute('role', 'img');
  s.innerHTML = (title ? `<title>${title}</title>` : '') + body.replaceAll('$c', color);
  return s;
}

export const TYPE_COLOR: Record<ScareType, string> = {
  loud: 'var(--loud)',
  spooky: 'var(--spooky)',
  pesky: 'var(--pesky)',
  startle: 'var(--startle)',
  aww: 'var(--aww)',
};

export const TYPE_NAME: Record<ScareType, string> = { loud: 'Loud', spooky: 'Spooky', pesky: 'Pesky', startle: 'Startle', aww: 'Aww' };

/** each scare type has its own SHAPE: burst, ghost, triangle, bolt, heart */
export function typeIcon(t: ScareType, withTitle = false): SVGSVGElement {
  const title = withTitle ? TYPE_NAME[t] : undefined;
  switch (t) {
    case 'loud':
      return svg('0 0 24 24', '<path fill="$c" stroke="#3a2a1a" stroke-width="1.5" d="M12 1.5l2.4 5 5.4-1.6-2 5.2 4.7 3-5.4 1.4.6 5.6-4.7-3.2L8.3 21l.6-5.6-5.4-1.4 4.7-3-2-5.2 5.4 1.6z"/>', TYPE_COLOR.loud, title);
    case 'spooky':
      return svg('0 0 24 24', '<path fill="$c" stroke="#2a2340" stroke-width="1.5" d="M12 2.5c-4.4 0-7.5 3.4-7.5 8v10.5l2.5-2 2.5 2 2.5-2 2.5 2 2.5-2 2.5 2V10.5c0-4.6-3.1-8-7.5-8z"/><circle cx="9.2" cy="10" r="1.6" fill="#2a2340"/><circle cx="14.8" cy="10" r="1.6" fill="#2a2340"/>', TYPE_COLOR.spooky, title);
    case 'pesky':
      return svg('0 0 24 24', '<path fill="$c" stroke="#203a18" stroke-width="1.5" stroke-linejoin="round" d="M12 3L21.5 20H2.5z"/><path d="M7 16.5h10" stroke="#203a18" stroke-width="1.5"/>', TYPE_COLOR.pesky, title);
    case 'startle':
      return svg('0 0 24 24', '<path fill="$c" stroke="#3a3010" stroke-width="1.5" stroke-linejoin="round" d="M13.5 1.5L4.5 13.5h6l-2 9 9.5-12.5h-6.2z"/>', TYPE_COLOR.startle, title);
    case 'aww':
      return svg('0 0 24 24', '<path fill="$c" stroke="#40182a" stroke-width="1.5" d="M12 21s-8.5-5.3-8.5-11.2C3.5 6.8 5.8 4.5 8.6 4.5c1.6 0 2.7.8 3.4 1.9.7-1.1 1.8-1.9 3.4-1.9 2.8 0 5.1 2.3 5.1 5.3C20.5 15.7 12 21 12 21z"/>', TYPE_COLOR.aww, title);
  }
}

export function icon(name: 'berry' | 'acorn' | 'pebble' | 'snack' | 'invite' | 'pause' | 'play' | 'speed' | 'star' | 'gear' | 'book' | 'flag' | 'paw' | 'home' | 'clock' | 'undo' | 'close' | 'friend' | 'back'): SVGSVGElement {
  switch (name) {
    case 'berry':
      return svg('0 0 24 24', '<circle cx="9" cy="14" r="5.5" fill="#d95a7a" stroke="#4a1626" stroke-width="1.4"/><circle cx="15.5" cy="12.5" r="5" fill="#e8708e" stroke="#4a1626" stroke-width="1.4"/><path d="M12 7.5c0-2 1.5-4 4-4.5" stroke="#3f6b2e" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="14" cy="11" r="1.2" fill="#fff" opacity=".7"/>', '');
    case 'acorn':
      return svg('0 0 24 24', '<path d="M5 10c0-3 3-5 7-5s7 2 7 5H5z" fill="#8a5a33" stroke="#3a2412" stroke-width="1.4"/><path d="M6 10h12c0 6-3 10-6 11-3-1-6-5-6-11z" fill="#d79a55" stroke="#3a2412" stroke-width="1.4"/><path d="M12 5V2.5" stroke="#3a2412" stroke-width="2" stroke-linecap="round"/>', '');
    case 'pebble':
      return svg('0 0 24 24', '<path d="M4 15c0-5 4-9 9-9 4 0 7 3 7 7 0 4-3 7-8 7-5 0-8-2-8-5z" fill="#9fd8e6" stroke="#244550" stroke-width="1.4"/><path d="M9 10c1-1.5 3-2 4.5-1.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>', '');
    case 'snack':
      return svg('0 0 24 24', '<path d="M3 11h18l-2 9H5z" fill="#c58a4a" stroke="#3a2412" stroke-width="1.4"/><circle cx="8" cy="9" r="3" fill="#e85a5a" stroke="#3a1212" stroke-width="1.2"/><circle cx="14" cy="8" r="3" fill="#f2c24a" stroke="#3a2a12" stroke-width="1.2"/><path d="M5 11h14" stroke="#3a2412" stroke-width="1.4"/>', '');
    case 'invite':
      return svg('0 0 24 24', '<rect x="3" y="6" width="18" height="13" rx="2" fill="#f2e2c0" stroke="#3a2a1a" stroke-width="1.4"/><path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="#3a2a1a" stroke-width="1.4"/><path d="M12 15.5c-1.8-1.2-3-2-3-3.2 0-.8.6-1.4 1.4-1.4.7 0 1.2.4 1.6 1 .4-.6.9-1 1.6-1 .8 0 1.4.6 1.4 1.4 0 1.2-1.2 2-3 3.2z" fill="#e8708e"/>', '');
    case 'pause':
      return svg('0 0 24 24', '<rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/>', '');
    case 'play':
      return svg('0 0 24 24', '<path d="M7 4.5l13 7.5-13 7.5z" fill="currentColor"/>', '');
    case 'speed':
      return svg('0 0 24 24', '<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z" fill="currentColor"/>', '');
    case 'star':
      return svg('0 0 24 24', '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6-4.9-4.6 6.6-.8z" fill="#f6c445" stroke="#4a3610" stroke-width="1.3"/>', '');
    case 'gear':
      return svg('0 0 24 24', '<path fill="currentColor" d="M10.3 2h3.4l.5 2.7 2 .9 2.3-1.6 2.4 2.4-1.6 2.3.9 2 2.7.5v3.4l-2.7.5-.9 2 1.6 2.3-2.4 2.4-2.3-1.6-2 .9-.5 2.7h-3.4l-.5-2.7-2-.9-2.3 1.6-2.4-2.4 1.6-2.3-.9-2L2 13.7v-3.4l2.7-.5.9-2L4 5.5l2.4-2.4 2.3 1.6 2-.9zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/>', '');
    case 'book':
      return svg('0 0 24 24', '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z" fill="#a8d0b8" stroke="#1f3a2a" stroke-width="1.4"/><path d="M12 6v14" stroke="#1f3a2a" stroke-width="1.4"/>', '');
    case 'flag':
      return svg('0 0 14 18', '<path d="M2 1v16" stroke="#f5e9d4" stroke-width="2"/><path d="M3 2h9l-2.5 3L12 8H3z" fill="#f2b56b" stroke="#3a2412" stroke-width="1"/>', '');
    case 'paw':
      return svg('0 0 24 24', '<ellipse cx="12" cy="16" rx="5" ry="4" fill="currentColor"/><circle cx="6" cy="10" r="2.2" fill="currentColor"/><circle cx="10" cy="6.5" r="2.2" fill="currentColor"/><circle cx="14" cy="6.5" r="2.2" fill="currentColor"/><circle cx="18" cy="10" r="2.2" fill="currentColor"/>', '');
    case 'home':
      return svg('0 0 24 24', '<path d="M3 11l9-8 9 8v10H3z" fill="#e8c48f" stroke="#3a2412" stroke-width="1.4"/><rect x="9.5" y="14" width="5" height="7" fill="#8a5a33"/>', '');
    case 'clock':
      return svg('0 0 24 24', '<circle cx="12" cy="12" r="9" fill="#f2e2c0" stroke="#3a2a1a" stroke-width="1.5"/><path d="M12 7v5l3.5 2" stroke="#3a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>', '');
    case 'undo':
      return svg('0 0 24 24', '<path d="M9 7L4 11.5 9 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 11.5H14a5.5 5.5 0 010 11h-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>', '');
    case 'close':
      return svg('0 0 24 24', '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>', '');
    case 'friend':
      return svg('0 0 24 24', '<path d="M8 19s-6-3.7-6-7.9C2 9 3.6 7.5 5.6 7.5c1.1 0 1.9.6 2.4 1.3.5-.7 1.3-1.3 2.4-1.3 2 0 3.6 1.5 3.6 3.6C14 15.3 8 19 8 19z" fill="#f59ac0"/><path d="M16 15s-6-3.7-6-7.9C10 5 11.6 3.5 13.6 3.5c1.1 0 1.9.6 2.4 1.3.5-.7 1.3-1.3 2.4-1.3 2 0 3.6 1.5 3.6 3.6C22 11.3 16 15 16 15z" fill="#f2b56b"/>', '');
    case 'back':
      return svg('0 0 24 24', '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>', '');
  }
}

// ------------------------------------------------------------------------------------------------ layers

export class Layers {
  root: HTMLElement;
  private stack: HTMLElement[] = [];
  toasts: HTMLElement;
  constructor(root: HTMLElement) {
    this.root = root;
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    root.appendChild(this.toasts);
  }

  /** a bottom sheet; returns a close function */
  sheet(content: HTMLElement, opts: { cls?: string; onClose?: () => void; modalBack?: boolean } = {}): () => void {
    const back = opts.modalBack ? h('div', { class: 'modal-back' }) : null;
    const el = h('div', { class: `sheet ${opts.cls ?? ''}`, role: 'dialog' }, content);
    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      el.remove();
      back?.remove();
      this.stack = this.stack.filter((x) => x !== el);
      opts.onClose?.();
    };
    if (back) {
      back.addEventListener('click', close);
      this.root.appendChild(back);
    }
    this.root.appendChild(el);
    this.stack.push(el);
    (el as HTMLElement & { _close?: () => void })._close = close;
    return close;
  }

  modal(content: HTMLElement, opts: { onClose?: () => void; dismiss?: boolean } = {}): () => void {
    const back = h('div', { class: 'modal-back' });
    const el = h('div', { class: 'modal', role: 'dialog' }, content);
    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      el.remove();
      back.remove();
      this.stack = this.stack.filter((x) => x !== el);
      opts.onClose?.();
    };
    if (opts.dismiss !== false) back.addEventListener('click', close);
    this.root.appendChild(back);
    this.root.appendChild(el);
    this.stack.push(el);
    (el as HTMLElement & { _close?: () => void })._close = close;
    return close;
  }

  /** close the top-most sheet or modal (Esc) */
  closeTop(): boolean {
    const top = this.stack[this.stack.length - 1] as (HTMLElement & { _close?: () => void }) | undefined;
    if (!top) return false;
    top._close?.();
    return true;
  }

  closeAll(): void {
    while (this.closeTop()) {
      /* keep closing */
    }
  }

  open(): number {
    return this.stack.length;
  }

  toast(text: string, cls = '', life = 2.4): void {
    if (this.toasts.childElementCount > 3) this.toasts.firstElementChild?.remove();
    const t = h('div', { class: `toast ${cls}`, style: `--life:${life}s` }, text);
    this.toasts.appendChild(t);
    setTimeout(() => t.remove(), (life + 0.7) * 1000);
  }
}

export function toggle(on: boolean, onChange: (v: boolean) => void, label: string): HTMLButtonElement {
  const b = h('button', { class: 'toggle', role: 'switch', 'aria-checked': String(on), 'aria-label': label, type: 'button' });
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    onChange(v);
  });
  return b;
}

export function slider(value: number, min: number, max: number, step: number, onChange: (v: number) => void, label: string): HTMLInputElement {
  const i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  i.value = String(value);
  i.addEventListener('input', () => onChange(Number(i.value)));
  return i;
}

export function haptic(strength: number, ms = 12): void {
  if (strength <= 0) return;
  try {
    navigator.vibrate?.(Math.round(ms * strength * 2));
  } catch {
    /* not supported */
  }
}
