# Input pack — CAELUM / 星穹

Everything here was authored for this item. The six-constellation / 43-star set is a hand-compiled teaching approximation; it is not a scientific ephemeris and is not copied from a star-catalogue file. All imagery is a render of the reference implementation in `../reference/` (or an original SVG board), not stock photography.

| File | What it is | How to use it |
|---|---|---|
| `constellations.json` | 6 constellations, 43 named stars, 6 line figures, Chinese/English names, original short stories, brightest-star notes, magnitude, RA/Dec (decimal hours/degrees). | The runtime copy is `reference/src/data.js`; the acceptance suite asserts that the two are byte-for-byte equal. |
| `design-tokens.json` | Palette, type stacks, breakpoints, motion constants and the reference counts. | Starting point for a solver's CSS/JS; the reference uses the same numeric choices. |
| `interaction-spec.md` | Pointer/touch/keyboard semantics, time/LST rule, selection, presets, meteor behaviour, responsive rules, QA API and test commands. | The technical annex to the brief; the rubric refers to it. |
| `concept-board.svg` / `concept-board.png` | Original art-direction and UI-map board (1600×900). | Sets the visual language: ink night, frost stars, brass hardware, mint selection, restrained console. |
| `reference/reference-default-1600x900.png` | Default 22:00 view with auto-tour paused for the still. | Target composition: star vault, Milky Way core, off-centre projector, title/console/status. |
| `reference/reference-cygnus-1600x900.png` | Cygnus selected, dossier open. | Target selected state: brightened lines/stars, mint chip, dossier. |
| `reference/reference-meteor-1600x900.png` | Meteor shower in progress. | Target event state: warm trail, panel button state. |
| `reference/reference-mobile-390x844.png` | Mobile layout. | Target narrow-screen composition; console becomes a bottom sheet. |
| `reference/reference-webgl-fallback-1280x720.png` | Readable WebGL2 failure state. | Target graceful failure, not a blank canvas. |

## Reference view parameters

- 15 July, 40°N; 22:00 → LST 17:39; all six constellations above the horizon; 02:00 → 5/6 visible.
- Camera orbit radius 2.4, eye height 1.5; reference stills use `cameraAngleDeg=210`, `yawDeg=180`, `pitchDeg=20`, `fovDeg=68`, auto-tour off.
- 14,000 seeded field stars + 43 authored constellation stars; reference field seed `0x5eedc0de`.
- Auto-tour speed 0.011 rad/s; meteor showers use 11 meteors over ~4.5 s.

## Asset provenance

All entries in this folder are original authored material and are dedicated to the public domain under **CC0 1.0** (`../LICENSE-ASSETS.md`). The reference code is under **MIT** (`../LICENSE`). No third-party image, font, audio, data or model is included. The test-only npm packages are listed in `../THIRD_PARTY_NOTICES.md`.

The item is an original synthetic commission produced by an AI agent, not a real-client commission or a human designer/engineer's portfolio piece. See `../docs/provenance.md` for the full disclosure.
