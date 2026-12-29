import { expect, test, type Page } from '@playwright/test';
import { orbitMission, solveOrbit, type OrbitMissionId } from '../../../packages/sim/src/index.ts';
import { enter } from './host';
import { launch, NAMES, picker, set, skip, type } from './labActions';

let SEED: string;
const start = async (page: Page) => {
  SEED = (await enter(page)).me.seed;
  await page.goto('/lab/orbits');
};

test('a student can complete all five missions, and a refresh loses nothing', async ({ page }) => {
  await start(page);
  for (const id of [1, 2, 3, 4, 5] as OrbitMissionId[]) {
    await expect(picker(page).locator('[aria-current]')).toContainText(NAMES[id]);
    await set(page, solveOrbit(orbitMission(id, SEED)));
    await launch(page);
    await skip(page);
    await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
    await expect(page.getByText('Confirmed')).toBeVisible();
    if (id < 5) await page.getByRole('button', { name: 'Next mission' }).click();
  }
  await page.reload();
  await expect(picker(page).getByText('Completed.')).toHaveCount(5);
  await picker(page).getByRole('button', { name: NAMES[2] }).click();
  await expect(page.getByText('Attempt 1')).toBeVisible();
});

test('nothing about the orbit is given away before it has flown', async ({ page }) => {
  await start(page);
  await picker(page).getByRole('button', { name: NAMES[3] }).click();
  await set(page, solveOrbit(orbitMission(3, SEED)));
  const quiet = async () => {
    await expect(page.getByText('Not measured yet')).toHaveCount(4);
    await expect(picker(page).getByText('Completed.')).toHaveCount(0);
    await expect(page.getByText('MISSION COMPLETE')).toHaveCount(0);
    await expect(page.locator('svg ellipse, svg path[stroke-dasharray]')).toHaveCount(0); // no predicted path
  };
  await quiet();
  await launch(page);
  await quiet(); // still flying
  await expect(page.getByText('MISSION COMPLETE')).toBeVisible({ timeout: 12_000 }); // ends by itself
  await expect(page.getByText('Not measured yet')).toHaveCount(0);
});

test('failures say what happened and what was needed', async ({ page }) => {
  await start(page);
  await launch(page);
  await expect(page.getByText('Hit Earth')).toBeVisible({ timeout: 6000 });
  await expect(page.getByText(/reached the ground after \d+ min/)).toBeVisible();
  await page.getByRole('button', { name: 'Adjust and try again' }).click();
  await type(page, 'Speed', 11.9);
  await launch(page);
  await skip(page);
  await expect(page.getByText('Escaped Earth')).toBeVisible();
  await picker(page).getByRole('button', { name: NAMES[3] }).click();
  await set(page, { altitudeKm: 400, speedKmS: 7.67, angleDeg: 0 });
  await launch(page);
  await skip(page);
  await expect(page.getByText('Target missed')).toBeVisible();
  await expect(page.getByText(/Apogee \d+ km. Needs between \d+ and \d+ km/)).toBeVisible();
});

test('free play shows every value live and grades nothing', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Free play' }).click();
  await set(page, { altitudeKm: 400, speedKmS: 8.59, angleDeg: 0 });
  await expect(page.getByText('Elliptical orbit')).toBeVisible();
  await expect(page.locator('dd', { hasText: '4997' })).toBeVisible();
  await expect(page.locator('dd', { hasText: '143.3' })).toBeVisible();
  await launch(page);
  await skip(page);
  await expect(page.getByText('MISSION COMPLETE')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lab-1')!).attempts)).toEqual({});
});

test('reduced motion goes straight to the result', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await start(page);
  await launch(page);
  await expect(page.getByText('Hit Earth')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Step' })).toBeVisible();
  await context.close();
});
