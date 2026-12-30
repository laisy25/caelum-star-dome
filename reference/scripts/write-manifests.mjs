#!/usr/bin/env node
// Write the asset manifest, the selected-content fingerprint and a package
// checksum list. Paths are POSIX-style relative to the project root.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ref = path.resolve(here, '..');
const project = path.resolve(ref, '..');

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function rel(file) {
  return path.relative(project, file).split(path.sep).join('/');
}
function size(file) {
  return fs.statSync(file).size;
}

const inputAssets = [
  ['inputs/README.md', 'documentation', 'authored for this item', 'Readme for the input pack'],
  ['inputs/constellations.json', 'data', 'authored/compiled for this item; approximate teaching positions', '6 constellations, 43 stars, 6 line figures, 6 original short stories'],
  ['inputs/design-tokens.json', 'design tokens', 'authored for this item', 'Palette, type, layout, motion and reference counts'],
  ['inputs/interaction-spec.md', 'specification', 'authored for this item', 'Pointer/time/selection/presets/meteor/QA/test contract'],
  ['inputs/concept-board.svg', 'design board', 'authored SVG for this item', '1600x900 art-direction and UI map'],
  ['inputs/concept-board.png', 'design board', 'rasterised from the authored SVG in Chrome', '1600x900'],
  ['inputs/reference/reference-default-1600x900.png', 'reference still', 'render of the reference at the default 22:00 view; auto-tour paused', '1600x900'],
  ['inputs/reference/reference-cygnus-1600x900.png', 'reference still', 'render of the reference with Cygnus selected and dossier open', '1600x900'],
  ['inputs/reference/reference-meteor-1600x900.png', 'reference still', 'render of the reference during a meteor shower', '1600x900'],
  ['inputs/reference/reference-mobile-390x844.png', 'reference still', 'render at 390x844', '390x844'],
  ['inputs/reference/reference-webgl-fallback-1280x720.png', 'reference still', 'render with WebGL2 stubbed out', '1280x720'],
];

const rows = ['path,kind,origin,ai_involved,license,notes,bytes,sha256'];
for (const [p, kind, origin, notes] of inputAssets) {
  const file = path.join(project, p);
  rows.push([p, kind, origin, 'yes', 'CC0 1.0', notes, size(file), sha256(file)].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
}
fs.writeFileSync(path.join(project, 'inputs', 'asset-manifest.csv'), rows.join('\n') + '\n');

const fingerprintFiles = [
  'brief/original-request.md',
  'inputs/constellations.json',
  'inputs/design-tokens.json',
  'inputs/interaction-spec.md',
  'inputs/concept-board.svg',
  'inputs/concept-board.png',
  'inputs/reference/reference-default-1600x900.png',
  'reference/index.html',
  'reference/styles.css',
  'reference/src/data.js',
  'reference/src/shaders.js',
  'reference/src/app.js',
  'reference/tests/smoke.mjs',
  'rubric/rubric.json',
  'docs/provenance.md',
];
const fp = [
  'CAELUM / 星穹 — selected-content fingerprint (SHA-256)',
  '',
  'These digests make the shipped item reproducible and make accidental',
  'cross-item mixing visible. They are not a proof of semantic uniqueness.',
  '',
];
for (const p of fingerprintFiles) {
  fp.push(`${sha256(path.join(project, p))}  ${p}`);
}
fp.push('');
fp.push('Reference stills and concept board are captured/authored for this item; see inputs/asset-manifest.csv for per-asset provenance.');
fs.writeFileSync(path.join(project, 'docs', 'fingerprint.txt'), fp.join('\n') + '\n');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const r = rel(full);
    if (entry.isDirectory()) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      if (r === 'reference/tests/out' || r === 'reference/node_modules') continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}
const all = walk(project)
  .filter((file) => rel(file) !== 'docs/checksums.sha256')
  .sort((a, b) => rel(a).localeCompare(rel(b)));
const lines = all.map((file) => `${sha256(file)}  ${rel(file)}`);
fs.writeFileSync(path.join(project, 'docs', 'checksums.sha256'), lines.join('\n') + '\n');
console.log(`asset-manifest: ${inputAssets.length} rows`);
console.log(`fingerprint: ${fingerprintFiles.length} files`);
console.log(`checksums: ${lines.length} files`);
