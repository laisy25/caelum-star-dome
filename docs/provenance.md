# Provenance, originality and rights

## Identity

- Item: **CAELUM / 星穹** — a complete Visual Coding · 3D scene · star dome · medium item.
- Contents: a fictional multi-round commission, an authored input pack, a runnable WebGL2 reference, and a binary acceptance rubric.
- Repository scope: `brief/`, `inputs/`, `reference/`, `rubric/`, `docs/`, plus the root README and license/authorization files.

## Source disclosure (important)

This item is an **original synthetic commission**. The client "岑岭天文馆" (Cenling Planetarium) is fictional. The brief, constellation data, page copy, visual design, geometry, shaders, tests, rubric and documentation were produced for this item by an AI agent; no human designer, front-end engineer, astronomer, curator or museum employee was commissioned or credited.

It is therefore **not** a desensitised real-client commission and **not** a human practitioner's portfolio work. It does not claim either status. If a buyer requires one of those source routes, this item does not satisfy that requirement and should be judged accordingly; its disclosed route is original synthesis with AI production.

No real production data, personal data, account credentials, customer names, photographs, third-party art, stock fonts, audio or datasets are included. The coordinates and facts in `inputs/constellations.json` are hand-compiled teaching approximations from common astronomical knowledge; they are not a copy of a star-catalogue file and are not calibrated for navigation or research.

## What the AI did

- Wrote the commission-like brief and its three rounds (needs, curator feedback, technical acceptance).
- Designed the visual system, constellation set and six original short interpretive texts.
- Compiled the 43-star coordinate/magnitude set and the six line figures.
- Wrote the zero-runtime-dependency WebGL2 renderer from scratch: procedural Milky Way sky, 14,000 seeded field stars, six constellation figures, projector geometry, dome frame, terrain ridges, seats, meteors, UI, accessibility, responsive layout and QA surface.
- Wrote the 89-check Playwright acceptance suite and its evidence, the rubric and these records.
- The reference stills in `inputs/reference/` are renders of the reference implementation at the documented viewports, not third-party photographs or concept art.

## Asset inventory and origins

| Asset / group | Path | Origin | Licence |
|---|---|---|---|
| Brief, interaction spec, design tokens, README/docs/rubric | `brief/`, `inputs/*.md`, `inputs/design-tokens.json`, `rubric/`, `docs/`, `README.md` | Authored for this item by the AI agent | CC0 1.0 |
| Constellation data (6 constellations, 43 stars, 6 line figures, stories) | `inputs/constellations.json`, `reference/src/data.js` | Hand-compiled/authoring for this item; approximate teaching positions | CC0 1.0 |
| Reference stills and concept board | `inputs/reference/`, `inputs/concept-board.svg/png` | Procedural renders / SVG authored for this item | CC0 1.0 |
| Reference code (HTML, CSS, JS, tests, scripts) | `reference/` | Written for this item; no runtime third-party code | MIT |
| Test-only npm packages | `reference/package.json` (devDependencies) | playwright-core 1.66.1, pngjs 7.x, pixelmatch 8.x | Apache-2.0, MIT, ISC — see `THIRD_PARTY_NOTICES.md` |
| Fonts | none bundled | CSS uses operating-system font stacks only | not redistributed |

There are **no runtime third-party assets**. The page does not fetch remote fonts, images, scripts, styles, audio, analytics or APIs. The only non-local URL in `styles.css` is the XML namespace inside an inline SVG `data:` URI used for a static film-grain tile; it makes no request.

## Originality and duplication control

- Scene and type: a domed planetarium interior with a brass star projector; not a generic building walk-through, fluid-art vitrine, 3D chart or text effect.
- 14,000 field stars are generated in the browser from seed `0x5eedc0de`; the 43 named stars and six line figures are the authored set in `inputs/constellations.json`.
- The Milky Way band, projector, dome frame, horizon ridges, seat ring and UI are authored for this item. No third-party model, texture, sky map or code is copied.
- The page title, labels, dossier texts, round text and test names are original.
- `docs/fingerprint.txt` records SHA-256 digests of the brief, the constellation data and the reference entry points. It is a reproducibility aid, not a proof of non-similarity by itself; the scene, data and code are original and can be inspected.

## Rights

- **Code** in `reference/` (including tests and scripts): **MIT** (`LICENSE`).
- **Authored content** — brief, inputs, constellation data, original texts, reference stills, concept board, rubric, documentation: **CC0 1.0** (`LICENSE-ASSETS`).
- `AUTHORIZATION.md` states expressly that both categories may be used for AI model training, evaluation, modification/rewriting, redistribution and commercial use, subject only to the licence terms (CC0: none; MIT: retain the notice for code).
- Test-only dependencies are not part of the artwork and are not shipped in `reference/index.html`; their licences are recorded in `THIRD_PARTY_NOTICES.md`.
- The item is not legal advice; a buyer with specific compliance requirements should still review the files.

## Reproduce the records

```sh
cd reference
npm ci
node tests/smoke.mjs        # 89 checks, writes tests/out/results.json + screenshots
node scripts/export-data.mjs # re-export inputs/constellations.json from src/data.js
```

The acceptance suite starts its own local static server, uses Chrome/Edge, and records the exact viewports, timings and checks. See `docs/verification.md` for the recorded run and its limitations.
