import { LABS, labOf, positionMission, timingMission, type LabId, type PositionAnswer, type TimingAnswer } from '@lab/sim';
import { ApiError, checkPassword, countWrong, csv, guardTries, hash, newCode, newToken, tidyCode, type Db, type Queries, type Row } from './core.ts';
import { engineerId, labStates } from './student.ts';
import { EXPORTS, type AdminParticipant, type Overview, type ClassResults } from './types.ts';

/** Both workshops always exist. Practice happens in the test one and can be wiped. */
export async function ensureWorkshops(db: Queries, codes = { test: newCode(6), live: newCode(6) }) {
  await db.query(
    `insert into workshops (id, name, is_test, event_code) values ('test', 'Test workshop', true, $1), ('live', 'Alegria 2027', false, $2) on conflict do nothing`,
    [codes.test, codes.live],
  );
}

export async function login(db: Db, password: unknown, passwordHash: string, ip: string): Promise<string> {
  const tries = `admin:${hash(ip)}`;
  await guardTries(db, tries, 30);
  if (!checkPassword(password, passwordHash)) {
    await countWrong(db, tries);
    throw new ApiError(403, 'wrong-password', 'That password is not right.');
  }
  await ensureWorkshops(db);
  await db.query('delete from admin_sessions where expires_at < now()');
  const token = newToken();
  await db.query(`insert into admin_sessions (token_hash, expires_at) values ($1, now() + interval '12 hours')`, [hash(token)]);
  return token;
}
export const logout = (db: Queries, token: string | undefined) => db.query('delete from admin_sessions where token_hash = $1', [hash(token ?? '')]);

export async function requireAdmin(db: Queries, token: string | undefined) {
  const rows = token ? await db.query('select 1 from admin_sessions where token_hash = $1 and expires_at > now()', [hash(token)]) : [];
  if (!rows.length) throw new ApiError(401, 'signed-out', 'Sign in to Mission Control.');
}

async function findWorkshop(db: Queries, id: unknown): Promise<Row> {
  const [w] = await db.query('select *, now() as now from workshops where id = $1', [id]);
  if (!w) throw new ApiError(404, 'no-workshop', 'There is no such workshop.');
  return w;
}

/** Everyone in a workshop, with the missions they have passed. */
async function roster(db: Queries, workshopId: string): Promise<(AdminParticipant & { createdAt: Date; lastSeen: Date })[]> {
  const people = await db.query(`select *, last_seen_at > now() - interval '2 minutes' as online, extract(epoch from now() - help_at)::float8 as help_s from participants where workshop_id = $1 order by number`, [workshopId]);
  const work = await db.query(
    `select participant_id, lab, count(*)::int as attempts, coalesce(array_agg(distinct mission) filter (where passed), '{}') as passed
     from submissions join participants p on p.id = participant_id where p.workshop_id = $1 group by participant_id, lab`,
    [workshopId],
  );
  const byPerson = new Map<string, AdminParticipant['labs']>();
  for (const w of work) byPerson.set(w.participant_id, { ...byPerson.get(w.participant_id), [w.lab]: { attempts: w.attempts, passed: w.passed } });
  return people.map((p) => ({
    id: p.id, engineerId: engineerId(p.number), name: p.name, branch: p.branch, year: p.year, online: p.online, helpS: p.help_s,
    labs: byPerson.get(p.id) ?? {}, createdAt: p.created_at, lastSeen: p.last_seen_at,
  }));
}
const completed = (p: AdminParticipant, lab: (typeof LABS)[number]) => lab.core.every((m) => p.labs[lab.id]?.passed.includes(m));

export async function overview(db: Queries, id: unknown): Promise<Overview> {
  const w = await findWorkshop(db, id);
  const people = await roster(db, w.id);
  const states = labStates(w.labs);
  const notices = await db.query('select id::int, text, created_at from announcements where workshop_id = $1 order by id desc limit 5', [w.id]);
  return {
    workshop: { id: w.id, name: w.name, isTest: w.is_test, status: w.status, eventCode: w.event_code, registrationOpen: w.registration_open, attentionS: Math.max(0, w.attention_until ? (new Date(w.attention_until).getTime() - new Date(w.now).getTime()) / 1000 : 0) },
    labs: LABS.map((lab) => ({
      id: lab.id, name: lab.name, state: states[lab.id],
      started: people.filter((p) => p.labs[lab.id]).length,
      completed: people.filter((p) => completed(p, lab)).length,
    })),
    participants: people.map(({ createdAt: _c, lastSeen: _l, ...p }) => p),
    announcements: notices.map((n) => ({ id: n.id, text: n.text, at: new Date(n.created_at).toISOString() })),
  };
}

