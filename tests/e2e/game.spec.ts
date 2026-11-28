// Smoke tests at phone and desktop sizes (playwright.config.ts projects): start, a run, stacking, merging, pausing and
// resuming, saving and reloading mid-run, the end of a run, and the village. Real taps where it matters; the dev handle
// (window.__sl) fast-forwards the slow parts.
import { expect, test, type Page } from '@playwright/test';

type SL = {
  app: { profile: Record<string, unknown> & { run: unknown; acorns: number }; screen: Record<string, unknown>; layers: { closeAll(): void } };
  nav: Record<string, (...a: unknown[]) => void>;
  run: () => null | {
    s: { wave: number; berries: number; invites: number; stacks: (null | { spot: number; members: { sp: string; lv: number }[] })[]; over: boolean; t: number; offer: unknown; rec: { scared: number } };
    call(): boolean;
    invite(sp: string, spot: number): boolean;
    step(dt: number): void;
    pickTreat(i: number): boolean;
  };
};

async function fresh(page: Page): Promise<void> {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
}

async function startFirstRun(page: Page, opts: { tutorial?: boolean } = {}): Promise<void> {
  await fresh(page);
  await page.getByRole('button', { name: 'Play' }).click();
  // the opening scene: skippable
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: /Call/ })).toBeVisible();
  // a new player's first run starts the tutorial; most tests skip it (and the village's welcome)
  await expect(page.getByRole('heading', { name: 'Bring a critter' })).toBeVisible();
  if (!opts.tutorial) {
    await page.getByRole('button', { name: 'Skip the tutorial' }).click();
    await page.evaluate(() => {
      const p = (window as unknown as { __sl: SL }).__sl.app.profile as unknown as { seen: { tips: string[] } };
      p.seen.tips.push('town:done', 'town:offered', 'town:welcome', 'town:money', 'town:workshop', 'town:places', 'town:play', 'town:school', 'town:journal', 'town:chest', 'town:style', 'town:nursery', 'town:pantry', 'town:garden', 'town:lookout');
    });
  }
}

/** tap a village building by its lot (top-left tile) */
async function tapLot(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(([lx, ly]) => {
    const v = (window as unknown as { __sl: SL }).__sl.app.screen as unknown as { r: { toClient(x: number, y: number): { x: number; y: number } }; canvas: HTMLCanvasElement };
    const c = v.r.toClient(lx + 1, ly + 1);
    v.canvas.dispatchEvent(new MouseEvent('click', { clientX: c.x, clientY: c.y, bubbles: true }));
  }, [x, y]);
}

test('start, call, stack, merge', async ({ page }) => {
  await startFirstRun(page);
  // a real tap on Call
  await page.getByRole('button', { name: /Call/ }).click();
  const calls = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.run()!.s.stacks.filter(Boolean).length);
  expect(calls).toBe(1);
  // invite onto the same stack: it grows; invite an identical critter on top: they merge
  const res = await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.invites = 5;
    const spot = r.s.stacks.find(Boolean)!.spot;
    const top = r.s.stacks[spot]!.members[0]!.sp;
    const other = top === 'bunny' ? 'puppy' : 'bunny';
    r.invite(other, spot);
    const h2 = r.s.stacks[spot]!.members.length;
    r.invite(other, spot);
    const after = r.s.stacks[spot]!.members.map((m) => `${m.sp}${m.lv}`);
    return { h2, after, other };
  });
  expect(res.h2).toBe(2);
  expect(res.after).toEqual([expect.any(String), `${res.other}2`]);
});

