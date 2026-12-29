# Instructor Demonstrations

Admin only online. All work offline. Each opens full screen in Projection view.

**Shared controls:** play, pause, reset, speed, labels on/off.
**Visual mode:** animation and key labels. **Engineering mode:** adds equations, graphs, vectors, values and assumptions. Switching modes keeps the current state.

**Built:** all except D11, at `/demos`. Space plays or pauses, R resets, M changes mode, F fills the screen.

The shared frame is `apps/web/src/demos/DemoFrame.tsx`. It is designed at 1280 × 720 and enlarges itself on bigger screens, so text is equally readable on any projector. Add new demos to the list in `demo-library.tsx`. Demos that aren't centred on Earth draw on `Stage.tsx`. For each demo's full control list, search `docs/master-spec.json` for its ID.

| ID | Demo | Engine | Tier | One thing to show |
|---|---|---|---|---|
| D01 | Newton's Cannon | Orbit | P0 | Faster sideways: fall, orbit, escape |
| D02 | Kepler 1 | Orbit | P0 | Earth is at a focus, not the centre |
| D03 | Kepler 2 | Orbit | P0 | Equal areas in equal times |
| D04 | Kepler 3 | Orbit | P0 | T² is proportional to a³ |
| D05 | Satellite Subsystems | None | P1 as 2D, P2 as 3D | What each part does |
| D06 | Orbit Comparison | Orbit | P0 | LEO, MEO and GEO trade-offs; inclination |
| D07 | Signal Propagation | Signal | P1 | Light is fast but not instant |
| D08 | Uplink and Downlink | Signal | P1 | Up, change frequency, down |
| D09 | Message Relay | Signal | P1 | Delay for a typed message |
| D10 | RF Link Budget | Signal | P1 | Will the signal be heard? |
| D11 | Satellite Handover | Signal | P2 | Switching between moving satellites |
| D12 | GPS Trilateration | GNSS | P0 | 1, 2, 3 circles, then 3D and clock bias |
| D13 | Satellite Geometry | GNSS | P1 | Spread-out satellites are better |
| D14 | Multipath | GNSS | P1 | A reflected path is longer |
| D15 | Relativity and GPS | None | P1 | Clocks drift about 38 µs a day |

D02–D04 can be one screen with three views, as can D07–D09. They still count as separate demos.

## Science to get right

- **D04:** compare bodies orbiting the same central mass only.
- **D02:** *a* is the semi-major axis. Don't call it the average radius.
- **D06:** inclination changes ground coverage, not period. GEO altitude is about 35,786 km above the equator (6378 km radius).
- **D07:** changing frequency changes wavelength, never speed in vacuum.
- **D09:** show propagation delay only, and say real systems add processing delay. Ground to GEO to ground is about 240 ms at minimum.
- **D10:** path loss in dB = 32.45 + 20 log₁₀(distance in km) + 20 log₁₀(frequency in MHz). Received dBm = transmit dBm + gains in dBi − losses in dB. Check: 1000 km at 1000 MHz gives 152.45 dB.
- **D12:** 3D with clock bias has four unknowns, so it needs at least four satellites.
- **D14:** if only the reflected signal is received, the range is too long. When direct and reflected signals mix, the error can go either way.
- **D13:** three dimensions with four unknowns. The city street hides satellites whose elevation is below that of buildings twice as tall as half the street's width.
- **D14 model:** one vertical wall, extra path = 2 × distance × cos(elevation). The mixed case uses the small-delay formula for a simple receiver, so walls stop at 35 m.
- **D05:** power numbers are round examples: 1800 W in, 1000 W used, 1500 Wh battery, 35 of 95 minutes in shadow.
- **D15:** satellite clocks gain about 45 µs a day from weaker gravity and lose about 7 µs from speed, a net gain of about 38 µs. The demo works this out and shows 45.7, −7.2 and 38.5, leaving out Earth's spin. That equals about 11 km a day of **range** error, not position error, since much of a shared offset goes into the clock estimate. Say that GPS clocks are adjusted for this before launch, with smaller corrections applied in the receiver.
