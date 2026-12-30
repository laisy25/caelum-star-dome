#!/usr/bin/env node
// One-way export of the authored constellation data (src/data.js) to the
// paper input (inputs/constellations.json). The runtime never fetches the JSON.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const project = path.resolve(root, '..');
const source = fs.readFileSync(path.join(root, 'src', 'data.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { filename: 'src/data.js' });
const data = sandbox.window.CAELUM_DATA;
const target = path.join(project, 'inputs', 'constellations.json');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, JSON.stringify(data, null, 2) + '\n');
console.log(`wrote ${target} (${data.constellations.length} constellations, ${data.constellations.reduce((n, c) => n + c.stars.length, 0)} stars)`);
