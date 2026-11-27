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

async function startFirstRun(page: Page): Promise<void> {
  await fresh(page);
  await page.getByRole('button', { name: 'Play' }).click();
  // the opening scene: skippable
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: /Call/ })).toBeVisible();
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
  await page.getByRole('button', { name: 'Collar charms' }).click();
  await expect(page.getByRole('heading', { name: 'Collars' })).toBeVisible();
});

test('the account is optional: Settings shows sign-in, and the game plays without it', async ({ page }) => {
  await startFirstRun(page);
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await expect(page.getByRole('button', { name: 'Make an account' })).toBeVisible();
  await expect(page.getByText(/plays fully offline/)).toBeVisible();
});
