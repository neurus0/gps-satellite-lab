import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { ensureWorkshops } from './admin.ts';
import { hashPassword, type Db, type Queries } from './core.ts';
import { createApi } from './index.ts';
import { nodeHandler } from './node.ts';

/** For practice on this laptop only. The online site takes its password from its own settings. */
export const LOCAL = { adminPassword: 'practice-only', eventCode: 'TEST27', liveCode: 'LIVE27' };

const MIGRATIONS = new URL('../../../db/migrations/', import.meta.url);

/** A real PostgreSQL inside this process. It starts empty and is forgotten when the process ends. */
export async function memoryDb(): Promise<Db> {
  const lite = await PGlite.create();
  for (const file of (await readdir(MIGRATIONS)).sort()) await lite.exec(await readFile(new URL(file, MIGRATIONS), 'utf8'));
  const on = (target: Pick<PGlite, 'query'>): Queries => ({ query: async (sql, params) => (await target.query(sql, params as unknown[])).rows as never });
  return { ...on(lite), tx: (work) => lite.transaction((t) => work(on(t as never))) };
}

export async function localApi() {
  const db = await memoryDb();
  await ensureWorkshops(db, { test: LOCAL.eventCode, live: LOCAL.liveCode });
  const api = createApi({ db, adminPasswordHash: hashPassword(LOCAL.adminPassword) });
  return { db, api, handle: nodeHandler(api, { behindProxy: false }) };
}
