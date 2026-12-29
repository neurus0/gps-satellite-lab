import { gradeSubmission, LABS, labOf } from '@lab/sim';
import { ApiError, countWrong, guardTries, hash, newCode, newSeed, newToken, tidyCode, type Db, type Queries, type Row } from './core.ts';
import type { FullState, Joined, LabState, MissionProgress, SameState, Verdict } from './types.ts';

export const engineerId = (n: number) => `ENG-${String(n).padStart(3, '0')}`;
export const labStates = (labs: Row) => Object.fromEntries(LABS.map((l) => [l.id, labs[l.id] ?? 'locked'])) as Record<(typeof LABS)[number]['id'], LabState>;
const WRONG_CODES = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const line = (value: unknown, what: string, max: number): string => {
  const text = typeof value === 'string' ? value.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '';
  if (text.length < 1 || text.length > max) throw new ApiError(400, 'missing', `Enter your ${what}.`);
  return text;
};

async function openSession(db: Queries, participantId: string): Promise<string> {
  const token = newToken();
  await db.query(`insert into participant_sessions (token_hash, participant_id, expires_at) values ($1, $2, now() + interval '30 days')`, [hash(token), participantId]);
  return token;
}

const FIND = `
  select p.*, p.last_seen_at < now() - interval '60 seconds' as stale,
    w.name as workshop_name, w.is_test, w.status, w.labs, w.opened, w.version,
    greatest(0, extract(epoch from w.attention_until - now()))::float8 as attention_s,
    (select count(*)::int from participants c where c.workshop_id = w.id) as registered
  from participants p join workshops w on w.id = p.workshop_id`;

/** The student this cookie belongs to. Also notes that they were seen, at most once a minute. */
export async function findStudent(db: Queries, token: string | undefined): Promise<Row> {
  const [row] = token ? await db.query(`${FIND} join participant_sessions s on s.participant_id = p.id where s.token_hash = $1 and s.expires_at > now()`, [hash(token)]) : [];
  if (!row) throw new ApiError(401, 'signed-out', 'This laptop is not signed in. Rejoin with your code.');
  if (row.stale) await db.query('update participants set last_seen_at = now() where id = $1', [row.id]);
  return row;
}

async function fullState(db: Queries, p: Row): Promise<FullState> {
  const notices = await db.query('select id::int, text, created_at from announcements where workshop_id = $1 order by id desc limit 5', [p.workshop_id]);
  const missions = await db.query(
    `select lab, mission, count(*)::int as attempts, bool_or(passed) as passed, max(hints)::int as hints, (array_agg(inputs order by attempt desc))[1] as last
     from submissions where participant_id = $1 group by lab, mission`,
    [p.id],
  );
  const progress: Record<string, Record<number, MissionProgress>> = {};
  for (const m of missions) (progress[m.lab] ??= {})[m.mission] = { attempts: m.attempts, passed: m.passed, hints: m.hints, last: m.last };
  return {
    v: p.version,
    registered: p.registered,
    me: { engineerId: engineerId(p.number), name: p.name, branch: p.branch, year: p.year, seed: p.seed },
    workshop: { name: p.workshop_name, isTest: p.is_test, status: p.status },
    labs: labStates(p.labs),
    attentionS: p.attention_s ?? 0,
    help: p.help_at !== null,
    announcements: notices.map((n) => ({ id: n.id, text: n.text, at: new Date(n.created_at).toISOString() })),
    progress,
  };
}

export async function getState(db: Queries, token: string | undefined, version: string | null): Promise<FullState | SameState> {
  const p = await findStudent(db, token);
  return version === String(p.version) ? { v: p.version, registered: p.registered, help: p.help_at !== null } : fullState(db, p);
}

