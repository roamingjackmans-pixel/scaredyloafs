// Boot: styles, the app, navigation, the service worker (installable, plays offline), and FlashGames mode.
import './ui/style.css';
import './flash/flash-run.js';
import { App } from './app';
import { audio } from './audio/audio';
import { LEVEL_BY_ID } from './data/levels';
import { buildSetup } from './core/meta';
import { Run } from './core/run';
import { nav } from './ui/nav';
import { helpPanel, levelsPanel, settingsPanel } from './ui/panels';
import { RunScreen } from './ui/runscreen';
import { playScene } from './ui/story';
import { TitleScreen } from './ui/title';
import { VillageScreen } from './ui/village';
import { listenForInstall } from './ui/install';
import { installTips } from './ui/tips';
listenForInstall();
installTips();

const root = document.getElementById('app')!;
const app = new App(root);
app.boot({ flash: !!window.FlashRun?.active });

// browsers start audio on the first tap or key
const unlock = (): void => audio.unlock();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });
document.addEventListener('contextmenu', (e) => {
  if ((e.target as HTMLElement).tagName === 'CANVAS') e.preventDefault();
});

nav.title = () => app.show(new TitleScreen(app));
app.onProfileReplaced = () => {
  // a newer save came from another device: show it, carrying on its run if it has one
  if (app.screen instanceof RunScreen) {
    if (app.profile.run) nav.resumeRun();
    else nav.village();
  } else if (app.screen instanceof VillageScreen) nav.village();
  else if (app.screen instanceof TitleScreen) nav.title();
};

/** before starting or resuming a run, give the first account check a moment, so a run is never resumed from a stale copy */
function afterSync(go: () => void): void {
  const s = app.sync;
  if (!s || !s.signedIn || s.settled || navigator.onLine === false) {
    go();
    return;
  }
  app.layers.toast('Checking your account for a newer save...', '', 1.5);
  let done = false;
  const fire = (): void => {
    if (done) return;
    done = true;
    go();
  };
  void s.ready.then(fire);
  setTimeout(fire, 4000);
}
nav.village = () => app.show(new VillageScreen(app));
nav.levels = () => levelsPanel(app, (l, s) => nav.startRun(l, s));
nav.settings = (after) => settingsPanel(app, after);
nav.help = () => helpPanel(app);
nav.resumeRun = () => afterSync(() => {
  const p = app.profile;
  if (!p.run) {
    nav.village();
    return;
  }
  try {
    app.show(new RunScreen(app, Run.load(p.run)));
  } catch (e) {
    // a run that can't be loaded is kept aside, never thrown away
    console.error(e);
    localStorage.setItem(`scaredyloafs.unreadable.run.${Date.now()}`, JSON.stringify(p.run));
    p.run = null;
    app.layers.toast('That run could not be loaded, so it was put aside. Everything you earned is safe.', '', 4);
    nav.village();
  }
});
nav.startRun = (levelId, star) => afterSync(() => startRunNow(levelId, star));
function startRunNow(levelId: string, star: number): void {
  const p = app.profile;
  if (p.run) {
    nav.resumeRun();
    return;
  }
  const level = LEVEL_BY_ID[levelId]!;
  const begin = (): void => {
    const run = Run.create(buildSetup(p, { levelId, star, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }));
    p.run = run.save();
    p.lastLevel = levelId;
    p.lastStar = star;
    app.saveNow();
    app.show(new RunScreen(app, run));
  };
  if (level.sceneBefore && !p.journal.scenes.includes(level.sceneBefore) && star === 0) playScene(app.root, p, level.sceneBefore, begin);
  else begin();
}

if (window.FlashRun?.active) void import('./flash/flashMode').then((f) => f.bootFlash(app));
else nav.title();

// install & offline: the service worker precaches the built game
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.FlashRun?.active) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline play just won't be available */
    });
  });
}

// development: a handle on the game for tests and the debug panel
const params = new URLSearchParams(location.search);
if (import.meta.env.DEV || params.has('debug')) {
  (window as unknown as Record<string, unknown>).__sl = {
    app,
    nav,
    run: () => (app.screen as RunScreen | null)?.run ?? null,
    /** start a run straight away at any level and wave (tests, clips, the debug panel) */
    startAt: (levelId: string, wave: number, berries = 0, power = 1) => {
      const p = app.profile;
      p.run = null;
      const setup = buildSetup(p, { levelId, star: 0, seed: 20261127 });
      setup.startWave = Math.max(1, wave);
      setup.startBerries = berries;
      if (power !== 1) setup.meta.push({ mod: { k: 'power', x: power }, layer: 'debug' });
      const r = Run.create(setup);
      app.show(new RunScreen(app, r));
      return r;
    },
  };
  if (params.has('debug')) void import('./ui/debug').then((d) => d.mountDebug(app));
}