test('tap a stack to inspect it, then move a critter with two taps', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.invites = 3;
    r.invite('raccoon', 0);
  });
  const pos = await page.evaluate(() => {
    const scr = (window as unknown as { __sl: SL }).__sl.app.screen as unknown as { r: { toClient(x: number, y: number): { x: number; y: number } }; run: { map: { spots: { x: number; y: number }[] } } };
    const a = scr.run.map.spots[0]!;
    const b = scr.run.map.spots[1]!;
    return { a: scr.r.toClient(a.x + 0.5, a.y + 0.6), b: scr.r.toClient(b.x + 0.5, b.y + 0.6) };
  });
  await page.mouse.click(pos.a.x, pos.a.y);
  await expect(page.getByRole('heading', { name: /stack/ })).toBeVisible();
  await page.getByRole('button', { name: 'Move', exact: true }).first().click();
  await page.evaluate(() => {
    (window as unknown as { __sl: SL }).__sl.run()!.s.berries = 500;
  });
  await page.mouse.click(pos.b.x, pos.b.y);
  const moved = await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    return { a: r.s.stacks[0], b: r.s.stacks[1]?.members.map((m) => m.sp) };
  });
  expect(moved.a).toBeNull();
  expect(moved.b).toEqual(['raccoon']);
});

test('pause and resume; waves advance only while playing', async ({ page }) => {
  await startFirstRun(page);
  await page.keyboard.press('5'); // 3x
  await page.waitForFunction(() => ((window as unknown as { __sl: SL }).__sl.run()?.s.wave ?? 0) >= 1, null, { timeout: 20000 });
  await page.getByRole('button', { name: /Pause/ }).click();
  const t0 = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.run()!.s.t);
  await page.waitForTimeout(1200);
  const t1 = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.run()!.s.t);
  expect(t1).toBe(t0);
  await expect(page.getByText('Paused: plan away')).toBeVisible();
  await page.getByRole('button', { name: /Play/ }).click();
  await page.waitForTimeout(800);
  const t2 = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.run()!.s.t);
  expect(t2).toBeGreaterThan(t1);
});

test('save and reload mid-run, then carry on exactly', async ({ page }) => {
  await startFirstRun(page);
  const before = await page.evaluate(async () => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const r = sl.run()!;
    r.s.berries = 300;
    for (let i = 0; i < 6; i++) r.call();
    for (let i = 0; i < 900; i++) r.step(1 / 30);
    (sl.app as unknown as { saveNow(): void }).saveNow();
    return { wave: r.s.wave, t: r.s.t, stacks: JSON.stringify(r.s.stacks.map((s) => s?.members.map((m) => m.sp + m.lv))) };
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await expect(page.getByText(/Your run is waiting/)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  const after = await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    return { wave: r.s.wave, t: r.s.t, stacks: JSON.stringify(r.s.stacks.map((s) => s?.members.map((m) => m.sp + m.lv))) };
  });
  expect(after.wave).toBe(before.wave);
  expect(after.stacks).toBe(before.stacks);
  expect(Math.abs(after.t - before.t)).toBeLessThan(1);
});

test('the end of a run shows the summary, then the village', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.berries = 200;
    for (let i = 0; i < 4; i++) r.call();
    for (let i = 0; i < 1200; i++) {
      r.step(1 / 30);
      if (r.s.offer) r.pickTreat(0);
    }
    r.s.over = true;
  });
  await expect(page.locator('.summary')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.summary')).toContainText(/acorn|Wave/i);
  const acorns = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.app.profile.acorns);
  expect(acorns).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  await expect(page.getByRole('button', { name: /Off to defend/ })).toBeVisible();
  // the Workshop opens and an upgrade can be bought
  await page.evaluate(() => {
    const v = (window as unknown as { __sl: SL }).__sl.app.screen as unknown as { r: { toClient(x: number, y: number): { x: number; y: number } }; canvas: HTMLCanvasElement };
    const c = v.r.toClient(2, 3);
    v.canvas.dispatchEvent(new MouseEvent('click', { clientX: c.x, clientY: c.y, bubbles: true }));
  });
  await expect(page.getByRole('heading', { name: 'Workshop' })).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.profile.acorns += 100));
  await page.getByRole('button', { name: 'Buy the cheapest, again and again' }).click();
  const ws = await page.evaluate(() => Object.values(((window as unknown as { __sl: SL }).__sl.app.profile.workshop as Record<string, number>) ?? {}).reduce((a, b) => a + b, 0));
  expect(ws).toBeGreaterThan(0);
});

