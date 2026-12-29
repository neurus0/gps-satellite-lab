# Architecture

## Stack

| Part | Choice |
|---|---|
| Front end | Vite, React, TypeScript, Tailwind CSS |
| 2D and graphs | Canvas and SVG, custom-drawn |
| 3D | Three.js, only for D05 and only if P2 is reached |
| API | One Vercel Function, built from `packages/server` |
| Database | Supabase PostgreSQL, reached only from the API with `pg`. On the laptop and in tests, PGlite: a real PostgreSQL in memory |
| Tests | Vitest for physics, Playwright for key user journeys |

**Why not Next.js:** the instructor needs the same app to run with no internet. A static Vite build does that directly. A static Next.js export cannot include the API routes the online version needs.

## Layout

```
apps/web/          React app: student, admin, labs, demos
packages/sim/      Physics, mission generation, grading, list of labs. No UI.
packages/server/   The API. Imports packages/sim for grading.
scripts/           Deployment build, security headers, password maker
db/migrations/     SQL
docs/
```

## API

| Route | Who | Purpose |
|---|---|---|
| `POST /api/register` | Public, needs event code | Create participant, set cookie, return rejoin code |
| `POST /api/rejoin` | Public, needs rejoin code | Restore a session. Works after registration closes |
| `GET /api/state?v=` | Student | Workshop state, announcements, own progress. Tiny reply if unchanged |
| `POST /api/submissions` | Student | Grade and store up to 20 attempts |
| `POST /api/help` | Student | Raise or cancel a help request *(Phase 5)* |
| `POST /api/admin/login` | Public | Admin session |
| `GET /api/admin/overview` | Admin | Counts, participants, progress |
| `POST /api/admin/logout`, `GET /api/admin/session` | Admin | Sign out; check sign-in |
| `POST /api/admin/state` | Admin | Open, close or lock a lab, announce, registration, event code, end, reopen, reset. *Attention: Phase 5* |
| `POST /api/admin/participants` | Admin | New rejoin code. *Merge duplicates: Phase 5* |
| `GET /api/admin/results` | Admin | Anonymous class results *(Phase 5)* |
| `GET /api/admin/export` | Admin | CSV |

Every route is served by one function (`createApi`), which also runs on the laptop. Admin routes take `?w=test` or `?w=live`.

## Polling

- Every 10 s, plus or minus 2 s at random. Every 30 s when the tab is hidden. At once on reconnect or tab focus.
- After failures, back off to at most 60 s.
- `workshop_state.version` increases with every change. The client sends its version and gets a minimal reply if nothing changed.
- Write `last_seen_at` at most once every 60 s per student. "Online" means seen in the last 2 minutes, and the screen says it is an estimate.
- Load estimate: 200 students × 6.5 h at 10 s is about 470,000 requests, before rehearsals. Compare with the hosting quota before the event.

## Sessions

- **Student:** random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Only its hash is stored.
- **Rejoin code:** 8 characters without lookalikes (no 0/O, 1/I/L). Shown once and saved in the browser. Only its hash is stored, so the admin issues a new code rather than looking up the old one.
- **Admin:** one account, password hash in an environment variable, separate cookie, 12 h expiry, login attempts limited.
- State-changing requests must pass an `Origin` check.
- Never limit registration or rejoining tightly by IP: many students can share one mobile-carrier address. Only *wrong* codes count: 200 per address in 10 minutes, and 30 wrong instructor passwords. No device limit, since clearing a cookie would defeat it.
- **Lost replies:** the browser sends a random key when registering. The same key returns the same engineer, so trying again on a weak connection never registers someone twice.

## Tables

| Table | Key contents |
|---|---|
| `workshops` | Two rows, `test` and `live`: event code, status, registration open, version, state of each lab |
| `participants` | Number, name, branch, year, mission seed, rejoin hash, last seen |
| `participant_sessions` | Token hash, participant, expiry |
| `submissions` | Client-made unique ID, inputs, server result, passed, attempt number, hints used, time |
| `admin_sessions` | Token hash, expiry |
| `announcements` | Text, time |
| `wrong_tries` | Hashed address, count, reset time |

