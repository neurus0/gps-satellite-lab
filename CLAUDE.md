# Virtual Space Engineering Laboratory (Alegria 2027)

**Workshop: Sunday 24 January 2027. Feature freeze: end of 17 January.**

Browser-based lab for a one-day Satellite and GPS workshop at Pillai College of Engineering. One instructor runs it. FY/SY B.Tech students use their own laptops on mobile hotspots. Load target: 200 students.

**Status: Phases 1–3 built and live. Labs 2 and 3, D12 and the classroom tools built. The no-internet backup too. All demos except D11. Next: the pilot, then fixes and Phase 8.** Every push to `main` updates the live site. Build one phase at a time, and only when the user asks for it.

## Commands (run from the project root)

| Command | Does |
|---|---|
| `npm run dev` | Development server on port 5173. `/components` shows every shared component. No offline copy |
| `npm run build`, then `npm run preview` | Built app on port 4173, with offline copy |
| `npm run typecheck`, `npm test` | Types and unit tests |
| `npm run test:e2e` | Browser tests in installed Chrome, or Edge with `BROWSER=msedge`. Build first |

Students start at `/` and must register. Instructor: `/admin` and `/demos`, both behind the password and not linked from any student page.

On the laptop, `dev` and `preview` answer `/api` from a temporary in-memory database. Its practice password and event codes are in `packages/server/src/local.ts`. Everything is forgotten when the command stops.

| Deployment | Does |
|---|---|
| `npm run build:vercel` | Site and API into `.vercel/output` |
| `npm run build:backup` | One file with every lab and demo, for no internet. Make it again after changes |
| `npm run admin:password` | Makes an instructor password and its hash |

## Read only what the task needs

| Task | File |
|---|---|
| Stack, repo layout, API, database, polling, offline | `docs/architecture.md` |
| Registration, lobby, student and admin screens | `docs/portals.md` |
| Colours, type, components | `docs/design.md` |
| Lab 1, 2 or 3 | `docs/labs/lab-1-orbits.md`, `lab-2-positioning.md`, `lab-3-timing.md` |
| Instructor demonstrations | `docs/demos.md` |
| Build order and gates | `docs/phases.md` |
| Workshop schedule | `docs/timetable.md` |

`docs/master-spec.json` is the user's original spec. It is large: search it for a section, don't read it whole. `docs/design-source.json` is the user's original design guide. Where either disagrees with the files above, **the files above win**.

## Priorities, in order

1. Scientific accuracy
2. Operational reliability
3. Educational value
4. Ease of use
5. Performance and accessibility
6. Looks

## Rules that are easy to break

**Science**
- Physics lives in `packages/sim` as pure TypeScript: no React, DOM, network, clock or `Math.random`. Randomness comes from a seed.
- Test each physics module against the reference cases in its doc before building UI on it.
- SI units inside the engine, except where a lab doc says otherwise. Put units in names (`altitudeKm`, `delayNs`). Show units on every number.
- Range error is not position error. Never label one as the other.
- A clock error shared by all satellites is absorbed by the receiver clock estimate. One satellite's clock error is not.
- State the model's simplifications on screen, and label any exaggerated scale.

**Labs**
- Never show students an answer or anything that gives it away before they pass. Each lab doc says what to hide.
- Free play is for the instructor only, in `/demos`. Students get missions.
- Check every generated mission is solvable before using it.
- The server recomputes results with the same `packages/sim` code. Never trust a pass sent by the browser.

**Network and data**
- Student browsers contact only our own domain. Never call Supabase from the browser.
- Poll about every 10 seconds with jitter. No WebSockets.
- No external CDNs, fonts, analytics or images at runtime.
- Every lab and demo must work with the network off.
- Never upload animation frames, slider movements or telemetry.
- Collect only name, branch, year. Never put student names on a view meant for projection.

**Interface**
- Follow `docs/design.md`. No glassmorphism, neon, blue "AI" gradients, SaaS-style cards or decorative animation.
- Never use colour alone to show status.
- Every control must do something. No placeholder physics and no invented statistics. Mark test data as test data.

## Out of scope

Presenter portal, custom quiz or leaderboard, rocket launch simulation, student email or passwords, hardware, multiplayer. Ask before adding features or dependencies.

## Working style

- The user runs the workshop, is short of time and delegates most decisions. Make sensible choices, record them in the docs and report them briefly. Ask only about things that need them: accounts, money, publishing, workshop content or a real change of scope.
- If a phase runs past its date in `docs/phases.md`, say so at once and propose what to cut.
- If a request conflicts with a rule here, say so before acting.
- When a decision changes, update the relevant doc in the same task.
- Before calling work done, run the tests and type check, and check UI changes in the browser. Say what was not checked.
- Run new `db/migrations` files in Supabase before pushing code that needs them.
- Commit, push, deploy or change the live database only when asked. Never put secrets in the repo.
