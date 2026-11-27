// Collar charm screens: the Charm Chest (up to 1000, searchable by playstyle or by perk), hanging charms on your pets'
// collars, and keeping or selling a run's finds right on the summary.
import { audio } from '../audio/audio';
import type { App } from '../app';
import { CHEST_SIZE, PERK_STYLE_NAMES, RANKS, type PerkStyle } from '../data/charms';
import { SPECIES_BY_ID } from '../data/species';
import { STYLES } from '../data/styles';
import { charmMatches, charmScore, perkStyle, perkText, rankName, sellPrice, type Charm } from '../core/charms';
import { charmSlots, hangCharm, keepCharm, sellCharm, unhangCharm, validTeam, wearerOf } from '../core/meta';
import { fmt } from '../core/num';
import { charmCanvas } from '../render/sprites/charms';
import { critterPic, pic } from './common';
import { btn, clear, h, icon, put } from './dom';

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

/** one charm as a card: icon, name, rank, perks (good in green, bad in pink), who wears it */
export function charmCard(app: App, c: Charm, actions: (HTMLElement | null)[] = []): HTMLElement {
  const wearer = wearerOf(app.profile, c.id);
  const rankColor = RANKS[c.rank - 1]!.metal[2];
  return h(
    'div',
    { class: 'card', style: 'display:flex;gap:10px;align-items:flex-start;margin-bottom:8px' },
    charmIcon(c),
    h(
      'div',
      { class: 'grow' },
      h('h4', null, c.fav ? '★ ' : '', c.name, ' ', h('span', { class: 'tag', style: `color:${rankColor}` }, rankName(c.rank)), ' ', h('span', { class: 'tag' }, PERK_STYLE_NAMES[c.style])),
      h(
        'ul',
        { style: 'margin:4px 0 0;padding-left:16px;font-size:.84rem;line-height:1.35' },
        c.perks.map((cp) => h('li', null, h('span', { style: 'color:var(--mint);font-weight:700' }, perkText(cp)), cp.bad ? h('div', { style: 'color:var(--rose)' }, `but ${perkText(cp.bad).replace(/^./, (m) => m.toLowerCase())}`) : null)),
      ),
      wearer ? h('p', { class: 'muted', style: 'font-size:.78rem;margin:4px 0 0' }, `On ${SPECIES_BY_ID[wearer]?.name ?? wearer}'s collar`) : null,
      actions.length ? h('div', { class: 'row', style: 'margin-top:6px;gap:6px' }, actions) : null,
    ),
  );
}