export async function act(db: Db, id: unknown, body: Row) {
  const w = await findWorkshop(db, id);
  const bump = (set: string, ...params: unknown[]) => db.query(`update workshops set ${set}, version = version + 1 where id = $1`, [w.id, ...params]);
  switch (body.action) {
    case 'lab': {
      const lab = labOf(body.lab);
      if (!lab || !['locked', 'open', 'closed'].includes(body.state)) throw new ApiError(400, 'bad-request', 'There is no such laboratory.');
      if (w.status === 'ended') throw new ApiError(409, 'ended', 'The workshop has ended. Reopen it first.');
      if (body.state === 'locked') return void (await bump(`labs = labs - $2::text`, lab.id));
      return void (await bump(
        `labs = labs || jsonb_build_object($2::text, $3::text), opened = case when $2::text = any(opened) then opened else opened || $2::text end, status = 'running'`,
        lab.id, body.state,
      ));
    }
    case 'announce': {
      const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
      if (!text || text.length > 140) throw new ApiError(400, 'bad-request', 'Write a message of up to 140 characters.');
      await db.query('insert into announcements (workshop_id, text) values ($1, $2)', [w.id, text]);
      return void (await bump('status = status'));
    }
    case 'attention':
      return void (await bump(body.on === true ? `attention_until = now() + interval '5 minutes'` : 'attention_until = null'));
    case 'helped':
      return void (await db.query('update participants set help_at = null where workshop_id = $1 and id::text = $2', [w.id, body.id]));
    case 'registration':
      return void (await db.query('update workshops set registration_open = $2 where id = $1', [w.id, body.open === true]));
    case 'code': {
      const code = tidyCode(body.code);
      if (code.length < 4 || code.length > 12) throw new ApiError(400, 'bad-request', 'Use 4 to 12 letters and numbers.');
      const taken = await db.query('select 1 from workshops where event_code = $1 and id <> $2', [code, w.id]);
      if (taken.length) throw new ApiError(409, 'taken', 'The other workshop already uses this code.');
      return void (await db.query('update workshops set event_code = $2 where id = $1', [w.id, code]));
    }
    case 'end':
      return void (await bump(`status = 'ended', attention_until = null`));
    case 'reopen':
      return void (await bump(`status = case when opened = '{}' then 'waiting' else 'running' end`));
    case 'reset':
      if (!w.is_test) throw new ApiError(403, 'live', 'Only the test workshop can be reset.');
      return db.tx(async (q) => {
        await q.query('delete from participants where workshop_id = $1', [w.id]);
        await q.query('delete from announcements where workshop_id = $1', [w.id]);
        await q.query(`update workshops set status = 'waiting', labs = '{}', opened = '{}', attention_until = null, registration_open = true, last_number = 0, version = version + 1 where id = $1 and is_test`, [w.id]);
      });
    default:
      throw new ApiError(400, 'bad-request', 'That action does not exist.');
  }
}

/** Codes are stored hashed, so a lost one is replaced and never looked up. */
export async function newRejoinCode(db: Queries, workshopId: unknown, participantId: unknown): Promise<{ code: string }> {
  const code = newCode(8);
  const rows = await db.query('update participants set rejoin_hash = $3 where workshop_id = $1 and id::text = $2 returning 1', [workshopId, participantId, hash(code)]);
  if (!rows.length) throw new ApiError(404, 'no-participant', 'That engineer is no longer registered.');
  return { code };
}

