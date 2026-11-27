import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BOTS, campaign } from '../../src/sim/campaign';

it('quick campaign', () => {
  const t0 = performance.now();
  const r = campaign(BOTS.steady, { maxHours: 40, levels: Number(process.env.LEVELS ?? 4) });
  const out = [`steady: ${r.totalHours.toFixed(2)}h total, ${r.runs.length} runs, ${r.combos} combos, ${((performance.now() - t0) / 1000).toFixed(1)}s compute`];
  for (const l of r.levels) out.push(`${l.level}: ${l.hours.toFixed(2)}h ${l.runs} runs first=${l.firstWave} waves=${l.waves.join(',')}`);
  const p = r.profile;
  out.push('workshop ' + JSON.stringify(p.workshop));
  out.push('research ' + JSON.stringify(p.research.done));
  writeFileSync(`${process.env.TEMP}/quick.txt`, out.join('\n'));
});
