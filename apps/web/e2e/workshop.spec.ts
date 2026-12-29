import { expect, test, type Page } from '@playwright/test';
import { host, LOCAL, signInAsInstructor, signUp } from './host';
import { launch, picker, skip, solve } from './labActions';

const SOON = { timeout: 16_000 }; // one poll
let site: Awaited<ReturnType<typeof host>>;
test.beforeEach(async () => {
  site = await host();
});
test.afterEach(() => site.close());

const fillForm = async (page: Page, name: string) => {
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Branch').selectOption('Computer Science');
  await page.getByLabel('Year').selectOption('First Year');
  await page.getByLabel('Event code').fill(LOCAL.eventCode.toLowerCase());
};

test('two browsers complete Lab 1 with the instructor in control, through a disconnect', async ({ browser }) => {
  test.setTimeout(100_000);
  const [adminBrowser, studentBrowser] = [await browser.newContext(), await browser.newContext()];
  const [admin, student] = [await adminBrowser.newPage(), await studentBrowser.newPage()];

  await admin.goto(`${site.url}/admin`);
  await admin.getByLabel('Instructor password').fill(LOCAL.adminPassword);
  await admin.getByRole('button', { name: 'Sign in' }).click();
  await expect(admin.getByLabel('Event code')).toHaveValue(LOCAL.eventCode);

  await student.goto(site.url);
  await fillForm(student, 'Asha Rao');
  await student.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(student.getByText('ENG-001')).toBeVisible();
  const code = await student.locator('dd').nth(1).innerText();
  await student.getByRole('button', { name: 'I have saved my code' }).click();
  await expect(student.getByRole('heading', { name: 'Engineer Console' })).toBeVisible();
  await expect(student.getByRole('link', { name: 'Open laboratory' })).toHaveCount(0);
  await expect(student.getByText('Ready for offline use')).toBeVisible();
  await expect(admin.getByRole('cell', { name: 'Asha Rao' })).toBeVisible(SOON);

  // The instructor opens the lab and says so.
  await admin.getByRole('listitem', { name: 'Orbital Mechanics' }).getByRole('button', { name: 'Open lab', exact: true }).click();
  await admin.getByRole('button', { name: /^Lab 1 is open/ }).click();
  await admin.getByRole('button', { name: 'Send' }).click();
  await student.getByRole('link', { name: 'Open laboratory' }).click(SOON);
  await expect(student.getByText('Lab 1 is open. Choose Open laboratory')).toBeVisible();

  const seed = await student.evaluate(() => JSON.parse(localStorage.getItem('lab-1')!).seed as string);
  await solve(student, 1, seed);
  await launch(student);
  await skip(student);
  await expect(student.getByText('Confirmed')).toBeVisible();

  // The connection drops. Work goes on, and survives closing the page.
  await studentBrowser.setOffline(true);
  for (const id of [2, 3] as const) {
    await solve(student, id, seed);
    await launch(student);
    await skip(student);
    await expect(student.getByText('MISSION COMPLETE')).toBeVisible();
    await expect(student.getByText('Provisional. Will send when online')).toBeVisible();
  }
  await student.reload();
  await expect(picker(student).getByText('Completed.')).toHaveCount(3);
  expect((await site.overview()).participants[0]!.labs.orbits!.passed).toEqual([1]);
  await studentBrowser.setOffline(false);
  await expect.poll(async () => (await site.overview()).participants[0]!.labs.orbits!.passed.length, SOON).toBe(3);
  await expect(admin.getByText('3 of 3, 3 tries')).toBeVisible(SOON);

  // Submissions close: the lab ends for students.
  await admin.getByRole('button', { name: 'Close submissions' }).click();
  await expect(student.getByRole('heading', { name: 'This laboratory has closed' })).toBeVisible(SOON);
  await expect(picker(student)).toHaveCount(0);
  await student.getByRole('main').getByRole('link', { name: 'Engineer Console' }).click();
  await expect(student.getByText('Submissions have ended.')).toBeVisible();
  await expect(student.getByRole('link', { name: 'Open laboratory' })).toHaveCount(0);

  // Another laptop picks up the same work with the code.
  const other = await (await browser.newContext()).newPage();
  await other.goto(site.url);
  await other.getByRole('button', { name: 'Already registered' }).click();
  await other.getByLabel('Rejoin code').fill(code);
  await other.getByRole('button', { name: 'Rejoin', exact: true }).click();
  await expect(other.getByText('ENG-001')).toBeVisible();
  await expect(other.getByText('Completed')).toBeVisible();

  const download = admin.waitForEvent('download');
  await admin.getByRole('link', { name: 'Lab completion (CSV)' }).click();
  expect((await download).suggestedFilename()).toBe('TEST-completion.csv');
});

test('a lost reply does not register someone twice', async ({ page }) => {
  await page.goto(site.url);
  await fillForm(page, 'Ravi Shah');
  await page.route('**/api/register', async (route) => {
    await route.fetch(); // the server hears it, but the answer never arrives
    await route.abort();
  });
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'can’t be reached' })).toBeVisible();
  await page.unroute('**/api/register');
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByText('ENG-001')).toBeVisible();
  expect((await site.overview()).participants).toHaveLength(1);
});

