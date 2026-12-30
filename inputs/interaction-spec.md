# CAELUM / 星穹 — interaction & QA specification

This annex is part of the input pack. It defines the observable contract used by the rubric and the acceptance suite. The reference implementation is in `reference/`; the contract does not dictate a particular rendering architecture.

## 1. Scene and coordinate model

- Display: full-viewport WebGL2 canvas; 16:9 reference at 1600×900; mobile reference at 390×844.
- Place: inside a planetarium dome, eye height 1.5; a brass projector stands at the origin (0, 1.76, 0 is the centre of its star ball); the camera orbit radius is 2.4.
- Default reference view: `cameraAngleDeg = 210`, `yawDeg = 180` (facing south), `pitchDeg = 20`, `fovDeg = 68`. Auto-tour is on unless `prefers-reduced-motion: reduce`.
- The sky is a programmatic sphere; north is world −Z, east is +X. Stars are 14,000 field points plus the 43 named stars in `constellations.json` = **14,043 points**. The field is generated from a fixed seed; the exact reference seed is `0x5eedc0de`.
- Date/latitude: 15 July, 40°N. Local time range 19:00–05:00, default 22:00. At 22:00 the reference sidereal time is **17:39 (17.65 h)**; all six constellations are above the horizon. At 02:00 at least one falls below the horizon.
- Stars within roughly ±0.1 rad of the galactic plane are over-sampled for the Milky Way; the shader adds a broad band, a narrower bright core, fractal cloud structure, a dark dust lane and a warm galactic bulge. The dataset and positions are schematic teaching data, not a research ephemeris.
- The dome frame is 16 meridian arcs and two latitude rings plus a layered horizon silhouette (two ridges), a ring of dark seats with brass top rails, and fine floor rings. The projector has a plinth, column, emissive star ball, three brass rings, and small lens/aisle points.
- The lantern colour system: ink `#03060d`, deep navy `#060b16`, frost `#eef4ff`, brass `#d3a56c`, mint `#8fe8d5`, ember `#ffb066` (meteor). No external fonts: display serif, system sans, and monospace fallbacks.

## 2. Controls and layout

Desktop (≥ 761 px):

- Title block at top-left: eyebrow (`DOME THEATRE · 40°N`), `CAELUM`, `星穹`, tagline.
- Right console (about 304 px wide): local time readout and 19:00–05:00 slider; three switches `星座连线`, `穹顶骨架`, `自动巡游`; four focus buttons `银河之心`, `夏季大三角`, `北斗`, `地平线`; `触发流星雨`; six constellation chips; the dossier. The panel may scroll if the viewport is short.
- Status line bottom-left: `14,043 STARS / VISIBLE n/6 / FOV xx°`; a small interaction hint centred at the bottom.
- Sky labels are real `<button>` elements placed at the label star; they are hidden below the horizon and when the constellation layer is off.

Mobile (≤ 760 px):

- The console becomes a bottom sheet inset 10 px, max height 48vh (52vh under 380 px wide), vertically scrollable. The title stays at the top. The status line and hint are hidden.
- No horizontal scrolling at 390×844; the title, panel and chips remain inside the viewport.

### Pointer and touch

- Drag: grab semantics. A horizontal drag of Δx CSS px changes yaw by −Δx·0.0034 rad; a vertical drag changes pitch by +Δy·0.0030 rad. Pitch is clamped to [−0.32, 1.22] rad (−18.3° … 69.9°). Motion is smoothed (critically damped, ~9/s).
- A pointer sequence that moves less than 6 px and lasts less than 480 ms is a click: pick the nearest constellation star within 3.4° of the view ray; if none, clear the selection. A drag must not select.
- Wheel: `fovTarget += deltaY·0.00062` rad, clamped to 48°–88°. Trackpad/pinch gestures use the same range. Two-finger pinch scales the current target FOV by the distance ratio. `preventDefault` is applied to the canvas wheel event.
- Touch-action is `none`; pointer capture is used while dragging.

### Keyboard

With focus outside an `input`, `select` or `textarea`:

- `←/→` yaw ∓ 0.075 rad; `↑/↓` pitch ± 0.055 rad.
- `+`/`=` zoom in by 2.5°; `-`/`_` zoom out by 2.5°.
- `[`/`]` time −/+ 0.5 h.
- `C` constellation layer, `F` dome frame, `A` auto-tour, `M` meteor, `R` reset, `Esc` clear selection, `1`–`6` select chips in order.

Form controls keep their native keyboard behaviour. All buttons, switches, sliders, chips, labels and close buttons have visible `:focus-visible` outlines and accessible names; switches expose checked state, chips expose `aria-pressed`, the time slider exposes `aria-valuetext`.

### Time

- Slider min 19 max 29 (values ≥ 24 mean the next morning), step 0.05 h. Readout is wrapped to 24 h. `LST = 17.65 + (hour − 22)·1.0027379` hours (wrapped), shown as `LST HH:MM`.
- At 22:00 all six constellations are visible; at 02:00 fewer than six. The selected dossier updates its `地平线以上 · 可见` / `地平线以下 · 当前不可见` line whenever the hour changes.

### Selection and constellation layer

