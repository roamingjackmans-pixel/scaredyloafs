// The village's panels: Workshop, Schoolhouse, Nursery, Lookout Tree, Field Journal, level & team picker, settings
// (with saves), chores (garden, pantry sorting, brushing), decorating and help.
import { audio } from '../audio/audio';
import { tip } from './tips';
import { picnicPanel } from './picnic';
import { replayRunTutorial, replayTownTour } from './tutorial';
import type { App } from '../app';
import { B } from '../data/balance';
import { BIG_ONES, BIG_ONE_BY_ID } from '../data/bigones';
import { COMBOS } from '../data/combos';
import { DECOR, DECOR_BY_ID, GARDEN_DECOR, PANTRY_DECOR } from '../data/decor';
import { TOWN_CATEGORIES, TOWN_STYLES, type TownCategory } from '../data/town';
import { LEVELS, LEVEL_BY_ID, REGIONS } from '../data/levels';
import { PREDATORS } from '../data/predators';
import { RESEARCH, RESEARCH_BY_ID } from '../data/research';
import { COLORINGS, SPECIES, SPECIES_BY_ID } from '../data/species';
import { SCENES } from '../data/story';
import { arrowFor, DAY_TIMES } from '../data/daytime';
import { TREATS } from '../data/treats';
import type { WorkshopTrack } from '../data/types';
import { SCARE_TYPES } from '../data/types';
import { WORKSHOP } from '../data/workshop';
import {
  adoptVisitor, buildSetup, buyTrack, canBuy, cancelQueued, features, friendLevel, isCleared, isUnlocked, leaderName, leaderOf, leaderSpecies, levelRec,
  researchAvailable, researchCost, researchMs, researchSlots, startResearch, teamSize, trackCost, trackEffect, trackLevel, trackMaxed, trackUnlocked,
  mightFor, minTeam, pickedTeam, unlockedSpecies, validTeam, xpForLevel,
} from '../core/meta';
import { fmt, fmtMult, fmtTime } from '../core/num';
import { Run } from '../core/run';
import { scarePerSec } from '../core/stats';
import { defaultProfile, defaultSettings, type Profile } from '../core/profile';
import { unwrap, wrap } from '../core/save';
import { critterPortrait } from '../render/sprites/critters';
import { bigOnePortrait, predatorPortrait } from '../render/sprites/predators';
import { critterPic, pic, typeTag } from './common';
import { btn, clear, h, icon, put, slider, toggle, TYPE_NAME, typeIcon } from './dom';
import { nav } from './nav';
import { playScene } from './story';
import { accountTab } from './account';
import { stylesOf } from '../data/styles';

type Close = () => void;

function head(title: string, close: () => void, extra?: HTMLElement): HTMLElement {
  return h('div', { class: 'panel-head' }, h('h2', null, title), extra ?? null, btn(icon('close'), close, 'ghost', { 'aria-label': 'Close' }));
}

function tabs(names: string[], current: number, pick: (i: number) => void): HTMLElement {
  return h('div', { class: 'tabs', role: 'tablist' }, names.map((n, i) => btn(n, () => pick(i), i === current ? 'primary' : '', { role: 'tab', 'aria-selected': String(i === current) })));
}

function openPanel(app: App, build: (close: Close, redraw: () => void) => HTMLElement, cls = 'tall'): Close {
  const body = h('div');
  let close: Close = () => {};
  const redraw = (): void => {
    const top = body.parentElement?.scrollTop ?? 0;
    body.replaceChildren(build(close, redraw));
    if (body.parentElement) body.parentElement.scrollTop = top;
  };
  close = app.layers.sheet(body, { cls, modalBack: true });
  redraw();
  return close;
}

// ---------------------------------------------------------------------------------------------------- workshop

function effectText(t: WorkshopTrack, lv: number): string {
  const e = trackEffect(t, lv);
  const k = String(t.per.k);
  const [stat, type] = k.split('.');
  const label = type ? TYPE_NAME[type as keyof typeof TYPE_NAME] : { might: 'might', bumpAll: 'stampede bumps', bounty: 'berries', callCost: 'call cost', boostCost: 'boost cost', waveBonus: 'wave bonus', startBerries: 'starting berries', pantry: 'pantry snacks', restock: 'restock per wave', invites: 'starting invites', inviteEvery: 'waves between invites', rerolls: 'treat rerolls', heightCap: 'stack height', teamSize: 'team size', treatChoices: 'treats to choose from' }[stat!] ?? stat;
  if (e.x !== undefined) return `${fmtMult(e.x)} ${label}`;
  const a = e.a ?? 0;
  return `${a > 0 ? '+' : ''}${Number.isInteger(a) ? a : a.toFixed(1)} ${label}`;
}

export function workshopPanel(app: App, onChange: () => void): Close {
  let tab = 0;
  const groups: { id: WorkshopTrack['group']; name: string }[] = [
    { id: 'scare', name: 'Scaring' },
    { id: 'economy', name: 'Berries' },
    { id: 'pantry', name: 'Pantry' },
    { id: 'tools', name: 'Tools' },
    { id: 'big', name: 'Big unlocks' },
  ];
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const list = h('div', { class: 'list' });
    for (const t of WORKSHOP.filter((w) => w.group === groups[tab]!.id)) {
      const lv = trackLevel(p, t.id);
      const maxed = trackMaxed(p, t);
      const unlocked = trackUnlocked(p, t);
      const cost = trackCost(p, t);
      const cur = t.currency === 'acorns' ? 'acorn' : 'pebble';
      list.appendChild(
        h(
          'div',
          { class: `item ${unlocked ? '' : 'locked'}` },
          t.group === 'scare' && String(t.per.k).includes('.') ? typeIcon(String(t.per.k).split('.')[1] as 'loud', true) : icon(t.currency === 'pebbles' ? 'star' : 'home'),
          h('div', { class: 'grow' }, h('h4', null, `${t.name} `, tip(h('span', { class: 'muted' }, `Lv ${lv}`), 'trackLevel')), h('p', null, t.text), h('p', null, lv ? `Now ${effectText(t, lv)}` : 'Not built yet', maxed ? '' : ` → ${effectText(t, lv + 1)}`), !unlocked ? h('p', null, `Opens after ${LEVEL_BY_ID[t.unlock!]!.name}.`) : null),
          maxed
            ? h('span', { class: 'tag' }, 'All done')
            : btn(h('span', { class: 'row', style: 'gap:3px' }, icon(cur), fmt(cost)), () => {
                if (buyTrack(p, t.id)) {
                  audio.play('buy');
                  onChange();
                  redraw();
                }
              }, canBuy(p, t) ? 'primary' : '', { disabled: !unlocked }),
        ),
      );
    }
    const cheapest = btn('Buy the cheapest, again and again', () => {
      let n = 0;
      for (let guard = 0; guard < 500; guard++) {
        const opts = WORKSHOP.filter((t) => t.currency === 'acorns' && canBuy(p, t)).sort((a, b) => trackCost(p, a) - trackCost(p, b));
        if (!opts.length) break;
        buyTrack(p, opts[0]!.id);
        n++;
      }
      if (n) {
        audio.play('buy');
        app.layers.toast(`${n} upgrade${n === 1 ? '' : 's'} built.`);
        onChange();
        redraw();
      } else app.layers.toast('Nothing affordable just yet.');
    }, 'mint wide');
    return h(
      'div',
      null,
      head('Workshop', close, tip(h('span', { class: 'chip' }, icon('acorn'), fmt(p.acorns)), 'acorns')),
      h('p', { class: 'muted' }, 'Permanent upgrades. Every run pays acorns: the farther you get, the more you earn.'),
      tabs(groups.map((g) => g.name), tab, (i) => {
        tab = i;
        redraw();
      }),
      tab < 4 ? cheapest : h('p', { class: 'muted' }, 'Big unlocks cost shiny pebbles, from new best waves, milestones and star tiers.'),
      list,
    );
  });
}

