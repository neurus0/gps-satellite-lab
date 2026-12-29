import type { ApiProblem } from '@lab/server/types';

/** The server understood the request and said no. The message is written for the person reading it. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
/** No usable answer: no network, a timeout, a server fault, or a Wi-Fi sign-in page in the way. */
export class Unreachable extends Error {
  constructor() {
    super('Mission Control can’t be reached. Check your connection and try again.');
  }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(`/api${path}`, {
      signal: AbortSignal.timeout(12_000),
      ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    data = await res.json();
  } catch {
    throw new Unreachable();
  }
  if (res.ok) return data as T;
  const problem = data as Partial<ApiProblem>;
  if (res.status >= 500 || !problem.error) throw new Unreachable();
  throw new Refused(res.status, problem.error, problem.message ?? 'That did not work.');
}
