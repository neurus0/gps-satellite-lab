# Design: Retro Orbital Atlas

A preserved 1960s–70s aerospace manual, rebuilt as a working scientific instrument. Warm paper, precise lines, dark instrument panels. Not a sci-fi HUD, and not a SaaS dashboard.

The user's full guide is `docs/design-source.json`. This file turns it into exact rules. Where they differ, this file wins, and the reason is given.

## Colour tokens

**From the user's guide**

| Token | Value | Use |
|---|---|---|
| `paper` | `#F4F1E8` | Page background |
| `paper-2` | `#E8E3D5` | Panels |
| `ink` | `#292C29` | Text, control outlines |
| `ink-2` | `#686B64` | Secondary text on `paper` only |
| `orange` | `#C65D32` | Slider tracks, active markers, plot lines, large text |
| `burgundy` | `#8C3746` | Emphasis on light backgrounds only |
| `olive` | `#668052` | Success icons and fills |
| `amber` | `#C49A46` | Warning icons and fills; warning text on graphite |
| `rust` | `#B5493D` | Error icons and fills |
| `rule` | `#C8C4B8` | Dividers and panel borders |
| `graphite` | `#252824` | Instrument panels |
| `instrument-text` | `#E8E3D5` | Text on graphite |

**Added so small text is readable**

Several guide colours fall below the 4.5:1 standard for normal text. These are the same hues, darker or lighter.

| Token | Value | Use |
|---|---|---|
| `orange-button` | `#AC4E28` | Primary button fill. Ivory text on it is 4.8:1; on `orange` it is only 3.7:1 |
| `orange-text` | `#9F4B28` | Small accent text on light backgrounds |
| `olive-text` | `#556A44` | Small success text on light backgrounds |
| `amber-text` | `#7A5F27` | Small warning text on light backgrounds |
| `rust-text` | `#A84439` | Small error text on light backgrounds |
| `ink-2-panel` | `#62645E` | Secondary text on `paper-2` |
| `orange-light` | `#DA8B6B` | Text and lines on graphite |
| `olive-light` | `#89A674` | Text and lines on graphite |
| `rust-light` | `#D58B83` | Error text on graphite |
| `instrument-2` | `#A9A899` | Secondary text on graphite |
| `graphite-line` | `#50554D` | Grid lines and dividers on graphite |
| `orange-pressed` | `#8F3F1F` | Primary button hover |

- `rule` is too faint to mark a control (1.5:1). Outline inputs, sliders and buttons in `ink`.
- `rust` and `orange` look alike, and red-green colour-blind users can barely separate `olive` from `rust`. Every status therefore needs an **icon and a word**. Never use rust as a button colour.
- Orange marks the main action or the active thing. Aim for one primary button per screen.

## Type

| Role | Font | Size |
|---|---|---|
| Page title | Space Grotesk 500 | 32–40 px |
| Section title | Space Grotesk 500 | 20–24 px |
| Body | IBM Plex Sans 400 | 16 px, line height 1.55, up to 70 characters wide |
| Label | IBM Plex Mono 500 | 12–13 px |
| Readout | IBM Plex Mono 500 | 24–32 px, unit smaller beside it |
| Equation | IBM Plex Mono or MathML | 16 px or more |

- Weights 400 and 500 only.
- Tighten headings slightly (−0.02 em) for the condensed feel the guide asks for. Space Grotesk isn't a condensed font, so never stretch it.
- Uppercase only for instrument labels, statuses and section identifiers. Never let it change a symbol: T²/a³ must not become T²/A³.
- Use tabular figures so numbers don't jump.
- Projection view: body at least 22 px, labels 18 px, readouts 40 px.
- Store the fonts in the project as subset WOFF2 files. Include Greek letters, √, −, ×, ≤, ≥, ° and superscripts.

## Layout

