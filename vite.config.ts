import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// Served at josephjackman.com/games/scaredyloafs/ (published by the games repo from this repo's `ready` branch).
const BASE = '/games/scaredyloafs/';
// Accounts, friends and cloud saves are Shoallhell's server (shared accounts, game id `sl`). In development it runs
// on port 3031 (scripts/dev.mjs starts it when C:\dev\Shoallhell is there) and is proxied under its own base path.
const SERVER = process.env.SHOALLHELL_SERVER || 'http://localhost:3031';

/** "1.0.12 (68c4b39)": package.json major.minor, commit count, commit. GAME_VERSION overrides it. */
function gameVersion(): string {
  if (process.env.GAME_VERSION) return process.env.GAME_VERSION;
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
  const [major = '1', minor = '0'] = pkg.version.split('.');
  try {
    const git = (...args: string[]): string => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return `${major}.${minor}.${git('rev-list', '--count', 'HEAD')} (${git('rev-parse', '--short', 'HEAD')})`;
  } catch {
    return pkg.version;
  }
}

const VERSION = gameVersion();

/**
 * Writes sw.js into the build: a service worker that precaches every built file, so the game installs as an app and
 * plays offline. Its cache name carries the version, so a new deploy replaces the old files in one step.
 */
function serviceWorker(): Plugin {
  return {
    name: 'scaredyloafs-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const extra = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'flash.json', 'config.json'];
      const list = JSON.stringify([...new Set([...extra, ...files])]);
      const src = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8')
        .replace('__CACHE__', JSON.stringify(`scaredyloafs-${VERSION}`))
        .replace('__FILES__', list);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  base: BASE,
  define: { __GAME_VERSION__: JSON.stringify(VERSION) },
  plugins: [serviceWorker()],
  build: { target: 'es2022', outDir: 'dist', sourcemap: true, chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: {
    port: 5186,
    strictPort: true,
    proxy: {
      '/games/shoallhell/api': { target: SERVER, changeOrigin: true },
      '/games/shoallhell/socket.io': { target: SERVER, ws: true, changeOrigin: true },
    },
  },
  preview: { port: 4186 },
});