- Progress is worked out from `submissions`. There is no separate progress table to fall out of sync.
- Lab definitions live in code, not the database.
- The event code is stored as text, because the instructor projects it. It is not a secret.
- One seed per student covers every mission, since the lab and mission are mixed into it.
- Row-level security is on with no public policies. The service key exists only on the server.
- Delete names and participant records 30 days after the event (23 February 2027). Anonymous totals may stay. *(Default; the user can change it.)*
- In CSV exports, put `'` before any cell starting with `=`, `+`, `-` or `@`, unless it is a number.

## Missions and grading

- The server issues a random seed per student and mission. `packages/sim` turns a seed into a mission, the same way in browser and server.
- If a generated mission fails its acceptance checks, derive the next seed deterministically and try again.
- The browser grades instantly and shows **Provisional**. The server regrades and returns **Confirmed** or **Rejected**, with a reason.
- The server rejects work for labs that were never unlocked. Work done offline and synced after a lab closes is accepted if the workshop is still open, and is marked late.
- Resending a submission with the same ID must not create a second one.
- The browser sends how many seconds ago an attempt was made, not the time, because laptop clocks can be wrong.
- Give every new lab an instructor copy in `apps/web/src/demos/demo-library.tsx`, with free play. Students get missions only.
- To add a lab to the server, add it to `LABS` and `gradeSubmission` in `packages/sim/src/labs.ts`. Only labs in that list can be opened.

**Accepted limitation:** lab code and seeds are in the browser, so a skilled student could work out answers. This is a workshop, not an exam.

## Offline

**Students**
- A service worker caches the student app. The lobby downloads all three labs and shows "Ready for offline use" only after checking the cache.
- Progress and unsent submissions are kept in `localStorage` and sent on reconnect. Each unsent attempt has its own entry, so two open tabs can't overwrite each other.
- Being signed out never interrupts a lab. The header offers to rejoin, and unsent work is kept.
- Admin and demo code is loaded separately and is not cached for students.
- `/demos` and `/admin` pages load from the network first, so the instructor never opens an old saved copy.
- Name admin and demo chunks `admin-*` and `demo-*`. The build leaves those out of the student download.
- Test version switching only through `e2e/plainChrome.ts`. Playwright attaches to service workers, which randomly stops Chrome from switching.
- During the workshop, never force an update or reload mid-lab. Apply new versions only when the student returns to the dashboard.

**Instructor**
- `npm run build:backup` makes `backup/Space-Lab-Backup.html`: every lab and demo in **one file** that opens with a double-click. No server, installation, login or internet. This replaced the planned local server, because there is less to go wrong. Its page policy blocks all network requests.
- It starts from `apps/web/src/backup.tsx`. Addresses are kept after a `#`, because a file on a disk has no routes. `e2e/backup.spec.ts` builds and tests it.
- It holds no secrets, but it has free play. Don't give it to students.
- It is a copy, so **make it again after any change to a lab or demo**. The date is on its first page.
- The labs open in free play, with missions too, so the class can work through one together on the projector. It has no registration or student results: use paper attendance.
- Keep a copy on a USB drive.

## Targets, to be measured

| Item | Target |
|---|---|
| First load, compressed | 1 MB or less |
| All student assets | 10 MB or less |
| Animation | 60 fps, at least 30 on weak laptops |
| Browsers | Current Chrome, Edge, Firefox, Safari |
| Smallest screen for labs | 1280 × 720 |

Pause drawing when a simulation is idle or hidden.

## Deploying

1. Create the Supabase project in Mumbai. Run `db/migrations/001_workshop.sql` in its SQL editor.
2. `npm run admin:password`. Save the password; use the hash below.
3. In Vercel, import the GitHub repository and set the three values listed in `.env.example`.
4. Deploy. Check that `/api/admin/session` answers 401, sign in, then rehearse in the Test workshop.

Proven on 30 December: the Supabase connection, its certificate and routing to the function. Not yet proven: many students at once.

**New database files.** Run every new file in `db/migrations/` in the Supabase SQL editor **before** pushing the code that needs it. The API fails on every request if a column is missing.

## If the database goes down

- Labs that are already open keep working. Attempts are graded on the laptop, marked Provisional, and sent when it returns.
- Not possible until it returns: registering, rejoining on another laptop, opening a lab, announcements, attention, help and class results.
- The instructor's labs and demos still open.

## Hosting checks before the event

- Database and functions in or near Mumbai.
- The site loads on Jio, Airtel and Vi mobile data. Use a custom domain if possible.
- The database is awake. Free Supabase projects pause after a week of low activity.
- Current Vercel and Supabase quotas cover the load estimate.