/** Everything is worked out again from the stored answers. First tries only where retries would flatter the class. */
export async function classResults(db: Queries, id: unknown): Promise<ClassResults> {
  const w = await findWorkshop(db, id);
  const tries = await db.query(
    `select lab, mission, count(*)::int as tried, count(first_pass)::int as passed, percentile_cont(0.5) within group (order by first_pass)::float8 as typical
     from (select lab, mission, participant_id, min(attempt) filter (where passed) as first_pass from submissions s join participants p on p.id = s.participant_id
       where p.workshop_id = $1 group by lab, mission, participant_id) t group by lab, mission`,
    [w.id],
  );
  const first = (lab: LabId, mission: number) =>
    db.query('select p.seed, s.inputs from submissions s join participants p on p.id = s.participant_id where p.workshop_id = $1 and s.lab = $2 and s.mission = $3 and s.attempt = 1', [w.id, lab, mission]);
  const positions = await first('positioning', 3);
  const faults = await first('timing', 1);
  return {
    missions: LABS.flatMap((l) =>
      l.missions.map((mission) => {
        const t = tries.find((r) => r.lab === l.id && r.mission === mission);
        return { lab: l.id, mission, tried: t?.tried ?? 0, passed: t?.passed ?? 0, typicalTries: t?.typical ?? null };
      }),
    ),
    errorsKm: positions.map((r) => {
      const a = r.inputs as PositionAnswer;
      const { truth } = positionMission(3, r.seed, a.round);
      return { x: a.xKm - truth.xKm, y: a.yKm - truth.yKm };
    }),
    firstFinds: { found: faults.filter((r) => timingMission(1, r.seed, (r.inputs as TimingAnswer).round).faulty === (r.inputs as TimingAnswer).satellite).length, total: faults.length },
  };
}

const time = (d: Date) => new Date(d).toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' });

export async function exportCsv(db: Queries, id: unknown, kind: string | null): Promise<{ name: string; body: string }> {
  const w = await findWorkshop(db, id);
  if (!EXPORTS.some((k) => k === kind)) throw new ApiError(404, 'no-export', 'There is no such export.');
  const people = await roster(db, w.id);
  const rows = async (): Promise<unknown[][]> => {
    switch (kind) {
      case 'attendance':
        return [['Engineer ID', 'Name', 'Branch', 'Year', 'Registered (IST)', 'Last seen (IST)'], ...people.map((p) => [p.engineerId, p.name, p.branch, p.year, time(p.createdAt), time(p.lastSeen)])];
      case 'completion':
        return [
          ['Engineer ID', 'Name', 'Branch', 'Year', ...LABS.flatMap((l) => [`${l.name}: attempts`, `${l.name}: missions passed`, `${l.name}: completed`])],
          ...people.map((p) => [p.engineerId, p.name, p.branch, p.year, ...LABS.flatMap((l) => [p.labs[l.id]?.attempts ?? 0, [...(p.labs[l.id]?.passed ?? [])].sort().join(' '), completed(p, l) ? 'Yes' : 'No'])]),
        ];
      case 'submissions': {
        const all = await db.query(
          `select p.number, p.name, s.* from submissions s join participants p on p.id = s.participant_id where p.workshop_id = $1 order by p.number, s.lab, s.mission, s.attempt`, [w.id]);
        return [
          ['Engineer ID', 'Name', 'Lab', 'Mission', 'Attempt', 'Passed', 'Hints opened', 'Late', 'Made (IST)', 'Received (IST)', 'Inputs'],
          ...all.map((s) => [
            engineerId(s.number), s.name, labOf(s.lab)?.name ?? s.lab, s.mission, s.attempt, s.passed ? 'Yes' : 'No', s.hints, s.late ? 'Yes' : 'No', time(s.made_at), time(s.received_at),
            Object.entries(s.inputs as Row).map(([k, v]) => `${k} ${v}`).join('; '),
          ]),
        ];
      }
      default:
        return [
          ['Item', 'Value'],
          ['Workshop', w.name],
          ['Test data', w.is_test ? 'Yes' : 'No'],
          ['Registered', people.length],
          ...LABS.flatMap((l) => [
            [`${l.name}: started`, people.filter((p) => p.labs[l.id]).length],
            [`${l.name}: completed`, people.filter((p) => completed(p, l)).length],
            [`${l.name}: attempts`, people.reduce((n, p) => n + (p.labs[l.id]?.attempts ?? 0), 0)],
          ]),
        ];
    }
  };
  return { name: `${w.is_test ? 'TEST-' : ''}${kind}.csv`, body: csv(await rows()) };
}