// ---------------------------------------------------------------------------------------------------- school

export function schoolPanel(app: App, onChange: () => void): Close {
  let timer = 0;
  const close = openPanel(app, (close, redraw) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.body.contains(slots)) redraw();
    }, 1000) as unknown as number;
    const p = app.profile;
    const now = Date.now();
    const n = researchSlots(p);
    const f = features(p);
    const slots = h('div', { class: 'list' });
    for (let i = 0; i < n; i++) {
      const job = p.research.slots[i];
      const q = p.research.queues[i] ?? [];
      if (job) {
        const r = RESEARCH_BY_ID[job.id]!;
        const left = Math.max(0, job.start + job.dur - now);
        slots.appendChild(
          h(
            'div',
            { class: 'item' },
            icon('clock'),
            h('div', { class: 'grow' }, h('h4', null, `${r.name}${(r.levels ?? 1) > 1 ? ` ${job.level}` : ''}`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, ((now - job.start) / job.dur) * 100)}%` })), h('p', null, `${fmtTime(left / 1000)} left`, q.length ? ` · then ${q.map((id) => RESEARCH_BY_ID[id]!.name).join(', ')}` : '')),
            q.length ? btn('Unqueue', () => {
              cancelQueued(p, i, q.length - 1);
              redraw();
            }, 'ghost', { style: 'font-size:.8rem' }) : null,
          ),
        );
      } else slots.appendChild(h('div', { class: 'item' }, icon('clock'), h('div', { class: 'grow' }, h('h4', null, `Slot ${i + 1} is free`), h('p', null, 'Pick something to study below.'))));
    }
    const list = h('div', { class: 'list' });
    const avail = RESEARCH.filter((r) => researchAvailable(p, r));
    avail.sort((a, b) => a.tier - b.tier || researchCost(p, a) - researchCost(p, b));
    for (const r of avail) {
      const cost = researchCost(p, r);
      const lv = p.research.done[r.id] ?? 0;
      const free = p.research.slots.findIndex((s, i) => !s && i < n);
      const queueSlot = f.has('queue') ? p.research.queues.findIndex((q, i) => i < n && q.length < B.researchQueue - 1) : -1;
      const slot = free >= 0 ? free : queueSlot;
      list.appendChild(
        h(
          'div',
          { class: 'item' },
          tip(h('span', { class: 'tag' }, `T${r.tier}`), 'tier'),
          h('div', { class: 'grow' }, h('h4', null, r.name, (r.levels ?? 1) > 1 ? h('span', { class: 'muted' }, ` ${lv}/${r.levels}`) : null), h('p', null, r.text), h('p', null, `${fmtTime(researchMs(p, r) / 1000)}`)),
          btn(h('span', { class: 'row', style: 'gap:3px' }, icon('acorn'), fmt(cost)), () => {
            if (slot < 0) {
              app.layers.toast(f.has('queue') ? 'Every slot and queue is busy.' : 'Every slot is busy. (Lesson Plans lets you queue.)');
              return;
            }
            if (startResearch(p, r.id, slot, Date.now())) {
              audio.play('buy');
              onChange();
              redraw();
            } else app.layers.toast('Not enough acorns yet.');
          }, p.acorns >= cost && slot >= 0 ? 'primary' : ''),
        ),
      );
    }
    const done = RESEARCH.filter((r) => (p.research.done[r.id] ?? 0) > 0);
    return h(
      'div',
      null,
      head('Schoolhouse', close, tip(h('span', { class: 'chip' }, icon('acorn'), fmt(p.acorns)), 'acorns')),
      h('p', { class: 'muted' }, 'Research keeps going while the game is closed (a few hours at most), and finished work waits for you.'),
      slots,
      h('h3', null, 'Study next'),
      avail.length ? list : h('p', { class: 'muted' }, 'Everything available is underway or done. Clearing new places brings new subjects.'),
      done.length ? h('h3', null, 'Learned') : null,
      done.length ? h('div', { class: 'row' }, done.map((r) => h('span', { class: 'tag' }, `${r.name}${(r.levels ?? 1) > 1 ? ` ${p.research.done[r.id]}` : ''}`))) : null,
    );
  });
  return () => {
    clearTimeout(timer);
    close();
  };
}

// ---------------------------------------------------------------------------------------------------- nursery

export function nurseryPanel(app: App, onChange: () => void): Close {
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const visitors = h('div', { class: 'list' });
    p.visitors.pending.forEach((v, i) => {
      const sp = leaderSpecies(v.leader);
      const def = SPECIES_BY_ID[sp]!;
      const l = def.leaders.find((x) => x.id === v.leader)!;
      visitors.appendChild(
        h(
          'div',
          { class: 'item' },
          critterPic(sp, '', v.coloring),
          h('div', { class: 'grow' }, h('h4', null, `${l.name} the ${def.name.toLowerCase()}`, v.coloring ? h('span', { class: 'tag', style: 'margin-left:6px' }, COLORINGS.find((c) => c.id === v.coloring)!.name) : null), h('p', null, l.bio), h('p', null, `${l.quirk.name}: ${l.quirk.text}`)),
          btn('Adopt', () => {
            adoptVisitor(p, i);
            audio.play('levelup');
            app.layers.toast(`${l.name} moved in!`, 'combo');
            onChange();
            redraw();
          }, 'primary'),
        ),
      );
    });
    const species = h('div', { class: 'list' });
    for (const s of SPECIES) {
      const u = p.species[s.id];
      if (!u?.unlocked) {
        const lvl = LEVELS.find((l) => l.recruit === s.id);
        species.appendChild(h('div', { class: 'item locked' }, pic(critterPortrait(s.id, 3), 'silhouette'), h('div', { class: 'grow' }, h('h4', null, '???'), h('p', null, lvl ? `Joins when you clear ${lvl.name}.` : 'Joins later.'))));
        continue;
      }
      const leaders = s.leaders.filter((l) => p.critters[l.id]?.adopted);
      const cur = leaderOf(p, s.id);
      const c = p.critters[cur];
      species.appendChild(
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'row' }, critterPic(s.id, '', c?.coloring), h('div', { class: 'grow' }, h('h4', null, s.plural, ' ', typeTag(s.top.type)), h('p', { class: 'muted', style: 'font-size:.82rem;margin:2px 0' }, `Top: ${s.top.name} · Middle: ${s.middle.name} · Base: ${s.base.name}`))),
          h(
            'div',
            { class: 'row', style: 'margin-top:6px' },
            leaders.map((l) => {
              const cr = p.critters[l.id]!;
              return btn(h('span', { class: 'stack' }, h('span', null, l.name), h('small', null, `Lv ${cr.level}`)), () => {
                p.species[s.id]!.leader = l.id;
                audio.play('tap');
                redraw();
              }, l.id === cur ? 'primary' : '', { title: `${l.quirk.name}: ${l.quirk.text}` });
            }),
            h('span', { class: 'muted', style: 'font-size:.8rem' }, `${leaders.length} of ${s.leaders.length} met`),
          ),
          c ? h('div', { style: 'margin-top:6px' }, h('p', { style: 'margin:2px 0;font-size:.85rem' }, h('b', null, `${leaderName(cur)} leads: `), s.leaders.find((l) => l.id === cur)!.quirk.text), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, (c.xp / xpForLevel(c.level)) * 100)}%` })), h('p', { class: 'muted', style: 'font-size:.75rem;margin:2px 0' }, `Level ${c.level}: ${fmtMult(Math.pow(1 + B.leaderMight, c.level - 1))} might for all ${s.plural.toLowerCase()}${c.coloring ? ' (and a rare coat)' : ''}`)) : null,
        ),
      );
    }
    return h(
      'div',
      null,
      head('Nursery', close),
      p.visitors.pending.length ? h('h3', null, 'Visitors at the gate') : null,
      p.visitors.pending.length ? visitors : h('p', { class: 'muted' }, 'Named critters wander in after runs. A new visitor comes at least every few runs.'),
      h('h3', null, 'Critters'),
      species,
    );
  });
}

