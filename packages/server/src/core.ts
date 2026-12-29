import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

export type Row = Record<string, any>;
export interface Db {
  query(sql: string, params?: unknown[]): Promise<Row[]>;
  /** Everything inside succeeds together or not at all. */
  tx<T>(work: (db: Pick<Db, 'query'>) => Promise<T>): Promise<T>;
}
export type Queries = Pick<Db, 'query'>;

/** A problem the user should be told about, in words they can act on. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const newSeed = () => randomBytes(8).toString('hex');

/** No 0/O, 1/I/L, so a photographed or handwritten code can be typed back. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
/** Codes are typed by hand: ignore case, spaces and dashes. */
export const tidyCode = (code: unknown) => (typeof code === 'string' ? code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt.${salt.toString('base64url')}.${scryptSync(password, salt, 32).toString('base64url')}`;
}
export function checkPassword(password: unknown, stored: string): boolean {
  const [kind, salt, key] = stored.split('.');
  if (kind !== 'scrypt' || !salt || !key || typeof password !== 'string' || password.length > 200) return false;
  const wanted = Buffer.from(key, 'base64url');
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, 'base64url'), wanted.length), wanted);
}

/** Many students can share one mobile-carrier address, so these ceilings are generous. */
export async function guardTries(db: Queries, key: string, limit: number) {
  const [row] = await db.query('select count from wrong_tries where key = $1 and resets_at > now()', [key]);
  if (row && row.count >= limit) throw new ApiError(429, 'too-many-tries', 'Too many wrong tries from this network. Wait 10 minutes, or ask the instructor.');
}
export async function countWrong(db: Queries, key: string) {
  await db.query(
    `insert into wrong_tries (key, count, resets_at) values ($1, 1, now() + interval '10 minutes')
     on conflict (key) do update set
       count = case when wrong_tries.resets_at > now() then wrong_tries.count + 1 else 1 end,
       resets_at = case when wrong_tries.resets_at > now() then wrong_tries.resets_at else excluded.resets_at end`,
    [key],
  );
}

/** One CSV cell. A leading =, +, - or @ would run as a formula in Excel, so text gets a quote in front. */
export function cell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
/** The first character tells Excel the file is UTF-8, so names in any script open correctly. */
export const csv = (rows: unknown[][]) => `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
