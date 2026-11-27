// Fast calibration: tunes src/data/curve.ts level by level like tests/sim/calibrate.sim.ts, but tries many difficulty
// factors for a level at once, each in its own process (tests/sim/trial.sim.ts), and keeps the one whose time is
// closest to the target. Levels before FROM keep their curve.ts factors.
//   node scripts/calibrate-par.mjs [FROM=0] [TO=18]   (env TRIALS=20, SPREAD=1.6, MAXRUNS=24)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const FROM = Number(process.argv[2] ?? 0);
const TO = Number(process.argv[3] ?? 18);
const TRIALS = Number(process.env.TRIALS ?? Math.min(20, Math.max(4, availableParallelism() - 4)));
const SPREAD = Number(process.env.SPREAD ?? 1.6);
const MAXRUNS = Number(process.env.MAXRUNS ?? 60);
const dir = `${process.env.TEMP ?? '/tmp'}/slcal`;
mkdirSync(dir, { recursive: true });
const CURVE = 'src/data/curve.ts';

// the same pacing targets as targetHours() in src/sim/campaign.ts
const target = (i) => (i === 0 ? 0.5 : i === 1 ? 1.5 : Math.min(18, 3.6 * Math.pow(1.06, i - 2)));
const readCurve = () => Object.fromEntries([...readFileSync(CURVE, 'utf8').matchAll(/^ {2}(l\d+): ([\d.]+),/gm)].map((m) => [m[1], Number(m[2])]));
function writeCurve(tune) {
  const src = readFileSync(CURVE, 'utf8');
  const body = Object.entries(tune).map(([k, v]) => `  ${k}: ${v},`).join('\n');
  const out = src.replace(/\{\r?\n[\s\S]*?\r?\n\};/, `{\n${body}\n};`);
  if (out === src && !src.includes(body)) throw new Error(`could not update ${CURVE}`);
  writeFileSync(CURVE, out);
}

function trial(env) {
  return new Promise((resolve, reject) => {
    const c = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.sim.config.ts', 'tests/sim/trial.sim.ts'], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let err = '';
    c.stderr.on('data', (d) => (err += d));
    c.on('exit', (code) => {
      if (code !== 0) return reject(new Error(`trial failed (${JSON.stringify(env)}): ${err.slice(-800)}`));
      resolve(JSON.parse(readFileSync(env.OUT, 'utf8')));
    });
  });
}

const started = Date.now();
const tune = readCurve();
const ids = Object.keys(tune);
const lines = [];
let snap;
if (FROM > 0) {
  // play the kept levels once to carry the profile on
  const out = `${dir}/kept.json`;
  const r = await trial({ REPLAY: String(FROM), OUT: out });
  lines.push(...r.lines.map((l) => `${l} (kept)`));
  snap = out;
  console.log(`kept levels 1-${FROM} replayed in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}
let center = FROM > 0 ? tune[ids[FROM - 1]] : 1;
for (let i = FROM; i < TO; i++) {
  const id = ids[i];
  const t0 = Date.now();
  const goal = target(i);
  const miss = (r) => (r.cleared ? Math.abs(Math.log(r.hours / goal)) : Infinity);
  const round = async (mid, tag) => {
    const tunes = Array.from({ length: TRIALS }, (_, k) => Number((mid * Math.pow(SPREAD, k - (TRIALS - 1) / 2)).toFixed(4)));
    return Promise.all(
      tunes.map((t, k) => trial({ ...(snap ? { SNAP_IN: snap } : {}), LEVEL: String(i), TUNE: String(t), MAXRUNS: String(MAXRUNS), OUT: `${dir}/${id}-${tag}${k}.json` }).then((r) => ({ ...r, t, k, file: `${dir}/${id}-${tag}${k}.json` }))),
    );
  };
  let results = await round(center, '');
  const pickBest = (rs) => {
    const ok = rs.filter((r) => r.cleared);
    return ok.length ? ok.reduce((a, b) => (miss(b) < miss(a) ? b : a)) : rs[0];
  };
  let best = pickBest(results);
  // the best sat at the edge of what was tried: look further that way once
  if (best.k === 0 || best.k === TRIALS - 1) {
    results = results.concat(await round(best.t * Math.pow(SPREAD, best.k === 0 ? -(TRIALS / 2) : TRIALS / 2), 'b'));
    best = pickBest(results);
  }
  // still well off target: the time jumps between two neighbouring factors, so try finer steps between them
  if (miss(best) > Math.log(1.2)) {
    const sorted = [...results].sort((x, y) => x.t - y.t);
    const lo = sorted.filter((r) => r.cleared && r.hours < goal).pop();
    const hi = lo && sorted.find((r) => r.t > lo.t && (!r.cleared || r.hours > goal));
    if (lo && hi) {
      const f = Math.pow(hi.t / lo.t, 1 / (TRIALS + 1));
      const fine = await Promise.all(
        Array.from({ length: TRIALS }, (_, k) => Number((lo.t * Math.pow(f, k + 1)).toFixed(4))).map((t, k) =>
          trial({ ...(snap ? { SNAP_IN: snap } : {}), LEVEL: String(i), TUNE: String(t), MAXRUNS: String(MAXRUNS), OUT: `${dir}/${id}-f${k}.json` }).then((r) => ({ ...r, t, k, file: `${dir}/${id}-f${k}.json` })),
        ),
      );
      results = results.concat(fine);
      best = pickBest(results);
    }
  }
  const ok = results.filter((r) => r.cleared);
  tune[id] = best.t;
  center = best.t;
  snap = best.file;
  const line = `${id}: tune ${best.t} → ${best.hours.toFixed(2)} h (target ${goal.toFixed(2)}), ${best.runs} runs, total ${(best.clock.now / 3600000).toFixed(1)} h${best.cleared ? '' : ' (NOT CLEARED)'}`;
  lines.push(line);
  console.log(`${line}  [${ok.length}/${results.length} cleared, ${((Date.now() - t0) / 1000).toFixed(0)} s]`);
  writeFileSync(`${process.env.TEMP ?? '/tmp'}/calibrate.txt`, lines.join('\n'));
  writeCurve(tune);
}
console.log(`done in ${((Date.now() - started) / 60000).toFixed(1)} min`);
