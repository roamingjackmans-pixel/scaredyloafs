// Collar charm screens: the Charm Chest (a place in the village; up to 1000 charms, searchable by playstyle or by
// perk), the four charms the whole team wears, and keeping or selling a run's finds right on the summary.
import { audio } from '../audio/audio';
import type { App } from '../app';
import { CHEST_SIZE, PERK_STYLE_NAMES, RANKS, type PerkStyle } from '../data/charms';

/** how strong a charm is, for sorting (no quality names are shown: owner's request) */
function strength(c: Charm): number {
  return RANKS[c.rank - 1]!.share * (c.perks.length - 0.4 * c.perks.filter((x) => x.bad).length);
}
import { SPECIES_BY_ID } from '../data/species';
import { STYLES } from '../data/styles';
import { charmMatches, charmScore, perkStyle, perkText, sellPrice, type Charm } from '../core/charms';
import { charmSlots, isWorn, keepCharm, sellCharm, takeOffCharm, validTeam, wearCharm } from '../core/meta';
import { fmt } from '../core/num';
import { charmCanvas } from '../render/sprites/charms';
import { critterPic, pic, styleCritters } from './common';
import { btn, clear, h, icon, put } from './dom';
import { tip } from './tips';

/** replace an element's children (nulls are skipped) */
function setKids(el: HTMLElement, ...kids: Parameters<typeof put>[1][]): void {
  clear(el);
  put(el, ...kids);
}

const STYLE_FILTERS: { id: PerkStyle; label: string }[] = [
  { id: 'control', label: 'Sticky Trap · slow' },
  { id: 'flurry', label: 'Flurry · speed' },
  { id: 'bulwark', label: 'Bulwark · defense' },
  { id: 'shadow', label: 'Long Shadows' },
  { id: 'cuddle', label: 'Cuddle Stampede' },
  { id: 'thrift', label: 'Thrift · berries' },
];

export function charmIcon(c: Charm, cls = ''): HTMLCanvasElement {
  return pic(charmCanvas(c, 3), cls);
}

/** one charm as a card: icon, name, rank, perks (good in green, bad in pink), whether it's worn */
export function charmCard(app: App, c: Charm, actions: (HTMLElement | null)[] = []): HTMLElement {
  const worn = isWorn(app.profile, c.id);
  return h(
    'div',
    { class: 'card', style: 'display:flex;gap:10px;align-items:flex-start;margin-bottom:8px' },
    charmIcon(c),
    h(
      'div',
      { class: 'grow' },
      h('h4', null, c.fav ? '★ ' : '', c.name, ' ', tip(h('span', { class: 'tag' }, PERK_STYLE_NAMES[c.style]), 'charmStyle')),
      h(
        'ul',
        { style: 'margin:4px 0 0;padding-left:16px;font-size:.84rem;line-height:1.35' },
        c.perks.map((cp) => h('li', null, h('span', { style: 'color:var(--mint);font-weight:700' }, perkText(cp)), cp.bad ? h('div', { style: 'color:var(--rose)' }, `but ${perkText(cp.bad).replace(/^./, (m) => m.toLowerCase())}`) : null)),
      ),
      worn ? h('p', { style: 'font-size:.8rem;margin:4px 0 0;color:var(--honey);font-weight:800' }, 'Worn: working for your whole team') : null,
      actions.length ? h('div', { class: 'row', style: 'margin-top:6px;gap:6px' }, actions) : null,
    ),
  );
}

