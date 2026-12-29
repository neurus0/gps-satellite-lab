# Lab 2: GNSS Positioning

**Task:** find a hidden receiver from distance and signal-time measurements. Slot: 35 minutes. Core missions: 1–3.

**Built 30 December.** Physics: `packages/sim/src/gnss/positioning.ts`. Screen: `apps/web/src/labs/positioning`.

## Model

A flat 100 × 100 km map with fixed radio beacons at known positions. Signals travel at 299,792,458 m/s. All clocks are perfect.

**State on screen:** this is a 2D teaching model. Real GPS uses moving satellites, three dimensions, and must also solve for the receiver's clock error (demo D12 and Lab 3).

## Tools

Grid, beacon table, distance circles the student sets by typing a radius, a calculator, and a receiver marker placed by clicking or typing coordinates to 0.1 km.

## Never reveal before a pass

- **Don't show the distance from the guess to the true position**, or "warmer/colder" feedback. Three guesses with error distances are enough to locate the answer.
- After a failed attempt, show each beacon's **residual** only: measured distance minus distance from the student's marker.
- Show the true position after a pass, or when the student chooses **Reveal and replay**. Replay always uses new numbers. Reveal is offered only after a failed attempt.
- After a failed Mission 4, don't say whether the beacon or the position was wrong.

## Missions

| # | Mission | Setup | Pass when |
|---|---|---|---|
| 1 | **Three circles** | 3 beacons, exact distances, revealed one at a time. Before each reveal, the student says how many positions are possible: infinitely many, two, one | Within 1.0 km of the true position |
| 2 | **Time is distance** | 3 beacons, travel times in µs to 2 decimals. Student converts them | Within 1.0 km of the true position |
| 3 | **Imperfect signals** | 4 beacons, distances with random error (σ = 1.5 km, limited to ±3 km) | Within 1.5 km of the **least-squares estimate** |
| 4 | *Stretch:* **The liar** | 5 beacons, small error (σ = 0.5 km, limited to ±1 km), one reads 12 km too far | Names the bad beacon, and is within 2.0 km of the least-squares estimate without it |

**Why Mission 3 isn't graded against the true position:** in 1,500 simulated cases, the best possible estimate was more than 1.5 km from the truth 37% of the time. Grading against truth would fail correct work. After a pass, show the student's estimate, the best estimate and the true position together. That gap is the lesson.

## Generating a mission

- Beacons: whole-km coordinates from 5 to 95, at least 25 km apart.
- Receiver: 20.0–80.0 km on each axis, at least 15 km from every beacon.
- Geometry: HDOP below 1.6 for every group of 3 beacons (Missions 1–3) or 4 beacons (Mission 4).
- Every such group must include three beacons that form a triangle at least 20 km high. **A low HDOP does not rule out beacons in a line.** Nearly aligned beacons give a second, mirror-image position that fits almost as well.
- Mission 4: accept only if leaving out the bad beacon gives the best fit by a factor of 3 or more in residual size. In 600 cases, 98.5% met this.
- Find the least-squares estimate from a grid search followed by a damped solver. A plain Gauss–Newton solver can fail or settle on the wrong point.

## Hints

| # | Hint 1: idea | Hint 2: relationship | Hint 3: direction |
|---|---|---|---|
| 1 | One distance puts you somewhere on a circle. | You must be on every circle at once. | Draw two circles, find both crossings, then test each against the third beacon. |
| 2 | A signal's travel time tells you how far it came. | d = c × t. Light covers about 0.2998 km in 1 µs. | Convert all three times first. Then this is Mission 1 again. |
| 3 | With real measurements, the circles don't meet at one point. | The best estimate makes the squared residuals add up to as little as possible. | Look for the small region between the circles. Avoid trusting any single crossing. |
| 4 | One beacon disagrees with the rest. | A good group of beacons gives small residuals together. | Leave out one beacon at a time. When do the others agree? |

## Class results

After Mission 3, the instructor can show everyone's error vectors. See `docs/portals.md`.

## Reference cases

| Case | Expected |
|---|---|
| 100 µs | 29.979 km |
| Beacons (10,10), (90,10), (50,90); receiver (50,40) | 50.000, 50.000, 50.000 km |
| Beacons (0,0), (100,0), (0,100); receiver (30,40) | 50.000, 80.623, 67.082 km |

With exact distances, the solver must return the true position within 1 m. Run 1,000 seeds per mission and confirm each is solvable.
