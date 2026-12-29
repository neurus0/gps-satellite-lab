# Portals

## Student: Engineer Console

### Registration (under 30 seconds)

- Fields: full name, branch, year, event code. A QR link may fill in the event code. Year options: First Year, Second Year, Third Year, Final Year, Other.
- The next screen shows the Engineer ID (such as `ENG-042`) and the rejoin code, and asks the student to photograph or write down the code.
- If the same name, branch and year already exist, ask "Have you already registered?" and offer to rejoin. Still allow a new registration, since two students can share a name.
- No internet at the venue: take attendance on paper.

### Lobby

Welcome and Engineer ID, number registered, workshop status, latest announcement, lab list, connection status, and download progress.

### Dashboard

One main action: the current lab. Other labs appear as a short list with their states.

| State | Meaning |
|---|---|
| Locked | Not opened by the instructor |
| Ready | Open, not started |
| In progress | At least one mission started |
| Completed | All core missions passed |
| Closed | Submissions ended. A flight in progress may finish, then the lab closes |

Each submission also shows Provisional, Confirmed or Rejected.

### Inside a lab

- Students get missions only: graded, with some information hidden. **Never offer students free play.** They would use it instead of working things out.
- Three hints per mission, opened one at a time. Hints carry no penalty, but usage is recorded.
- **Need help?** button in the header of every student page. The instructor sees a queue, longest wait first, and marks each as helped. If the network is down, it tells the student to raise a hand.
- Stretch goals never block completion.

### Attention mode

- Covers the page with "Eyes on the front", and pauses the simulation without losing its state.
- Ends when the instructor releases it, or **automatically after 5 minutes**, so a disconnected student is never stuck. The browser counts down from the time remaining when it received the state, because laptop clocks can be wrong.
- It can take about 12 seconds to reach everyone. The instructor should also say it aloud.

## Admin: Mission Control

Built in Phase 3: labs, announcements, registration, participants, CSV, projection view with the join address and event code. Built 30 December: attention mode, help requests, class results. Not built: merging duplicates.

Choose **Test** for practice and **Live** on the day. Each has its own event code, and students join whichever one their code belongs to.

### Dashboard

- Registered, online (estimated), current lab, started, completed, help requests.
- Lab controls: unlock, close submissions, lock.
- Announcements, with ready-made messages for unlocks, breaks and closing.
- Attention on and off, with the time remaining.
- Registration open and closed. **Closing registration never blocks rejoining.**

### Instructor's own labs

- **Labs and demonstrations** (`/demos`) lists the instructor's copy of every student lab, then the demos. Each lab in Mission Control also has **Open my copy**.
- The copy is the students' lab plus **Free play** (everything visible, nothing graded), which opens first. All hints are open. Missions use their own numbers, not a student's.
- It sends and saves nothing, works while the lab is locked for students, and enlarges itself for the projector.

### Participants

Search, filter by branch and year, view progress and attempts, issue a new rejoin code, merge duplicates.

### Projection

- A **Projection view** switch hides names, codes and admin controls. It is a mode of the admin portal, not a separate portal.
- Demos and class results always open in Projection view.

### Class results

- **Lab 1:** missions passed, and typical number of attempts.
- **Lab 2, Mission 3:** scatter of each student's *error vector* from their own true position. Use **first submissions only**, because retries would make the class look more accurate than it was. Show the count, mean error and spread. The mean shows bias; the spread shows precision.
- **Lab 3:** share of first attempts that found the faulty satellite.
- Show the real number of submissions. With fewer than 5, say there isn't enough data yet.

### Safety

- Test and live workshops are separate sessions. Only test sessions can be reset.
- Ending the workshop, or merging participants, asks for confirmation.

### CSV exports

Attendance and registration, lab completion, all submissions, workshop summary.
