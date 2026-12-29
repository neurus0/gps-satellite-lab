import { act, classResults, exportCsv, login, logout, newRejoinCode, overview, requireAdmin } from './admin.ts';
import { ApiError, type Db, type Row } from './core.ts';
import { askForHelp, getState, register, rejoin, submit } from './student.ts';

export { hashPassword, type Db } from './core.ts';

export interface ApiConfig {
  db: Db;
  adminPasswordHash: string;
}

const STUDENT = 'vsel_student';
const ADMIN = 'vsel_admin';
const DAY = 86_400;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

const readCookie = (request: Request, name: string) =>
  request.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

async function readBody(request: Request): Promise<Row> {
  const text = await request.text();
  if (text.length > 64_000) throw new ApiError(413, 'too-big', 'That is too much to send at once.');
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === 'object' && body !== null) return body;
  } catch {
    // Falls through to the error below.
  }
  throw new ApiError(400, 'bad-request', 'The request could not be read.');
}

/** The whole API as one function. `ip` must come from the host, never from the request body. */
export function createApi({ db, adminPasswordHash }: ApiConfig) {
  return async (request: Request, ip: string): Promise<Response> => {
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname.replace(/^\/api/, '')}`;
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    const cookie = (name: string, value: string, maxAge: number, site: string) => ({
      'set-cookie': `${name}=${value}; Path=/api; HttpOnly; SameSite=${site}; Max-Age=${maxAge}${local ? '' : '; Secure'}`,
    });
    try {
      // Another website must not be able to act through a signed-in browser.
      if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) throw new ApiError(403, 'origin', 'This request came from another site.');
      const student = readCookie(request, STUDENT);
      const admin = readCookie(request, ADMIN);
      const w = url.searchParams.get('w');

      switch (route) {
        case 'GET /state':
          return json(await getState(db, student, url.searchParams.get('v')));
        case 'POST /register':
        case 'POST /rejoin': {
          const { token, joined } = await (route === 'POST /register' ? register : rejoin)(db, await readBody(request), ip);
          return json(joined, 200, cookie(STUDENT, token, 30 * DAY, 'Lax'));
        }
        case 'POST /submissions':
          return json(await submit(db, student, await readBody(request)));
        case 'POST /help':
          return json(await askForHelp(db, student, await readBody(request)));
        case 'POST /admin/login':
          return json({ ok: true }, 200, cookie(ADMIN, await login(db, (await readBody(request)).password, adminPasswordHash, ip), DAY / 2, 'Strict'));
      }
      if (url.pathname.startsWith('/api/admin/')) {
        await requireAdmin(db, admin);
        switch (route) {
          case 'POST /admin/logout':
            await logout(db, admin);
            return json({ ok: true }, 200, cookie(ADMIN, '', 0, 'Strict'));
          case 'GET /admin/session':
            return json({ ok: true });
          case 'GET /admin/overview':
            return json(await overview(db, w));
          case 'GET /admin/results':
            return json(await classResults(db, w));
          case 'POST /admin/state':
            await act(db, w, await readBody(request));
            return json(await overview(db, w));
          case 'POST /admin/participants':
            return json(await newRejoinCode(db, w, (await readBody(request)).id));
          case 'GET /admin/export': {
            const file = await exportCsv(db, w, url.searchParams.get('kind'));
            return new Response(file.body, {
              headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${file.name}"`, 'cache-control': 'no-store' },
            });
          }
        }
      }
      throw new ApiError(404, 'not-found', 'There is nothing here.');
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.code, message: e.message }, e.status);
      console.error(route, e);
      return json({ error: 'server', message: 'Mission Control had a problem. Try again in a moment.' }, 500);
    }
  };
}
