// Stat tips: every stat explains itself. Hover it with a mouse, hold it on a touch screen, tap it when it isn't a
// button, or reach it with the keyboard, and a small bubble says what it means (texts in src/data/glossary.ts).
// Holding a button only shows its tip (the button doesn't fire), so nothing ever needs a long press: it's optional.
import { GLOSSARY, type TipKey } from '../data/glossary';
import { h } from './dom';

const HOLD_MS = 550; // a slow tap on a button is still a tap
const HOVER_MS = 280;

let bubble: HTMLElement | null = null;
let current: HTMLElement | null = null;
let hoverTimer = 0;
/** the stat the mouse is resting on (a live stat re-renders under the mouse, which repeats pointerover) */
let hoverEl: HTMLElement | null = null;
let holdTimer = 0;
let holdStart: { x: number; y: number; el: HTMLElement } | null = null;
let swallowClick: HTMLElement | null = null;
let watch = 0;

/** give an element a tip: a glossary entry, optionally with a live line ("18 of 20 left") */
export function tip<T extends HTMLElement | SVGElement>(el: T, key: TipKey, extra?: string): T {
  el.setAttribute('data-tip', key);
  if (extra) el.setAttribute('data-tip-extra', extra);
  else el.removeAttribute('data-tip-extra');
  el.classList.add('has-tip');
  // the bubble replaces the browser's own slow tooltip
  if (el.hasAttribute('title')) {
    // buttons fill in their own text (often a moment later); only a bare icon borrows the old tooltip as its name
    if (!el.hasAttribute('aria-label') && !el.textContent?.trim() && el.tagName !== 'BUTTON') el.setAttribute('aria-label', el.getAttribute('title')!);
    el.removeAttribute('title');
  }
  if (!isInteractive(el as unknown as HTMLElement) && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
  return el;
}

/** a tip with its own name and text (a found combo, say), filed under a glossary key for its kind */
export function tipAs<T extends HTMLElement | SVGElement>(el: T, key: TipKey, name: string, text: string, extra?: string): T {
  tip(el, key, extra);
  el.setAttribute('data-tip-name', name);
  el.setAttribute('data-tip-text', text);
  return el;
}

export function tipText(key: TipKey): { name: string; text: string } {
  return GLOSSARY[key];
}

function isInteractive(el: Element): boolean {
  return !!el.closest('button, a, input, select, textarea, [role="button"], [role="switch"]');
}

function tipTarget(e: Event): HTMLElement | null {
  const t = e.target as Element | null;
  return (t?.closest?.('[data-tip]') as HTMLElement | null) ?? null;
}

export function showTip(el: HTMLElement): void {
  const key = el.getAttribute('data-tip') as TipKey | null;
  const g = key ? GLOSSARY[key] : null;
  if (!g) return;
  if (!bubble) {
    bubble = h('div', { class: 'tip-bubble', role: 'tooltip', id: 'tip-bubble' });
    document.body.appendChild(bubble);
  }
  const extra = el.getAttribute('data-tip-extra');
  bubble.replaceChildren(h('b', null, el.getAttribute('data-tip-name') ?? g.name), h('span', null, el.getAttribute('data-tip-text') ?? g.text));
  if (extra) bubble.appendChild(h('em', null, extra));
  current = el;
  el.setAttribute('aria-describedby', 'tip-bubble');
  bubble.classList.add('on');
  place(el);
  // a stat that re-renders under the bubble (or a sheet that closes) takes its tip with it
  cancelAnimationFrame(watch);
  const check = (): void => {
    if (!current) return;
    if (!current.isConnected) hideTip();
    else watch = requestAnimationFrame(check);
  };
  watch = requestAnimationFrame(check);
}

export function hideTip(): void {
  clearTimeout(hoverTimer);
  hoverEl = null;
  clearTimeout(holdTimer);
  cancelAnimationFrame(watch);
  current?.removeAttribute('aria-describedby');
  current = null;
  bubble?.classList.remove('on');
}

function place(el: HTMLElement): void {
  if (!bubble) return;
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  bubble.style.left = '0px';
  bubble.style.top = '0px';
  const b = bubble.getBoundingClientRect();
  const gap = 8;
  let x = r.left + r.width / 2 - b.width / 2;
  x = Math.max(8, Math.min(vw - b.width - 8, x));
  // above the stat when there's room (a finger on a phone covers what's below it), else below
  let y = r.top - b.height - gap;
  if (y < 8) y = Math.min(vh - b.height - 8, r.bottom + gap);
  bubble.style.left = `${Math.round(x)}px`;
  bubble.style.top = `${Math.round(y)}px`;
}

/** listen once, for the whole app */
export function installTips(): void {
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = tipTarget(e);
    if (!el || el === current || el === hoverEl) return;
    clearTimeout(hoverTimer);
    hoverEl = el;
    hoverTimer = window.setTimeout(() => {
      hoverEl = null;
      if (el.isConnected) showTip(el);
    }, HOVER_MS);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = tipTarget(e);
    if (!el) return;
    const to = e.relatedTarget as Node | null;
    if (to && el.contains(to)) return;
    clearTimeout(hoverTimer);
    hoverEl = null;
    if (current === el) hideTip();
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = tipTarget(e);
      if (e.pointerType === 'mouse') {
        if (current && current !== el) hideTip();
        return;
      }
      // touch: a tap anywhere else closes an open tip; holding a stat opens its tip
      if (current && current !== el) hideTip();
      clearTimeout(holdTimer);
      holdStart = null;
      if (!el) return;
      holdStart = { x: e.clientX, y: e.clientY, el };
      holdTimer = window.setTimeout(() => {
        if (!holdStart) return;
        showTip(holdStart.el);
        swallowClick = isInteractive(holdStart.el) ? holdStart.el : null;
        holdStart = null;
      }, HOLD_MS);
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (holdStart && Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > 10) {
        clearTimeout(holdTimer);
        holdStart = null;
      }
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType === 'mouse') return;
      const pending = holdStart;
      clearTimeout(holdTimer);
      holdStart = null;
      // a quick tap on a stat that isn't a button toggles its tip, so a long press is never needed
      if (pending && !isInteractive(pending.el)) {
        if (current === pending.el) hideTip();
        else showTip(pending.el);
      }
    },
    true,
  );
  document.addEventListener('pointercancel', () => {
    clearTimeout(holdTimer);
    holdStart = null;
  });
  // holding a button shows its tip instead of pressing it
  document.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      const el = tipTarget(e);
      if (el === swallowClick) {
        e.preventDefault();
        e.stopPropagation();
      }
      swallowClick = null;
    },
    true,
  );
  document.addEventListener('contextmenu', (e) => {
    if (tipTarget(e)) e.preventDefault();
  });
  document.addEventListener('focusin', (e) => {
    const el = tipTarget(e);
    if (el && (el as HTMLElement).matches(':focus-visible')) showTip(el);
  });
  document.addEventListener('focusout', (e) => {
    if (tipTarget(e) === current) hideTip();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) hideTip();
  });
  window.addEventListener('resize', () => hideTip());
  document.addEventListener('scroll', () => hideTip(), true);
}
