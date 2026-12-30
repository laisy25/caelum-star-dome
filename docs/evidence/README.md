# Evidence index

| File | What it is |
|---|---|
| `verify.txt` | Full stdout of the final `node tests/smoke.mjs` run (89 checks, 22.5 s). |
| `results.json` | Machine-readable results: environment, checks, metrics, logs, screenshot names. |
| `desktop-1600x900.png` | Default reference view (auto-tour paused for a deterministic still). |
| `selected-1600x900.png` | Cygnus selected; dossier open; brighter lines/stars/label. |
| `meteor-1600x900.png` | Meteor shower in progress (warm trail, active button). |
| `mobile-390x844.png` | 390×844 mobile layout. |
| `webgl-fallback.png` | WebGL2-stubbed failure state. |
| `clean-run.txt` | The project copied to a fresh temp folder, `npm ci`, then the suite (89/89, 23.2 s). |
| `file-url.txt` | `tests/file-url.mjs` via `file://` (ready, WebGL2, 14,043 stars, no errors). |
| `pages-live.txt` | Anonymous headless check of the GitHub Pages deployment (status 200, ready, 14,043 stars, only the Pages origin). |
| `pages-live-1600x900.png` | Screenshot of the live GitHub Pages reference. |

Recorded environment: Windows 11, Node 24.14.0, Chrome 159.0.8154.113, NVIDIA RTX 5060 Laptop GPU (ANGLE/D3D11), 1600×900 headless. See `../verification.md` for method and limitations.

The PNGs are the source stills copied into `inputs/reference/` as target material for the task. They are original renders of this reference, not stock imagery.