test('settings persist and apply instantly', async ({ page }) => {
  await startFirstRun(page);
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'XL', exact: true }).click();
  const size = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim());
  expect(size).toBe('1.3');
  await page.reload();
  const kept = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim());
  expect(kept).toBe('1.3');
});

test('a long run finds collar charms; keep them from the summary and they are in the chest', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()! as unknown as { s: { t: number; wave: number; over: boolean } };
    r.s.t = 45 * 60;
    r.s.wave = 40;
    r.s.over = true;
  });
  await expect(page.getByText(/Collar charms found/)).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Keep all' }).click();
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  const chest = await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.profile as unknown as { charms: { chest: unknown[] } }).charms.chest.length);
  expect(chest).toBeGreaterThanOrEqual(2);
  // the Charm Chest is a building (it goes up after the third run); the team wears four charms
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    (sl.app.profile as unknown as { totals: { runs: number } }).totals.runs = 6;
    sl.nav.village();
  });
  await tapLot(page, 9, 12);
  await expect(page.getByRole('heading', { name: 'Charm Chest' })).toBeVisible();
  await page.getByRole('button', { name: /Empty charm slot 1/ }).click();
  // typing a search keeps the box focused letter after letter
  const box = page.getByRole('textbox', { name: 'Search charms' });
  await box.click();
  await page.keyboard.type('quokka', { delay: 30 });
  await expect(box).toHaveValue('quokka');
  await expect(box).toBeFocused();
  await box.fill('');
  await page.getByRole('button', { name: 'Wear this' }).first().click();
  const worn = await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.profile as unknown as { charms: { worn: number[] } }).charms.worn.length);
  expect(worn).toBe(1);
});

test('the account is optional: Settings shows sign-in, and the game plays without it', async ({ page }) => {
  await startFirstRun(page);
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await expect(page.getByRole('button', { name: 'Make an account' })).toBeVisible();
  await expect(page.getByText(/plays fully offline/)).toBeVisible();
});

test('every stat explains itself: hover with a mouse, tap or hold on a phone', async ({ page, isMobile }) => {
  await startFirstRun(page);
  const pantry = page.locator('.topbar .chip').first();
  if (isMobile) await pantry.tap();
  else await pantry.hover();
  await expect(page.locator('.tip-bubble.on')).toContainText('Pantry snacks');
  await expect(page.locator('.tip-bubble.on')).toContainText(/snacks left/);
});

test('the first run teaches one thing a wave, pausing while each tip is up', async ({ page }) => {
  await startFirstRun(page, { tutorial: true });
  const paused = await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.screen as unknown as { paused: boolean }).paused);
  expect(paused).toBe(true);
  await page.getByRole('button', { name: /Call/ }).click();
  await expect(page.getByRole('heading', { name: 'Bring a critter' })).toBeHidden();
  // a second stack, then wave 2: drag and drop
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.berries = 500;
    r.call();
    r.call();
    while (r.s.wave < 2) r.step(1 / 30);
  });
  await expect(page.getByRole('heading', { name: 'Drag and drop' })).toBeVisible({ timeout: 5000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    while (r.s.wave < 4) {
      r.step(1 / 30);
      if (r.s.offer) r.pickTreat(0);
    }
  });
  await expect(page.getByRole('heading', { name: /What stacking does|Five ways to scare/ })).toBeVisible({ timeout: 5000 });
});

test('the village introduces one new building after each run', async ({ page }) => {
  await startFirstRun(page, { tutorial: true });
  await page.getByRole('button', { name: 'Skip the tutorial' }).click();
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.over = true;
  });
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to the village' })).toBeVisible({ timeout: 5000 });
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Acorns and pebbles' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText(/A new building went up: the Workshop/)).toBeVisible();
  // a real tap on the ringed name tag works: the card has moved out of its way
  await page.locator('.bld-label', { hasText: 'Workshop' }).click();
  await expect(page.getByRole('heading', { name: 'Workshop', exact: true })).toBeVisible();
  await expect(page.getByText(/Upgrades that last forever/)).toBeVisible();
  // only the Workshop is up after one run
  const labels = await page.locator('.bld-label').allTextContents();
  expect(labels.join(' ')).toContain('Workshop');
  expect(labels.join(' ')).not.toContain('Schoolhouse');
});