/** the Charm Chest; in pick mode, choosing a charm hangs it on a pet */
export function chestPanel(app: App, opts: { pick?: { sp: string; slot: number }; onChange?: () => void } = {}): () => void {
  let style: PerkStyle | 'all' | 'worn' = 'all';
  let query = '';
  let sort: 'new' | 'rank' | 'team' = opts.pick ? 'team' : 'new';
  let shown = 40;
  const body = h('div');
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
    let list = p.charms.chest.filter((c) => (style === 'all' ? true : style === 'worn' ? !!wearerOf(p, c.id) : c.style === style || c.perks.some((x) => perkStyle(x.p) === style)));
    if (query.trim()) list = list.filter((c) => charmMatches(c, query));
    if (sort === 'rank') list = [...list].sort((a, b) => b.rank - a.rank || b.perks.length - a.perks.length);
    else if (sort === 'team') list = [...list].sort((a, b) => charmScore(b, team) - charmScore(a, team));
    else list = [...list].sort((a, b) => b.id - a.id);
    const cards = list.slice(0, shown).map((c) => {
      const actions: HTMLElement[] = [];
      if (opts.pick) {
        actions.push(btn(`Hang on ${SPECIES_BY_ID[opts.pick.sp]?.name}`, () => {
          hangCharm(p, c.id, opts.pick!.sp, opts.pick!.slot);
          audio.play('merge', 2);
          opts.onChange?.();
          close();
        }, 'primary'));
      } else {
        actions.push(btn(wearerOf(p, c.id) ? 'Take off' : 'Hang on…', () => {
          if (wearerOf(p, c.id)) {
            unhangCharm(p, c.id);
            draw();
          } else hangOnPicker(app, c, () => {
            opts.onChange?.();
            draw();
          });
        }));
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
    setKids(body, 
      h('div', { class: 'panel-head' }, h('h2', null, opts.pick ? `A charm for ${SPECIES_BY_ID[opts.pick.sp]?.name}` : 'Charm Chest'), h('span', { class: 'chip' }, `${p.charms.chest.length} / ${CHEST_SIZE}`), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })),
      search,
      h('div', { class: 'tabs', style: 'margin-top:6px' }, chip('all', 'All'), chip('worn', 'Worn'), STYLE_FILTERS.map((f) => chip(f.id, f.label))),
      h('div', { class: 'row', style: 'margin-bottom:6px' }, h('span', { class: 'muted', style: 'font-size:.85rem' }, `${list.length} charm${list.length === 1 ? '' : 's'} · sort:`), (['new', 'rank', 'team'] as const).map((k) => btn({ new: 'Newest', rank: 'Best rank', team: 'Best for my team' }[k], () => {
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
  close = app.layers.sheet(body, { cls: 'tall', modalBack: true });
  return close;
}

function hangOnPicker(app: App, c: Charm, done: () => void): void {
  const p = app.profile;
  const team = validTeam(p);
  let close: () => void = () => {};
  const slots = charmSlots(p);
  const list = h(
    'div',
    { class: 'list' },
    team.map((sp) => {
      const worn = p.charms.worn[sp] ?? [];
      return btn(h('span', { class: 'row' }, critterPic(sp, 'sm'), `${SPECIES_BY_ID[sp]!.name} (${worn.length}/${slots})`), () => {
        const slot = worn.length < slots ? worn.length : 0;
        hangCharm(p, c.id, sp, slot);
        audio.play('merge', 2);
        close();
        done();
      }, '', { style: 'justify-content:flex-start' });
    }),
  );
  close = app.layers.modal(h('div', null, h('h3', { style: 'margin-top:0' }, `Hang ${c.name} on…`), h('p', { class: 'muted' }, 'Charms work while their pet is on your team. A full collar swaps out its first charm.'), list));
}

/** each team pet's collar, with its hooks */
export function collarsPanel(app: App, onChange: () => void): () => void {
  const body = h('div');
  let close: () => void = () => {};
  const draw = (): void => {
    const p = app.profile;
    const team = validTeam(p);
    const slots = charmSlots(p);
    const byId = new Map(p.charms.chest.map((c) => [c.id, c]));
    const styles = STYLES.map((s) => ({ s, n: s.species.filter((sp) => team.includes(sp)).length })).filter((x) => x.n >= 2);
    setKids(body, 
      h('div', { class: 'panel-head' }, h('h2', null, 'Collars'), btn('Charm Chest', () => chestPanel(app, { onChange: () => {
        onChange();
        draw();
      } })), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })),
      h('p', { class: 'muted' }, `Each pet on your team wears up to ${slots} charm${slots > 1 ? 's' : ''}. Tap a hook to choose one.`),
      styles.length ? h('div', { class: 'row', style: 'margin-bottom:8px' }, styles.map(({ s, n }) => h('span', { class: 'tag', style: `border:2px solid ${s.color}` }, `${s.name} ${n}/4`))) : null,
      h(
        'div',
        { class: 'list' },
        team.map((sp) =>
          h(
            'div',
            { class: 'item' },
            critterPic(sp),
            h('div', { class: 'grow' }, h('h4', null, SPECIES_BY_ID[sp]!.name), h('p', null, STYLES.filter((s) => s.species.includes(sp)).map((s) => s.name).join(' · ') || ' ')),
            Array.from({ length: slots }, (_, i) => {
              const c = byId.get((p.charms.worn[sp] ?? [])[i] ?? -1);
              return h('button', { class: 'btn', type: 'button', 'aria-label': c ? `${c.name}: change` : 'Empty hook', style: 'min-width:56px;min-height:56px;padding:2px', on: { click: () => chestPanel(app, { pick: { sp, slot: Math.min(i, (p.charms.worn[sp] ?? []).length) }, onChange: () => {
                onChange();
                draw();
              } }) } }, c ? charmIcon(c, 'sm') : h('span', { style: 'font-size:1.4rem;opacity:.5' }, '+'));
            }),
          ),
        ),
      ),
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
