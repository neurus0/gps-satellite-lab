import { expect, test, type Page } from '@playwright/test';
import { signInAsInstructor } from './host';

test.beforeEach(({ page }) => signInAsInstructor(page));

for (const id of ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D12', 'D13', 'D14', 'D15']) {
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

test('trilateration tells the story of one, two, three and the clock', async ({ page }) => {
  await page.goto('/demos/D12');
  const group = (name: string) => page.getByRole('group', { name, exact: true });
  await expect(page.getByText('1 satellite: anywhere on the circle')).toBeVisible();
  await group('Satellites').getByRole('button', { name: '2' }).click();
  await expect(page.getByText('2 satellites: two places. Only one is on Earth')).toBeVisible();
  await group('Satellites').getByRole('button', { name: '3' }).click();
  await expect(page.locator('dd').first()).toHaveText('0km');
  await page.getByRole('textbox', { name: 'Receiver clock error' }).fill('5');
  await page.getByRole('textbox', { name: 'Receiver clock error' }).press('Enter');
  await expect(page.getByText('Receiver clock wrong: the circles no longer meet')).toBeVisible();
  expect(Number((await page.locator('dd').first().innerText()).replace(/\D/g, ''))).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Position + clock' }).click();
  await expect(page.locator('dd').first()).toHaveText('0km');
  await expect(page.locator('dd').nth(1)).toHaveText('5.0ms');
});

const type = async (page: Page, name: string, value: string) => {
  await page.getByRole('textbox', { name, exact: true }).fill(value);
  await page.getByRole('textbox', { name, exact: true }).press('Enter');
};
const readout = (page: Page, name: string) => page.locator('dl > div', { hasText: new RegExp(`^${name}`, 'i') }).locator('dd');

test('D07: frequency changes the wave, not the travel time', async ({ page }) => {
  await page.goto('/demos/D07');
  await expect(readout(page, 'Takes')).toHaveText('119ms');
  await expect(readout(page, 'Wavelength')).toHaveText('20cm');
  await type(page, 'Frequency', '30');
  await expect(readout(page, 'Takes')).toHaveText('119ms');
  await expect(readout(page, 'Wavelength')).toHaveText('1.0cm');
  await page.getByRole('button', { name: 'Moon' }).click();
  await expect(readout(page, 'Takes')).toHaveText('1.28s');
});

test('D09: a message arrives, and a hidden satellite blocks it', async ({ page }) => {
  await page.goto('/demos/D09');
  await page.getByLabel('Message').fill('Hello Tokyo');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('svg[aria-hidden] text', { hasText: 'Hello Tokyo' })).toBeVisible();
  await page.getByLabel('To', { exact: true }).selectOption('London');
  await type(page, 'Satellite over', '140');
  await expect(page.getByText('London can’t see the satellite')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
});

test('D10: every doubling of distance costs 6 dB', async ({ page }) => {
  await page.goto('/demos/D10');
  await expect(readout(page, 'Arrives at')).toHaveText('−126.5dBm');
  await page.getByRole('button', { name: 'More: Distance' }).click();
  await expect(readout(page, 'Arrives at')).toHaveText('−132.5dBm');
  await type(page, 'Power sent', '10');
  await expect(page.getByText(/^Too weak to hear/)).toBeVisible();
});

test('D13: bunched satellites are worse, and three are not enough', async ({ page }) => {
  await page.goto('/demos/D13');
  const pdop = async () => Number(await readout(page, 'PDOP').innerText());
  const spread = await pdop();
  await page.getByRole('button', { name: 'City street' }).click();
  const street = await pdop();
  await page.getByRole('button', { name: 'Bunched' }).click();
  expect(await pdop()).toBeGreaterThan(street);
  expect(street).toBeGreaterThan(spread);
  await type(page, 'Hills block below', '60');
  await expect(page.getByText('Fewer than 4 satellites: no position')).toBeVisible();
});

test('D14: a blocked signal is always too long, and D15 matches the known drift', async ({ page }) => {
  await page.goto('/demos/D14');
  await expect(readout(page, 'Range error')).toHaveText(/^\+2\d\.\dm$/);
  await page.goto('/demos/D15');
  await expect(page.locator('svg text', { hasText: '+38.5' })).toBeVisible();
  await expect(readout(page, 'Each day')).toHaveText('11.5km');
  await page.getByRole('button', { name: 'Space station' }).click();
  await expect(page.getByText('The satellite’s clock runs slow')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Clock corrected before launch' }).check();
  await expect(readout(page, 'Each day')).toHaveText('0.0km');
});

test('D05: with a broken battery it stops in Earth’s shadow', async ({ page }) => {
  await page.goto('/demos/D05');
  await page.getByRole('button', { name: 'Pointing control' }).click();
  await expect(page.getByText('It tumbles.')).toBeVisible();
  await page.getByRole('group', { name: 'Break' }).getByRole('button', { name: 'Battery' }).click();
  await expect(page.getByText('✕ No power')).toBeVisible({ timeout: 12_000 });
  await expect(page.getByText('✓ Working')).toBeVisible({ timeout: 8000 });
});

test('the page lists demonstrations only', async ({ page }) => {
  await page.goto('/demos');
  await expect(page.getByRole('heading', { level: 1, name: 'Demonstrations', exact: true })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(14);
  await expect(page.getByText('Orbital Mechanics')).toHaveCount(0);
});

test('students neither see nor download the demonstrations', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('a[href^="/demos"]')).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  expect(await (await request.get('/sw.js')).text()).not.toMatch(/assets\/(demo|admin)-/);
});