test('Picnic Plates in the Pantry: play a game with a ticket and collect acorns', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const r = sl.run()!;
    r.s.over = true;
  });
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    (sl.app.profile as unknown as { totals: { runs: number } }).totals.runs = 6;
    sl.nav.village();
  });
  await tapLot(page, 9, 7);
  await expect(page.getByRole('heading', { name: 'Picnic Plates' })).toBeVisible();
  await page.getByRole('button', { name: 'Play (uses a ticket)' }).click();
  // the combos list is there mid-game, closed to start with, and stays open while cards are tapped
  const combos = page.locator('details.pcombos');
  await expect(combos).toBeVisible();
  await expect(combos).not.toHaveAttribute('open', '');
  await combos.locator('summary').click();
  await expect(combos.getByText('Picnic Run')).toBeVisible();
  await expect(combos.getByText('100 × 8')).toBeVisible();
  await page.locator('.pcard').nth(0).click();
  await expect(page.locator('details.pcombos')).toHaveAttribute('open', '');
  await page.locator('.pcard').nth(0).click();
  for (let plate = 0; plate < 4; plate++) {
    const cards = page.locator('.pcard');
    await cards.nth(0).click();
    await cards.nth(1).click();
    await page.getByRole('button', { name: /Serve plate/ }).click();
    const pal = page.getByRole('button', { name: 'No pal this time' });
    if (plate < 3) await pal.click();
  }
  await expect(page.getByRole('button', { name: 'Collect' })).toBeVisible();
  const before = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.app.profile.acorns);
  await page.getByRole('button', { name: 'Collect' }).click();
  const after = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.app.profile.acorns);
  expect(after).toBeGreaterThan(before);
});

test('a newer save from another device takes over mid-run, and the old run never writes itself back', async ({ page }) => {
  await startFirstRun(page);
  const res = await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const app = sl.app as unknown as { profile: { run: { wave: number } | null; updated: number }; saveNow(): void; adopt(p: unknown, why: string): void; screen: unknown };
    const r = sl.run()!;
    r.s.berries = 300;
    for (let i = 0; i < 3; i++) r.call();
    while (r.s.wave < 3) r.step(1 / 30);
    app.saveNow();
    // "the other device": this save, as it was at wave 3
    const other = JSON.parse(JSON.stringify(app.profile));
    other.updated = Date.now() + 5000;
    // this device plays on to wave 6 without the other knowing
    while (r.s.wave < 6) {
      r.step(1 / 30);
      if (r.s.offer) r.pickTreat(0);
    }
    app.adopt(other, 'the save from your other device');
    app.saveNow();
    return { wave: app.profile.run?.wave };
  });
  expect(res.wave).toBe(3);
  const shown = await page.evaluate(() => (window as unknown as { __sl: SL }).__sl.run()!.s.wave);
  expect(shown).toBe(3);
});

test('the tutorials can be replayed from Settings', async ({ page }) => {
  await startFirstRun(page);
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Replay the field tutorial' }).click();
  await expect(page.getByText(/tutorial starts again/)).toBeVisible();
});

test('start over from Settings > Saves, asked twice, keeping the old save to bring back', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    (sl.app.profile as unknown as { totals: { runs: number }; acorns: number }).totals.runs = 4;
    sl.app.profile.acorns = 999;
  });
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Saves' }).click();
  await page.getByRole('button', { name: 'Start over…' }).click();
  await page.getByRole('button', { name: 'Yes, start over from the beginning' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  const after = await page.evaluate(() => {
    const p = (window as unknown as { __sl: SL }).__sl.app.profile as unknown as { totals: { runs: number }; acorns: number; run: unknown };
    return { runs: p.totals.runs, acorns: p.acorns, run: p.run, kept: !!localStorage.getItem('scaredyloafs.beforeReset') };
  });
  expect(after).toEqual({ runs: 0, acorns: 0, run: null, kept: true });
});

