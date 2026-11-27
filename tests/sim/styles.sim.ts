import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { styleBalance, STYLE_LEVELS } from '../../src/sim/styles';

it('style balance', () => {
  const power = Number(process.env.POWER ?? 0.5);
  const res = styleBalance(power, Number(process.env.SEEDS ?? 6)).sort((a, b) => b.avg - a.avg);
  const lines = [`power ${power}`, `| style | avg wave | ${STYLE_LEVELS.join(' | ')} | with a Starlight charm | gain |`];
  for (const r of res) lines.push(`| ${r.name} | ${r.avg.toFixed(1)} | ${STYLE_LEVELS.map((l) => r.byLevel[l]!.toFixed(1)).join(' | ')} | ${r.withCharm.toFixed(1)} | +${(r.charmGain * 100).toFixed(0)}% |`);
  lines.push(`best / third best = ${(res[0]!.avg / res[2]!.avg).toFixed(3)}`);
  writeFileSync(`${process.env.TEMP}/styles.txt`, lines.join('\n'));
});
