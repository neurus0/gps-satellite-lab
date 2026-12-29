import { expect, type Page } from '@playwright/test';
import { orbitMission, solveOrbit, type OrbitMissionId, type Release } from '../../../packages/sim/src/index.ts';

export const NAMES = { 1: 'Stay up', 2: 'Circularise', 3: 'Reach high', 4: 'Keep time', 5: 'Save fuel' } as const;

export const type = async (page: Page, name: string, value: number) => {
  const field = page.getByRole('textbox', { name, exact: true });
  if (!(await field.isEnabled())) return;
  await field.fill(String(value));
  await field.press('Enter');
};
export const set = async (page: Page, r: Release) => {
  await type(page, 'Altitude', r.altitudeKm);
  await type(page, 'Speed', r.speedKmS);
  await type(page, 'Angle above horizontal', r.angleDeg);
};
export const launch = (page: Page) => page.getByRole('button', { name: 'Launch', exact: true }).click();
export const skip = (page: Page) => page.getByRole('button', { name: 'Skip to result' }).click();
export const picker = (page: Page) => page.getByRole('navigation', { name: 'Missions' });

/** Set a known answer for a mission. */
export async function solve(page: Page, id: OrbitMissionId, seed: string) {
  await picker(page).getByRole('button', { name: NAMES[id] }).click();
  await set(page, solveOrbit(orbitMission(id, seed)));
}

export const pickMission = (page: Page, name: string) => picker(page).getByRole('button', { name }).click();

/** Nothing scrolls and no figure text is cut off, with hints or the calculator open. */
export async function fits(page: Page, what: string) {
  for (const [width, height] of [[1280, 720], [1366, 625], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    for (const tab of ['Hints', 'Calculator']) {
      const button = page.getByRole('button', { name: tab, exact: true });
      if (await button.count()) await button.click();
      const over = () =>
        page.evaluate(() => ({
          page: document.documentElement.scrollHeight - innerHeight,
          across: document.documentElement.scrollWidth - innerWidth,
          inner: [...document.querySelectorAll('.overflow-y-auto')].map((e) => Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth)).filter((v) => v > 0),
          cut: [...document.querySelectorAll('svg[role=img]')].flatMap((plot) => {
            const edge = plot.getBoundingClientRect();
            return [...plot.querySelectorAll('text')].filter((t) => {
              const b = t.getBoundingClientRect();
              return b.right > edge.right + 1 || b.left < edge.left - 1 || b.bottom > edge.bottom + 1 || b.top < edge.top - 1;
            }).map((t) => t.textContent);
          }),
        }));
      await expect.configure({ soft: true }).poll(over, { message: `${what} ${width}x${height} ${tab}`, timeout: 1500 }).toEqual({ page: 0, across: 0, inner: [], cut: [] });
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