test('pop-up notes in a run are off by default and can be switched on', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()!;
    r.s.berries = 0;
  });
  await page.getByRole('button', { name: /Call/ }).click();
  await expect(page.locator('.toast')).toHaveCount(0);
  await page.evaluate(() => {
    ((window as unknown as { __sl: SL }).__sl.app.profile as unknown as { settings: { runNotes: boolean } }).settings.runNotes = true;
  });
  await page.getByRole('button', { name: /Call/ }).click();
  await expect(page.getByText('Not enough berries yet.')).toBeVisible();
});

test('Pause and Play answer every tap, even slow ones', async ({ page }) => {
  await startFirstRun(page);
  const btn = page.locator('.bottombar .btn').last();
  for (let i = 0; i < 6; i++) {
    const before = await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.screen as unknown as { paused: boolean }).paused);
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(180);
    await page.mouse.up();
    await page.waitForTimeout(60);
    const after = await page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.screen as unknown as { paused: boolean }).paused);
    expect(after).toBe(!before);
  }
});

test('the team picker lets you swap a teammate for someone else', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const p = sl.app.profile as unknown as { species: Record<string, { unlocked: boolean }> };
    for (const k of Object.keys(p.species)) p.species[k]!.unlocked = true;
    sl.nav.levels!();
  });
  await page.getByRole('button', { name: /Choose the team for/ }).click();
  const on = page.locator('.grid2 .item.sel');
  const off = page.locator('.grid2 .item:not(.sel)');
  await expect(on).toHaveCount(5);
  // every critter shows its scare, stats and jobs
  await expect(on.first().locator('.tscare')).toContainText(/Scare .* alone.*Stack of 3/);
  await expect(on.first()).toContainText('Middle');
  const gone = (await on.first().locator('div[style*="font-weight"]').textContent())!;
  const comer = (await off.first().locator('div[style*="font-weight"]').textContent())!;
  // take one off: the gap stays, and the run can't start a member short
  await on.first().click();
  await expect(on).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Pick 1 more' })).toBeDisabled();
  // bring someone else in
  await page.locator('.grid2 .item', { hasText: comer }).click();
  await expect(on).toHaveCount(5);
  await expect(page.locator('.grid2 .item.sel', { hasText: comer })).toHaveCount(1);
  await expect(page.locator('.grid2 .item.sel', { hasText: gone })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Off we go!' })).toBeEnabled();
});

test('with a Bigger Picnic Rug the team can be five up to the new size', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const p = sl.app.profile as unknown as { species: Record<string, { unlocked: boolean }>; workshop: Record<string, number> };
    for (const k of Object.keys(p.species)) p.species[k]!.unlocked = true;
    p.workshop['w-team'] = 2;
    sl.nav.levels!();
  });
  await page.getByRole('button', { name: /Choose the team for/ }).click();
  await expect(page.getByText(/Choose 5 to 7 \(5 picked\)/)).toBeVisible();
  const on = page.locator('.grid2 .item.sel');
  await page.locator('.grid2 .item:not(.sel)').first().click();
  await page.locator('.grid2 .item:not(.sel)').first().click();
  await expect(on).toHaveCount(7);
  await page.locator('.grid2 .item:not(.sel)').first().click();
  await expect(on).toHaveCount(7);
  await expect(page.getByRole('button', { name: 'Off we go!' })).toBeEnabled();
  // down to four: not allowed to start
  for (let i = 0; i < 3; i++) await on.first().click();
  await expect(on).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Pick 1 more' })).toBeDisabled();
});

