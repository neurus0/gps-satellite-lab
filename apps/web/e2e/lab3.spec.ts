import { expect, test, type Page } from '@playwright/test';
import { gradeTiming, choicesOfFour, solveTimingMission, timingMission, type TimingAnswer, type TimingMissionId } from '../../../packages/sim/src/index.ts';
import { enter } from './host';
import { fits, picker, pickMission } from './labActions';

const NAMES = { 1: 'Find the bad clock', 2: 'Choose four', 3: 'Clock or reflection?' } as const;
const WARM_UP = { 1: 'One satellite’s', 2: 'Close together', 3: 'Low ones' } as const;
let SEED: string;
test.beforeEach(async ({ page }) => {
  SEED = (await enter(page, undefined, 'timing')).me.seed;
  await page.goto('/lab/timing');
});

const warmUp = async (page: Page, id: TimingMissionId) => {
  await page.getByRole('button', { name: WARM_UP[id] }).click();
  await page.getByRole('button', { name: `Start Mission ${id}` }).click();
};
const fill = async (page: Page, a: TimingAnswer) => {
  for (const i of a.chosen ?? []) await page.getByRole('checkbox', { name: `S${i + 1}` }).check();
  if (a.satellite !== undefined) await page.getByLabel('Faulty satellite').selectOption(`S${a.satellite + 1}`);
  if (a.errorNs !== undefined) await page.getByRole('textbox', { name: 'Timing error' }).fill(String(a.errorNs));
  if (a.cause) await page.getByRole('button', { name: a.cause === 'clock' ? 'Clock' : 'Reflection', exact: true }).click();
};
const submit = (page: Page) => page.getByRole('button', { name: 'Submit answer' }).click();

test('a student can complete every mission, each after its warm-up', async ({ page }) => {
  for (const id of [1, 2, 3] as TimingMissionId[]) {
    await expect(picker(page).locator('[aria-current]')).toContainText(NAMES[id]);
    await expect(page.getByRole('button', { name: 'Submit answer' })).toHaveCount(0);
    await warmUp(page, id);
    await fill(page, solveTimingMission(timingMission(id, SEED)));
    await submit(page);
    await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
    await expect(page.getByText('Confirmed')).toBeVisible();
    if (id < 3) await page.getByRole('button', { name: 'Next mission' }).click();
  }
  await page.reload();
  await expect(picker(page).getByText('Completed.')).toHaveCount(3);
});

test('a wrong warm-up answer explains, and does not open the mission', async ({ page }) => {
  await page.getByRole('button', { name: 'Both the same' }).click();
  await expect(page.getByText('Not quite. Set one error to zero')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Mission 1' })).toHaveCount(0);
  const error = page.locator('dd').first();
  await page.getByRole('textbox', { name: 'Receiver clock error' }).fill('1000');
  await page.getByRole('textbox', { name: 'Receiver clock error' }).press('Enter');
  await expect(error).toHaveText(/^0\.00/);
  await page.getByRole('textbox', { name: 'Clock error of S2' }).fill('100');
  await page.getByRole('textbox', { name: 'Clock error of S2' }).press('Enter');
  await expect(error).toHaveText(/^8\.48/); // the reference case
});

test('a failed fault hunt always brings a new fault, even after a refresh', async ({ page }) => {
  await warmUp(page, 1);
  const good = solveTimingMission(timingMission(1, SEED));
  await fill(page, { ...good, satellite: (good.satellite! + 1) % 6 });
  await submit(page);
  await expect(page.getByText(`The faulty satellite was S${good.satellite! + 1}.`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer' })).toHaveCount(0);
  await page.reload();
  await fill(page, solveTimingMission(timingMission(1, SEED, 1)));
  await submit(page);
  await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
  await expect(page.getByText('Confirmed')).toBeVisible();
});

test('mission 1 never shows the position error, and mission 2 hides PDOP until submitted', async ({ page }) => {
  await warmUp(page, 1);
  await expect(page.getByText(/position error/i)).toHaveCount(0);
  await expect(page.getByText('Total residual of satellites in use')).toBeVisible();
  await pickMission(page, NAMES[2]);
  await warmUp(page, 2);
  const m = timingMission(2, SEED);
  const chosen = choicesOfFour(8).find((four) => !gradeTiming(m, { round: 0, chosen: four }).passed)!;
  await fill(page, { round: 0, chosen });
  await expect(page.getByText(/PDOP of/)).toHaveCount(0);
  await submit(page);
  await expect(page.getByText(/Your four give a PDOP of/)).toBeVisible();
  await page.getByRole('checkbox', { name: `S${chosen[0]! + 1}` }).uncheck();
  await expect(page.getByText(/Your four give a PDOP of/)).toHaveCount(0);
});

test('everything fits a small laptop', async ({ page }) => {
  test.setTimeout(40_000);
  for (const id of [1, 2, 3] as TimingMissionId[]) {
    await pickMission(page, NAMES[id]);
    await page.getByRole('button', { name: WARM_UP[id] }).click();
    await fits(page, `warm-up ${id}`);
    await page.getByRole('button', { name: `Start Mission ${id}` }).click();
    await fits(page, `mission ${id}`);
    const good = solveTimingMission(timingMission(id, SEED));
    await fill(page, id === 2 ? good : { ...good, satellite: (good.satellite! + 1) % 6 });
    await submit(page);
    await fits(page, `mission ${id} answered`);
  }
});
