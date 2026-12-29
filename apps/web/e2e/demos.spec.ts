import { expect, test } from '@playwright/test';
import { signInAsInstructor } from './host';

test.beforeEach(({ page }) => signInAsInstructor(page));

for (const id of ['D01', 'D02', 'D03', 'D04', 'D06']) {
  test(`${id} runs in both modes and fits the screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`/demos/${id}`);
      if (id === 'D01') for (const shot of ['4', '9', 'Escape']) await page.getByRole('button', { name: shot, exact: true }).click();
      for (const mode of ['Visual', 'Engineering']) {
        await page.getByRole('button', { name: mode }).click();
        const over = await page.evaluate(() => ({
          page: document.documentElement.scrollHeight - innerHeight,
          parts: [...document.querySelectorAll('.overflow-y-auto, section')].map((e) => e.scrollHeight - e.clientHeight).filter((v) => v > 1),
        }));
        expect(over, `${width} ${mode}`).toEqual({ page: 0, parts: [] });
      }
    }
    expect(errors).toEqual([]);
  });
}

for (const lab of ['orbits', 'positioning', 'timing']) test(`the instructor copy of ${lab} fits every screen`, async ({ page }) => {
  for (const [width, height] of [[1280, 720], [1366, 768], [1536, 864], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`/demos/${lab}`);
    await expect(page.getByRole('region', { name: 'Free play' })).toBeVisible();
    const over = await page.evaluate(() => ({
      page: document.documentElement.scrollHeight - innerHeight,
      wide: document.documentElement.scrollWidth - innerWidth,
      parts: [...document.querySelectorAll('.overflow-y-auto')].map((e) => e.scrollHeight - e.clientHeight).filter((v) => v > 1),
    }));
    expect(over, String(width)).toEqual({ page: 0, wide: 0, parts: [] });
  }
});

test('keyboard controls work, and changing mode keeps the settings', async ({ page }) => {
  await page.goto('/demos/D02');
  await page.getByRole('textbox', { name: 'Eccentricity' }).fill('0.3');
  await page.getByRole('textbox', { name: 'Eccentricity' }).press('Enter');
  await page.getByRole('heading', { level: 1 }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.getByRole('button', { name: 'Engineering' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('textbox', { name: 'Eccentricity' })).toHaveValue('0.30');
});

test('students neither see nor download the demonstrations', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('a[href^="/demos"]')).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  expect(await (await request.get('/sw.js')).text()).not.toMatch(/assets\/(demo|admin)-/);
});
