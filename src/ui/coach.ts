// The coach card used by both tutorials: one small card at a time, near the top of the screen, with an optional ring
// around what it's talking about and an optional paw that shows a tap or a drag. Sheets shrink while a card is up so
// the two never overlap. Nothing flashes; the paw moves slowly and stands still with reduced motion.
import { btn, h, icon } from './dom';

type Kid = Node | string | null | false | undefined;

export interface CoachCard {
  title: string;
  body: Kid[];
  /** "Tip 3 of 10" */
  step?: string;
  /** what to ring (looked up again every half second, so it follows re-renders) */
  ring?: () => Element | null | (Element | null)[];
  /** a paw that taps at a point, or drags from one point to another (client px) */
  paw?: () => { x0: number; y0: number; x1?: number; y1?: number } | null;
  /** the main button; omit to wait for the player to do the thing */
  next?: string;
  onNext?: () => void;
  /** a second button, like "Show me" */
  alt?: { label: string; onClick: () => void };
  onSkip?: () => void;
  skipLabel?: string;
}

export class Coach {
  private el: HTMLElement | null = null;
  private pawEl: HTMLElement | null = null;
  private ringed: Element[] = [];
  private card: CoachCard | null = null;
  private timer = 0;

  get open(): boolean {
    return !!this.el;
  }

  show(card: CoachCard): void {
    this.hide();
    this.card = card;
    const buttons = h(
      'div',
      { class: 'row', style: 'gap:6px' },
      card.alt ? btn(card.alt.label, () => card.alt!.onClick(), 'mint') : null,
      card.next ? btn(card.next, () => card.onNext?.(), 'primary') : null,
    );
    this.el = h(
      'div',
      { class: 'coach', role: 'dialog', 'aria-live': 'polite', 'aria-label': card.title },
      card.step ? h('div', { class: 'coach-step' }, card.step) : null,
      h('h3', null, card.title),
      ...card.body.map((b) => (typeof b === 'string' ? h('p', null, b) : b)),
      h(
        'div',
        { class: 'coach-row' },
        card.onSkip ? btn(card.skipLabel ?? 'Skip the tutorial', () => card.onSkip?.(), 'ghost', { style: 'font-size:.85rem;min-height:44px' }) : h('span'),
        buttons,
      ),
    );
    document.body.appendChild(this.el);
    document.documentElement.classList.add('coached');
    this.follow();
    this.timer = window.setInterval(() => this.follow(), 500);
  }

  hide(): void {
    clearInterval(this.timer);
    this.el?.remove();
    this.el = null;
    this.pawEl?.remove();
    this.pawEl = null;
    for (const r of this.ringed) r.classList.remove('coach-ring');
    this.ringed = [];
    this.card = null;
    document.documentElement.classList.remove('coached');
    document.documentElement.style.removeProperty('--coach-h');
  }

  /** keep the ring and paw on their targets, and tell sheets how much room the card takes */
  private follow(): void {
    const c = this.card;
    if (!c || !this.el) return;
    const r = this.el.getBoundingClientRect();
    document.documentElement.style.setProperty('--coach-h', `${Math.ceil(r.bottom + 8)}px`);
    const want = c.ring ? [c.ring()].flat().filter((x): x is Element => !!x) : [];
    for (const old of this.ringed) if (!want.includes(old)) old.classList.remove('coach-ring');
    for (const w of want) w.classList.add('coach-ring');
    this.ringed = want;
    const p = c.paw?.() ?? null;
    if (!p) {
      this.pawEl?.remove();
      this.pawEl = null;
      return;
    }
    if (!this.pawEl) {
      this.pawEl = h('div', { class: 'coach-paw', 'aria-hidden': 'true' }, icon('paw'));
      document.body.appendChild(this.pawEl);
    }
    const drag = p.x1 !== undefined && p.y1 !== undefined;
    this.pawEl.classList.toggle('tap', !drag);
    this.pawEl.style.setProperty('--x0', `${Math.round(p.x0)}px`);
    this.pawEl.style.setProperty('--y0', `${Math.round(p.y0)}px`);
    this.pawEl.style.setProperty('--x1', `${Math.round(drag ? p.x1! : p.x0)}px`);
    this.pawEl.style.setProperty('--y1', `${Math.round(drag ? p.y1! : p.y0)}px`);
  }
}