test('a student with the same name is asked, not blocked', async ({ page, browser }) => {
  await page.goto(site.url);
  await fillForm(page, 'Asha Rao');
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByText('ENG-001')).toBeVisible();
  const second = await (await browser.newContext()).newPage();
  await second.goto(`${site.url}/?code=${LOCAL.eventCode}`);
  await expect(second.getByLabel('Event code')).toHaveValue(LOCAL.eventCode);
  await fillForm(second, 'asha rao');
  await second.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(second.getByText('Have you already registered?')).toBeVisible();
  await second.getByRole('button', { name: 'No, that’s someone else' }).click();
  await expect(second.getByText('ENG-002')).toBeVisible();
});

test('the server being down is not the same as being signed out', async ({ page }) => {
  await site.act({ action: 'lab', lab: 'orbits', state: 'open' });
  const { me } = await signUp(page, site.url);
  await page.goto(`${site.url}/lab/orbits`);
  await expect(picker(page)).toBeVisible();
  site.site.apiDown = true;
  await solve(page, 2, me.seed);
  await launch(page);
  await skip(page);
  await expect(page.getByText('Offline', { exact: true })).toBeVisible();
  await page.reload();
  await expect(picker(page).getByText('Completed.')).toHaveCount(1);
  site.site.apiDown = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(async () => (await site.overview()).participants[0]!.labs.orbits?.passed).toEqual([2]);
});

test('an attempt the server rejects loses its tick, and says why', async ({ page }) => {
  await site.act({ action: 'lab', lab: 'orbits', state: 'open' });
  const { me } = await signUp(page, site.url);
  await page.goto(`${site.url}/lab/orbits`);
  await solve(page, 2, me.seed);
  await site.act({ action: 'end' });
  await launch(page);
  await skip(page);
  await expect(page.getByText('The workshop had already ended.')).toBeVisible();
  await expect(picker(page).getByText('Completed.')).toHaveCount(0);
});

test('after a reset, laptops are asked to register again', async ({ page }) => {
  await signUp(page, site.url);
  await page.goto(site.url);
  await expect(page.getByText('ENG-001')).toBeVisible();
  await site.act({ action: 'reset' });
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('heading', { name: 'Register for the workshop' })).toBeVisible();
});

test('mission control asks before ending or resetting, and projection shows no names', async ({ page }) => {
  await signUp(page, site.url);
  const name = (await site.overview()).participants[0]!.name;
  await signInAsInstructor(page, site.url);
  await page.goto(`${site.url}/admin`);
  await expect(page.getByRole('cell', { name })).toBeVisible();

  await page.getByRole('button', { name: 'New rejoin code for ENG-001' }).click();
  await expect(page.getByText(/New rejoin code for ENG-001: \w{4} \w{4}/)).toBeVisible();
  await page.getByLabel('Search by name or ID').fill('nobody');
  await expect(page.getByText('Nobody matches these filters.')).toBeVisible();

  await page.getByRole('button', { name: 'Projection view' }).click();
  await expect(page.getByText(LOCAL.eventCode)).toBeVisible();
  const shown = await page.locator('body').innerText();
  expect(shown).not.toContain(name);
  expect(shown).not.toContain('ENG-');
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  await page.getByRole('button', { name: 'End workshop' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect((await site.overview()).workshop.status).toBe('waiting');
  await page.getByRole('button', { name: 'Reset test workshop' }).click();
  await page.getByRole('button', { name: 'Yes, reset test workshop' }).click();
  await expect(page.getByText('Nobody has registered yet.')).toBeVisible();

  await page.getByRole('button', { name: 'Live', exact: true }).click();
  await expect(page.getByText('Live workshop.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset test workshop' })).toHaveCount(0);
});

test('a laptop with a state saved before a lab existed shows that lab as locked', async ({ page }) => {
  await signUp(page, site.url);
  await page.goto(site.url);
  await page.getByRole('button', { name: 'I have saved my code' }).or(page.getByRole('heading', { name: 'Engineer Console' })).first().waitFor();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('student')!);
    saved.state.labs = { orbits: 'locked' };
    localStorage.setItem('student', JSON.stringify(saved));
  });
  await page.goto(`${site.url}/lab/timing`);
  await expect(page.getByRole('heading', { name: 'This laboratory is not open yet' })).toBeVisible();
  await page.goto(site.url);
  await expect(page.getByText('Locked', { exact: true })).toHaveCount(3);
});

test('demonstrations and mission control need the password', async ({ page }) => {
  for (const path of ['/admin', '/demos', '/demos/D01', '/demos/orbits']) {
    await page.goto(site.url + path);
    await expect(page.getByLabel('Instructor password')).toBeVisible();
  }
  await page.getByLabel('Instructor password').fill('guess');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That password is not right.')).toBeVisible();
});
