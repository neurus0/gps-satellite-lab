import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { details, enter, host } from './host';
import { plainChrome } from './plainChrome';

const make = (outDir: string, heading?: string) =>
  build({
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
    plugins: heading ? [{ name: 'new-version', enforce: 'pre', transform: (code, id) => (id.endsWith('Dashboard.tsx') ? code.replace('Engineer Console</h1>', `${heading}</h1>`) : null) }] : [],
  });

test('a new version never interrupts a lab, and arrives on the dashboard', async ({}, info) => {
  const [v1, v2] = [info.outputPath('v1'), info.outputPath('v2')];
  await make(v1);
  await make(v2, 'Version two');
  const { site, url, act, close } = await host(v1);
  await act({ action: 'lab', lab: 'orbits', state: 'open' });
  const chrome = await plainChrome();
  const speed = "document.querySelectorAll('input[inputmode]')[1]";
  const shows = (text: string) => `document.body.innerText.toLowerCase().includes('${text.toLowerCase()}')`;
  try {
    await chrome.open(url);
    await chrome.see(shows('Ready for offline use'));
    await chrome.run(`fetch('/api/register', { method: 'POST', body: ${JSON.stringify(JSON.stringify(details()))} }).then((r) => r.ok)`);

    site.dir = v2;
    await chrome.open(`${url}/lab/orbits`); // this visit finds and downloads version two
    await chrome.see(`!!${speed}`);
    await chrome.run(`${speed}.focus()`);
    await chrome.type('7.67');
    await chrome.see('navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)');
    await new Promise((r) => setTimeout(r, 1500));
    expect(await chrome.run(`${speed}.value`)).toBe('7.67'); // no reload, nothing lost
    expect(await chrome.run('navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)')).toBe(true);

    await chrome.run("document.querySelector('header a').click()");
    await chrome.see(shows('Version two'));
    await chrome.see(shows('Ready for offline use'));
    expect(await chrome.run('caches.keys().then((k) => k.length)')).toBe(1); // old copy removed
  } finally {
    await chrome.close();
    close();
  }
});

test('everything opens after the server is gone', async ({ page }, info) => {
  const v1 = info.outputPath('v1');
  await make(v1);
  const { url, close } = await host(v1);
  await enter(page, url);
  await page.goto(url);
  await expect(page.getByText('Ready for offline use')).toBeVisible();
  close();
  await expect(fetch(url)).rejects.toThrow(); // really gone
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Engineer Console' })).toBeVisible();
  await page.goto(`${url}/lab/orbits`);
  await page.getByRole('button', { name: 'Launch', exact: true }).click();
  await page.getByRole('button', { name: 'Skip to result' }).click();
  await expect(page.getByText('Hit Earth')).toBeVisible();
});

test('a broken download says so, then finishes later', async ({ page }, info) => {
  const v1 = info.outputPath('v1');
  await make(v1);
  const { site, url, close } = await host(v1);
  site.broken = 'plex-mono-500.woff2';
  await page.goto(url);
  await expect(page.getByText('Offline copy incomplete')).toBeVisible();
  site.broken = '';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Ready for offline use')).toBeVisible();
  close();
});