- Six chips and six sky labels select the same ids: `cygnus`, `lyra`, `aquila`, `sagittarius`, `scorpius`, `ursaMajor`.
- Selecting sets `selected`, highlights the chip and label, draws that constellation's lines and stars brighter, opens the dossier with `zh`, `en`, story, brightest star and live visibility. Closing the dossier, `Esc`, `clearSelection()`, or clicking empty sky sets `selected` to `null`.
- Turning the layer off hides all constellation lines and all labels (labels receive `.is-hidden` when off) but does not change star counts or brightness.

### Auto-tour and presets

- Auto-tour moves the camera orbit (`cameraAngle`) at 0.011 rad/s while enabled. It does not rotate the sky or change the view yaw.
- Focus presets set the view direction with animation and a 64° FOV: `milky` toward the galactic centre, `triangle` toward the mean of Vega/Deneb/Altair in `equatorial` space, `dipper` toward the mean of the seven Big Dipper stars, `horizon` due south and 3° above the horizon (74° FOV). If the target is below 0.08 altitude at the current hour, the preset first sets the hour to 22:00. A preset never clamps to a pitch that loses the target; the resulting view is clamped to the normal pitch limits.

### Meteor shower

- Manual trigger: 11 authored meteors, warm or cool white, each a fading trail of 28 additive points; they start within ±0.66 rad horizontally and ±0.40 rad vertically of the current view, with a short diagonal tangent. The shower lasts 4.5 s; the button shows `流星雨 · 进行中` and returns to `触发流星雨` when done. The number of active particle vertices is exposed as `meteorPoints`.
- Auto-trigger: when auto-tour is on, the page is visible and reduced motion is not requested, a shower is triggered every 26–38 s. Manual triggering resets that timer.
- Meteors are depth-tested against the foreground projector; a meteor that would pass behind it is occluded.

### Quality and fallbacks

- `quality` starts as `auto`; `setQuality('high'|'low'|'auto')` controls the pixel-ratio multiplier. Auto mode starts at `min(devicePixelRatio, 2)` and, if measured FPS stays below 27 for three 0.5 s windows, drops the pixel ratio to 1 and reports `quality: 'low'`. It never changes composition or interaction.
- If WebGL2 is unavailable, or shader compilation/linking fails, the page shows a readable Chinese fallback (`需要支持 WebGL2 的现代浏览器…`), sets `error` and `ready:false`, and keeps the QA object available. It must not show a blank canvas.
- `prefers-reduced-motion: reduce` disables auto-tour by default, lowers the star twinkle amplitude, and the layout respects the user's setting; manual interaction remains available.
- No analytics, no cookies, no localStorage, no backend. All runtime requests are same-origin files.

## 3. QA surface

Available at `window.__STAR_DOME__` in both healthy and failed runs. `version` is `'1.0.0'`. Errors are also mirrored in `window.__STAR_DOME_ERRORS__` (array).

Required methods:

| Method | Behaviour |
|---|---|
| `getState()` | returns the current observable state (see below) |
| `getMetrics()` | WebGL version, renderer/vendor, max texture size, counts, errors |
| `setHour(h)` | clamp 19…29, update LST, sky, labels, dossier and `#hour` |
| `setView({yawDeg,pitchDeg,fovDeg,cameraAngleDeg})` | set any subset; degrees; snap view targets; clamp as above |
| `select(id)` / `clearSelection()` | select one of the six ids, or clear |
| `triggerMeteor()` | start a 4.5 s shower, return `true` |
| `setAutoTour(bool)` | turn the camera orbit on/off |
| `setConstellations(bool)` | show/hide lines + labels |
| `setFrame(bool)` | show/hide dome frame |
| `setQuality('auto'|'high'|'low')` | change pixel-ratio policy |
| `reset()` | hour 22, reference view (yaw 180, pitch 20, fov 68, camera angle 210), layers on, selection cleared, auto-tour on unless reduced motion |
| `focusPreset(name)` | `milky` / `triangle` / `dipper` / `horizon` |

`getState()` includes at least:

```
ready, webgl2, error,
hour, timeLabel, lstHours, lstLabel,
yawDeg, pitchDeg, fovDeg, cameraAngleDeg,
autoTour, showConstellations, showFrame, selected,
visible (array of ids), visibleCount,
starCount, constellationCount,
meteorActive, meteorPoints,
frames, fps, quality, dpr, width, height, aspect,
reducedMotion, renderer, vendor, readyMs, errors
```

Tests may rely on these fields; a solution may add more. The reference reports `starCount = 14043` and `constellationCount = 6`.

## 4. Acceptance test commands

From `reference/`:

```sh
npm ci                       # dev-only test tooling
node tests/smoke.mjs         # starts its own static server and Chrome
```

The suite must pass from a clean checkout. The site itself has no runtime dependencies and can be opened as a static folder; `node scripts/serve.mjs 4173` or `python -m http.server 4173` from `reference/` are equivalent host options. Set `CHROME_PATH` if Chrome/Edge is not in a standard location.

## 5. Known boundaries of the reference

- Star positions and magnitudes are rounded teaching data; the scene is not a calibrated planetarium projection.
- The reference was measured on Windows 11, Chrome 159, an NVIDIA RTX 5060 Laptop GPU; mobile was emulated at 390×844, not tested on a physical handset.
- The sky uses a procedural fragment shader and point sprites; it is not a video or a baked bitmap. The Milky Way is an artistic reconstruction, not a photographic sky survey.
- The copyright/authorization statement is intentionally explicit: the item is an original synthetic commission made by an AI agent, not a real-client commission or a human designer's portfolio piece.
