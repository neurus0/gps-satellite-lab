import { randomUUID } from 'node:crypto';
import {
  orbitMission, POSITION_MISSION_IDS, positionMission, solveOrbit, solvePositionMission, solveTimingMission, START_RELEASE, TIMING_MISSION_IDS, timingMission, type OrbitMissionId,
} from '@lab/sim';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cell, checkPassword, hashPassword } from './core.ts';
import { LOCAL, localApi } from './local.ts';
import type { FullState, Joined, Overview, Verdict } from './types.ts';

const SITE = 'http://localhost';
let server: Awaited<ReturnType<typeof localApi>>;
let ip = 0;

/** A browser: keeps its cookies between requests. */
function browser(address = `10.0.0.${++ip}`) {
  const jar = new Map<string, string>();
  const send = async (method: string, path: string, body?: unknown, origin: string | null = SITE) => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (origin) headers.set('origin', origin);
    const res = await server.api(new Request(`${SITE}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), address);
    const set = res.headers.get('set-cookie');
    if (set) jar.set(set.split('=')[0]!, set.split(';')[0]!.slice(set.indexOf('=') + 1));
    const text = await res.text();
    return { status: res.status, headers: res.headers, text, body: res.headers.get('content-type') === 'application/json' ? JSON.parse(text) : null };
  };
  return { get: (path: string) => send('GET', path), post: (path: string, body: unknown = {}, origin?: string | null) => send('POST', path, body, origin) };
}
type Browser = ReturnType<typeof browser>;

const person = (over = {}) => ({ name: 'Asha Rao', branch: 'Computer Science', year: 'First Year', eventCode: LOCAL.eventCode, key: randomUUID(), ...over });
const join = async (over = {}) => {
  const b = browser();
  const { body } = await b.post('/register', person({ name: `Student ${ip}`, ...over }));
  return { b, me: (body as Joined).me, code: (body as Joined).rejoinCode };
};
const attempt = (seed: string, mission: OrbitMissionId, inputs = solveOrbit(orbitMission(mission, seed)), over = {}) => ({ id: randomUUID(), lab: 'orbits', mission, inputs, hints: 0, ageS: 5, ...over });
const send = async (b: Browser, ...items: unknown[]) => (await b.post('/submissions', { items })).body.results as Verdict[];

let admin: Browser;
const act = (body: unknown, w = 'test') => admin.post(`/admin/state?w=${w}`, body);
const overview = async (w = 'test') => (await admin.get(`/admin/overview?w=${w}`)).body as Overview;
const unlock = () => act({ action: 'lab', lab: 'orbits', state: 'open' });

beforeAll(async () => {
  server = await localApi();
  admin = browser();
  await admin.post('/admin/login', { password: LOCAL.adminPassword });
});
beforeEach(async () => {
  await act({ action: 'reset' });
});

describe('registering', () => {
  it('gives an ID, a seed and a readable rejoin code', async () => {
    const b = browser();
    const { status, body, headers } = await b.post('/register', person({ eventCode: ' test 27 ', name: '  Asha \n Rao ' }));
    expect(status).toBe(200);
    expect(body.me).toMatchObject({ engineerId: 'ENG-001', name: 'Asha Rao' });
    expect(body.rejoinCode).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    expect(headers.get('set-cookie')).toContain('HttpOnly');
    expect((await b.get('/state')).body.me).toEqual(body.me);
  });

  it('never gives two students the same number', async () => {
    const all = await Promise.all(Array.from({ length: 40 }, () => join()));
    expect(new Set(all.map((s) => s.me.engineerId)).size).toBe(40);
    expect(new Set(all.map((s) => s.me.seed)).size).toBe(40);
  });

  it('gives back the same engineer when the first reply was lost', async () => {
    const form = person();
    const first = (await browser().post('/register', form)).body as Joined;
    const again = (await browser().post('/register', form)).body as Joined;
    expect(again.me).toEqual(first.me);
    expect((await overview()).participants).toHaveLength(1);
    expect((await browser().post('/rejoin', { code: again.rejoinCode })).status).toBe(200);
  });

  it('asks before making a second engineer with the same details, and still allows it', async () => {
    await browser().post('/register', person());
    const b = browser();
    expect((await b.post('/register', person({ name: 'asha rao' }))).body.error).toBe('exists');
    expect((await b.post('/register', person({ confirmNew: true }))).body.me.engineerId).toBe('ENG-002');
  });

  it('refuses a wrong event code or an empty name', async () => {
    expect((await browser().post('/register', person({ eventCode: 'NOPE' }))).body.error).toBe('wrong-code');
    expect((await browser().post('/register', person({ name: '   ' }))).status).toBe(400);
  });

  it('closing registration never blocks rejoining', async () => {
    const { code, me } = await join();
    await act({ action: 'registration', open: false });
    expect((await browser().post('/register', person())).body.error).toBe('closed');
    expect((await browser().post('/rejoin', { code: `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}` })).body.me).toEqual(me);
  });

  it('a new rejoin code replaces the old one', async () => {
    const { code } = await join();
    const [p] = (await overview()).participants;
    const { body } = await admin.post('/admin/participants?w=test', { id: p!.id });
    expect((await browser().post('/rejoin', { code })).status).toBe(403);
    expect((await browser().post('/rejoin', { code: body.code })).status).toBe(200);
  });

  it('stops endless code guessing from one address', async () => {
    const b = browser('203.0.113.9');
    for (let i = 0; i < 200; i++) await b.post('/rejoin', { code: 'WRONG234' });
    expect((await b.post('/rejoin', { code: 'WRONG234' })).status).toBe(429);
    expect((await browser().post('/rejoin', { code: 'WRONG234' })).status).toBe(403); // others are not affected
  });
});

describe('state', () => {
  it('sends a tiny reply when nothing changed, and everything when it did', async () => {
    const { b } = await join();
    const full = (await b.get('/state')).body as FullState;
    expect(Object.keys((await b.get(`/state?v=${full.v}`)).body)).toEqual(['v', 'registered']);
    await unlock();
    await act({ action: 'announce', text: 'Lab 1 is open' });
    const next = (await b.get(`/state?v=${full.v}`)).body as FullState;
    expect(next.labs.orbits).toBe('open');
    expect(next.workshop.status).toBe('running');
    expect(next.announcements[0]!.text).toBe('Lab 1 is open');
  });

  it('keeps the test and live workshops apart', async () => {
    const { b } = await join({ eventCode: LOCAL.liveCode });
    await unlock();
    expect((await b.get('/state')).body.labs.orbits).toBe('locked');
    expect((await act({ action: 'reset' }, 'live')).status).toBe(403);
    expect((await overview('live')).participants).toHaveLength(1);
  });
});

describe('submissions', () => {
  it('grades with the same code as the browser and ignores any claimed result', async () => {
    const { b, me } = await join();
    await unlock();
    const [good, bad] = await send(b, attempt(me.seed, 1), attempt(me.seed, 1, START_RELEASE, { passed: true, inputs: { ...START_RELEASE, altitudeKm: orbitMission(1, me.seed).fixedAltitudeKm } }));
    expect(good).toMatchObject({ accepted: true, passed: true, late: false });
    expect(bad).toMatchObject({ accepted: true, passed: false });
    expect((await b.get('/state')).body.progress.orbits[1]).toMatchObject({ attempts: 2, passed: true });
  });

  it('stores a resent attempt once', async () => {
    const { b, me } = await join();
    await unlock();
    const one = attempt(me.seed, 2);
    await Promise.all([send(b, one), send(b, one), send(b, one, one)]);
    expect((await b.get('/state')).body.progress.orbits[2].attempts).toBe(1);
  });

  it('numbers attempts sent at the same moment without clashes', async () => {
    const { b, me } = await join();
    await unlock();
    const results = await Promise.all(Array.from({ length: 10 }, () => send(b, attempt(me.seed, 3))));
    expect(results.flat().every((r) => r.accepted)).toBe(true);
    expect((await b.get('/state')).body.progress.orbits[3].attempts).toBe(10);
  });

  it('refuses work for a lab that was never opened, but takes late work', async () => {
    const { b, me } = await join();
    expect((await send(b, attempt(me.seed, 1)))[0]).toMatchObject({ accepted: false });
    await unlock();
    await act({ action: 'lab', lab: 'orbits', state: 'closed' });
    expect((await send(b, attempt(me.seed, 1)))[0]).toMatchObject({ accepted: true, late: true });
    await act({ action: 'end' });
    expect((await send(b, attempt(me.seed, 2)))[0]).toMatchObject({ accepted: false });
  });

  it('refuses settings the controls cannot make, and another student’s attempt', async () => {
    const [one, two] = [await join(), await join()];
    await unlock();
    const s = solveOrbit(orbitMission(2, one.me.seed));
    for (const inputs of [{ ...s, speedKmS: 7.123456 }, { ...s, altitudeKm: 99_999 }, { ...s, angleDeg: '0' }, null, {}])
      expect((await send(one.b, attempt(one.me.seed, 2, inputs as never)))[0]!.accepted).toBe(false);
    expect((await send(one.b, attempt(one.me.seed, 9 as never, s)))[0]!.accepted).toBe(false);
    const mine = attempt(one.me.seed, 1);
    await send(one.b, mine);
    expect((await send(two.b, mine))[0]!.accepted).toBe(false);
  });
});

describe('labs 2 and 3', () => {
  const item = (lab: string, mission: number, inputs: unknown) => ({ id: randomUUID(), lab, mission, inputs, hints: 0, ageS: 1 });
  it('grades every mission, in any round, with this student’s own numbers', async () => {
    const [{ b, me }, other] = [await join(), await join()];
    for (const lab of ['positioning', 'timing']) await act({ action: 'lab', lab, state: 'open' });
    for (const round of [0, 3]) {
      const good = [
        ...POSITION_MISSION_IDS.map((id) => item('positioning', id, solvePositionMission(positionMission(id, me.seed, round)))),
        ...TIMING_MISSION_IDS.map((id) => item('timing', id, solveTimingMission(timingMission(id, me.seed, round)))),
      ];
      expect((await send(b, ...good)).map((r) => r.accepted && r.passed)).toEqual(good.map(() => true));
      const copied = await send(other.b, ...good.map((g) => ({ ...g, id: randomUUID() })));
      expect(copied.filter((r) => r.accepted && r.passed).length).toBeLessThan(3);
    }
    const o = await overview();
    expect(o.labs.map((l) => l.completed)).toEqual([0, 1, 1]);
  });
  it('refuses answers the controls cannot make', async () => {
    const { b, me } = await join();
    for (const lab of ['positioning', 'timing']) await act({ action: 'lab', lab, state: 'open' });
    const p = solvePositionMission(positionMission(1, me.seed));
    const bad = [
      ...[{ ...p, round: -1 }, { ...p, round: 1.5 }, { ...p, round: undefined }, { ...p, xKm: 50.123 }, { ...p, yKm: '5' }, {}, null].map((v) => item('positioning', 1, v)),
      item('positioning', 4, p),
      item('timing', 1, { round: 0, satellite: 9, errorNs: 100 }),
      item('timing', 2, { round: 0, chosen: [1, 1, 2, 3] }),
      item('timing', 3, { round: 0, satellite: 1, cause: 'magic' }),
      item('timing', 4, { round: 0 }),
    ];
    expect((await send(b, ...bad)).map((r) => r.accepted)).toEqual(bad.map(() => false));
  });
});

describe('admin', () => {
  it('needs the password, and signing out ends the session', async () => {
    const b = browser();
    for (const path of ['/admin/overview?w=test', '/admin/session', '/admin/export?w=test&kind=attendance']) expect((await b.get(path)).status).toBe(401);
    expect((await b.post('/admin/state?w=test', { action: 'reset' })).status).toBe(401);
    expect((await b.post('/admin/login', { password: 'guess' })).status).toBe(403);
    expect((await b.post('/admin/login', { password: LOCAL.adminPassword })).status).toBe(200);
    expect((await b.get('/admin/session')).status).toBe(200);
    await b.post('/admin/logout');
    expect((await b.get('/admin/session')).status).toBe(401);
  });

  it('a student cookie is not an admin cookie', async () => {
    const { b } = await join();
    expect((await b.get('/admin/overview?w=test')).status).toBe(401);
  });

  it('refuses requests from another website', async () => {
    expect((await admin.post('/admin/state?w=test', { action: 'end' }, 'https://evil.example')).status).toBe(403);
    expect((await admin.post('/admin/state?w=test', { action: 'end' }, null)).status).toBe(403);
    expect((await overview()).workshop.status).toBe('waiting');
  });

  it('counts who started and completed', async () => {
    const [one, two] = [await join(), await join(), await join()];
    await unlock();
    await send(one!.b, ...([1, 2, 3] as const).map((m) => attempt(one!.me.seed, m)));
    await send(two!.b, attempt(two!.me.seed, 1));
    const o = await overview();
    expect(o.labs[0]).toMatchObject({ started: 2, completed: 1 });
    expect(o.participants[0]!.labs.orbits!.passed.sort()).toEqual([1, 2, 3]);
    expect(o.participants.every((p) => p.online)).toBe(true);
  });

  it('exports are safe to open in Excel', async () => {
    const { b, me } = await join({ name: '=HYPERLINK("x"), Ltd' });
    await unlock();
    await send(b, attempt(me.seed, 1));
    const file = async (kind: string) => (await admin.get(`/admin/export?w=test&kind=${kind}`)).text;
    expect(await file('attendance')).toContain(`"'=HYPERLINK(""x""), Ltd"`);
    expect((await file('submissions')).trim().split('\r\n')).toHaveLength(2);
    expect(await file('completion')).toContain(',1,1,No');
    expect(await file('summary')).toContain('Test data,Yes');
    expect(cell(-5)).toBe('-5');
  });

  it('checks passwords by hash', () => {
    const stored = hashPassword('right');
    expect(stored).not.toContain('right');
    expect([checkPassword('right', stored), checkPassword('wrong', stored), checkPassword(undefined, stored), checkPassword('right', '')]).toEqual([true, false, false, false]);
  });
});
