import { expect, test, type Page } from '@playwright/test';
import { positionMission, solvePositionMission, type PositionAnswer, type PositionMissionId } from '../../../packages/sim/src/index.ts';
import { enter } from './host';
import { fits, picker, pickMission } from './labActions';

const NAMES = { 1: 'Three circles', 2: 'Time is distance', 3: 'Imperfect signals', 4: 'The liar' } as const;
let SEED: string;
test.beforeEach(async ({ page }) => {
  SEED = (await enter(page, undefined, 'positioning')).me.seed;
  await page.goto('/lab/positioning');
});

const earnBeacons = async (page: Page) => {
  for (const name of ['Infinitely many', 'Two', 'One']) await page.getByRole('button', { name, exact: true }).click();
};
const fill = async (page: Page, a: PositionAnswer) => {
  await page.getByRole('textbox', { name: 'x', exact: true }).fill(String(a.xKm));
  await page.getByRole('textbox', { name: 'y', exact: true }).fill(String(a.yKm));
  if (a.faulty !== undefined) await page.getByRole('radio', { name: `Beacon ${'ABCDE'[a.faulty]} is faulty` }).check();
};
const submit = (page: Page) => page.getByRole('button', { name: 'Submit position' }).click();
const wrong = (id: PositionMissionId) => ({ ...solvePositionMission(positionMission(id, SEED)), xKm: 1, yKm: 1 });

test('a student can complete all four missions, and a refresh loses nothing', async ({ page }) => {
  for (const id of [1, 2, 3, 4] as PositionMissionId[]) {
    await expect(picker(page).locator('[aria-current]')).toContainText(NAMES[id]);
    if (id === 1) await earnBeacons(page);
    await fill(page, solvePositionMission(positionMission(id, SEED)));
    await submit(page);
    await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
    await expect(page.getByText('Confirmed')).toBeVisible();
    if (id < 4) await page.getByRole('button', { name: 'Next mission' }).click();
  }
  await page.reload();
  await expect(picker(page).getByText('Completed.')).toHaveCount(4);
});

test('mission 1 shows each beacon only after the question is answered', async ({ page }) => {
  await expect(page.getByRole('row')).toHaveCount(2); // heading and beacon A
  await page.getByRole('button', { name: 'Two', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Not quite');
  await expect(page.getByRole('row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Infinitely many' }).click();
  await expect(page.getByRole('row')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Submit position' })).toHaveCount(0);
});

test('a failure gives residuals only, and revealing brings new numbers', async ({ page }) => {
  await pickMission(page, NAMES[3]);
  const m = positionMission(3, SEED);
  await fill(page, wrong(3));
  await expect(page.getByRole('button', { name: 'Reveal answer' })).toHaveCount(0); // not before trying
  await submit(page);
  await expect(page.getByText('Not there yet')).toBeVisible();
  const said = await page.getByRole('main').innerText();
  for (const secret of [m.truth.xKm, m.truth.yKm, m.best.xKm, m.best.yKm]) expect(said).not.toContain(secret.toFixed(1) + ',');
  await expect(page.getByText(/True position|Best estimate/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Reveal answer' }).click();
  await expect(page.getByText(`The receiver was at (${m.truth.xKm.toFixed(1)}, ${m.truth.yKm.toFixed(1)}) km.`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit position' })).toHaveCount(0);
  await page.reload(); // the revealed numbers must not come back
  await pickMission(page, NAMES[3]);
  await fill(page, solvePositionMission(positionMission(3, SEED, 1)));
  await submit(page);
  await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
  await expect(page.getByText('Confirmed')).toBeVisible();
});

test('the map takes clicks, and circles are drawn as typed', async ({ page }) => {
  await pickMission(page, NAMES[2]);
  const map = page.getByTestId('map');
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.25);
  expect(Number(await page.getByRole('textbox', { name: 'x', exact: true }).inputValue())).toBeCloseTo(25, 0);
  expect(Number(await page.getByRole('textbox', { name: 'y', exact: true }).inputValue())).toBeCloseTo(75, 0);
  await page.getByRole('textbox', { name: 'Circle radius for beacon A, km' }).fill('30');
  const r = Number(await page.locator('svg[role=img] g[clip-path] circle').getAttribute('r'));
  expect(r / box.width).toBeCloseTo(0.3, 2);
  await page.getByRole('button', { name: 'Calculator' }).click();
  await page.getByRole('textbox', { name: 'Calculation' }).fill('c × 100 × 10^-6');
  await expect(page.getByText('= 29.97925')).toBeVisible();
});

test('everything fits a small laptop', async ({ page }) => {
  test.setTimeout(40_000);
  for (const id of [1, 2, 3, 4] as PositionMissionId[]) {
    await pickMission(page, NAMES[id]);
    if (id === 1) {
      await page.getByRole('button', { name: 'One', exact: true }).click(); // wrong, so its longest message shows
      await fits(page, 'question');
      await earnBeacons(page);
    }
    await fits(page, `mission ${id}`);
    await fill(page, wrong(id));
    await submit(page);
    await fits(page, `mission ${id} failed`);
    await page.getByRole('button', { name: 'Reveal answer' }).click();
    await fits(page, `mission ${id} revealed`);
  }
});
