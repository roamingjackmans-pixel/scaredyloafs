// FlashGames mode (?flash=…, see C:\dev\FlashGames\docs\PROTOCOL.md): a seeded speedrun with crazy modifiers.
// No menus, no saves (a throwaway in-memory profile), the same run for everyone that day.
// Score: 10 per predator sent home, 25 per stampede link past the second, 200 per wave cleared, 5,000 for the Big One.
import type { App } from '../app';
import { BIG_ONES } from '../data/bigones';
import { LEVELS } from '../data/levels';
import { SPECIES } from '../data/species';
import { TREATS } from '../data/treats';
import { buildSetup } from '../core/meta';
import { defaultProfile } from '../core/profile';
import { Run } from '../core/run';
import { RunScreen } from '../ui/runscreen';
import { h } from '../ui/dom';

export function bootFlash(app: App): void {
  const F = window.FlashRun;
  const mods = F.mods;
  const levelRng = F.rng('level');
  const teamRng = F.rng('team');
  // one of the first twelve places, so the day's run is always fair, whatever its length
  const level = LEVELS[Math.floor(levelRng() * 12)]!;
  const pool = SPECIES.map((s) => s.id);
  const team: string[] = [];
  while (team.length < 5) {
    const sp = pool[Math.floor(teamRng() * pool.length)]!;
    if (!team.includes(sp)) team.push(sp);
  }
  if (mods.includes('family')) team.splice(0, team.length, team[0]!);
  const p = defaultProfile(0);
  for (const s of SPECIES) p.species[s.id]!.unlocked = true;
  p.team = team;
  p.settings = app.profile.settings; // the player's own comfort settings, read only
  p.auto.autoTreat = false;
  const setup = buildSetup(p, { levelId: level.id, star: 0, seed: F.seed >>> 0 });
  setup.flash = [...mods, 'flat'];
  setup.treatPool = TREATS.map((t) => t.id);
  setup.options.waitForMe = false;
  if (mods.includes('tall')) setup.meta.push({ mod: { k: 'heightCap', a: 2 }, layer: 'flash-tall' });
  if (mods.includes('tiny')) setup.meta.push({ mod: { k: 'callCost', x: 0.35 }, layer: 'flash-tiny' });
  if (mods.includes('biscuit')) {
    // one snack in the pantry (one hungry predator ends the run), but every predator sent home pays ×3 berries
    setup.meta.push({ mod: { k: 'pantry', a: -19 }, layer: 'flash-biscuit' });
    setup.meta.push({ mod: { k: 'bounty', x: 3 }, layer: 'flash-biscuit' });
  }
  if (mods.includes('friend')) {
    const b = BIG_ONES.filter((x) => LEVELS.find((l) => l.bigOne === x.id)?.region === level.region);
    setup.bigFriend = b[Math.floor(F.rng('friend')() * b.length)]!.id;
  }
  const run = Run.create(setup);
  const screen = new RunScreen(app, run, { flash: true });
  screen.paused = true;
  let best = 0;
  let detail = '';
  const report = (): void => {
    const s = run.s;
    let chains = 0;
    for (const n of Object.values(s.chains)) chains += Math.max(0, n - 2) * 25;
    const waves = Math.max(0, s.wave - 1) + (s.cleared ? 1 : 0);
    const score = s.rec.scared * 10 + chains + waves * 200 + (s.cleared ? 5000 : 0);
    if (score > best) {
      best = score;
      detail = `${level.name} · wave ${s.wave} · ${s.rec.scared} sent home · stampede ×${s.rec.bestChain}`;
      F.score(best, detail);
    }
  };
  const tick = setInterval(report, 500);
  screen.onFlashEnd = () => {
    clearInterval(tick);
    report();
    const s = run.s;
    if (!F.isOver()) {
      // time bonus: 10 per second left (timeLeft() is in milliseconds)
      if (s.cleared) F.over(best + Math.round(F.timeLeft() / 1000) * 10, `${detail} · cleared!`, 'won');
      else F.over(best, detail, 'dead');
    }
    app.layers.modal(h('div', { style: 'text-align:center' }, h('h2', null, s.cleared ? 'You befriended the Big One!' : 'The big ones had a feast'), h('p', null, detail), h('p', { style: 'font-size:1.6rem;font-weight:900' }, best.toLocaleString())), { dismiss: false });
  };
  F.onEnd(() => {
    clearInterval(tick);
    report();
    screen.paused = true;
    (screen as unknown as { ended: boolean }).ended = true;
    app.layers.modal(h('div', { style: 'text-align:center' }, h('h2', null, 'Time!'), h('p', null, detail), h('p', { style: 'font-size:1.6rem;font-weight:900' }, best.toLocaleString())), { dismiss: false });
  });
  app.show(screen);
  void F.ready().then(() => {
    screen.paused = false;
  });
}