test('the time of day can be picked before a run, and it decides which way shadows fall', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    // (from the village, with no run in progress)
    const sl = (window as unknown as { __sl: SL }).__sl;
    sl.app.profile.run = null;
    sl.nav.levels!();
  });
  await page.getByRole('button', { name: /Choose the team for/ }).click();
  await page.getByRole('button', { name: /^Noon: shadows fall/ }).click();
  await expect(page.getByRole('button', { name: /^Noon: shadows fall/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Off we go!' }).click();
  await expect.poll(() => page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.run() as unknown as { s: { setup: { sun?: number } } } | null)?.s.setup.sun)).toBe(270);
});

test('tapping a found combo in a stack shows what it is and its bonus', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const r = sl.run()! as unknown as { s: { stacks: ({ spot: number; members: { uid: number; sp: string; lv: number }[] } | null)[] }; map: { spots: unknown[] }; dirty: boolean; invite(sp: string, spot: number): boolean; s2?: unknown };
    (r.s as unknown as { invites: number }).invites = 5;
    const spot = r.map.spots.findIndex((_, i) => !r.s.stacks.some((st) => st && st.spot === i));
    r.invite('raccoon', spot);
    const st = r.s.stacks.find((x) => x && x.spot === spot)!;
    // a raccoon on top with a raccoon in the middle (different levels, so they don't merge): Pie Tower
    st.members = [3, 2, 1].map((lv, i) => ({ ...st.members[0]!, uid: 9001 + i, lv }));
    r.dirty = true;
    const sc = sl.app.screen as unknown as { selected: number | null; renderStackSheet(): void };
    sc.selected = spot;
    sc.renderStackSheet();
  });
  await page.getByText('★ Pie Tower').click();
  await expect(page.locator('.tip-bubble')).toContainText('Pie Tower');
  await expect(page.locator('.tip-bubble')).toContainText('twice the pies');
  await expect(page.locator('.tip-bubble')).toContainText('×1.6');
});

test('a Big One home goes out once; put away, it stays away after later runs', async ({ page }) => {
  await startFirstRun(page);
  type Decor = { owned: Record<string, number>; placed: { uid: number; id: string }[]; homesOut: string[] };
  const placedBurrows = (): Promise<number> => page.evaluate(() => ((window as unknown as { __sl: SL }).__sl.app.profile as unknown as { decor: Decor }).decor.placed.filter((d) => d.id === 'burrow').length);
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const p = sl.app.profile as unknown as { bigOnes: string[]; decor: Decor; run: unknown };
    p.run = null;
    p.bigOnes.push('olddig');
    p.decor.owned.burrow = 1;
    sl.nav.village();
  });
  // it moves in: its home is set out
  await expect.poll(placedBurrows).toBe(1);
  // put it away, then come back to the village (as after a run): it stays away
  await page.evaluate(() => {
    const sl = (window as unknown as { __sl: SL }).__sl;
    const p = sl.app.profile as unknown as { decor: Decor };
    p.decor.placed = p.decor.placed.filter((d) => d.id !== 'burrow');
    p.decor.owned.burrow = 1;
    sl.nav.title();
    sl.nav.village();
  });
  await page.waitForTimeout(300);
  expect(await placedBurrows()).toBe(0);
});

test('a playstyle tag lists its critters and their types, ticking the ones on the board', async ({ page }) => {
  await startFirstRun(page);
  await page.evaluate(() => {
    const r = (window as unknown as { __sl: SL }).__sl.run()! as unknown as { s: { invites: number; stacks: ({ spot: number } | null)[] }; map: { spots: unknown[] }; invite(sp: string, spot: number): boolean };
    r.s.invites = 5;
    const free = r.map.spots.map((_, i) => i).filter((i) => !r.s.stacks.some((st) => st && st.spot === i));
    r.invite('quokka', free[0]!);
    r.invite('puppy', free[3]!);
  });
  const tag = page.getByText('Cuddle Stampede 2/4');
  await tag.click();
  const bubble = page.locator('.tip-bubble');
  await expect(bubble).toContainText('Quokka (Aww) ✓');
  await expect(bubble).toContainText('Puppy (Loud) ✓');
  await expect(bubble).toContainText('Lamb (Aww)');
});