// ---------------------------------------------------------------------------------------------------- lookout

export function lookoutPanel(app: App): Close {
  let tab = 0;
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const body = h('div', { class: 'list' });
    if (tab === 0) {
      for (const r of REGIONS) {
        body.appendChild(h('h3', null, r.name));
        for (const l of LEVELS.filter((x) => x.region === r.id)) {
          const rec = levelRec(p, l.id);
          const open = isUnlocked(p, l.id);
          body.appendChild(h('div', { class: `item ${open ? '' : 'locked'}` }, h('div', { class: 'grow' }, h('h4', null, open ? l.name : '???'), h('p', null, open ? `Best wave ${rec.best[0]} · ${rec.runs} runs` : 'Not found yet')), h('div', { class: 'row', style: 'gap:2px' }, [1, 2, 3].map((s) => (rec.cleared[s] ? icon('star') : h('span', { class: 'muted' }, '☆'))))));
        }
      }
    } else if (tab === 1) {
      const t = p.totals;
      const stat = (k: string, v: string): HTMLElement => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('h4', null, k)), h('b', null, v));
      put(body, 
        stat('Runs', fmt(t.runs)),
        stat('Predators sent home for a nap', fmt(t.scared)),
        stat('Biggest stampede', `×${t.bestChain}`),
        stat('Merges', fmt(t.merges)),
        stat('Big Ones befriended', `${p.bigOnes.length} of ${BIG_ONES.length}`),
        stat('Acorns earned', fmt(t.acorns)),
        stat('Pebbles earned', fmt(t.pebbles)),
        stat('Combos found', `${p.journal.combos.length} of ${COMBOS.length}`),
        stat('Critters met', `${Object.keys(p.critters).length}`),
      );
    } else if (tab === 2) {
      if (!p.history.length) body.appendChild(h('p', { class: 'muted' }, 'Your runs will be written here.'));
      for (const r of p.history)
        body.appendChild(h('div', { class: 'item' }, h('div', { class: 'grow' }, h('h4', null, `${LEVEL_BY_ID[r.level]?.name ?? r.level}${r.star ? ' ' + '★'.repeat(r.star) : ''}: wave ${r.wave}`, r.cleared ? h('span', { class: 'tag', style: 'margin-left:6px' }, 'cleared') : null), h('p', null, `${new Date(r.at).toLocaleString()} · +${fmt(r.acorns)} acorns · ${fmt(r.scared)} sent home · ×${r.chain} stampede · ${Math.round(r.minutes)} min`))));
    } else {
      const pairs = Object.entries(p.friends).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      if (!pairs.length) body.appendChild(h('p', { class: 'muted' }, 'Leaders whose cousins stack or stand together become friends over time.'));
      for (const [k, v] of pairs.slice(0, 40)) {
        const [a, b] = k.split('|') as [string, string];
        const lv = friendLevel(v);
        const next = lv === 0 ? B.friends : lv === 1 ? B.bestFriends : v;
        body.appendChild(h('div', { class: 'item' }, critterPic(a, 'sm'), critterPic(b, 'sm'), h('div', { class: 'grow' }, h('h4', null, `${leaderName(leaderOf(p, a))} & ${leaderName(leaderOf(p, b))}`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, (v / next) * 100)}%` })), h('p', null, lv === 2 ? `Best Friends: ${fmtMult(B.bestFriendMult)} when together` : lv === 1 ? `Friends: ${fmtMult(B.friendMult)} when together` : 'Getting to know each other'))));
      }
    }
    return h('div', null, head('Lookout Tree', close), tabs(['Records', 'Stats', 'History', 'Friends'], tab, (i) => {
      tab = i;
      redraw();
    }), body);
  });
}

// ---------------------------------------------------------------------------------------------------- journal

export function journalPanel(app: App): Close {
  let tab = 0;
  let detail: string | null = null;
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const body = h('div');
    const back = (): HTMLButtonElement => btn(h('span', { class: 'row' }, icon('back'), 'Back'), () => {
      detail = null;
      redraw();
    }, 'ghost');
    if (tab === 0) {
      if (detail) {
        const s = SPECIES_BY_ID[detail]!;
        put(body, back(), h('div', { class: 'row' }, pic(critterPortrait(s.id, 4), 'lg'), h('div', { class: 'grow' }, h('h3', null, s.plural), typeTag(s.top.type))), h('p', null, s.journal), h('p', null, h('b', null, 'Playstyles: '), stylesOf(s.id).map((x) => x.name).join(' and ') || 'none'), h('p', null, h('b', null, `Top, ${s.top.name}: `), s.top.text), h('p', null, h('b', null, `Middle, ${s.middle.name}: `), s.middle.text), h('p', null, h('b', null, `Base, ${s.base.name}: `), s.base.text), h('h3', null, 'Named critters'), ...s.leaders.map((l) => (p.critters[l.id] ? h('p', null, h('b', null, `${l.name}: `), `${l.bio} ${l.quirk.name}: ${l.quirk.text}`) : h('p', { class: 'muted' }, '??? (not met yet)'))));
      } else {
        const known = SPECIES.filter((s) => p.journal.critters.includes(s.id) || p.species[s.id]?.unlocked);
        put(body, h('p', { class: 'muted' }, `${known.length} of ${SPECIES.length} critters`), h('div', { class: 'jgrid' }, SPECIES.map((s) => {
          const k = known.includes(s);
          return h('button', { class: 'jcell', type: 'button', on: { click: () => {
            if (k) {
              detail = s.id;
              redraw();
            }
          } } }, pic(critterPortrait(s.id, 3), k ? '' : 'silhouette'), k ? s.name : '???');
        })));
      }
    } else if (tab === 1) {
      if (detail) {
        const d = PREDATORS.find((x) => x.id === detail)!;
        const seen = p.journal.observed[d.id] ?? [];
        put(body, back(), h('div', { class: 'row' }, pic(predatorPortrait(d.id, 2), 'lg'), h('h3', { class: 'grow' }, d.plural)), h('p', null, d.journal.text), h('h3', null, `Seen ${seen.length} of ${d.journal.behaviours.length} behaviours`), ...d.journal.behaviours.map((b) => (seen.includes(b.id) ? h('p', null, `• ${b.text}`) : h('p', { class: 'muted' }, '• ???'))));
      } else {
        put(body, h('p', { class: 'muted' }, `${p.journal.preds.length} of ${PREDATORS.length} predators met. Behaviours fill in as you see them happen.`), h('div', { class: 'jgrid' }, PREDATORS.map((d) => {
          const k = p.journal.preds.includes(d.id);
          return h('button', { class: 'jcell', type: 'button', on: { click: () => {
            if (k) {
              detail = d.id;
              redraw();
            }
          } } }, pic(predatorPortrait(d.id, 1), k ? '' : 'silhouette'), k ? d.name : '???');
        })));
      }
    } else if (tab === 2) {
      put(body, h('p', { class: 'muted' }, `${p.bigOnes.length} of ${BIG_ONES.length} Big Ones befriended`));
      for (const b of BIG_ONES) {
        const k = p.bigOnes.includes(b.id);
        body.appendChild(h('div', { class: `item ${k ? '' : 'locked'}`, style: 'margin-bottom:8px' }, pic(bigOnePortrait(b.id, 1), k ? '' : 'silhouette'), h('div', { class: 'grow' }, k ? [h('h4', null, `${b.name}, ${b.title}`), h('p', null, b.personality), h('p', null, `Big Friend: ${b.ability.name}. ${b.ability.text}`), h('p', null, `At home: ${b.home.name}. ${b.home.text}`)] : [h('h4', null, '???'), h('p', null, 'Not befriended yet.')])));
      }
    } else if (tab === 3) {
      const found = COMBOS.filter((c) => p.journal.combos.includes(c.id));
      put(body, h('p', { class: 'muted' }, `${found.length} of ${COMBOS.length} combos found`), h('div', { class: 'jgrid' }, COMBOS.map((c) => {
        const k = found.includes(c);
        return h('div', { class: 'jcell', style: k ? '' : 'opacity:.55' }, h('div', { style: 'font-size:1.6rem;line-height:1' }, k ? '★' : '?'), k ? c.name : '???', k ? h('span', { class: 'muted', style: 'font-weight:600;font-size:.72rem' }, c.text) : null);
      })));
    } else {
      const seen = SCENES.filter((s) => p.journal.scenes.includes(s.id));
      put(body, h('p', { class: 'muted' }, `${seen.length} of ${SCENES.length} scenes`));
      for (const s of SCENES)
        body.appendChild(
          seen.includes(s)
            ? btn(s.title, () => {
                close();
                playScene(app.root, p, s.id, () => {});
              }, 'wide', { style: 'margin-bottom:6px;justify-content:flex-start' })
            : h('div', { class: 'item locked', style: 'margin-bottom:6px' }, '???'),
        );
    }
    return h('div', null, head('Field Journal', close), tabs(['Critters', 'Predators', 'Big Ones', 'Combos', 'Story'], tab, (i) => {
      tab = i;
      detail = null;
      redraw();
    }), body);
  });
}

// ---------------------------------------------------------------------------------------------------- levels & team

export function levelsPanel(app: App, start: (level: string, star: number) => void): Close {
  let picked = app.profile.lastLevel && isUnlocked(app.profile, app.profile.lastLevel) ? app.profile.lastLevel : 'l1';
  let star = 0;
  let step: 'level' | 'team' = 'level';
  // a new step starts at the top of the panel
  const toTop = (): void => {
    const sheets = document.querySelectorAll('.sheet');
    const sh = sheets[sheets.length - 1];
    if (sh) sh.scrollTop = 0;
  };
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    if (step === 'level') {
      const body = h('div', { class: 'list' });
      for (const r of REGIONS) {
        body.appendChild(h('h3', null, r.name));
        for (const l of LEVELS.filter((x) => x.region === r.id)) {
          const open = isUnlocked(p, l.id);
          const rec = levelRec(p, l.id);
          body.appendChild(
            h(
              'button',
              { class: `item btn ${picked === l.id ? 'sel' : ''} ${open ? '' : 'locked'}`, type: 'button', style: 'justify-content:flex-start;text-align:left;width:100%', disabled: !open, on: { click: () => {
                picked = l.id;
                star = 0;
                redraw();
              } } },
              h('div', { class: 'grow' }, h('h4', null, open ? l.name : '???', rec.cleared[0] ? h('span', { class: 'tag', style: 'margin-left:6px' }, 'befriended ' + BIG_ONE_BY_ID[l.bigOne]!.name) : null), h('p', null, open ? l.blurb : 'Clear the level before to find this place.'), open ? h('p', null, `Best wave ${rec.best[0]}`) : null),
              h('div', { class: 'row', style: 'gap:2px' }, [1, 2, 3].map((s) => (rec.cleared[s] ? icon('star') : h('span', { class: 'muted' }, '☆')))),
            ),
          );
        }
      }
      const L = LEVEL_BY_ID[picked]!;
      const rec = levelRec(p, picked);
      const starRow = rec.cleared[0]
        ? h('div', null, h('h3', null, 'Star tiers'), h('div', { class: 'row' }, [0, 1, 2, 3].map((s) => btn(s === 0 ? 'Normal' : '★'.repeat(s), () => {
            star = s;
            redraw();
          }, star === s ? 'primary' : '', { disabled: s > 0 && !rec.cleared[s - 1] }))), star > 0 ? h('p', { class: 'muted' }, `${L.stars[star - 1]!.name}: ${L.stars[star - 1]!.text} Best wave ${rec.best[star]}. ${rec.cleared[star] ? 'Cleared!' : `First clear: +${L.stars[star - 1]!.pebbles} pebbles.`}`) : null)
        : null;
      return h('div', null, head('Where to?', close), body, starRow, h('div', { style: 'position:sticky;bottom:-12px;background:var(--panel2);padding:8px 0' }, btn(`Choose the team for ${L.name}`, () => {
        step = 'team';
        // start from a full team; taking someone off then leaves a gap to fill
        p.team = validTeam(p);
        redraw();
        toTop();
      }, 'primary big wide')));
    }
    // team
    const n = Math.min(teamSize(p), unlockedSpecies(p).length);
    const least = minTeam(p);
    const team = pickedTeam(p);
    const unlocked = unlockedSpecies(p);
    const grid = h('div', { class: 'grid2 team-grid' });
    const mights = mightFor(p);
    // every critter's scare on this level with today's upgrades, charms and leaders (a run that is never played)
    const setup = buildSetup(p, { levelId: picked, star, seed: 1 });
    setup.team = unlocked.map((sp) => ({ sp, leader: leaderOf(p, sp) }));
    const preview = Run.create(setup);
    for (const sp of unlocked) {
      const s = SPECIES_BY_ID[sp]!;
      const on = team.includes(sp);
      const lead = leaderOf(p, sp);
      const quirk = s.leaders.find((l) => l.id === lead)?.quirk;
      const t = s.top.type;
      const sc = B.scare;
      const reach = t === 'spooky' ? `Scares through its ${s.top.shadow} shadow` : `Reach ${sc[t].reach} · acts every ${sc[t].every} s${t === 'loud' ? ' · hits all in reach' : ''}`;
      const job = (label: string, j: { name: string; text: string }): HTMLElement => h('div', { class: 'tjob' }, h('b', null, `${label} `), `${j.name}: ${j.text}`);
      const alone = preview.previewStack([{ uid: 1, sp, lv: 1 }]);
      const three = preview.previewStack([1, 2, 3].map((uid) => ({ uid, sp, lv: 1 })));
      grid.appendChild(
        h(
          'button',
          { class: `item btn team-card ${on ? 'sel' : ''}`, type: 'button', 'aria-pressed': String(on), on: { click: () => {
            // tap a teammate to take them off, then tap someone else to bring them in
            const t = pickedTeam(p);
            if (t.includes(sp)) p.team = t.filter((x) => x !== sp);
            else if (t.length < n) p.team = [...t, sp];
            else app.layers.toast(`Your team holds ${n}${teamSize(p) < 8 ? ' (a Bigger Picnic Rug in the Workshop makes room for more)' : ''}. Tap a teammate to take them off first.`);
            audio.play('tap');
            redraw();
          } } },
          h(
            'div',
            { class: 'row', style: 'gap:8px;align-items:center' },
            critterPic(sp, 'sm', p.critters[lead]?.coloring),
            h('div', { class: 'grow' }, h('div', { style: 'font-weight:800' }, s.name, ' ', typeTag(t)), h('div', { class: 'muted', style: 'font-size:.75rem' }, `Might ${fmtMult(s.might * (mights[sp] ?? 1))} · led by ${leaderName(lead)}, Lv ${p.critters[lead]?.level ?? 1}`)),
            h('span', { class: `tag ${on ? 'mult' : ''}`, style: 'font-size:.72rem' }, on ? '✓ On the team' : 'Tap to add'),
          ),
          h(
            'div',
            { class: 'tscare' },
            h('span', null, h('b', null, 'Scare '), `${fmt(alone.power)} alone`, h('span', { class: 'muted' }, ` (${fmt(scarePerSec(alone))}/s)`)),
            h('span', null, h('b', null, 'Stack of 3 '), fmt(three.power), h('span', { class: 'muted' }, ` (${fmt(scarePerSec(three))}/s${t !== 'loud' && t !== 'spooky' && three.targets > 1 ? `, hits ${Math.round(three.targets)} at once` : ''})`)),
          ),
          h('div', { class: 'muted', style: 'font-size:.75rem;margin:2px 0 2px' }, reach),
          job('Top', s.top),
          job('Middle', s.middle),
          job('Base', s.base),
          quirk ? h('div', { class: 'tjob' }, h('b', null, 'Quirk '), `${quirk.name}: ${quirk.text}`, h('span', { class: 'muted' }, ' (once per stack)')) : null,
        ),
      );
    }
    const friends = p.bigOnes.length
      ? h('div', null, h('h3', null, 'Big Friend'), h('div', { class: 'row' }, p.bigOnes.map((id) => btn(h('span', { class: 'row' }, pic(bigOnePortrait(id, 1), 'sm'), BIG_ONE_BY_ID[id]!.name), () => {
          p.bigFriend = id;
          redraw();
        }, p.bigFriend === id ? 'primary' : ''))), p.bigFriend ? h('p', { class: 'muted' }, `${BIG_ONE_BY_ID[p.bigFriend]!.ability.name}: ${BIG_ONE_BY_ID[p.bigFriend]!.ability.text}`) : null)
      : null;
    const f = features(p);
    const best = levelRec(p, picked).best[star] ?? 0;
    const scout = f.has('scouting') && best >= 10 ? h('div', { class: 'setting' }, h('label', null, `Scouting: start at wave ${Math.max(1, Math.floor(best * B.scoutFrac))}`), toggle(p.auto.scouting, (v) => (p.auto.scouting = v), 'Scouting')) : null;
    const types = new Set(team.map((sp) => SPECIES_BY_ID[sp]!.top.type));
    // the time of day: which way shadows fall this run (sunny levels; lantern light and night tiers decide for you)
    const L = LEVEL_BY_ID[picked]!;
    const night = !!L.light.lanterns || L.twists.some((t) => t.kind === 'night') || (star > 0 && L.stars[star - 1]!.twists.some((t) => t.kind === 'night'));
    const pick = p.sunPick[picked] ?? 'usual';
    const timeBtn = (id: string, label: string, arrow: string): HTMLButtonElement => btn(h('span', { class: 'stack' }, h('span', { style: 'font-size:1.25rem;line-height:1' }, arrow), h('small', null, label)), () => {
      if (id === 'usual') delete p.sunPick[picked];
      else p.sunPick[picked] = id;
      audio.play('tap');
      redraw();
    }, pick === id ? 'primary' : '', { style: 'min-height:52px;padding:4px 6px', 'aria-pressed': String(pick === id), 'aria-label': `${label}: shadows fall ${arrow}` });
    const daytime = night
      ? h('div', null, h('h3', null, 'Time of day'), h('p', { class: 'muted' }, 'Night here: shadows fall away from the lanterns.'))
      : h(
          'div',
          null,
          h('h3', null, 'Time of day'),
          h('p', { class: 'muted', style: 'margin-top:0' }, 'Pick when to play: the arrow is the way shadows fall. Spooky stacks scare through their shadows, so throw them across the path.'),
          h('div', { class: 'daytimes' }, timeBtn('usual', 'Usual', arrowFor(L.light.sun ?? 90)), DAY_TIMES.map((d) => timeBtn(d.id, d.name, d.arrow))),
        );
    return h(
      'div',
      null,
      head(`Team for ${LEVEL_BY_ID[picked]!.name}`, close),
      h('p', { class: 'muted' }, `${n > least ? `Choose ${least} to ${n}` : `Choose ${n}`} (${team.length} picked). To swap, tap a teammate to take them off, then tap who you'd like instead.${n > least ? ' More species means more perks to mix in a stack, but calls are less predictable.' : ''} Scare is worked out for this level with your upgrades and charms: a critter alone, and a stack of three of it (so its middle and base count too); /s is against one predator. Calls bring a random critter from your team; each is led by a named critter whose quirk helps that whole species. Types: `, SCARE_TYPES.filter((t) => types.has(t)).map((t) => typeIcon(t, true))),
      grid,
      daytime,
      friends,
      scout,
      h('div', { class: 'row', style: 'position:sticky;bottom:-12px;background:var(--panel2);padding:8px 0' }, btn(h('span', { class: 'row' }, icon('back'), 'Places'), () => {
        step = 'level';
        redraw();
        toTop();
      }, 'big'), team.length >= least
        ? btn('Off we go!', () => {
            close();
            start(picked, star);
          }, 'primary big grow')
        : btn(`Pick ${least - team.length} more`, () => undefined, 'primary big grow', { disabled: true })),
    );
  });
}

