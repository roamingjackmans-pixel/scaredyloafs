// The Pantry: Picnic Plates, a calm card game (rules in src/core/picnic.ts). Tap up to five snack cards, see what
// they'd score, and serve them as a plate, or swap them for new ones. No timers; a game in progress waits for you.
import { audio } from '../audio/audio';
import type { App } from '../app';
import { CHEST_SIZE } from '../data/charms';
import { COMBO_BY, COMBOS, PAL_BY_SP, PICNIC, SNACK_COLOR, SNACK_NAME, type Snack } from '../data/picnic';
import { SPECIES_BY_ID } from '../data/species';
import { sellCharm } from '../core/meta';
import { fmt } from '../core/num';
import { choosePal, finishPicnic, palPool, picnicReward, scorePlate, serve, startPicnic, swap, tierFor, type Card, type PicnicGame } from '../core/picnic';
import { charmCard } from './charms';
import { critterPic } from './common';
import { btn, clear, h, icon, put } from './dom';
import { tip } from './tips';

/** a snack's little badge: its own shape as well as its colour */
function snackBadge(s: Snack, size = 22): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  const c = SNACK_COLOR[s];
  const shapes: Record<Snack, string> = {
    acorn: `<path d="M5 10c0-3 3-5 7-5s7 2 7 5H5z" fill="#8a5a33" stroke="#3a2412" stroke-width="1.4"/><path d="M6 10h12c0 6-3 10-6 11-3-1-6-5-6-11z" fill="${c}" stroke="#3a2412" stroke-width="1.4"/>`,
    berry: `<circle cx="9" cy="14" r="5.5" fill="${c}" stroke="#4a1626" stroke-width="1.4"/><circle cx="15.5" cy="12.5" r="5" fill="${c}" stroke="#4a1626" stroke-width="1.4"/><path d="M12 7.5c0-2 1.5-4 4-4.5" stroke="#3f6b2e" stroke-width="2" fill="none"/>`,
    mushroom: `<path d="M3 12c0-5 4-8 9-8s9 3 9 8z" fill="${c}" stroke="#3a2340" stroke-width="1.4"/><rect x="9" y="12" width="6" height="8" rx="2" fill="#f3ead8" stroke="#3a2340" stroke-width="1.4"/>`,
    honey: `<path d="M12 3l7.5 4.5v9L12 21l-7.5-4.5v-9z" fill="${c}" stroke="#4a3610" stroke-width="1.4"/>`,
    clover: `<circle cx="12" cy="7.5" r="4" fill="${c}" stroke="#1f3a18" stroke-width="1.3"/><circle cx="7.5" cy="13" r="4" fill="${c}" stroke="#1f3a18" stroke-width="1.3"/><circle cx="16.5" cy="13" r="4" fill="${c}" stroke="#1f3a18" stroke-width="1.3"/><path d="M12 14v7" stroke="#1f3a18" stroke-width="1.6"/>`,
  };
  svg.innerHTML = shapes[s];
  return svg;
}

function fill(el: HTMLElement, ...kids: Parameters<typeof put>[1][]): void {
  clear(el);
  put(el, ...kids);
}

function cardEl(c: Card, on: boolean, scoring: boolean, click: () => void): HTMLButtonElement {
  return h(
    'button',
    {
      class: `pcard ${on ? 'on' : ''} ${scoring ? 'scoring' : ''}`,
      type: 'button',
      'aria-pressed': String(on),
      'aria-label': `${SNACK_NAME[c.snack]} ${c.n}`,
      style: `--snack:${SNACK_COLOR[c.snack]}`,
      on: { click },
    },
    h('b', null, String(c.n)),
    snackBadge(c.snack),
    h('small', null, SNACK_NAME[c.snack]),
  );
}

