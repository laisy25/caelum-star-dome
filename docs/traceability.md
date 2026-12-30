# Traceability — claim → implementation → check → rubric

This table is for the reviewer. Paths are relative to the repository root.

## The client's five acceptance points

| Acceptance point | Where it is satisfied | Evidence |
|---|---|---|
| 1. One complete item with four parts | `brief/`, `inputs/`, `reference/`, `rubric/`, root `README.md` table | Tree; `README.md`; `rubric/acceptance.md` A1 |
| 2. Reference starts in a clean environment and corresponds to the request | Zero-build static site; 3-round brief; 89-check suite | `docs/evidence/clean-run.txt`, `verify.txt`, `results.json`; rubric A4, D1–D8 |
| 3. Rubric has binary visual/functional/quantitative conditions | 32 criteria: B 8, C 10, D 8 (+ 6 A gates) | `rubric/rubric.json`, `rubric/acceptance.md` |
| 4. Source and authorization covering training and modification | CC0 content + MIT code; `AUTHORIZATION.md`; no third-party runtime assets | `LICENSE`, `LICENSE-ASSETS.md`, `AUTHORIZATION.md`, `docs/provenance.md`, `THIRD_PARTY_NOTICES.md`; rubric A5 |
| 5. Specified scene/type, not a duplicate | Star-dome 3D scene; 6 constellations/43 stars; seed; original shaders/geometry/text | `docs/fingerprint.txt`, `docs/provenance.md`; rubric A6 |

## Round-by-round trace

| Brief requirement | Implementation | Acceptance check | Rubric |
|---|---|---|---|
| 14,000 field + 43 constellation stars = 14,043; star colour/size/twinkle | `reference/src/app.js` `generateStarBuffers`; `shaders.js` star program | smoke: starCount; data equality; reload determinism | B1, D1, D8 |
| Milky Way band, dust, warm bulge, horizon glow | `shaders.js` sky fragment (bandWide/bandNarrow/dust/core) | default still; source inspection | B2, B4 |
| Dome meridians + two latitude rings; mountains; seats; floor rings | `buildSceneGeometry`: 16 meridians, lats 60/80, two ridges, 20 seat blocks, 9 floor ring loops | screenshots; toggling 穹顶骨架 | B3, C5 |
| Brass projector with base, column, star ball, three rings, lens points | `buildSceneGeometry` lit + emissive meshes; lens point cloud | default/selected stills; source | B4 |
| Drag, wheel, pinch; grab semantics; click-vs-drag | pointer map, thresholds (6 px / 480 ms), yaw/pitch/FOV, pinch branch | smoke: drag yaw, wheel FOV; source for pinch | C1, C2 |
| Time 19:00–05:00, 15 July, 40°N, LST | `computeLst`, `updateBasis`, slider, meta text | smoke: 22:00/02:00 visibility; LST; repeated slider | C3, D7 |
| Six constellation figures, labels, chips, dossier, highlight | `src/data.js`; `updateConstellationLines`; `select`; CSS | smoke: chip + label + dossier + close + empty sky + aria | B7, C4 |
| Layer switches and auto-tour; reduced-motion default | `setConstellations`, `setFrame`, `setAutoTour`; media query | smoke: toggles, auto cameraAngle; reduced context | C5, C10 |
| Four presets with 22:00 fallback | `focusPreset` / `focusEq` | smoke: Summer Triangle; source for all four | C6 |
| Meteor shower (11 meteors, 4.5 s, auto under auto-tour) | `triggerMeteor`, `updateMeteorBuffer`, auto branch in render | smoke: button, points, pixel diff, end label | C7, D6 |
| Keyboard contract | `onKeyDown` switch; form-control guard | smoke: arrow, C, 1, Esc, ], F, A, +, M, R | C8 |
| Responsive; no horizontal overflow | `styles.css` breakpoints 1120/760/380 + short-viewport rule; bottom sheet | smoke: 1600, 1280, 390 boxes | B8, C9 |
| WebGL2 failure fallback | `setupGpu` try/catch → `showFallback`; context null | smoke: stubbed context; screenshot | C10 |
| QA API in healthy and failed runs | `window.__STAR_DOME__` API object; state fields | smoke: version, methods, fields, metrics, failed mode | D5 |
| No runtime network / zero deps | `index.html` local scripts; no fetch; no font/image URL | smoke: request origins; offline continuation; source grep | A4, D4 |
| 89-check suite + dev-only deps | `reference/tests/smoke.mjs`, `package.json` devDependencies | clean copy; `npm ci`; results | D8 |
| Source disclosure / licensing | brief metadata; README; provenance; authorization; licenses | file review | A2, A5, A6 |
| Originality / no duplication | authored data, seed, shaders, geometry, texts; fingerprint | `docs/fingerprint.txt`; source review | A6 |

## The three rounds

- **Round 1** (scene, sky, time, constellation layer, meteor, technical constraints) is implemented by the whole `reference/` page and the input pack.
- **Round 2** (composition, smaller projector, dossier, presets, mobile, accessibility, keyboard) is implemented in the CSS, UI markup, `select`, `focusPreset`, `onKeyDown`, the reduced-motion and 760 px branches and the responsive bottom sheet.
- **Round 3** (QA API, clean-run suite, evidence, authorization, source disclosure, originality fingerprint) is implemented in the QA object, `tests/smoke.mjs`, `docs/`, and the license/authorization files.

## Note on the reference's own status

The reference is the item's **authored ground truth**, not a third-party project. Its author is an AI agent; the commission is fictional. The rubric is written for a solver who receives `brief/` + `inputs/` and must produce their own implementation; the rubric's A gates also require a solver to disclose their own sources and rights.