- 12-column grid, 8 px spacing unit, 24 px gutters.
- Lab screen at 1280 px and wider: visualization 8 columns, controls and readouts 4 columns. Mission brief in a thin strip above, hints below the controls.
- The simulation, inputs, Launch or Submit button, hints and calculator must all fit without scrolling at 1280 × 720 and at 1366 × 625, which is what a common 1366 × 768 laptop leaves for the page. Use the `short:` variant for tighter spacing.
- Intentional asymmetry: left-aligned headings and unequal columns. No centred hero sections or rows of identical cards.
- Corners 2 px for controls, 4 px for panels. No shadows.

## Texture

- Paper grain: one small static tile at 3% opacity or less, on the page background only. Never behind graphs or on graphite.
- Grids, scale ticks and registration marks appear only where they measure or align something.

## Components

| Component | Rule |
|---|---|
| Primary button | `orange-button` fill, `paper` text, 2 px corners. Hover darkens. Press moves it down 1 px |
| Secondary button | `paper` fill, `ink` outline and text. Hover inverts |
| Disabled | Muted neutrals, and say *why* nearby ("Opens after Lab 1") |
| Slider | Marked track with ticks, `orange` active part, square thumb. Always paired with a typed number field and unit. Arrow keys move one step |
| Input | `ink` outline, visible label above, unit inside at the right |
| Panel | Flat, thin border, short label at top left. Graphite only for simulations and readouts |
| Focus | 2 px outline with a 2 px gap: `ink` on light, `paper` on graphite |
| Icons | Line icons, 1.5 px stroke, 20 px. Only where they help |
| Announcement | Compact strip: `MISSION CONTROL · 11:15` then the message in normal case |
| Progress | Thin ruled bar with a real percentage. No decorative loaders |

### Statuses

| Guide state | Where used | Icon |
|---|---|---|
| Ready | Lab open, not started | Open circle |
| Active | Lab in progress | Filled circle |
| Standby | Provisional, waiting to sync; simulation paused | Two bars |
| Locked | Lab not opened, or closed | Padlock |
| Success | Lab completed, result confirmed | Tick |
| Warning | Offline; unsafe orbit | Triangle |
| Failure | Mission failed; result rejected | Cross |

### Mission result

- **Pass:** an olive stamp, `MISSION COMPLETE`, appears once in about 200 ms at a slight angle. Below it, one sentence on *why* it worked. If the server hasn't confirmed, show "Provisional" beside it.
- **Fail:** what happened, the measured value and the required value. For example: "Unsafe orbit. Perigee 142 km. Needs at least 200 km." No shaking or flashing.

## Visualizations

| Meaning | On graphite | On paper | Line |
|---|---|---|---|
| Actual path or measurement | `instrument-text` | `ink` | Solid |
| Student's input or estimate | `orange-light` | `orange` | Solid |
| Predicted | `orange-light` | `orange` | Dashed |
| Target or true value | `olive-light` | `olive` | Dashed band or ring |
| Warning region, faulty data | `amber` | `burgundy` | Hatched or dotted |

- Keep these meanings the same in every lab and demo. Label lines directly instead of using a legend where possible.
- At most four coloured series in one view.
- Graphite for simulations, paper for explanatory diagrams and graphs.
- Earth: drawn from real coastlines (Natural Earth, public domain), like an atlas plate. It is sharp at any size and needs no image download. A NASA photograph can replace it if the user prefers.
- Ring labels sit in a column to the right of the plot, joined by level lines, so they never overlap.
- If sizes aren't to scale, print "Not to scale" on the figure.

## Motion

- 150–250 ms for interface changes, only to show a change of state.
- **Readouts update instantly.** The guide asks for smooth number transitions, but counting through values would display numbers the physics never produced. Values that change during a simulation move because the simulation is running.
- With reduced motion on: no stamp animation, and simulations start paused with a step control.

## Don't use

Blue or purple themes, glass effects, gradients, glows, parallax, pills, large rounded cards, fake HUD decoration, invented serial numbers, decorative badges, or loading theatre.

## Check every screen

1. Can you tell the main action in 3 seconds?
2. Is the simulation the largest thing?
3. Does every number have a unit and every control a label?
4. Does it still make sense in greyscale?
5. Is it readable from the back of the room in Projection view?
6. Would removing any element lose information? If not, remove it.