export function picnicPanel(app: App, onChange: () => void): () => void {
  const body = h('div', { class: 'picnic' });
  let close: () => void = () => {};
  let picked = new Set<number>();
  let last: string | null = null;
  // the combos list: closed whenever the Pantry opens, then left as the player sets it while cards are tapped
  let combosOpen = false;
  const combosList = (): HTMLElement => {
    const d = h(
      'details',
      { class: 'pcombos' },
      h('summary', null, 'Combos (best first)'),
      h('p', { class: 'muted', style: 'margin:6px 0 4px;font-size:.85rem' }, 'A plate scores its best combo: (chips + the numbers on its scoring cards) × mult.'),
      h(
        'div',
        { class: 'list' },
        COMBOS.map((c) => h('div', { class: 'item', style: 'min-height:40px' }, h('div', { class: 'grow' }, h('h4', null, c.name), h('p', null, c.text)), h('div', { class: 'phand-base' }, h('b', null, `${c.chips} × ${c.mult}`), h('small', null, 'chips × mult')))),
      ),
    ) as HTMLDetailsElement;
    d.open = combosOpen;
    d.addEventListener('toggle', () => (combosOpen = d.open));
    return d;
  };

  const draw = (): void => {
    const p = app.profile;
    const g = p.picnic.game;
    const headRow = h(
      'div',
      { class: 'panel-head' },
      h('h2', null, 'Picnic Plates'),
      tip(h('span', { class: 'chip' }, `Tickets ${p.picnic.tickets}`), 'tickets'),
      btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' }),
    );
    if (!g) {
      fill(body, 
        headRow,
        h('p', null, 'The Pantry\'s card game. Pick up to five snack cards and serve them as a plate: the best combo in it scores ', h('b', null, 'chips × mult'), '. Four plates a game, a few swaps, and a picnic pal to bring along after each of the first three plates.'),
        h('p', { class: 'muted' }, `Every finished run earns a ticket (you can save up ${PICNIC.ticketsMax}). Baskets pay acorns, and the better ones can hold a collar charm.`),
        h('div', { class: 'list' }, PICNIC.tiers.slice(1).map((t) => h('div', { class: 'item', style: 'min-height:44px' }, h('div', { class: 'grow' }, h('h4', null, t.name), h('p', null, `${fmt(t.score)}+ points · ${Math.round(t.share * 100)}% of a 30-wave run's acorns${t.charm ? ` · ${Math.round(t.charm * 100)}% chance of a charm` : ''}`))))),
        p.picnic.best ? h('p', { class: 'muted' }, `Your best: ${fmt(p.picnic.best)} points over ${p.picnic.played} game${p.picnic.played === 1 ? '' : 's'}.`) : null,
        combosList(),
        btn(p.picnic.tickets > 0 ? 'Play (uses a ticket)' : 'Finish a run to earn a ticket', () => {
          if (!startPicnic(p)) return;
          audio.play('treat');
          picked = new Set();
          app.saveNow();
          draw();
        }, 'primary big wide', { disabled: p.picnic.tickets <= 0, style: 'margin-top:10px' }),
      );
      return;
    }
    if (g.over) {
      const r = picnicReward(p, g.score, g.seed);
      const tier = PICNIC.tiers[r.tier]!;
      fill(body, 
        headRow,
        h('div', { class: 'moment', style: 'text-align:center' }, tier.name),
        h('p', { style: 'text-align:center;font-size:1.2rem;font-weight:900;margin:4px 0' }, `${fmt(g.score)} points`),
        h('div', { class: 'earned' }, tip(h('span', { class: 'chip' }, icon('acorn'), `+${fmt(r.acorns)}`), 'acorns')),
        r.charm ? h('div', null, h('h3', null, 'A collar charm was in the basket!'), charmCard(app, r.charm)) : null,
        h('ul', { style: 'padding-left:18px;line-height:1.5' }, g.log.map((l, i) => h('li', null, `Plate ${i + 1}: ${COMBO_BY[l.combo].name}, ${fmt(l.chips)} × ${l.mult} = ${fmt(l.total)}`))),
        btn('Collect', () => {
          const got = finishPicnic(p, CHEST_SIZE, (c) => {
            p.charms.pending.push(c);
            return sellCharm(p, c.id);
          });
          audio.play('buy');
          if (got?.charm && got.sold) app.layers.toast(`Your chest was full, so the charm was sold for ${fmt(got.sold)} acorns.`, '', 3);
          app.saveNow();
          onChange();
          draw();
        }, 'primary big wide'),
      );
      return;
    }
    if (g.offer) {
      fill(body, 
        headRow,
        status(g),
        last ? h('p', { class: 'moment', style: 'text-align:center;margin:4px 0' }, last) : null,
        h('h3', null, 'Bring a picnic pal?'),
        h('p', { class: 'muted' }, `Pals change how every plate after this one scores. You can bring ${PICNIC.pals}.`),
        h(
          'div',
          { class: 'list' },
          g.offer.map((sp) =>
            h(
              'button',
              { class: 'item btn', type: 'button', style: 'justify-content:flex-start;text-align:left;width:100%;min-height:64px', on: { click: () => {
                choosePal(g, sp);
                audio.play('arrive');
                app.saveNow();
                draw();
              } } },
              critterPic(sp, 'sm'),
              h('div', { class: 'grow' }, h('h4', null, `${SPECIES_BY_ID[sp]?.name ?? sp}: ${PAL_BY_SP[sp]!.name}`), h('p', null, PAL_BY_SP[sp]!.text)),
            ),
          ),
        ),
        btn('No pal this time', () => {
          choosePal(g, null);
          app.saveNow();
          draw();
        }, 'ghost wide'),
      );
      return;
    }
    // choosing cards
    const sel = g.hand.filter((c) => picked.has(c.id));
    const preview = sel.length ? scorePlate(sel, g.pals) : null;
    const scoringIds = new Set(preview?.scoring ?? []);
    const hand = h(
      'div',
      { class: 'phand' },
      g.hand.map((c) =>
        cardEl(c, picked.has(c.id), scoringIds.has(c.id), () => {
          if (picked.has(c.id)) picked.delete(c.id);
          else if (picked.size < PICNIC.maxCards) picked.add(c.id);
          else app.layers.toast(`A plate holds up to ${PICNIC.maxCards} cards.`, '', 1.5);
          audio.play('tap');
          draw();
        }),
      ),
    );
    fill(body, 
      headRow,
      status(g),
      last ? h('p', { class: 'muted', style: 'text-align:center;margin:2px 0' }, last) : null,
      h('div', { class: 'ppreview' }, preview ? [h('b', null, COMBO_BY[preview.combo].name), ` ${fmt(preview.chips)} chips × ${preview.mult} = `, h('b', null, fmt(preview.total))] : 'Tap up to five cards to see what they\'d score.'),
      hand,
      h(
        'div',
        { class: 'row', style: 'margin-top:8px' },
        btn(`Serve plate ${g.plate + 1}`, () => {
          const r = serve(g, [...picked], palPool(p));
          if (!r) return;
          last = `Plate ${g.plate}: ${COMBO_BY[r.combo].name}, ${fmt(r.total)} points`;
          picked = new Set();
          audio.play(r.total >= 300 ? 'chain' : 'pop');
          app.saveNow();
          draw();
        }, 'primary big grow', { disabled: !sel.length }),
        btn(`Swap (${g.swaps})`, () => {
          if (swap(g, [...picked])) {
            picked = new Set();
            audio.play('boop');
            app.saveNow();
            draw();
          }
        }, 'big', { disabled: !sel.length || g.swaps <= 0 }),
      ),
      combosList(),
    );
  };

  const status = (g: PicnicGame): HTMLElement => {
    const t = tierFor(g.score);
    const next = PICNIC.tiers[t + 1];
    return h(
      'div',
      null,
      h('div', { class: 'row', style: 'justify-content:space-between;font-weight:800' }, h('span', null, `Plate ${Math.min(g.plate + 1, PICNIC.plates)} of ${PICNIC.plates}`), h('span', null, `${fmt(g.score)} points`)),
      h('div', { class: 'bar', style: 'height:10px;margin:4px 0' }, h('i', { style: `width:${next ? Math.min(100, (g.score / next.score) * 100) : 100}%` })),
      h('p', { class: 'muted', style: 'margin:0 0 4px;font-size:.85rem' }, next ? `${fmt(next.score - g.score)} more for a ${next.name}` : `${PICNIC.tiers[t]!.name}!`),
      g.pals.length ? h('div', { class: 'row', style: 'gap:4px;margin-bottom:4px' }, g.pals.map((sp) => h('span', { class: 'tag', title: PAL_BY_SP[sp]!.text }, critterPic(sp, 'xs'), ` ${PAL_BY_SP[sp]!.name}`))) : null,
    );
  };

  draw();
  close = app.layers.sheet(body, { cls: 'tall', modalBack: true });
  return close;
}
