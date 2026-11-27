// Writes docs/CONTENT.md: every content list, generated from the data files so it never drifts. Run: npm run content
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BIG_ONES } from '../../src/data/bigones';
import { COMBOS } from '../../src/data/combos';
import { DECOR } from '../../src/data/decor';
import { LEVELS, REGIONS } from '../../src/data/levels';
import { PREDATORS } from '../../src/data/predators';
import { RESEARCH } from '../../src/data/research';
import { SPECIES } from '../../src/data/species';
import { SCENES } from '../../src/data/story';
import { TOWN_STYLES } from '../../src/data/town';
import { TREATS } from '../../src/data/treats';
import { WORKSHOP } from '../../src/data/workshop';

const esc = (s: string): string => s.replace(/\|/g, '\\|');

it('content lists', () => {
  const L: string[] = ['# Content', '', 'Generated from `src/data/*` by `npm run content`. **Spoilers**: this lists every hidden combo.', ''];
  L.push(`## Critters (${SPECIES.length})`, '', '| species | joins | top (scare, shadow) | middle | base | leaders |', '| --- | --- | --- | --- | --- | --- |');
  for (const s of SPECIES) L.push(`| ${s.name} | ${s.unlock} | ${s.top.type}, ${s.top.shadow}: ${esc(s.top.text)} | ${s.middle.name}: ${esc(s.middle.text)} | ${s.base.name}: ${esc(s.base.text)} | ${s.leaders.map((l) => `${l.name} (${l.quirk.name}: ${esc(l.quirk.text)})`).join('; ')} |`);
  L.push('', `## Predators (${PREDATORS.length})`, '', '| predator | nerve | speed | snacks | resist | behaviours |', '| --- | --- | --- | --- | --- | --- |');
  for (const p of PREDATORS) L.push(`| ${p.name} | ${p.nerve} | ${p.speed} | ${p.size} | ${Object.entries(p.resist ?? {}).map(([k, v]) => `${k} ×${v}`).join(', ')} | ${p.journal.behaviours.map((b) => esc(b.text)).join(' ')} |`);
  L.push('', `## Regions and levels (${LEVELS.length})`);
  for (const r of REGIONS) {
    L.push('', `### ${r.name}`, '', r.blurb);
    for (const l of LEVELS.filter((x) => x.region === r.id)) {
      L.push('', `#### ${l.id}: ${l.name}`, '', l.blurb, '');
      L.push(`- Light: ${l.light.lanterns ? 'lanterns (night)' : `sun, shadows fall at ${l.light.sun}°`}; time ${l.light.time}`);
      L.push(`- Twists: ${l.twists.map((t) => `${t.kind}${t.n !== undefined ? ` ${t.n}` : ''}`).join(', ') || 'none'}`);
      L.push(`- Predators: ${l.roster.map((x) => `${x.pred} (weight ${x.weight}${x.from ? `, from wave ${x.from}` : ''})`).join(', ')}`);
      L.push(`- Big One: ${BIG_ONES.find((b) => b.id === l.bigOne)!.name}; recruit: ${l.recruit ?? 'none'}`);
      L.push(`- Star tiers: ${l.stars.map((s, i) => `★${i + 1} ${s.name} (${s.pebbles} pebbles)`).join('; ')}`);
      L.push('', '```', ...l.map, '```');
    }
  }
  L.push('', `## Big Ones (${BIG_ONES.length})`, '', '| Big One | trick at wave 100 | Big Friend ability | home |', '| --- | --- | --- | --- |');
  for (const b of BIG_ONES) L.push(`| ${b.name}, ${b.title} (${b.kind}) | ${b.trick.name}: ${esc(b.trick.text)} | ${b.ability.name}: ${esc(b.ability.text)} | ${b.home.name}: ${esc(b.home.text)} |`);
  L.push('', `## Treats (${TREATS.length})`, '', '| treat | effect | joins the pool |', '| --- | --- | --- |');
  for (const t of TREATS) L.push(`| ${t.name} | ${esc(t.text)} | ${t.unlock ?? 'start'} |`);
  L.push('', `## Hidden combos (${COMBOS.length})`, '', '| combo | what it is |', '| --- | --- |');
  for (const c of COMBOS) L.push(`| ${c.name} | ${esc(c.text)} |`);
  L.push('', `## Workshop (${WORKSHOP.length} tracks)`, '', '| track | effect | cost |', '| --- | --- | --- |');
  for (const w of WORKSHOP) L.push(`| ${w.name} | ${esc(w.text)} | ${w.costs ? `${w.costs.join(', ')} pebbles` : `${w.base} × ${w.r}^level acorns${w.max ? `, max ${w.max}` : ''}`} |`);
  L.push('', `## Research (${RESEARCH.length})`, '', '| research | tier | time | effect |', '| --- | --- | --- | --- |');
  for (const r of RESEARCH) L.push(`| ${r.name} | ${r.tier} | ${r.minutes} min${(r.levels ?? 1) > 1 ? ` (×${r.levels} levels)` : ''} | ${esc(r.text)} |`);
  L.push('', `## Decorations (${DECOR.length})`, '', DECOR.map((d) => `${d.name} (${d.from}${d.price ? `, ${d.price} pebbles` : ''})`).join(' · '));
  L.push('', `## Town styles (${TOWN_STYLES.length})`, '', TOWN_STYLES.map((s) => `${s.name} (${s.cat}, ${s.price ? `${s.price} pebbles` : 'free'})`).join(' · '));
  L.push('', `## Story scenes (${SCENES.length})`, '', SCENES.map((s) => s.title).join(' · '), '');
  writeFileSync('docs/CONTENT.md', L.join('\n'));
});
