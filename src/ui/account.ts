// The optional Shoallhell account: sign in (or make an account) to keep a copy of your save in the cloud and carry
// on between your PC and your phone, and a friends list (for co-op one day). Playing never needs it: the game is
// complete offline and the save always lives on this device first.
import type { App } from '../app';
import { Api, ApiError, GAME_NAMES, type FriendsView } from '../net/api';
import { statusText } from '../net/sync';
import { btn, h, icon } from './dom';
import { canInstall, installHelp, promptInstall } from './install';

const field = (type: string, placeholder: string, label: string, auto?: string): HTMLInputElement =>
  h('input', { type, placeholder, 'aria-label': label, autocomplete: auto ?? 'off', style: 'width:100%;min-height:46px;border-radius:10px;border:2px solid var(--line);background:var(--bg2);padding:6px 10px;margin:4px 0' }) as HTMLInputElement;

export function accountTab(app: App, redraw: () => void): HTMLElement {
  const sync = app.sync;
  const out = h('div');
  if (!sync) {
    out.append(h('p', { class: 'muted' }, 'Accounts are switched off in this mode.'));
    return out;
  }
  const install = installBlock();
  if (!sync.signedIn) {
    let mode: 'in' | 'up' | 'forgot' | 'reset' = 'in';
    const email = field('email', 'Email', 'Email', 'email');
    const pass = field('password', 'Password (8 or more letters)', 'Password', 'current-password');
    const name = field('text', 'Name your friends will see', 'Name');
    const code = field('text', '6-digit code from the email', 'Reset code');
    const err = h('p', { style: 'color:var(--rose);min-height:1.2em;margin:4px 0' });
    const form = h('div');
    const go = async (): Promise<void> => {
      err.textContent = '';
      try {
        if (mode === 'forgot') {
          await Api.forgot(email.value.trim());
          mode = 'reset';
          draw();
          err.textContent = 'If that email has an account, a code is on its way.';
          return;
        }
        if (mode === 'reset') {
          const r = await Api.reset(email.value.trim(), code.value.trim(), pass.value);
          const { setToken } = await import('../net/api');
          setToken(r.token);
          await sync.start();
        } else await sync.signIn(email.value.trim(), pass.value, mode === 'up', name.value.trim() || undefined);
        app.layers.toast(`Signed in as ${sync.user?.name ?? 'you'}.`, 'combo');
        redraw();
      } catch (e) {
        const a = e as ApiError;
        err.textContent = a.status === 0 ? 'No connection right now. You can sign in later: your save is safe on this device.' : a.message;
      }
    };
    const draw = (): void => {
      form.replaceChildren(
        h('div', { class: 'row' }, btn('Sign in', () => {
          mode = 'in';
          draw();
        }, mode === 'in' ? 'primary' : ''), btn('Make an account', () => {
          mode = 'up';
          draw();
        }, mode === 'up' ? 'primary' : '')),
        email,
        mode !== 'forgot' ? pass : h('span'),
        mode === 'up' ? name : h('span'),
        mode === 'reset' ? code : h('span'),
        err,
        btn(mode === 'in' ? 'Sign in' : mode === 'up' ? 'Make my account' : mode === 'forgot' ? 'Email me a code' : 'Set the new password', () => void go(), 'primary big wide'),
        mode === 'in' ? btn('Forgot your password?', () => {
          mode = 'forgot';
          draw();
        }, 'ghost wide', { style: 'margin-top:6px' }) : h('span'),
      );
    };
    draw();
    out.append(
      h('p', null, 'Optional. Your save always lives on this device and the game plays fully offline. Signing in also keeps a copy in your account, so you can switch between your PC and your phone and carry on, and it syncs by itself whenever you\'re back online.'),
      h('p', { class: 'muted' }, 'It\'s the same account as Shoallhell, She\'s A Keeper and Relentless Tear.'),
      form,
      install,
    );
    return out;
  }
  const status = h('p', { class: 'muted' }, statusText(sync.status));
  out.append(
    h('p', null, h('b', null, `Signed in as ${sync.user?.name ?? 'you'}`)),
    status,
    h('div', { class: 'row' }, btn('Sync now', () => {
      void sync.syncNow(true).then(() => {
        status.textContent = statusText(sync.status);
        app.layers.toast(statusText(sync.status));
      });
    }, 'primary'), btn(h('span', { class: 'row' }, icon('friend'), 'Friends'), () => friendsPanel(app)), btn('Sign out', () => {
      void sync.signOut().then(() => {
        app.layers.toast('Signed out. Your save stays on this device.');
        redraw();
      });
    }, 'ghost')),
    h('p', { class: 'muted', style: 'font-size:.85rem' }, 'Your save goes up a moment after it changes, at the end of every run, and when you switch away. Opening the game on another device brings down the newest save. If two devices both played, the newer save wins and the other is kept on that device as a backup.'),
    install,
  );
  return out;
}