// ---------------------------------------------------------------------------------------------------- settings

export function settingsPanel(app: App, after?: () => void, startTab = 0): Close {
  let tab = startTab;
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const s = p.settings;
    const set = (): void => {
      app.applySettings();
      after?.();
    };
    const row = (label: string, ctl: HTMLElement, note?: string): HTMLElement => h('div', null, h('div', { class: 'setting' }, h('label', null, label), ctl), note ? h('p', { class: 'muted', style: 'font-size:.8rem;margin:2px 0 6px' }, note) : null);
    const choice = <T extends string | number>(vals: T[], cur: T, names: string[], on: (v: T) => void): HTMLElement => h('div', { class: 'row', style: 'gap:4px' }, vals.map((v, i) => btn(names[i]!, () => {
      on(v);
      set();
      redraw();
    }, v === cur ? 'primary' : '', { style: 'min-height:40px;padding:4px 10px' })));
    const body = h('div');
    if (tab === 0) {
      put(body, 
        btn(s.lowStim ? 'Low-stim is on (tap to undo)' : 'Low-stim: calm everything at once', () => {
          s.lowStim = !s.lowStim;
          if (s.lowStim) Object.assign(s, { reducedMotion: true, particles: 0.2, pops: 'none', sfx: Math.min(s.sfx, 0.3), music: Math.min(s.music, 0.3), haptics: 0, palette: 'dim', brightness: Math.min(s.brightness, 0.85) });
          else Object.assign(s, { reducedMotion: false, particles: 0.8, pops: 'all', palette: 'normal', brightness: 1 });
          set();
          redraw();
        }, s.lowStim ? 'mint wide' : 'wide'),
        row('Text size', choice([0.9, 1, 1.15, 1.3, 1.5], s.textSize, ['S', 'M', 'L', 'XL', 'XXL'], (v) => (s.textSize = v))),
        row('Colours', choice(['normal', 'dim', 'night'], s.palette, ['Warm', 'Dim', 'Extra dim'], (v) => (s.palette = v as 'normal'))),
        row('Brightness', slider(s.brightness, 0.5, 1, 0.05, (v) => {
          s.brightness = v;
          set();
        }, 'Brightness')),
        row('Reduced motion', toggle(s.reducedMotion, (v) => {
          s.reducedMotion = v;
          set();
        }, 'Reduced motion'), 'No sway, no drops, no tumbles.'),
        row('Particles', slider(s.particles, 0, 1, 0.1, (v) => {
          s.particles = v;
          set();
        }, 'Particles')),
        row('Number pops', choice(['all', 'few', 'none'], s.pops, ['All', 'Few', 'None'], (v) => (s.pops = v as 'all'))),
        row('Screen shake', toggle(s.shake, (v) => {
          s.shake = v;
          set();
        }, 'Screen shake'), 'Off by default. (Scaredy Loafs never flashes the screen.)'),
        row('Haptics', slider(s.haptics, 0, 1, 0.1, (v) => {
          s.haptics = v;
          set();
        }, 'Haptics')),
        row('Buttons on the', choice(['right', 'left'], s.handed, ['Right', 'Left'], (v) => (s.handed = v as 'right'))),
        row("Show every stack's reach", toggle(s.showRanges, (v) => {
          s.showRanges = v;
          set();
        }, "Show every stack's reach"), 'A tapped stack always shows its reach.'),
      );
    } else if (tab === 1) {
      put(body, 
        row('Music', slider(s.music, 0, 1, 0.05, (v) => {
          s.music = v;
          set();
        }, 'Music volume')),
        row('Sound effects', slider(s.sfx, 0, 1, 0.05, (v) => {
          s.sfx = v;
          set();
        }, 'Sound effects volume')),
        row('Ambience', slider(s.ambience, 0, 1, 0.05, (v) => {
          s.ambience = v;
          set();
        }, 'Ambience volume')),
        row('Mono audio', toggle(s.mono, (v) => {
          s.mono = v;
          set();
        }, 'Mono audio')),
        h('p', { class: 'muted' }, 'Everything is shown on screen too, so the game plays fully with the sound off and your own music on.'),
      );
    } else if (tab === 2) {
      const f = features(p);
      const a = p.auto;
      put(body, 
        row('Wait for me between waves', toggle(s.waitForMe, (v) => {
          s.waitForMe = v;
          set();
        }, 'Wait for me'), 'Each next wave waits for your tap.'),
        row('Starting speed', choice([0.25, 0.5, 1, 2, 3], s.speed, ['¼×', '½×', '1×', '2×', '3×'], (v) => (s.speed = v))),
        row('Pop-up notes during a run', toggle(s.runNotes, (v) => {
          s.runNotes = v;
          set();
        }, 'Pop-up notes during a run'), 'Milestones, combos found, stampedes and hints like "not enough berries". Off keeps the field clear; on a computer they show beside the field.'),
        h('h3', null, 'Tutorials'),
        h('p', { class: 'muted' }, 'The field tutorial gives one short tip a wave over ten waves: dragging and dropping, stacking, the five types, and what every stat means. The village tour shows each building.'),
        h('div', { class: 'row' }, btn('Replay the field tutorial', () => {
          replayRunTutorial(p);
          app.saveNow();
          close();
          const sc = app.screen as { tutorial?: { restart(): void } | null };
          if (sc?.tutorial) {
            sc.tutorial.restart();
            app.layers.toast('The tutorial starts again from the next wave.', '', 3);
          } else app.layers.toast('The tutorial will play in your next run.', '', 3);
        }, 'mint'), btn('Replay the village tour', () => {
          replayTownTour(p);
          app.saveNow();
          close();
          const sc = app.screen as { tour?: { start(): void } };
          if (sc?.tour) sc.tour.start();
          else app.layers.toast('The tour will start next time you visit the village.', '', 3);
        }, 'mint')),
        h('h3', null, 'Easy Chair'),
        h('p', { class: 'muted' }, 'Helpers you\'ve unlocked. Each can be switched off, and the Easy Chair switches on all of them at once.'),
        f.has('autoCall') ? row('Easy Chair (all helpers)', toggle(a.easyChair, (v) => {
          a.easyChair = v;
          redraw();
        }, 'Easy Chair')) : h('p', { class: 'muted' }, 'Clear Sunny Path to unlock the first helper.'),
        f.has('autoCall') ? row('Auto-call', toggle(a.autoCall, (v) => (a.autoCall = v), 'Auto-call'), 'Calls whenever you can afford it.') : null,
        f.has('autoCall') ? row('Keep a berry reserve', slider(a.reserve, 0, 500, 10, (v) => (a.reserve = v), 'Berry reserve')) : null,
        f.has('autoMerge') ? row('Auto-merge', toggle(a.autoMerge, (v) => (a.autoMerge = v), 'Auto-merge')) : h('p', { class: 'muted' }, 'More helpers come from the Schoolhouse.'),
        f.has('favourites') ? row('Favourite treats pick for me', toggle(a.autoTreat, (v) => (a.autoTreat = v), 'Favourite treats')) : null,
        f.has('favourites') ? h('div', null, h('p', { class: 'muted', style: 'font-size:.8rem' }, 'Favourites, in order (tap to add or remove):'), h('div', { class: 'row', style: 'gap:4px' }, TREATS.filter((t) => !t.unlock || isCleared(p, t.unlock)).map((t) => btn(`${a.favourites.includes(t.id) ? `${a.favourites.indexOf(t.id) + 1}. ` : ''}${t.name}`, () => {
            if (a.favourites.includes(t.id)) a.favourites = a.favourites.filter((x) => x !== t.id);
            else a.favourites.push(t.id);
            redraw();
          }, a.favourites.includes(t.id) ? 'primary' : '', { style: 'min-height:36px;font-size:.8rem;padding:4px 8px' })))) : null,
        f.has('autoBoost') ? row('Auto-boost', toggle(a.autoBoost, (v) => (a.autoBoost = v), 'Auto-boost')) : null,
        f.has('autoBoost') ? row('Boost', choice(['auto', ...SCARE_TYPES], a.autoBoostType, ['Strongest', ...SCARE_TYPES.map((t) => TYPE_NAME[t])], (v) => (a.autoBoostType = v as 'auto'))) : null,
        f.has('autoInvite') ? row('Auto-invite', toggle(a.autoInvite, (v) => (a.autoInvite = v), 'Auto-invite')) : null,
        f.has('scouting') ? row('Scouting', toggle(a.scouting, (v) => (a.scouting = v), 'Scouting'), 'Start from half your best wave, with matching berries.') : null,
      );
    } else if (tab === 3) {
      const text = h('textarea', { class: 'savebox', readonly: true, 'aria-label': 'Your save as text' }) as HTMLTextAreaElement;
      const input = h('textarea', { class: 'savebox', placeholder: 'Paste a save here to load it', 'aria-label': 'Paste a save' }) as HTMLTextAreaElement;
      const file = h('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', style: 'display:none' }) as HTMLInputElement;
      const load = (raw: string): void => {
        const np = app.saves.importText(raw);
        if (!np) {
          app.layers.toast('That doesn\'t look like a Scaredy Loafs save.');
          return;
        }
        app.saves.backupNow(p);
        app.profile = np;
        app.applySettings();
        app.saveNow();
        app.layers.toast('Save loaded. Your previous save was kept as a backup.', 'combo', 3.5);
        close();
        nav.village();
      };
      file.addEventListener('change', () => {
        const f0 = file.files?.[0];
        if (f0) void f0.text().then(load);
      });
      put(body, 
        h('p', null, 'Your save lives on this device and is saved every few seconds, with three rolling backups. Copy it somewhere safe now and then, or move it to another device.'),
        /iPhone|iPad/.test(navigator.userAgent) && !(navigator as unknown as { standalone?: boolean }).standalone ? h('p', { class: 'muted' }, 'On iPhone and iPad, adding Scaredy Loafs to your Home Screen (Share → Add to Home Screen) keeps your save safest.') : null,
        h('div', { class: 'row' }, btn('Show save text', () => {
          text.value = app.saves.exportText(p);
          text.select();
        }), btn('Copy', () => {
          text.value = app.saves.exportText(p);
          void navigator.clipboard?.writeText(text.value).then(() => app.layers.toast('Copied.'), () => app.layers.toast('Select the text and copy it.'));
        }), btn('Download file', () => {
          const blob = new Blob([app.saves.exportText(p)], { type: 'text/plain' });
          const a = h('a', { href: URL.createObjectURL(blob), download: `scaredyloafs-save-${new Date().toISOString().slice(0, 10)}.txt` });
          document.body.appendChild(a);
          a.click();
          a.remove();
        })),
        text,
        h('h3', null, 'Load a save'),
        input,
        h('div', { class: 'row' }, btn('Load pasted save', () => load(input.value), 'primary'), btn('Load from a file', () => file.click()), file),
        app.saves.unreadableKeys().length ? h('p', { class: 'muted' }, `A save that couldn't be read was kept safe (${app.saves.unreadableKeys().length}).`) : null,
        startOver(app, close, redraw),
        h('h3', null, 'About'),
        h('p', { class: 'muted' }, `Scaredy Loafs ${typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : ''}. All art, music and sound are made in code for this game. No ads, no purchases, nothing to log in to.`),
        btn('Reset settings to defaults', () => {
          p.settings = defaultSettings();
          set();
          redraw();
        }, 'ghost'),
      );
    }
    if (tab === 4) put(body, accountTab(app, redraw));
    return h('div', null, head('Settings', close), tabs(['Comfort', 'Sound', 'Play', 'Saves', 'Account'], tab, (i) => {
      tab = i;
      redraw();
    }), body);
  });
}