/** the Charm Chest; in pick mode, choosing a charm wears it in that slot */
export function chestPanel(app: App, opts: { pick?: { slot: number }; onChange?: () => void } = {}): () => void {
  let style: PerkStyle | 'all' | 'worn' = 'all';
  let query = '';
  let sort: 'new' | 'rank' | 'team' = opts.pick ? 'team' : 'new';
  let shown = 40;
  // the search box stays put while the rest redraws, so typing never loses focus
  const head = h('div');
  const rest = h('div');
  const search = h('input', { type: 'text', placeholder: 'Search: "defense", "quokka faster", "slow"...', 'aria-label': 'Search charms', style: 'width:100%;min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg2);padding:6px 10px' }) as HTMLInputElement;
  search.addEventListener('input', () => {
    query = search.value;
    shown = 40;
    draw();
  });
  let close: () => void = () => {};
  const draw = (): void => {
    const p = app.profile;
    const team = validTeam(p);
    let list = p.charms.chest.filter((c) => (style === 'all' ? true : style === 'worn' ? isWorn(p, c.id) : c.style === style || c.perks.some((x) => perkStyle(x.p) === style)));
    if (query.trim()) list = list.filter((c) => charmMatches(c, query));
    if (sort === 'rank') list = [...list].sort((a, b) => strength(b) - strength(a));
    else if (sort === 'team') list = [...list].sort((a, b) => charmScore(b, team) - charmScore(a, team));
    else list = [...list].sort((a, b) => b.id - a.id);
    const cards = list.slice(0, shown).map((c) => {
      const actions: HTMLElement[] = [];
      if (opts.pick) {
        actions.push(btn('Wear this', () => {
          wearCharm(p, c.id, opts.pick!.slot);
          audio.play('merge', 2);
          opts.onChange?.();
          close();
        }, 'primary'));
      } else {
        actions.push(btn(isWorn(p, c.id) ? 'Take off' : 'Wear', () => {
          if (isWorn(p, c.id)) {
            takeOffCharm(p, c.id);
            opts.onChange?.();
            draw();
          } else if (wearCharm(p, c.id)) {
            audio.play('merge', 2);
            opts.onChange?.();
            draw();
          } else swapPicker(app, c, () => {
            opts.onChange?.();
            draw();
          });
        }, isWorn(p, c.id) ? '' : 'mint'));
        actions.push(btn(c.fav ? '★ Kept safe' : '☆ Keep safe', () => {
          c.fav = !c.fav;
          draw();
        }, '', { title: 'Kept-safe charms can\'t be sold by accident' }));
        if (!c.fav)
          actions.push(btn(h('span', { class: 'row', style: 'gap:3px' }, 'Sell ', icon('acorn'), fmt(sellPrice(c))), () => {
            sellCharm(p, c.id);
            audio.play('buy');
            opts.onChange?.();
            draw();
          }, 'ghost'));
      }
      return charmCard(app, c, actions);
    });
    const chip = (id: typeof style, label: string): HTMLButtonElement => btn(label, () => {
      style = id;
      shown = 40;
      draw();
    }, style === id ? 'primary' : '', { style: 'min-height:36px;font-size:.8rem;padding:4px 10px' });
    setKids(head, h('div', { class: 'panel-head' }, h('h2', null, opts.pick ? `Charm for slot ${opts.pick.slot + 1}` : 'Charm Chest'), tip(h('span', { class: 'chip' }, `${p.charms.chest.length} / ${CHEST_SIZE}`), 'chest'), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })));
    setKids(rest, 
      h('div', { class: 'tabs', style: 'margin-top:6px' }, chip('all', 'All'), chip('worn', 'Worn'), STYLE_FILTERS.map((f) => chip(f.id, f.label))),
      h('div', { class: 'row', style: 'margin-bottom:6px' }, h('span', { class: 'muted', style: 'font-size:.85rem' }, `${list.length} charm${list.length === 1 ? '' : 's'} · sort:`), (['new', 'rank', 'team'] as const).map((k) => btn({ new: 'Newest', rank: 'Strongest', team: 'Best for my team' }[k], () => {
        sort = k;
        draw();
      }, sort === k ? 'mint' : 'ghost', { style: 'min-height:34px;font-size:.8rem;padding:2px 8px' }))),
      list.length ? h('div', null, cards) : h('p', { class: 'muted' }, p.charms.chest.length ? 'No charms match that.' : 'Your chest is empty. Runs find collar charms: the longer the run, the more you find.'),
      list.length > shown ? btn(`Show more (${list.length - shown})`, () => {
        shown += 60;
        draw();
      }, 'wide') : null,
    );
  };
  draw();
  close = app.layers.sheet(h('div', null, head, search, rest), { cls: 'tall', modalBack: true });
  return close;
}

/** all four slots are full: which charm should this one replace? */
function swapPicker(app: App, c: Charm, done: () => void): void {
  const p = app.profile;
  let close: () => void = () => {};
  const byId = new Map(p.charms.chest.map((x) => [x.id, x]));
  const list = h(
    'div',
    { class: 'list' },
    p.charms.worn.map((id, slot) => {
      const w = byId.get(id);
      return btn(h('span', { class: 'row' }, w ? charmIcon(w, 'sm') : null, w ? w.name : 'Empty'), () => {
        wearCharm(p, c.id, slot);
        audio.play('merge', 2);
        close();
        done();
      }, '', { style: 'justify-content:flex-start' });
    }),
  );
  close = app.layers.modal(h('div', null, h('h3', { style: 'margin-top:0' }, `Wear ${c.name} instead of…`), h('p', { class: 'muted' }, `Your team wears ${charmSlots()} charms at once. The one you swap out goes back in the chest.`), list));
}

