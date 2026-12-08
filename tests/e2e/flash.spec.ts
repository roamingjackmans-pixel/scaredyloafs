// FlashGames mode (?flash=…): boots straight into a seeded run with no menus and no saves, reports a score that never
// goes down, and stops at the end of time.
import { expect, test } from '@playwright/test';

function flashCode(mods: string[], seed = 12345, limit = 20): string {
  const json = JSON.stringify({ v: 1, date: '2026-11-27', seed, mods, limit, run: 'test' });
  return Buffer.from(json).toString('base64url');
}

test('flash mode plays a seeded run and reports a score', async ({ page }) => {
  // a fresh browser context: no save exists, and a flash run must not create one
  await page.goto(`./?flash=${flashCode(['rich', 'bowling'])}`);
  // no title screen: straight into the run
  await expect(page.getByRole('button', { name: /Call/ })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0);
  const info = await page.evaluate(async () => {
    const F = (window as unknown as { FlashRun: { active: boolean; best(): number } }).FlashRun;
    await new Promise((r) => setTimeout(r, 6000));
    return { active: F.active, best: F.best(), saved: localStorage.getItem('scaredyloafs.save') };
  });
  expect(info.active).toBe(true);
  expect(info.best).toBeGreaterThanOrEqual(0);
  expect(info.saved).toBeNull(); // a flash run never touches the player's save
  // the time limit ends it
  await expect(page.getByText('Time!')).toBeVisible({ timeout: 30000 });
});

test('Conga Line and Last Biscuit: triple the crowd at half speed, one snack in the pantry', async ({ page }) => {
  await page.goto(`./?flash=${flashCode(['conga', 'biscuit', 'spotlight'])}`);
  await expect(page.getByRole('button', { name: /Call/ })).toBeVisible({ timeout: 15000 });
  const info = await page.evaluate(async () => {
    const F = (window as unknown as { FlashRun: { active: boolean; best(): number } }).FlashRun;
    await new Promise((r) => setTimeout(r, 3000));
    return { active: F.active, best: F.best(), saved: localStorage.getItem('scaredyloafs.save') };
  });
  expect(info.active).toBe(true);
  expect(info.best).toBeGreaterThanOrEqual(0);
  expect(info.saved).toBeNull();
  // nobody defends: a predator reaches the one-snack pantry and the run ends early (or time runs out)
  await expect(page.getByText(/feast|Time!/)).toBeVisible({ timeout: 40000 });
});
