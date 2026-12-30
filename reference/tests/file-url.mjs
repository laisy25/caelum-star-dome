#!/usr/bin/env node
// Sanity check: the zero-build page also runs from file:// with no server.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const browser = await chromium.launch({ executablePath, headless: true, args: process.platform === 'win32' ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] : ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'load' });
await page.waitForFunction(() => window.__STAR_DOME__ && window.__STAR_DOME__.getState().ready, null, { timeout: 10000 });
const state = await page.evaluate(() => window.__STAR_DOME__.getState());
const ok = state.ready === true && state.webgl2 === true && state.starCount === 14043 && state.errors.length === 0 && errors.length === 0;
console.log(JSON.stringify({ ok, ready: state.ready, webgl2: state.webgl2, starCount: state.starCount, errors, stateErrors: state.errors }, null, 2));
await browser.close();
process.exit(ok ? 0 : 1);
