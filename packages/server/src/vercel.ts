import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApi } from './index.ts';
import { nodeHandler } from './node.ts';
import { postgresDb } from './postgres.ts';

/** Entry point on Vercel. Fails at once, by name, if a setting is missing. */
const setting = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} in the Vercel project settings.`);
  return value;
};

const db = postgresDb(setting('DATABASE_URL'), setting('DATABASE_CA').replaceAll('\\n', '\n'));
const handle = nodeHandler(createApi({ db, adminPasswordHash: setting('ADMIN_PASSWORD_HASH') }), { behindProxy: true });

export default (req: IncomingMessage, res: ServerResponse) => {
  // The route passes the path as a parameter, in case the host rewrites the address.
  const url = new URL(req.url!, 'http://x');
  const path = url.searchParams.get('__path');
  if (path !== null) {
    url.searchParams.delete('__path');
    req.url = `/api/${path}${url.search}`;
  }
  return handle(req, res);
};
