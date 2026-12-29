import { expect, test, type Page } from '@playwright/test';
import { enter } from './host';

test.beforeEach(async ({ page }) => void (await enter(page)));

const innerScroll = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.overflow-y-auto')].map((e) => e.scrollHeight - e.clientHeight));

test('lab fits 1280 × 720 with every control visible', async ({ page }) => {
  await page.goto('/lab/orbits');
  for (const mission of ['Stay up', 'Circularise', 'Reach high', 'Keep time', 'Save fuel']) {
    await page.getByRole('navigation', { name: 'Missions' }).getByRole('button', { name: mission }).click();
    for (const n of [1, 2, 3]) await page.getByRole('button', { name: `Hint ${n}` }).click();
    expect(await innerScroll(page), `${mission} hints`).toEqual([0]);
    await page.getByRole('button', { name: 'Calculator' }).click();
    const size = await page.evaluate(() => ({
      down: document.documentElement.scrollHeight - innerHeight,
      across: document.documentElement.scrollWidth - innerWidth,
      inner: [...document.querySelectorAll('.overflow-y-auto')].map((e) => e.scrollHeight - e.clientHeight),
    }));
    expect(size, mission).toEqual({ down: 0, across: 0, inner: [0] });
    await expect(page.getByRole('button', { name: 'Launch', exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test('nothing is cut off on short or large screens', async ({ page }) => {
  for (const [width, height] of [[1366, 625], [1536, 730], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/lab/orbits');
    await page.getByRole('button', { name: 'Calculator' }).click();
    expect(await innerScroll(page), `${width}x${height}`).toEqual([0]);
    const over = await page.evaluate(() => {
      const plot = document.querySelector('svg[role=img]')!;
      const edge = plot.getBoundingClientRect();
      const cut = [...plot.querySelectorAll('text')].filter((t) => {
        const b = t.getBoundingClientRect();
        return b.right > edge.right || b.left < edge.left || b.bottom > edge.bottom || b.top < edge.top;
      });
      return { page: document.documentElement.scrollHeight - innerHeight, cut: cut.map((t) => t.textContent) };
    });
    expect(over, `${width}x${height}`).toEqual({ page: 0, cut: [] });
    await expect(page.getByRole('button', { name: 'Launch', exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test('works with the network off', async ({ page, context }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://localhost:4173') outside.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByText('Ready for offline use')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Engineer Console' })).toBeVisible();
  await page.goto('/lab/orbits'); // a page never opened while online
  await expect(page.getByRole('heading', { name: 'Orbital Mechanics' })).toBeVisible();
  await expect(page.getByText('Ready for offline use')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
  expect(new Set(fonts)).toEqual(new Set(['Space Grotesk', 'IBM Plex Sans', 'IBM Plex Mono']));
  expect(outside).toEqual([]);
});

test('sliders work by keyboard and typing', async ({ page }) => {
  await page.goto('/lab/orbits');
  const speed = page.getByRole('textbox', { name: 'Speed' });
  await page.getByRole('slider', { name: 'Speed slider' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(speed).toHaveValue('6.51');
  await speed.fill('99');
  await speed.press('Enter');
  await expect(speed).toHaveValue('12.00');
  await expect(page.getByRole('alert')).toContainText('Range is 5.00 to 12.00 km/s');
});