// ---------------------------------------------------------------------------------------------------- chores

export function gardenPanel(app: App, onChange: () => void): Close {
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const names = ['Seedling', 'Sprout', 'Leafy', 'Budding', 'In bloom!'];
    const plots = h('div', { class: 'plots' });
    p.garden.plots.forEach((pl, i) => {
      const ready = pl.stage >= 4;
      plots.appendChild(
        h('button', { class: 'plot', type: 'button', on: { click: () => {
          if (!ready) {
            app.layers.toast('It grows a step every time you finish a run.');
            return;
          }
          const id = GARDEN_DECOR[(pl.kind + p.garden.harvests) % GARDEN_DECOR.length]!;
          p.decor.owned[id] = (p.decor.owned[id] ?? 0) + 1;
          p.garden.harvests++;
          pl.stage = 0;
          pl.kind = (pl.kind + 1) % 7;
          audio.play('levelup');
          app.layers.toast(`You picked ${DECOR_BY_ID[id]!.name}! (In your decorations.)`, 'combo');
          onChange();
          redraw();
        } } }, h('span', { style: 'font-size:1.8rem' }, ready ? '✿' : pl.stage >= 2 ? '♣' : '·'), h('span', null, names[pl.stage]), ready ? h('small', null, 'Tap to pick') : null),
      );
    });
    return h('div', null, head('Garden', close), h('p', { class: 'muted' }, 'Each plot grows a step every time you finish a run. Nothing here ever wilts.'), plots, h('p', { class: 'muted' }, `${p.garden.harvests} picked so far.`));
  });
}

