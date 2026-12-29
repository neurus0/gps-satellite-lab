import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { positionMission, solvePositionMission } from '../../../packages/sim/src/index.ts';
import { launch, skip } from './labActions';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

test('the backup file runs every lab and demo from a USB drive with no network', async ({ page, context }) => {
  test.setTimeout(60_000);
  execFileSync(process.execPath, ['scripts/build-backup.mjs'], { cwd: ROOT });
  // Somewhere else, with a space in the name, as on a USB drive.
  const file = join(await mkdtemp(join(tmpdir(), 'usb drive ')), 'Space-Lab-Backup.html');
  await copyFile(join(ROOT, 'backup/Space-Lab-Backup.html'), file);
  await context.setOffline(true);
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => !/^(file|data|blob):/.test(r.url()) && problems.push(r.url()));
  await page.goto(pathToFileURL(file).href);

  await expect(page.getByText('This is the no-internet backup')).toBeVisible();
  await expect(page.getByLabel('Instructor password')).toHaveCount(0);
  await expect(page.locator('a', { hasText: 'Mission Control' })).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length)).toBeGreaterThan(2);

  for (const demo of ['Newton’s Cannon', 'Kepler’s First Law', 'Kepler’s Second Law', 'Kepler’s Third Law', 'Satellite Subsystems', 'Orbit Comparison', 'Signal Propagation', 'Uplink and Downlink', 'Message Relay', 'RF Link Budget', 'GPS Trilateration', 'Satellite Geometry', 'Multipath', 'Relativity and GPS']) {
    await page.getByRole('link', { name: demo }).click();
    await expect(page.getByRole('heading', { level: 1, name: demo })).toBeVisible();
    await expect(page.locator('svg[role=img]').first()).toBeVisible();
    await page.getByRole('link', { name: '← All' }).click();
  }

  await page.getByRole('link', { name: 'Orbital Mechanics' }).click();
  await launch(page);
  await skip(page);
  await expect(page.getByRole('button', { name: 'Launch again' })).toBeVisible();
  await page.reload(); // stays on the same page
  await expect(page.getByRole('heading', { level: 1, name: 'Orbital Mechanics' })).toBeVisible();
  await page.getByRole('link', { name: '← All labs' }).click();

  await page.getByRole('link', { name: 'GNSS Positioning' }).click();
  await page.getByRole('button', { name: 'Missions', exact: true }).click();
  await page.getByRole('button', { name: 'Time is distance' }).click();
  const a = solvePositionMission(positionMission(2, 'instructor'));
  await page.getByRole('textbox', { name: 'x', exact: true }).fill(String(a.xKm));
  await page.getByRole('textbox', { name: 'y', exact: true }).fill(String(a.yKm));
  await page.getByRole('button', { name: 'Submit position' }).click();
  await expect(page.getByText('MISSION COMPLETE')).toBeVisible();
  await page.goBack();

  await page.getByRole('link', { name: 'Precision Timing' }).click();
  await page.getByRole('button', { name: 'What’s in the way?' }).click();
  await expect(page.getByText('Reflection on S1')).toBeVisible();
  expect(problems).toEqual([]);
});
