import pg from 'pg';
import type { Db } from './core.ts';

/** The real database. `ca` is Supabase's certificate, so the connection is checked and not just encrypted. */
export function postgresDb(url: string, ca: string): Db {
  const address = new URL(url);
  address.search = ''; // sslmode in the address would override the settings below
  const pool = new pg.Pool({ connectionString: address.href, ssl: { ca, rejectUnauthorized: true }, max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8000 });
  pool.on('error', (e) => console.error('database connection', e.message));
  return {
    query: async (sql, params) => (await pool.query(sql, params as unknown[])).rows,
    async tx(work) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await work({ query: async (sql, params) => (await client.query(sql, params as unknown[])).rows });
        await client.query('commit');
        return result;
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}