/** the Pantry is Picnic Plates, a card game played with tickets earned by finishing runs (src/ui/picnic.ts) */
export function pantryPanel(app: App, onChange: () => void): Close {
  return picnicPanel(app, onChange);
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ---------------------------------------------------------------------------------------------------- decorating

export function decorPanel(app: App, choose: (id: string) => void, onChange: () => void, startTab = 0): Close {
  let tab = startTab;
  return openPanel(app, (close, redraw) => {
    const p = app.profile;
    const list = h('div', { class: 'grid2' });
    if (tab === 0) {
      const owned = Object.entries(p.decor.owned).filter(([, n]) => n > 0);
      if (!owned.length) list.appendChild(h('p', { class: 'muted' }, 'Nothing to place right now. Decorations come from milestones, chores, Big Ones and the shop.'));
      for (const [id, n] of owned) {
        const d = DECOR_BY_ID[id];
        if (!d) continue;
        list.appendChild(btn(h('span', { class: 'stack' }, h('b', null, d.name), h('small', null, `×${n} · ${d.w}×${d.h}`)), () => {
          close();
          choose(id);
        }, '', { style: 'min-height:60px' }));
      }
    } else if (tab === 2) {
      return h('div', null, head('Decorate', close, tip(h('span', { class: 'chip' }, icon('pebble'), fmt(p.pebbles)), 'pebbles')), tabs(['Yours', 'Shop', 'Town style'], tab, (i) => {
        tab = i;
        redraw();
      }), townStyles(app, onChange, redraw));
    } else {
      for (const d of DECOR.filter((x) => x.price !== undefined))
        list.appendChild(
          btn(h('span', { class: 'stack' }, h('b', null, d.name), h('small', { class: 'row', style: 'gap:2px' }, icon('pebble'), String(d.price))), () => {
            if (p.pebbles < d.price!) {
              app.layers.toast('Not enough pebbles yet.');
              return;
            }
            p.pebbles -= d.price!;
            p.decor.owned[d.id] = (p.decor.owned[d.id] ?? 0) + 1;
            audio.play('buy');
            onChange();
            redraw();
          }, p.pebbles >= d.price! ? '' : 'off', { style: 'min-height:60px' }),
        );
    }
    return h('div', null, head('Decorate', close, tip(h('span', { class: 'chip' }, icon('pebble'), fmt(p.pebbles)), 'pebbles')), h('p', { class: 'muted' }, 'Pick something, then tap where it goes. Tap a placed decoration to move it or put it away.'), tabs(['Yours', 'Shop', 'Town style'], tab, (i) => {
      tab = i;
      redraw();
    }), list);
  });
}

/** the town style shop: buy a look once with pebbles, switch between owned looks any time */
function townStyles(app: App, onChange: () => void, redraw: () => void): HTMLElement {
  const p = app.profile;
  const out = h('div');
  out.appendChild(h('p', { class: 'muted' }, 'Change how the whole village looks. Buy a style once with shiny pebbles, then switch freely. Just for fun: it never changes how the game plays.'));
  for (const cat of TOWN_CATEGORIES) {
    out.appendChild(h('h3', null, cat.name));
    const grid = h('div', { class: 'grid2' });
    for (const st of TOWN_STYLES.filter((s) => s.cat === cat.id)) {
      const owned = p.town.owned.includes(st.id);
      const on = p.town.sel[cat.id as TownCategory] === st.id;
      const sw = h('div', { class: 'row', style: 'gap:2px;margin-top:4px' }, st.c.filter((c) => c.startsWith('#')).slice(0, 5).map((c) => h('span', { style: `width:14px;height:14px;border-radius:4px;background:${c};border:1px solid rgba(0,0,0,.35)` })));
      grid.appendChild(
        h(
          'button',
          { class: `card ${on ? 'sel' : ''}`, type: 'button', style: 'text-align:left;border:0;color:inherit;font:inherit;cursor:pointer;min-height:80px', on: { click: () => {
            if (owned) {
              p.town.sel[cat.id as TownCategory] = st.id;
              audio.play('pop');
            } else if (p.pebbles >= st.price) {
              p.pebbles -= st.price;
              p.town.owned.push(st.id);
              p.town.sel[cat.id as TownCategory] = st.id;
              audio.play('buy');
              app.layers.toast(`${st.name}: the village has a new look!`, 'combo');
            } else {
              app.layers.toast(`${st.name} costs ${st.price} pebbles. Pebbles come from new best waves, milestones and star tiers.`, '', 3);
              return;
            }
            onChange();
            redraw();
          } } },
          h('h4', null, st.name),
          h('p', { class: 'muted', style: 'font-size:.78rem;margin:2px 0' }, st.text),
          sw,
          h('div', { style: 'margin-top:4px;font-weight:800;font-size:.85rem' }, on ? 'In use' : owned ? 'Tap to use' : h('span', { class: 'row', style: 'gap:3px' }, icon('pebble'), String(st.price))),
        ),
      );
    }
    out.appendChild(grid);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------- help

export function helpPanel(app: App): Close {
  return openPanel(app, (close) =>
    h(
      'div',
      null,
      head('How to play', close),
      h('p', null, h('b', null, 'Call'), ' brings a random critter from your team to the field. ', h('b', null, 'Invite'), ' lets you choose exactly who and where.'),
      h('p', null, 'Critters climb onto each other\'s shoulders to look big. ', h('b', null, 'The top critter'), ' decides how the stack scares and the shape of its shadow; ', h('b', null, 'middles'), ' change the act; ', h('b', null, 'the base'), ' gives a passive. Taller stacks are scarier and cast longer shadows.'),
      h('p', null, 'Five ways to scare: ', SCARE_TYPES.map((t) => typeTag(t)), '. Loud bursts around the stack, Spooky works through the shadow (it falls away from the light), Pesky throws things and slows, Startle freezes, Aww makes predators stop and coo, and it spreads.'),
      h('p', null, 'Drop a critter on an ', h('b', null, 'identical one'), ' (same species, same level) on top of a stack and they merge into one stronger critter.'),
      h('p', null, 'Tap a stack to see how it works, reorder it (free), or pick someone up. Tap a critter, then tap where it goes. Stacks next to each other get a ', h('b', null, 'Together bonus'), '.'),
      h('p', null, 'Predators are never hurt. When their nerve runs out they vanish home in a puff that startles the ones right next to them, who can be scared off too: a ', h('b', null, 'stampede'), '!'),
      h('p', null, 'Every 5 waves, pick a picnic treat. Wave 100 brings the level\'s Big One; it is never scared off: bring its nerve to zero and it makes friends with you on the spot. When the pantry runs out the run ends, and you keep everything you earned.'),
      h('p', null, h('b', null, 'Playstyles. '), 'Five ways to play, each built on four kinds of critter: Sticky Trap (slow them down: raccoons, otters, piglets, lambs), Flurry (super-fast acts: hamsters, chipmunks, ferrets, cats), Bulwark (hard to get past: hedgehogs, capybaras, baby pandas, ducklings), Long Shadows (bunnies, owlets, red pandas, fennec foxes) and Cuddle Stampede (quokkas, puppies, lambs, ducklings). The more of a style\'s critters are on the field at once, the bigger its bonus.'),
      h('p', null, h('b', null, 'Collar charms. '), 'Runs find charms: the longer the run, the more you find, and the further you\'ve come, the better they are. Keep or sell them on the summary, then choose four for your team to wear at the Charm Chest, in the village. Every worn charm works for all your critters.'),
      h('p', { class: 'muted' }, 'Keys: Space pause · C call · I invite · B boosts · F Big Friend · U undo · W next wave · 1-5 speed · Tab stacks · Esc menu.'),
      h('p', { class: 'muted' }, 'Some combinations of critters are special. The Field Journal keeps a count, but you\'ll have to find them yourself.'),
    ),
  );
}

export function brushCritter(app: App, id: string): void {
  const p = app.profile;
  const c = p.critters[id];
  if (!c) return;
  c.hearts++;
  p.chores.brushed++;
  // a little friendship with everyone on the team
  for (const other of p.team) {
    if (other === c.sp) continue;
    const k = c.sp < other ? `${c.sp}|${other}` : `${other}|${c.sp}`;
    p.friends[k] = (p.friends[k] ?? 0) + 0.5;
  }
  if (p.chores.brushed % 12 === 0) {
    const id2 = p.chores.brushed % 24 === 0 ? 'brushstand' : 'ribbon';
    p.decor.owned[id2] = (p.decor.owned[id2] ?? 0) + 1;
    app.layers.toast(`So fluffy! You found a ${DECOR_BY_ID[id2]!.name} while brushing.`, 'combo', 3);
  }
}

export type { Profile };
void SCENES;

// ---------------------------------------------------------------------------------------------------- start over

/** the save from before the last "start over", kept apart from the rolling backups so it can always come back */
const BEFORE_RESET = 'scaredyloafs.beforeReset';

function beforeReset(): { profile: Profile; saved: number } | null {
  try {
    return unwrap(localStorage.getItem(BEFORE_RESET));
  } catch {
    return null;
  }
}

/** Settings → Saves: start the whole game again (asked twice; the old save is kept and can be brought back) */
function startOver(app: App, close: Close, redraw: () => void): HTMLElement {
  const p = app.profile;
  const kept = beforeReset();
  let armed = false;
  const box = h('div');
  const draw = (): void => {
    clear(box);
    put(box,
      h('h3', null, 'Start over'),
      h('p', null, 'Play the whole game again from the very beginning: every place, critter, upgrade, charm and building goes back to the start. Your settings stay as they are.'),
      h('p', { class: 'muted' }, app.sync?.signedIn ? 'Your current save is kept on this device so you can bring it back here. You\'re signed in, so the save in your account starts over too.' : 'Your current save is kept on this device so you can bring it back here.'),
      armed
        ? h(
            'div',
            { class: 'row' },
            btn('Yes, start over from the beginning', () => {
              try {
                localStorage.setItem(BEFORE_RESET, wrap(p));
              } catch {
                /* the rolling backup below still has it */
              }
              app.saves.backupNow(p);
              // a run on screen belongs to the old save: it must not write itself into the new one
              const sc = app.screen as { discard?: () => void } | null;
              sc?.discard?.();
              const fresh = defaultProfile(Date.now());
              fresh.settings = p.settings;
              fresh.seen.persistAsked = p.seen.persistAsked;
              fresh.seen.installNote = p.seen.installNote;
              app.profile = fresh;
              app.applySettings();
              app.saveNow();
              close();
              app.layers.closeAll();
              nav.title();
              app.layers.toast('A fresh start. Your old save is kept in Settings → Saves if you want it back.', 'combo', 4);
            }, 'primary'),
            btn('No, keep playing', () => {
              armed = false;
              draw();
            }),
          )
        : btn('Start over…', () => {
            armed = true;
            draw();
          }, 'ghost'),
      kept
        ? h(
            'div',
            { style: 'margin-top:8px' },
            h('p', { class: 'muted' }, `The save from before you last started over is kept (${new Date(kept.saved).toLocaleString()}, ${kept.profile.totals.runs} runs).`),
            btn('Bring that save back', () => {
              app.saves.backupNow(app.profile);
              const sc = app.screen as { discard?: () => void } | null;
              sc?.discard?.();
              app.profile = kept.profile;
              // its own timestamp moves on, so it counts as the newest save everywhere
              app.applySettings();
              app.saveNow();
              try {
                localStorage.removeItem(BEFORE_RESET);
              } catch {
                /* fine */
              }
              close();
              app.layers.closeAll();
              nav.title();
              app.layers.toast('Your earlier save is back. The fresh one was kept as a backup.', 'combo', 4);
            }),
          )
        : null,
    );
  };
  draw();
  void redraw;
  return box;
}
