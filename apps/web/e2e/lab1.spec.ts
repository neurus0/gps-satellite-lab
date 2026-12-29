import { expect, test, type Page } from '@playwright/test';
import { orbitMission, solveOrbit, type OrbitMissionId } from '../../../packages/sim/src/index.ts';
import { enter, signInAsInstructor } from './host';
import { launch, NAMES, picker, set, skip, solve, type } from './labActions';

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
    await expect(page.locator('svg[role=img] ellipse, svg[role=img] path[stroke-dasharray]')).toHaveCount(0); // no predicted path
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

test('students are never offered free play', async ({ page }) => {
  await start(page);
  await expect(picker(page)).toBeVisible();
  await expect(page.getByText(/free play/i)).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Engineer Console' })).toBeVisible();
  await expect(page.getByText(/free play/i)).toHaveCount(0);
});

test('the instructor has free play and every mission, and nothing is sent or saved', async ({ page }) => {
  await signInAsInstructor(page);
  const sent: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && sent.push(r.url()));
  await page.goto('/admin');
  await page.getByRole('listitem', { name: 'Orbital Mechanics' }).getByRole('link', { name: 'Open my copy' }).click();
  await expect(page.getByRole('region', { name: 'Free play' })).toBeVisible();
  await set(page, { altitudeKm: 400, speedKmS: 8.59, angleDeg: 0 });
  await expect(page.getByText('Elliptical orbit')).toBeVisible();
  await expect(page.locator('dd', { hasText: '4997' })).toBeVisible();
  await expect(page.locator('dd', { hasText: '143.3' })).toBeVisible();
  await launch(page);
  await skip(page);
  await expect(page.getByText('MISSION COMPLETE')).toHaveCount(0);

  await page.getByRole('button', { name: 'Missions', exact: true }).click();
  await page.getByRole('button', { name: 'Hint 3' }).click(); // no need to open 1 and 2 first
  for (const id of [1, 2, 3, 4, 5] as OrbitMissionId[]) {
    await solve(page, id, 'instructor');
    await launch(page);
    await skip(page);
    await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
    await expect(page.getByText('Provisional')).toHaveCount(0);
  }
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => [JSON.parse(localStorage.getItem('lab-1') ?? '{}').attempts ?? {}, Object.keys(localStorage).filter((k) => k.startsWith('out:'))])).toEqual([{}, []]);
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
