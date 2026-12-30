# Verification record

## Environment of the recorded run

| Item | Value |
|---|---|
| OS | Windows 11 家庭版 中文版 10.0.26300 |
| Node.js | v24.14.0 |
| Browser | Chrome 159.0.8154.113 (headless, Playwright-core 1.66.1) |
| GPU | NVIDIA GeForce RTX 5060 Laptop GPU, ANGLE Direct3D11 (vs_5_0 ps_5_0) |
| Viewports | 1600×900 (reference), 1280×720, 390×844 (emulated mobile, deviceScaleFactor 1) |
| Page | static, zero runtime dependencies; `index.html` + CSS + four classic scripts |

The browser is launched with `--enable-gpu --ignore-gpu-blocklist --use-angle=d3d11` on Windows. The page is served by the repository's own dependency-free `scripts/serve.mjs` on a free local port. No external network is used by the page.

## How to reproduce

```sh
cd reference
npm ci
node tests/smoke.mjs        # 89 checks; writes tests/out/results.json and PNGs
node tests/file-url.mjs     # file:// sanity check
```

`npm ci` installs only the three devDependencies (playwright-core, pngjs, pixelmatch). The artwork does not need them; it runs from a static folder and needs no build.

## Recorded results

Full log: [`evidence/verify.txt`](evidence/verify.txt); machine-readable evidence: [`evidence/results.json`](evidence/results.json).

- **89/89 checks passed** in **22.5 s** (the clean-copy run: **89/89** in 23.2 s).
- **Ready:** 728 ms (time from navigation start to the first completed frame; threshold 5 s).
- **First-frame coverage:** 39.7% of pixels above luma 18 at 1600×900.
- **Frame rate:** 68 fps measured over a 0.5 s headless window at 1600×900 on the machine above. Other runs of the same page ranged 49–85 fps; this is a single-machine, single-window measurement, not a hardware-independent claim. The page does not guarantee 30 fps on every device.
- **Counts:** 14,043 stars (14,000 seeded field + 43 authored constellation stars), 6 constellations, 6/6 visible at 22:00, 5/6 at 02:00 (LST 21:40).
- **Time/LST:** 22:00 → LST 17:39 (17.65 h); 02:00 → LST 21:40.
- **Meteor shower:** 11 authored meteors; active particle count > 0; 0.148% of canvas pixels changed between before/after screenshots (threshold 0.01%); shower ends and the button label returns.
- **Network/console:** 6 same-origin requests, zero third-party requests, zero console errors, zero page errors, zero failed requests; setting the browser offline after load and then changing the hour/triggering a meteor still works.
- **Responsive:** no horizontal overflow at 1600×900, 1280×720 and 390×844; title and console boxes fit; mobile console is a 48vh bottom sheet.
- **WebGL2 failure:** with `getContext('webgl2')` stubbed to null, the readable Chinese fallback appears, `ready:false` and an error string are exposed through the QA surface, and no blank canvas is left.
- **Reduced motion:** `prefers-reduced-motion: reduce` is detected; auto-tour defaults off; twinkle is reduced.
- **file://:** `tests/file-url.mjs` opened `index.html` via `file://` and got ready, WebGL2, 14,043 stars and no console errors. Log: [`evidence/file-url.txt`](evidence/file-url.txt).
- **Clean copy:** the project was copied to a temporary directory (excluding `node_modules`/test output), `npm ci` installed 3 packages, and the suite passed 89/89. Log: [`evidence/clean-run.txt`](evidence/clean-run.txt).
- **Live deployment:** an anonymous headless Chrome visit to <https://laisy25.github.io/caelum-star-dome/reference/> returned 200, reached `ready`, WebGL2, 14,043 stars and 6 visible constellations, with no console errors and only the `https://laisy25.github.io` origin requested. Log: [`evidence/pages-live.txt`](evidence/pages-live.txt); screenshot: [`evidence/pages-live-1600x900.png`](evidence/pages-live-1600x900.png).

## What the suite covers

| Area | Representative checks |
|---|---|
| Package/data | `inputs/constellations.json` equals runtime `src/data.js`; 43 stars; no remote URLs in HTML/CSS; 6 chips, 6 labels |
| Boot | ready, WebGL2, zero errors, star count, `version 1.0.0`, API methods, state fields, metrics |
| Time | 22:00 → 6 visible; 02:00 → 5; LST label; return to 22 restores 6 |
| Camera | drag changes yaw; wheel changes FOV; setView yaw/pitch/FOV/cameraAngle; auto-tour changes cameraAngle; reset restores |
| Selection | chip click, sky-label click, dossier title/en/story/brightest/visibility, aria-pressed, close, empty-sky clear, Escape, 1 key |
| Layers | frame switch, constellation switch hides labels, auto-tour switch, reset |
| Presets | Summer Triangle changes view |
| Meteors | button trigger, particles, measurable pixels, finish/reset label, M key |
| Keyboard | ArrowLeft, C, 1, Escape, ], F, A, +, M, R |
| Layout | 1600×900, 1280×720, 390×844; panel/title boxes; no horizontal overflow |
| Accessibility | reduced-motion defaults; WebGL2 fallback; focus/ARIA covered in markup and tests |
| Test hygiene | same-origin resources, no failed requests, offline continuation, devDependencies only |

The suite is intentionally a browser acceptance suite, not a proof of every visual nuance. The rubric's B section is reviewed from the reference stills and source by a visual reviewer; the measurements above cover the quantitative side.

## Reference stills

`inputs/reference/` contains four 1600×900/390×844 stills and the WebGL2 fallback. They were captured by `tests/smoke.mjs` from the reference build with auto-tour paused for deterministic framing, at `cameraAngle=210°, yaw=180°, pitch=20°, fov=68°`, hour 22:00 (selected = Cygnus; meteor = shower in progress). The concept board was generated from an authored SVG by `scripts/make-concept-board.mjs` and rasterised in Chrome. No retouching, stock imagery or external textures were used.

## Limitations / not verified

- Chrome 159 on Windows 11 only. Firefox, Safari, Edge on other versions, and physical phones/tablets were not run. Mobile is an emulated 390×844 viewport; pinch-zoom code exists and was inspected, but a real two-finger gesture was not automated.
- Performance is measured headlessly at DPR 1 on a high-end laptop GPU. DPR 2, integrated graphics, very large displays and long museum kiosk sessions were not measured. The auto-quality branch (drop pixel ratio after sustained < 27 fps) was not triggered in the suite because the test DPR is 1; its code path is present and described in the spec.
- The sky is an artistic procedural reconstruction; star positions/magnitudes are rounded teaching data. It is not a calibrated planetarium or navigation/ephemeris product.
- The page uses modern JavaScript and WebGL2/GLSL ES 3.00; the fallback covers a missing WebGL2 context, not missing language features on very old browsers.
- No independent visual reviewer or second engineer has signed the rubric yet; the item's author ran the suite and wrote the records. The rubric expects a separate visual reviewer + engineer for acceptance.
- The public GitHub Pages deployment is a static convenience copy; the authoritative verification is the local run recorded here. Pages may take time to propagate after a commit.

## Rubric relation

The reference is designed to pass all 32 criteria in `rubric/acceptance.md` (6 gates A, 8 visual B, 10 functional C, 8 quantitative D). A1–A6 and D1–D5 are gates for a solver's deliverable; the reference target is 32/32. The test suite directly covers D1, D2, D5, D6, D7, D8 and most of C; B criteria and the deeper C items are checked by inspection of the delivered stills and source as described in the rubric's "how to check" columns.
