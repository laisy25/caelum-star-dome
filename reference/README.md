# CAELUM / 星穹 — reference

A zero-runtime-dependency WebGL2 star-dome interior: 14,043 procedural stars, a layered Milky Way, six authored constellations, a brass star projector, a dome frame, terrain ridges, seats, a restrained museum console, meteor showers and a QA API.

![Default reference view](../inputs/reference/reference-default-1600x900.png)

## Run it

No build, no install, no network. Either open `index.html` directly in a current desktop browser, or serve the folder:

```sh
# from reference/
node scripts/serve.mjs 4173
# http://127.0.0.1:4173/

# or
python -m http.server 4173
# http://127.0.0.1:4173/
```

The page uses classic scripts rather than ES modules, so `file://` also works in Chrome/Edge. A WebGL2-capable browser with hardware acceleration is required for the intended frame rate.

## What it does

- **Sky**: a procedural equatorial-to-horizon transform (15 July, 40°N); 14,000 seeded field stars with colour-temperature, size and twinkle variation; 43 authored constellation stars; a four-octave fBm Milky Way with a warm bulge and a dark dust lane; altitude fade; star-dome meridian arcs and latitude rings.
- **Foreground**: a brass projector (plinth, column, emissive star ball, three rings, lens points), a layered horizon ridge, a ring of dark seats with brass top rails, floor rings and a restrained warm halo. All geometry is authored in `src/app.js`; the sky and star shaders are in `src/shaders.js`.
- **Interaction**: grab-style drag look-around with smoothing; wheel/pinch FOV 48°–88°; 19:00–05:00 time slider driving LST; six chips and six sky-label buttons; selected line/star/label boost; per-constellation dossier; three layer switches; four focus presets; an 11-meteor shower with auto-trigger under auto-tour; keyboard shortcuts; responsive bottom-sheet console; reduced-motion handling; a readable WebGL2 failure state.
- **QA**: `window.__STAR_DOME__` is present without debug flags. See [`../inputs/interaction-spec.md`](../inputs/interaction-spec.md) for the full contract. `window.__STAR_DOME_ERRORS__` mirrors the error list.

## Controls

| Input | Action |
|---|---|
| Drag | Look around (the sky follows the pointer) |
| Wheel / pinch | Field of view, 48°–88° |
| Time slider | 19:00 → 05:00; arrow keys work when it has focus |
| Chips or sky labels | Select a constellation and open the dossier |
| Empty click / Esc / × | Clear selection |
| 星座连线 / 穹顶骨架 / 自动巡游 | Layer switches: lines+labels, dome frame, slow camera orbit |
| 银河之心 / 夏季大三角 / 北斗 / 地平线 | Ease the view to a target; if it is below the horizon, first reset to 22:00 |
| 触发流星雨 / `M` | 11 meteors over ~4.5 s |
| `C` / `F` / `A` / `R` | Constellation layer / dome frame / auto-tour / reset |
| `1`–`6` | Select constellations in order |
| `[` / `]` | Time −/+ 0.5 h |
| `+` / `-` | FOV in/out |
| Arrows | Yaw/pitch |

Native form-control keys are preserved: when the range input is focused, its arrow keys change the time.

## Test it

Tests need Node 22.12+ and Chrome or Edge; they are the only reason for `npm install`. The artwork itself has no npm dependency.

```sh
cd reference
npm ci
node tests/smoke.mjs
```

The suite starts its own static server on a free port, launches the browser headless, and writes `tests/out/results.json` plus screenshots there. Set `CHROME_PATH` if the browser is not in a standard location. It covers 89 checks: data equality, boot, star counts, visibility, time/LST, drag/wheel, selection/dossier, layers, presets, meteors, keyboard, 1600×900/1280×720/390×844 layout, reduced motion, WebGL2 failure and offline continuation.

Final recorded run (Windows 11, Node 24.14.0, Chrome 159.0.8154.113, NVIDIA RTX 5060 Laptop / ANGLE D3D11):

- **89/89 checks passed**, 22.5 s total.
- Ready in **728 ms**; 39.7% of pixels above luma 18 in the reference frame.
- **68 fps** measured at 1600×900 (headless, observed over 0.5 s); earlier runs ranged 49–85 fps. This is a measurement on the stated machine, not a hardware-independent guarantee.
- Meteor shower: 28+ particles per active meteor, **0.148%** of canvas pixels changed; the shower ends and the button resets.
- Zero console errors, zero page errors, zero failed requests; no third-party request.
- The suite was also run with the page served from `file://` (ready, WebGL2, 14,043 stars) for a sanity check.

See `../docs/verification.md` for the full method, limitations and the relation to the rubric.

## Files

```
index.html          page shell and semantic UI
styles.css          visual system, responsive bottom sheet, focus states
src/math.js         small vector/matrix/PRNG helpers
src/data.js         authored six-constellation data (runtime copy)
src/shaders.js      GLSL ES 3.00 sky, star, line, lit, ground, halo, point, emissive shaders
src/app.js          geometry, star generation, groups, UI, input, render loop, QA API
scripts/serve.mjs   dependency-free static server
scripts/export-data.mjs  inputs/constellations.json <- src/data.js
scripts/make-concept-board.mjs  original SVG board and PNG
tests/smoke.mjs     89-check Playwright acceptance suite
package.json        dev-only test dependencies
```

## Known boundaries

- The star coordinates and magnitudes are rounded teaching data; not a research ephemeris. The Milky Way is an artistic procedural reconstruction, not a photographic sky survey.
- Performance was measured on the stated Windows laptop GPU; mid-range integrated graphics and physical mobile handsets were not tested. The auto-quality path only lowers the pixel ratio; measure the exhibition hardware.
- The reference is an original synthetic commission produced by an AI agent; it is not a real-client commission or a human designer's portfolio piece. The commissioning institution is fictional.
- Browser verification was Chrome 159 on Windows 11; Firefox/Safari were not run. The shaders use WebGL2/GLSL ES 3.00 and modern JS; the fallback covers missing WebGL2, not missing ES2020 language features.

## Licences

- Code (including tests and scripts): **MIT** — [`../LICENSE`](../LICENSE).
- Authored content (brief, inputs, data, stills, rubric, docs): **CC0 1.0** — [`../LICENSE-ASSETS.md`](../LICENSE-ASSETS.md).
- Test-only packages: see [`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) and [`../licenses/`](../licenses/).
- Full authorization statement: [`../AUTHORIZATION.md`](../AUTHORIZATION.md).
