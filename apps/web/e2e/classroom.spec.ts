import { expect, test } from '@playwright/test';
import { host, signInAsInstructor, signUp } from './host';

const SOON = { timeout: 16_000 }; // one poll
let site: Awaited<ReturnType<typeof host>>;
test.beforeEach(async () => {
  site = await host();
});
test.afterEach(() => site.close());

test('pausing screens freezes a flight, survives a refresh, and gives everything back', async ({ browser }) => {
  test.setTimeout(70_000);
  const [admin, student] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  await site.act({ action: 'lab', lab: 'orbits', state: 'open' });
  await signUp(student, site.url);
  await student.goto(`${site.url}/lab/orbits`);
  await student.getByRole('textbox', { name: 'Speed' }).fill('7.2');
  await student.getByRole('textbox', { name: 'Speed' }).press('Enter');
  await signInAsInstructor(admin, site.url);
  await admin.goto(`${site.url}/admin`);
  await admin.getByRole('button', { name: 'Pause every screen' }).click();
  await expect(admin.getByText(/^On, 4:\d\d left$/)).toBeVisible();
  const cover = student.getByRole('alertdialog');
  await expect(cover).toContainText('Your work is paused and safe', SOON);
  await expect(student.locator('div[inert]')).toHaveCount(1);
  await student.reload();
  await expect(cover).toBeVisible();
  // The instructor's own pages are never covered.
  await admin.goto(`${site.url}/demos/orbits`);
  await expect(admin.getByRole('button', { name: 'Launch', exact: true })).toBeVisible();
  await expect(admin.getByRole('alertdialog')).toHaveCount(0);
  await admin.goto(`${site.url}/admin`);
  await admin.getByRole('button', { name: 'Give screens back' }).click();
  await expect(cover).toHaveCount(0, SOON);
  await expect(student.getByRole('button', { name: 'Launch', exact: true })).toBeEnabled();
});

test('a flight stops while screens are paused, and carries on from the same place', async ({ page }) => {
  test.setTimeout(60_000);
  await site.act({ action: 'lab', lab: 'orbits', state: 'open' });
  await signUp(page, site.url);
  await page.goto(`${site.url}/lab/orbits`);
  await page.getByRole('button', { name: 'Launch', exact: true }).click();
  await page.evaluate(() => {
    // The same change another tab would bring, without waiting for a poll.
    const saved = { ...JSON.parse(localStorage.getItem('student')!), attentionUntil: Date.now() + 4000 };
    localStorage.setItem('student', JSON.stringify(saved));
    window.dispatchEvent(new StorageEvent('storage', { key: 'student' }));
  });
  await expect(page.getByRole('alertdialog')).toBeVisible();
  const time = page.locator('dl dd').first();
  const then = await time.innerText();
  await page.waitForTimeout(1500);
  expect(await time.innerText()).toBe(then);
  await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 6000 }); // ends by itself, with no word from the server
  await expect(page.getByText('Hit Earth')).toBeVisible({ timeout: 6000 });
});

test('a student asks for help and the instructor answers', async ({ browser }) => {
  test.setTimeout(60_000);
  const [admin, student] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  const { me } = await signUp(student, site.url);
  await student.goto(site.url);
  await signInAsInstructor(admin, site.url);
  await admin.goto(`${site.url}/admin`);
  await expect(admin.getByText('Nobody has registered yet.').or(admin.getByRole('cell', { name: me.engineerId, exact: true }))).toBeVisible();
  await student.getByRole('button', { name: 'Need help?' }).click();
  await expect(student.getByText('Help is on its way')).toBeVisible();
  await expect(admin.getByText('1 student needs help')).toBeVisible(SOON);
  await admin.getByRole('button', { name: `${me.engineerId} has been helped` }).click();
  await expect(admin.getByText('1 student needs help')).toHaveCount(0);
  await expect(student.getByRole('button', { name: 'Need help?' })).toBeVisible(SOON);
  site.site.apiDown = true;
  await student.getByRole('button', { name: 'Need help?' }).click();
  await expect(student.getByText('Not sent. Raise your hand instead.')).toBeVisible();
});

test('class results wait for five answers and never show a name', async ({ page }) => {
  await signUp(page, site.url);
  const name = (await site.overview()).participants[0]!.name;
  await signInAsInstructor(page, site.url);
  await page.goto(`${site.url}/admin`);
  await page.getByRole('button', { name: 'Class results' }).click();
  await expect(page.getByText('Stay up')).toBeVisible();
  await page.getByRole('button', { name: 'Lab 2' }).click();
  await expect(page.getByText('0 answers so far. The chart appears after 5.')).toBeVisible();
  await page.getByRole('button', { name: 'Lab 3' }).click();
  await expect(page.getByText('0 answers so far. The share appears after 5.')).toBeVisible();
  const shown = await page.locator('body').innerText();
  expect(shown).not.toContain(name);
  expect(shown).not.toContain('ENG-');
});
