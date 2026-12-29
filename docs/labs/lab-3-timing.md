# Lab 3: Precision Timing and GPS Errors

**Task:** find out why a navigation receiver is wrong, and fix it. Slot: 30 minutes. Core: Explore A, then Missions 1 and 2.

**Built 30 December.** Physics: `packages/sim/src/gnss/timing.ts`. Screen: `apps/web/src/labs/timing`.

## Model

A 2D vertical slice: distance along the ground, and height. Satellites sit in directions given by elevation angle, 15° to 165° (90° is overhead). Each measurement is a pseudorange.

There are three unknowns: ground position, height and receiver clock bias. Around the true position:

`range error = −cos(e)·x − sin(e)·y + b`

Solve by least squares. x and y are the position error and b is the clock bias, all in metres.

**State on screen:** a 2D linear model, with satellites treated as very far away. Real GPS is 3D and needs at least 4 satellites.

## Explore (ungraded)

Students have no free play, so each panel is a **warm-up**: A before Mission 1, B before Mission 2, C before Mission 3. They must answer one question from what they see before the mission opens. The instructor's Free play opens all three at any time.

Each panel has at most three controls.

| Panel | Controls | What to notice |
|---|---|---|
| **A. Whose clock is wrong?** | Receiver clock error, one satellite's clock error | The receiver error is absorbed and position barely moves. The satellite error moves it. |
| **B. Where are the satellites?** | Satellite positions, noise | The same noise does far more damage when satellites are bunched together. |
| **C. What's in the way?** | Atmospheric delay, reflected signal on one satellite | Atmospheric delay is longer for low satellites, so it doesn't fully cancel. |

In panel C, delay = zenith delay ÷ sin(elevation). A delay equal for every satellite would vanish into the clock bias.

## Missions

Students don't control the faults. They get the residual table, can switch satellites off, and can solve again.

| # | Mission | Setup | Pass when |
|---|---|---|---|
| 1 | **Find the bad clock** | 6 satellites, noise σ = 2 m (limited to ±4 m), one satellite off by 30–150 m in either direction (about 100–500 ns) | Names the faulty satellite, and gives its timing error in ns within 25% |
| 2 | **Choose four** | 8 satellites, but the receiver can use only 4 | PDOP within 15% of the best possible choice |
| 3 | *Stretch:* **Clock or reflection?** | 6 satellites with one fault, and a chart of its residual over time | Names the satellite and the cause |

- Show residuals, never the true position or position error, until the student passes.
- A failed Mission 1 or 3 generates a **new** fault. Otherwise students can try all six satellites in turn. The finished fault is explained, since it can't be submitted again.
- In Mission 2, don't show PDOP before submission.
- In Mission 3, a clock fault is a steady offset. A reflected signal makes the range too long by an amount that changes over time, and affects a low satellite. State this as a simplification.

**Estimating the error in Mission 1:** switch off the faulty satellite, solve again, and read that satellite's residual against the new solution. Divide by c.

**The trap in Mission 1:** in 2,000 simulated cases, the largest residual belonged to the faulty satellite only 67% of the time. One bad measurement pulls the solution and spreads its error to the others. Students must exclude satellites and compare.

## Generating a mission

- Whole-degree elevations, at least 12° apart.
- Faults: accept only if leaving out the faulty satellite gives the best fit by a factor of 3 or more in residual size. In 2,000 cases, 94% met this.
- Mission 1: also accept only if the method above gives the timing error within 15%, leaving room for rounding.
- Mission 2: typically 10% of possible choices pass.
- Mission 3: 24 moments, 30 s apart, σ = 2 m. A clock fault is a steady ±30–60 m on any satellite. A reflection adds 10–100% of 30–60 m, varying over 1–2 cycles, on a satellite at 35° or lower. Half of the clock faults also go to a low satellite, so a low satellite proves nothing. With the faulty satellite left out, its residual must spread less than 5 m for a clock and more than 10 m for a reflection.
- All three missions are solvable by the taught method for 1,000 seeds.

## Satellite count

With three unknowns: 3 satellites give a position but no check, 4 can reveal that something is wrong, and 5 or more can usually show which one, if the geometry is good. More satellites don't guarantee it.

## Hints

| # | Hint 1: idea | Hint 2: relationship | Hint 3: direction |
|---|---|---|---|
| 1 | One bad satellite can make good ones look bad. | If you remove the faulty one, the rest agree. | Switch off one satellite at a time and compare the *total* residual, not the largest. For the error: 1 ns is about 0.3 m. |
| 2 | Measurements from nearly the same direction repeat the same information. | Spread-out satellites give a lower PDOP. | Include low satellites on both sides, plus some high ones. |
| 3 | The two faults behave differently over time. | A reflected path is always longer than the direct one. | Is the offset steady, or does it change? Is the satellite low in the sky? |

## Reference cases

Timing: 1 ns = 0.2998 m, 100 ns = 29.98 m, 1 µs = 299.79 m, 1 ms = 299.79 km.

Satellites at 20°, 50°, 75°, 100°, 130°, 160°:

| Case | Expected |
|---|---|
| 1 ms error on the receiver clock | Position error 0, b = 299,792.458 m |
| 100 ns error on the 50° satellite only | x = −6.97 m, y = −4.82 m, b = 1.55 m. Position error 8.48 m from a 29.98 m range error |
| 5 m zenith atmospheric delay | x ≈ −0.01 m, y = 15.58 m, b = 19.58 m |

| Geometry | PDOP |
|---|---|
| 20°, 60°, 120°, 160° | 2.02 |
| 70°, 80°, 95°, 105° | 26.6 |