export async function register(db: Db, body: Row, ip: string): Promise<{ token: string; joined: Joined }> {
  const name = line(body.name, 'full name', 80);
  const branch = line(body.branch, 'branch', 60);
  const year = line(body.year, 'year', 30);
  if (typeof body.key !== 'string' || !UUID.test(body.key)) throw new ApiError(400, 'bad-request', 'Reload the page and try again.');
  const tries = `code:${hash(ip)}`;
  await guardTries(db, tries, WRONG_CODES);
  const [workshop] = await db.query('select id from workshops where event_code = $1', [tidyCode(body.eventCode)]);
  if (!workshop) {
    await countWrong(db, tries);
    throw new ApiError(403, 'wrong-code', 'That event code is not right. Check the screen at the front.');
  }

  return db.tx(async (q) => {
    // The lock makes registrations take turns, so numbers never repeat.
    const [w] = await q.query('select * from workshops where id = $1 for update', [workshop.id]);
    const code = newCode(8);
    const keyHash = hash(body.key);
    // The same key means the first reply was lost on a weak connection. Give back the same engineer.
    let [p] = await q.query('update participants set rejoin_hash = $2 where register_key_hash = $1 and workshop_id = $3 returning id', [keyHash, hash(code), w!.id]);
    if (!p) {
      if (!w!.registration_open || w!.status === 'ended') throw new ApiError(403, 'closed', 'Registration is closed. If you registered earlier, rejoin with your code.');
      if (body.confirmNew !== true) {
        const same = await q.query('select 1 from participants where workshop_id = $1 and lower(name) = lower($2) and branch = $3 and year = $4 limit 1', [w!.id, name, branch, year]);
        if (same.length) throw new ApiError(409, 'exists', 'Someone with this name, branch and year has already registered.');
      }
      const [next] = await q.query('update workshops set last_number = last_number + 1 where id = $1 returning last_number', [w!.id]);
      [p] = await q.query(
        `insert into participants (workshop_id, number, name, branch, year, seed, rejoin_hash, register_key_hash) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [w!.id, next!.last_number, name, branch, year, newSeed(), hash(code), keyHash],
      );
    }
    const token = await openSession(q, p!.id);
    return { token, joined: { ...(await fullState(q, await findStudent(q, token))), rejoinCode: code } };
  });
}

/** Works after registration closes, so nobody is shut out by a flat battery. */
export async function rejoin(db: Db, body: Row, ip: string): Promise<{ token: string; joined: Joined }> {
  const tries = `code:${hash(ip)}`;
  await guardTries(db, tries, WRONG_CODES);
  const code = tidyCode(body.code);
  const [p] = await db.query('select id from participants where rejoin_hash = $1', [hash(code)]);
  if (!p) {
    await countWrong(db, tries);
    throw new ApiError(403, 'wrong-code', 'That rejoin code is not right. The instructor can give you a new one.');
  }
  const token = await openSession(db, p.id);
  return { token, joined: { ...(await fullState(db, await findStudent(db, token))), rejoinCode: code } };
}

/** Asking twice keeps the first time, so nobody loses their place in the queue. */
export async function askForHelp(db: Queries, token: string | undefined, body: Row): Promise<{ help: boolean }> {
  const p = await findStudent(db, token);
  const on = body.on === true;
  await db.query('update participants set help_at = case when $2::boolean then coalesce(help_at, now()) end where id = $1', [p.id, on]);
  return { help: on };
}

export async function submit(db: Db, token: string | undefined, body: Row): Promise<{ results: Verdict[] }> {
  const student = await findStudent(db, token);
  const items: Row[] = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
  const results = await db.tx(async (q) => {
    // One at a time per student, so attempt numbers never repeat.
    await q.query('select 1 from participants where id = $1 for update', [student.id]);
    const out: Verdict[] = [];
    for (const item of items) out.push(await judge(q, student, item ?? {}));
    return out;
  });
  return { results };
}

async function judge(db: Queries, student: Row, item: Row): Promise<Verdict> {
  const id = String(item.id);
  const no = (reason: string): Verdict => ({ id, accepted: false, reason });
  if (!UUID.test(id)) return no('This attempt could not be read.');
  const [before] = await db.query('select participant_id, passed, late from submissions where id = $1', [id]);
  if (before) return before.participant_id === student.id ? { id, accepted: true, passed: before.passed, late: before.late } : no('This attempt belongs to another engineer.');

  const lab = labOf(item.lab);
  if (!lab || !student.opened.includes(lab.id)) return no('This laboratory has not been opened yet.');
  if (student.status === 'ended') return no('The workshop had already ended.');
  const graded = gradeSubmission(lab.id, item.mission, student.seed, item.inputs);
  if (!graded) return no('These settings are outside the controls of this mission.');

  const late = student.labs[lab.id] !== 'open';
  const hints = Math.min(3, Math.max(0, Math.trunc(Number(item.hints)) || 0));
  const ageS = Math.min(7 * 86_400, Math.max(0, Number(item.ageS) || 0));
  await db.query(
    `insert into submissions (id, participant_id, lab, mission, attempt, inputs, passed, hints, late, made_at)
     select $1, $2, $3, $4::int, count(*)::int + 1, $5::jsonb, $6, $7::int, $8, now() - make_interval(secs => $9::float8)
     from submissions where participant_id = $2 and lab = $3 and mission = $4::int`,
    [id, student.id, lab.id, item.mission, JSON.stringify(graded.inputs), graded.passed, hints, late, ageS],
  );
  return { id, accepted: true, passed: graded.passed, late };
}
