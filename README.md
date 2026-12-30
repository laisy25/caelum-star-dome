# CAELUM / 星穹 — 星空穹顶 · Visual Coding 3D scene item

A complete **Visual Coding · 3D scene · star dome · medium** item in one repository: a fictional three-round commission, an authored input pack, a zero-dependency WebGL2 reference, and a 32-criterion binary acceptance rubric. All of it is original synthetic work — please read the source disclosure below.

**Demo:** <https://laisy25.github.io/caelum-star-dome/> — the root `index.html` is only a redirect to [`reference/`](reference/).
**Reference source:** [`reference/`](reference/)
**One-line premise:** a planetarium dome you can look around in the browser: 14,043 procedural stars, a Milky Way with dust and a warm bulge, six authored constellations, a brass star projector, and a night that advances 19:00 → 05:00 while the dome answers.

![Concept board](inputs/concept-board.png)

## The four parts

| Part | Path | Contents |
|---|---|---|
| 1. Original request | [`brief/original-request.md`](brief/original-request.md) | Three commission rounds (first brief, curator review, technical acceptance), final scope/exclusions, explicit fictional/AI source disclosure |
| 2. Inputs | [`inputs/`](inputs/README.md) | 6-constellation / 43-star JSON, design tokens, interaction & QA spec, concept board (SVG + PNG), three 1600×900 target stills, mobile still, WebGL2 fallback still |
| 3. Reference deliverable | [`reference/`](reference/README.md) | Zero-runtime-dependency WebGL2 page, source, no-build run instructions, 89-check Playwright suite, measured evidence |
| 4. Acceptance rubric | [`rubric/acceptance.md`](rubric/acceptance.md) | 32 binary criteria (A gates 6, visual 8, functional 10, quantitative 8); machine-readable [`rubric/rubric.json`](rubric/rubric.json) |

Supporting: [`docs/provenance.md`](docs/provenance.md), [`docs/verification.md`](docs/verification.md), [`docs/traceability.md`](docs/traceability.md), [`docs/fingerprint.txt`](docs/fingerprint.txt), [`docs/evidence/`](docs/evidence/), [`AUTHORIZATION.md`](AUTHORIZATION.md), [`LICENSE`](LICENSE), [`LICENSE-ASSETS.md`](LICENSE-ASSETS.md), [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

**For use as a task:** give the solver `brief/` + `inputs/`; keep `reference/` + `rubric/` for evaluation. The reference repo is public as an item, not as a hidden answer key.

## What the reference does

- **A real 3D interior, not a video.** A procedural sky (four-octave fBm band, dust lanes, galactic bulge, horizon glow), 14,000 seeded field stars (colour temperature, size, twinkle, altitude fade), 43 authored stars, a brass projector with plinth, column, glowing star ball, three rings and lens points, layered mountains, a ring of dark seats, floor rings, 16 dome meridians and two latitude rings.
- **Time actually moves the sky.** 15 July at 40°N; local time 19:00–05:00; LST 17:39 at 22:00; all six constellations above the horizon then, five at 02:00.
- **Careful interaction.** Grab-style drag (threshold 6 px), smoothing, click-vs-drag separation, wheel/pinch FOV 48°–88°, six selectable constellations via chips and sky labels, per-constellation dossier, layer switches, four focus presets, 11-meteor showers, keyboard, ARIA and focus states.
- **A museum-kiosk layout.** Title top-left, 304 px console right, status bottom-left; the console becomes a bottom sheet at 390×844. `prefers-reduced-motion` turns auto-tour off by default and lowers twinkle. A readable Chinese fallback replaces a blank canvas when WebGL2 is unavailable.
- **A QA surface.** `window.__STAR_DOME__` is always present: `getState`, `getMetrics`, `setHour`, `setView`, `select`, `clearSelection`, `triggerMeteor`, `setAutoTour`, `setConstellations`, `setFrame`, `setQuality`, `reset`, `focusPreset`. Contract in [`inputs/interaction-spec.md`](inputs/interaction-spec.md).

## Run it

The artwork needs no build, no npm install and no network.

```sh
cd reference
# A) open index.html directly in Chrome/Edge, or
node scripts/serve.mjs 4173        # http://127.0.0.1:4173/
# or
python -m http.server 4173
```

The acceptance suite is the only reason to install anything:

```sh
cd reference
npm ci                             # dev-only: playwright-core, pngjs, pixelmatch
node tests/smoke.mjs               # 89 checks; starts its own server; writes tests/out/
```

Set `CHROME_PATH` if Chrome/Edge is not in a standard location. See [`reference/README.md`](reference/README.md) for controls and file map.

## Verification at a glance

Final run on Windows 11, Node 24.14.0, Chrome 159.0.8154.113, NVIDIA RTX 5060 Laptop GPU (ANGLE D3D11), headless, 1600×900:

- **89/89 checks passed** in 22.5 s; 0 console errors, 0 page errors, 0 failed requests; every request same-origin.
- Ready in **728 ms**; **39.7%** of the default frame above luma 18; **68 fps** measured at 1600×900 on this run (earlier runs of the same page ranged 49–85 fps — a single headless sample is not a hardware guarantee).
- 14,043 stars, six constellations, 6/6 visible at 22:00, 5/6 at 02:00.
- Clean-copy run and the full method: [`docs/verification.md`](docs/verification.md). Evidence: [`docs/evidence/`](docs/evidence/).

## Source and rights (read this)

This is an **original synthetic commission**, not a real-client commission and not a human designer/engineer's portfolio piece. The commissioning institution "岑岭天文馆" is fictional. The brief, data, copy, design, geometry, shaders, tests, rubric and documentation were produced for this item by an AI agent. No real production data, personal data, credentials, stock imagery, web fonts, audio or third-party datasets are included. Star positions are hand-compiled teaching approximations, not a research ephemeris. If a buyer requires a desensitised real commission or human-authored provenance, this item does not satisfy that requirement — the difference is disclosed rather than papered over.

- **Authored content** (brief, inputs, data, images, docs, rubric): **CC0 1.0** — [`LICENSE-ASSETS.md`](LICENSE-ASSETS.md).
- **Code** (reference HTML/CSS/JS, tests, scripts): **MIT** — [`LICENSE`](LICENSE).
- Both permit AI model training, evaluation, modification/rewriting and redistribution; see [`AUTHORIZATION.md`](AUTHORIZATION.md).
- Test-only packages (Playwright — Apache-2.0, pngjs — MIT, pixelmatch — ISC) are listed in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md); the artwork itself ships no third-party code and makes no remote request.

## Known boundaries

- Chrome 159 on Windows 11 only; Firefox/Safari and physical mobile handsets were not run. Mobile uses an emulated 390×844 viewport.
- The FPS figure is a headless GPU measurement, not a guarantee for exhibition hardware; re-measure on the target kiosk. The auto-quality path lowers pixel ratio only.
- The sky is an artistic procedural reconstruction, not a calibrated planetarium projection; star data is rounded teaching data.
- The reference is intentionally a fixed, focused scene: no backend, audio, VR, video export, live sky service or real client branding.
