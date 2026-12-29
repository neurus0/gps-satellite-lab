# Lab 1: Orbital Mechanics

**Task:** put a satellite into the orbit the mission asks for. Slot: 35 minutes. Core missions: 1–3.

## Model

Two-body Newtonian gravity in a 2D orbital plane. The satellite starts already above the atmosphere; there is no rocket launch.

| Constant | Value |
|---|---|
| Earth's μ | 398600.4418 km³/s² |
| Earth radius (sphere) | 6371 km |
| Lowest safe perigee | 200 km |

This engine works in km and km/s. Compute orbital elements and position in closed form (Kepler's equation; universal variables or the hyperbolic form for escape), so animation speed can't change the result.

**State on screen:** no drag, no Earth rotation, spherical Earth. The 200 km limit stands in for the atmosphere.

## Inputs

| Input | Range | Step |
|---|---|---|
| Altitude | 200–3000 km | 10 km |
| Speed | 5.00–12.00 km/s | 0.01 km/s |
| Angle above horizontal | −20° to +20° | 0.1° |

Provide typed entry as well as sliders. Start missions at 1500 km, 6.50 km/s and 0°. That falls back to Earth, and 1500 km is not the answer to Missions 1–3.

There is no retrograde input: in this model it only mirrors the picture. There is no inclination input: it belongs in demo D06.

## Hidden until launch (missions only)

Predicted path, perigee, apogee, eccentricity, period and classification. Otherwise students can drag sliders until the ellipse fits. Show Earth, the target band, the velocity arrow, the gravity arrow, and a calculator with μ and Earth's radius.

Also avoid quieter leaks: a mission's tick appears only after the flight ends, and the calculator's example must not be one of the hint formulas.

After launch, animate the flight and then show every value. Free play shows everything live, and only the instructor has it.

## Outcomes

Check in this order:
1. **Escape:** specific energy is zero or more, and the path doesn't hit Earth first.
2. **Collision:** the path meets Earth's surface.
3. **Unsafe:** perigee is below 200 km.
4. **Safe orbit:** near-circular if eccentricity is 0.01 or less, otherwise elliptical.

Then report whether the mission target was met.

## Missions

| # | Mission | Generated values | Pass when |
|---|---|---|---|
| 1 | **Stay up.** Altitude is fixed. Don't fall back. | Altitude 300–600 km | Perigee ≥ 200 km, apogee ≤ 2000 km |
| 2 | **Circularise** at a target altitude | Target 500–1200 km | Eccentricity ≤ 0.01, mean altitude within 50 km of target |
| 3 | **Reach high.** Set the given perigee and apogee | Perigee 300–500 km, apogee 2000–8000 km | Perigee within 50 km, apogee within 150 km |
| 4 | *Stretch:* **Keep time.** Near-circular orbit with a given period | Period 100–130 min | Period within 1 min, eccentricity ≤ 0.02 |
| 5 | *Stretch:* **Save fuel.** Same period as Mission 4, with a speed limit | Limit = 0.95 × circular speed for that period | Period within 1 min, speed ≤ limit |

Every mission also requires perigee ≥ 200 km. Round generated altitudes to 10 km, Mission 3 apogees to 100 km, and periods to 1 min.

Mission 5 works because the satellite moves slowest at apogee: insert higher than the matching circular orbit.

**Checked by the unit tests:** 1,000 seeds of each mission are solvable at these slider steps, and none pass on the starting settings. Uniform random guessing passes under 2% of Mission 1 attempts and under 0.2% of the others.

## Hints

| # | Hint 1: idea | Hint 2: relationship | Hint 3: direction |
|---|---|---|---|
| 1 | An orbit is falling while moving sideways fast enough to keep missing Earth. | Circular speed is v = √(μ/r), and r is measured from Earth's centre. | Keep the angle at 0° and work out v for your altitude. Did you add 6371 km? |
| 2 | In a circular orbit, height and speed never change. | v = √(μ/r). Any angle other than 0° makes the orbit an ellipse. | Set altitude to the target first, then compute v to two decimals. |
| 3 | Going faster than circular speed raises the far side of the orbit. | v² = μ(2/r − 1/a), and 2a = perigee radius + apogee radius. | Insert at the perigee altitude, at 0°. Find a first, then v. |
| 4 | Higher orbits take longer. | T² = 4π²a³/μ, with T in seconds. | Solve for a, subtract 6371 km, then use the circular speed. |
| 5 | Period depends only on a, not on the orbit's shape. | At a fixed a, speed falls as r increases. | Insert above the circular altitude, so you start at apogee. |

## Reference cases

| Case | Expected |
|---|---|
| Circular speed at 400 km | 7.673 km/s |
| Circular period at 400 km | 92.41 min |
| Escape speed at 400 km | 10.851 km/s |
| 400 km perigee, 5000 km apogee | 8.590 km/s at perigee, e = 0.2536, period 143.30 min |
| Period of 86,164.09 s | a = 42,164.17 km |

The unit tests also check that energy and angular momentum stay constant, and that motion matches a separate Runge–Kutta integration of Newton's law to within 10 m.

## Calculator

Accepts typed expressions with μ, R, π and Ans. As on Casio fx calculators, products written together bind tighter than ÷, so `1/2π` means 1/(2π). Angles are in degrees.
