# Third-party notices

The deployed artwork in `reference/` contains **no third-party runtime code, images, fonts, audio, data or network requests**. It is a single zero-dependency WebGL2 page. The third-party packages below are used only for the acceptance suite and its evidence; they are declared as `devDependencies` in `reference/package.json` and are not loaded by the page.

Exact resolved versions are pinned in `reference/package-lock.json`.

| Package | Version | Licence | Used for | Copyright / link |
|---|---:|---|---|---|
| playwright-core | 1.66.1 | Apache-2.0 | Browser automation for tests | Microsoft Corporation — <https://playwright.dev/> |
| pngjs | 7.0.0 | MIT | PNG decode/encode in tests | Copyright (c) 2015 Luke Page & Original Contributors; derived work Copyright (c) 2012 Kuba Niegowski — <https://github.com/pngjs/pngjs> |
| pixelmatch | 8.0.0 | ISC | Screenshot difference in tests | Copyright (c) 2025 Mapbox — <https://github.com/mapbox/pixelmatch> |

Full licence texts are included under `licenses/`:

- `licenses/playwright-core.LICENSE` (Apache-2.0)
- `licenses/pngjs.LICENSE` (MIT)
- `licenses/pixelmatch.LICENSE` (ISC)

These packages are test-only. The page does not import them, and a clean run of the artwork needs no `npm install`.

## Original work

- Reference code under `reference/src/`, `reference/scripts/`, `reference/tests/`: MIT (`LICENSE`).
- Authored content (brief, inputs, constellation data, concept board, stills, rubric, documentation): CC0 1.0 (`LICENSE-ASSETS.md`).
- No third-party visual assets, star-catalogue files, fonts, audio, models or datasets are included.
