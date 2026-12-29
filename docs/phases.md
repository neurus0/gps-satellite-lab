# Build Phases

Workshop: **Sunday 24 January 2027**. Finish and check one phase before starting the next.

| Phase | Dates | Build | Read | Done when |
|---|---|---|---|---|
| 0. Decisions | 28 Dec | Spec, design, date | | User says to start building |
| 1. Foundation | 29–30 Dec | Repo, app shell, design components, offline caching, Lab 1 screen layout | `architecture`, `design` | App shell opens with the network off. User approves the look |
| 2. Orbits | 31 Dec – 3 Jan | Orbit engine, Lab 1, demo frame, D01–D04, D06 | `lab-1`, `demos` | Reference cases pass; 1,000 seeds per mission solvable |
| 3. Workshop core | 4–7 Jan | Database, registration, rejoin, lobby, admin login, unlock, announcements, submissions, CSV. First deployment | `architecture`, `portals` | Two browsers complete Lab 1 with the admin controlling it, including a disconnect |
| 4. Positioning | 8–10 Jan | GNSS engine, Lab 2, D12 | `lab-2`, `demos` | Reference cases pass; seeds solvable |
| **Pilot** | 11–12 Jan | 3–5 students, Labs 1 and 2, on mobile hotspots | `timetable` | Problems listed and fixed |
| 5. Safety net | 12–13 Jan | Instructor offline build, attention mode, help button, class results | `architecture`, `portals` | Full demo run with Wi-Fi off |
| 6. Timing | 14–15 Jan | Lab 3, D13–D15 | `lab-3`, `demos` | Reference cases pass; seeds solvable |
| 7. Signals | 16–17 Jan | Signal engine, D05 (2D), D07–D10 | `demos` | Link budget reference case passes |
| **Freeze** | End of 17 Jan | No new features after this | | |
| 8. Harden | 18–20 Jan | 200-user load test, weak laptop, slow network, final deployment | `architecture` | Targets measured and recorded |
| 9. Rehearsal | 21 Jan | Full timed run with the PPT, quiz and failure drills | `timetable` | One person can run the whole day |
| Buffer | 22–23 Jan | Fixes only. Wake the database, run `npm run build:backup` and copy the file to USB | | |

## Status

- **Phase 1: built 28 December.** Look approved.
- **Phase 2: built 28 December, 6 days early.** Orbit engine, Lab 1 with five missions, Free play and calculator, demo frame, D01–D04 and D06. Tested in Chrome and Edge. Not tested in Firefox, Safari or on a real weak laptop. With the processor slowed 6×, animation ran at about 60 fps.
- **Phase 3: built 29 December, deployed 30 December.** The live site reaches its database. The user signed in, registered a practice student and opened Lab 1. Two browsers complete Lab 1 with the admin in control, including a disconnect. Tested in Chrome and Edge against a temporary PostgreSQL on the laptop.
- **Labs 2 and 3: built 30 December**, ahead of Phases 4 and 6, at the user's request. Tested in Chrome and Edge. Not yet tried by a student.
- **Attention mode, help button, class results and D12: built 30 December.** They need `db/migrations/002_classroom.sql` in Supabase.
- **No-internet backup: built 30 December.** One file, tested with the network off in Chrome and Edge. Phase 5 is complete. Make the file again after the freeze.
- **New look, 30 December:** petrol green, orange and mustard in place of cream. See `design.md`.
- **Demos D13–D15, D07–D10 and D05: built 30 December.** Phases 4 to 7 are complete. Only D11, which was always optional, is not built. Tested in Chrome and Edge, not on a projector.
- The user decided against the 200-student load test.
- Free play was removed for students and kept for the instructor, at the user's request.
- The user expects up to 60 students. Keep the 200-student target as headroom.
- The user confirmed the branch and year lists on 30 December.

## Go or cut decisions

| Date | If this isn't true | Then |
|---|---|---|
| 7 Jan | Phase 3 is done | Drop Phase 7. Use the PPT for communication topics |
| 13 Jan | Phase 5 is done | Drop Lab 3. Show its Explore A panel as a demo |
| 17 Jan | Phase 7 is done | Ship only the finished demos |

D11, the 3D satellite, the intro and sound are out unless everything else is finished before the freeze.

## Needed from the user

| By | What |
|---|---|
| 3 Jan | Done: Supabase, GitHub, Vercel, branch list |
| 7 Jan | PPT outline, so demos follow its order. Decide on a custom domain |
| 10 Jan | 3–5 pilot students booked for 11 or 12 January |
| 15 Jan | Quiz platform chosen and tested. Ask the college about backup Wi-Fi |
| 21 Jan | Free for a full rehearsal on the event laptop, with the projector if possible |

## Included from the start

Seeded missions, hints, server grading and offline support are part of every lab, not later add-ons.

## If time is short

- **After Phase 5 the workshop can run**, with Labs 1 and 2 and the main demos. Use the PPT for the rest.
- Then add Phase 6, then Phase 7.
- Never skip the pilot, Phase 8 or Phase 9.
- After the freeze on 17 January, fix bugs only.

## Project location

The project lives in the user's OneDrive projects folder. Ignore any copy left in `C:\dev`. **The GitHub repository is public:** never commit names, email addresses, personal folder paths, student data or secrets.

- OneDrive also syncs `node_modules` (about 1,900 files). If an install or build reports a locked file (`EPERM` or `EBUSY`), pause OneDrive syncing and run it again.
- The folder path is long. Keep Chrome profiles and other deep folders in the system temp folder, or their paths pass Windows' 260-character limit.
- GitHub holds the history: `neurus0/gps-satellite-lab`.

## Student testers should answer

- What did you think you had to do?
- Where did you get stuck?
- Explain in one sentence why your answer worked.

If a student passes but can't answer the last question, the mission needs changing.
