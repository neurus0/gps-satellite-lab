import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import type { Page } from '@playwright/test';
import type { AdminAction, Joined, Overview } from '../../../packages/server/src/types.ts';
import HEADERS from '../../../scripts/headers.json' with { type: 'json' };
import type { LabId } from '../../../packages/sim/src/index.ts';
import { LOCAL, localApi } from '../../../packages/server/src/local.ts';

export { LOCAL };
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

/** The built site and its API with an empty database of its own. Files and faults can be changed while a page is open. */
export async function host(dir = 'dist') {
  const site = { dir, broken: '', apiDown: false };
  const { handle } = await localApi();
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    if ((site.broken && path.includes(site.broken)) || (site.apiDown && path.startsWith('/api/'))) return void res.writeHead(503).end();
    if (path.startsWith('/api/')) return void handle(req, res);
    const file = extname(path) ? path : '/index.html';
    try {
      const body = await readFile(join(site.dir, file));
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache', ...HEADERS }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, 'localhost', r));
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  return { site, url, ...(await instructor(url)), close: () => (server.close(), server.closeAllConnections()) };
}

/** An instructor without a browser. */
export async function instructor(url: string) {
  const post = (path: string, body: unknown, cookie = '') => fetch(`${url}/api${path}`, { method: 'POST', headers: { origin: url, cookie }, body: JSON.stringify(body) });
  const cookie = (await post('/admin/login', { password: LOCAL.adminPassword })).headers.get('set-cookie')!.split(';')[0]!;
  return {
    act: async (action: AdminAction) => (await (await post('/admin/state?w=test', action, cookie)).json()) as Overview,
    overview: async () => (await (await fetch(`${url}/api/admin/overview?w=test`, { headers: { cookie } })).json()) as Overview,
  };
}

export const details = (over = {}) => ({ name: `Student ${randomUUID().slice(0, 6)}`, branch: 'Computer Science', year: 'First Year', eventCode: LOCAL.eventCode, key: randomUUID(), ...over });

/** Register without the form. The page finds out from its cookie. */
export async function signUp(page: Page, url = 'http://localhost:4173'): Promise<Joined> {
  const reply = await page.request.post(`${url}/api/register`, { headers: { origin: url }, data: details() });
  return (await reply.json()) as Joined;
}

/** Register, with one lab open. */
export async function enter(page: Page, url = 'http://localhost:4173', lab: LabId = 'orbits'): Promise<Joined> {
  await (await instructor(url)).act({ action: 'lab', lab, state: 'open' });
  return signUp(page, url);
}

export async function signInAsInstructor(page: Page, url = 'http://localhost:4173') {
  await page.request.post(`${url}/api/admin/login`, { headers: { origin: url }, data: { password: LOCAL.adminPassword } });
}