/** the four charms the whole team wears, and the way into the chest */
export function charmsPanel(app: App, onChange: () => void): () => void {
  const body = h('div');
  let close: () => void = () => {};
  const draw = (): void => {
    const p = app.profile;
    const team = validTeam(p);
    const byId = new Map(p.charms.chest.map((c) => [c.id, c]));
    const styles = STYLES.map((s) => ({ s, n: s.species.filter((sp) => team.includes(sp)).length })).filter((x) => x.n >= 2);
    const slots = Array.from({ length: charmSlots() }, (_, i) => {
      const c = byId.get(p.charms.worn[i] ?? -1);
      const pick = (): void => {
        chestPanel(app, { pick: { slot: Math.min(i, p.charms.worn.length) }, onChange: () => {
          onChange();
          draw();
        } });
      };
      return c
        ? h('div', { class: 'item' }, charmIcon(c), h('div', { class: 'grow' }, h('h4', null, c.name), h('p', null, c.perks.map((cp) => perkText(cp)).join(' · '))), h('div', { class: 'stack', style: 'gap:4px' }, btn('Swap', pick, '', { style: 'min-height:40px' }), btn('Take off', () => {
            takeOffCharm(p, c.id);
            onChange();
            draw();
          }, 'ghost', { style: 'min-height:40px' })))
        : h('button', { class: 'item btn', type: 'button', style: 'justify-content:flex-start;width:100%;min-height:64px', 'aria-label': `Empty charm slot ${i + 1}`, on: { click: pick } }, h('span', { style: 'font-size:1.6rem;opacity:.5;width:48px;text-align:center' }, '+'), h('span', { class: 'muted' }, `Empty slot: tap to choose a charm`));
    });
    setKids(body,
      h('div', { class: 'panel-head' }, h('h2', null, 'Charm Chest'), tip(h('span', { class: 'chip' }, `${p.charms.chest.length} / ${CHEST_SIZE}`), 'chest'), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })),
      h('p', { class: 'muted' }, `Your team wears ${charmSlots()} collar charms at once, and every one works for all your critters.`),
      styles.length ? h('div', { class: 'row', style: 'margin-bottom:8px' }, styles.map(({ s, n }) => tip(h('span', { class: 'tag', style: `border:2px solid ${s.color}` }, `${s.name} ${n}/4`), 'style', `${s.tiers.filter((x) => x.n <= n).map((x) => x.text).join(' ') || `${s.name} needs 2 of its critters on the board.`} Its critters (✓ on your team): ${styleCritters(s, new Set(team))}.`))) : null,
      h('h3', null, 'Worn'),
      h('div', { class: 'list' }, slots),
      btn(`Open the chest (${p.charms.chest.length})`, () => chestPanel(app, { onChange: () => {
        onChange();
        draw();
      } }), 'primary wide', { style: 'margin-top:10px' }),
    );
  };
  draw();
  close = app.layers.sheet(body, { cls: 'tall', modalBack: true });
  return close;
}

/** the summary's "charms found" section: keep or sell each one there and then */
export function foundCharms(app: App, charms: Charm[]): { el: HTMLElement; settle: () => void } {
  const choice = new Map(charms.map((c) => [c.id, 'keep' as 'keep' | 'sell']));
  const el = h('div');
  const draw = (): void => {
    const p = app.profile;
    const room = CHEST_SIZE - p.charms.chest.length;
    const keeping = [...choice.values()].filter((v) => v === 'keep').length;
    setKids(el, 
      h('h3', null, `Collar charms found (${charms.length})`),
      room < keeping ? h('p', { style: 'color:var(--rose)' }, `Your chest has room for ${Math.max(0, room)} more; the rest will be sold.`) : null,
      ...charms.map((c) =>
        charmCard(app, c, [
          btn('Keep', () => {
            choice.set(c.id, 'keep');
            draw();
          }, choice.get(c.id) === 'keep' ? 'mint' : ''),
          btn(h('span', { class: 'row', style: 'gap:3px' }, 'Sell ', icon('acorn'), fmt(sellPrice(c))), () => {
            choice.set(c.id, 'sell');
            draw();
          }, choice.get(c.id) === 'sell' ? 'primary' : ''),
        ]),
      ),
      h('div', { class: 'row' }, btn('Keep all', () => {
        for (const c of charms) choice.set(c.id, 'keep');
        draw();
      }), btn('Sell all', () => {
        for (const c of charms) choice.set(c.id, 'sell');
        draw();
      })),
    );
  };
  draw();
  return {
    el,
    settle: () => {
      const p = app.profile;
      for (const c of charms) {
        if (!p.charms.pending.some((x) => x.id === c.id)) continue;
        if (choice.get(c.id) === 'sell' || !keepCharm(p, c.id)) sellCharm(p, c.id);
      }
    },
  };
}