function installBlock(): HTMLElement {
  const help = installHelp();
  return h(
    'div',
    { class: 'card', style: 'margin-top:12px' },
    h('h4', null, 'Install the app'),
    h('p', { class: 'muted', style: 'font-size:.85rem' }, 'Scaredy Loafs installs like an app and plays offline with no signal at all: once it has opened once, everything it needs is on your device.'),
    canInstall() ? btn('Install Scaredy Loafs', () => void promptInstall(), 'mint') : help ? h('p', { style: 'font-size:.9rem' }, help) : h('p', { class: 'muted', style: 'font-size:.85rem' }, 'Already installed, or use your browser\'s menu: Install app / Add to Home Screen.'),
  );
}

/** the friends list: your code, add by code, requests, who's online */
export function friendsPanel(app: App): void {
  const body = h('div');
  let close: () => void = () => {};
  let view: FriendsView | null = null;
  let err = '';
  const input = field('text', 'Their friend code', 'Friend code');
  input.inputMode = 'numeric';
  const act = async (fn: () => Promise<{ view: FriendsView }>): Promise<void> => {
    try {
      view = (await fn()).view;
      err = '';
    } catch (e) {
      err = (e as ApiError).message;
    }
    draw();
  };
  const draw = (): void => {
    const v = view;
    body.replaceChildren(
      h('div', { class: 'panel-head' }, h('h2', null, 'Friends'), btn(icon('close'), () => close(), 'ghost', { 'aria-label': 'Close' })),
      !v
        ? h('p', { class: 'muted' }, err || 'Loading…')
        : h(
            'div',
            null,
            h('p', null, 'Your friend code: ', h('b', { style: 'font-size:1.4rem;letter-spacing:2px' }, v.code)),
            h('p', { class: 'muted', style: 'font-size:.85rem' }, 'Share it with a friend to add each other. Playing together is planned for a future update.'),
            input,
            btn('Add friend', () => void act(() => Api.addFriend(input.value)), 'primary'),
            err ? h('p', { style: 'color:var(--rose)' }, err) : h('span'),
            v.incoming.length ? h('h3', null, 'Asking to be friends') : h('span'),
            ...v.incoming.map((f) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('h4', null, f.name), h('p', null, `Code ${f.code}`)), btn('Accept', () => void act(() => Api.acceptFriend(f.id)), 'mint'), btn('No thanks', () => void act(() => Api.removeFriend(f.id)), 'ghost'))),
            h('h3', null, `Friends (${v.friends.length})`),
            v.friends.length ? h('span') : h('p', { class: 'muted' }, 'No friends added yet.'),
            ...v.friends.map((f) =>
              h(
                'div',
                { class: 'item' },
                h('span', { style: `width:12px;height:12px;border-radius:50%;background:${f.online ? 'var(--mint)' : 'var(--line)'};flex:none`, 'aria-label': f.online ? 'online' : 'offline' }),
                h('div', { class: 'grow' }, h('h4', null, f.name), h('p', null, f.online ? `Online${f.game ? `, playing ${GAME_NAMES[f.game] ?? 'a game'}` : ''}` : `Code ${f.code}`)),
                btn('Remove', () => void act(() => Api.removeFriend(f.id)), 'ghost'),
              ),
            ),
            v.outgoing.length ? h('h3', null, 'Waiting for them to accept') : h('span'),
            ...v.outgoing.map((f) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('h4', null, f.name)), btn('Cancel', () => void act(() => Api.removeFriend(f.id)), 'ghost'))),
          ),
    );
  };
  draw();
  close = app.layers.sheet(body, { cls: 'tall', modalBack: true });
  Api.friends()
    .then((v) => {
      view = v;
      draw();
    })
    .catch((e: ApiError) => {
      err = e.status === 0 ? 'Friends need a connection. They\'ll be here when you\'re online.' : e.message;
      draw();
    });
}
