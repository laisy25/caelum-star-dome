#!/usr/bin/env node
// CAELUM acceptance smoke test. Zero build step; only Chrome/Edge + Node are needed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(here, 'out');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const checks = [];
const metrics = {};
const screenshots = {};
let browser = null;
let server = null;
let baseUrl = '';
const started = Date.now();

function check(condition, message, extra) {
  if (!condition) {
    const err = new Error('CHECK FAILED: ' + message + (extra ? ' — ' + extra : ''));
    err.check = message;
    throw err;
  }
  checks.push(message);
  console.log('  ok  ' + message);
}
function info(message) {
  console.log('  --  ' + message);
}
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
  });
}
async function waitForServer(url) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (r.ok) return;
    } catch (err) { /* retry */ }
    await wait(100);
  }
  throw new Error('static server did not start at ' + url);
}
function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('No Chrome/Edge found. Set CHROME_PATH.');
}
function launchArgs() {
  const args = ['--enable-gpu', '--ignore-gpu-blocklist'];
  if (process.platform === 'win32') args.push('--use-angle=d3d11');
  return args;
}
async function openPage(viewport, options = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: options.deviceScaleFactor || 1,
    isMobile: !!options.isMobile,
    hasTouch: !!options.hasTouch,
    reducedMotion: options.reducedMotion || 'no-preference',
  });
  if (options.initScript) await context.addInitScript(options.initScript);
  const page = await context.newPage();
  const logs = { consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], requests: [] };
  page.on('console', (msg) => {
    if (msg.type() === 'error') logs.consoleErrors.push(msg.text());
    else if (msg.type() === 'warning') logs.consoleWarnings.push(msg.text());
  });
  page.on('pageerror', (err) => logs.pageErrors.push(err.message));
  page.on('requestfailed', (req) => logs.failedRequests.push(req.url() + ' ' + (req.failure()?.errorText || '')));
  page.on('request', (req) => logs.requests.push(req.url()));
  await page.goto(baseUrl, { waitUntil: 'load' });
  if (options.waitReady !== false) {
    await page.waitForFunction(() => window.__STAR_DOME__ && window.__STAR_DOME__.getState().ready, null, { timeout: 15000 });
  }
  if (options.setup) await options.setup(page);
  return { context, page, logs };
}
function decode(buffer) {
  return PNG.sync.read(buffer);
}
function changedPixels(aBuffer, bBuffer) {
  const a = decode(aBuffer), b = decode(bBuffer);
  if (a.width !== b.width || a.height !== b.height) throw new Error('screenshot size changed');
  const count = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1, includeAA: false });
  return { count, ratio: count / (a.width * a.height), width: a.width, height: a.height };
}
function brightFraction(image, threshold) {
  let bright = 0;
  for (let i = 0; i < image.data.length; i += 4) {
    const luma = image.data[i] * 0.2126 + image.data[i + 1] * 0.7152 + image.data[i + 2] * 0.0722;
    if (luma > threshold) bright += 1;
  }
  return bright / (image.width * image.height);
}

async function main() {
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}/`;
  server = spawn(process.execPath, ['scripts/serve.mjs', String(port)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', (chunk) => process.stderr.write(chunk));
  await waitForServer(baseUrl);
  info('static server ready at ' + baseUrl);

  browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: launchArgs() });

  /* paper inputs must match the runtime data and stay local */
  const dataSource = fs.readFileSync(path.join(root, 'src', 'data.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(dataSource, sandbox, { filename: 'src/data.js' });
  const authored = sandbox.window.CAELUM_DATA;
  const inputJson = JSON.parse(fs.readFileSync(path.join(root, '..', 'inputs', 'constellations.json'), 'utf8'));
  check(JSON.stringify(authored) === JSON.stringify(inputJson), 'inputs/constellations.json matches runtime data byte-for-byte');
  check(authored.constellations.reduce((n, c) => n + c.stars.length, 0) === 43, 'paper constellation data contains 43 authored stars');
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const styleWithoutData = styleCss.replace(/url\((['"]?)data:[^)]*\)/g, 'url(data:...)');
  check(!/https?:\/\//.test(indexHtml), 'index.html contains no remote URL');
  check(!/https?:\/\//.test(styleWithoutData), 'styles.css contains no remote URL outside inline data URIs');

  /* ---------------- desktop acceptance ---------------- */
  const desktop = await openPage({ width: 1600, height: 900 }, {
    setup: async (page) => {
      await page.evaluate(() => {
        const a = window.__STAR_DOME__;
        a.setAutoTour(false);
        a.setQuality('high');
        a.setView({ yawDeg: 180, pitchDeg: 20, fovDeg: 68, cameraAngleDeg: 210 });
        a.setHour(22);
        a.clearSelection();
      });
      await wait(900);
    },
  });
  const { page, logs } = desktop;
  let state = await page.evaluate(() => window.__STAR_DOME__.getState());
  metrics.desktop = state;
  check(state.ready === true, 'reference boots to ready state');
  check(state.webgl2 === true, 'WebGL2 context is active');
  check(state.error === null, 'no init error');
  check(state.starCount === 14043, 'star count is 14,043 (14,000 field + 43 constellation stars)', 'got ' + state.starCount);
  check(state.constellationCount === 6, 'six authored constellations are present');
  check(state.visibleCount === 6, 'all six constellations are above the horizon at the 22:00 reference time');
  check(Math.abs(state.yawDeg - 180) < 0.2 && Math.abs(state.pitchDeg - 20) < 0.2, 'setView reproduces the requested yaw/pitch');
  check(Math.abs(state.cameraAngleDeg - 210) < 0.2, 'setView reproduces the requested camera angle');
  check(Math.abs(state.fovDeg - 68) < 0.2, 'setView reproduces the requested field of view');
  check(state.readyMs < 5000, 'ready in under 5 s', state.readyMs + ' ms');
  check(state.fps >= 30, 'measured render rate is at least 30 fps on this reference machine', state.fps + ' fps');
  check(state.errors.length === 0, 'shader/runtime error list is empty');

  const dom = await page.evaluate(() => ({
    title: document.title,
    h1: document.querySelector('.title-block h1')?.textContent,
    chips: document.querySelectorAll('.chip').length,
    labels: document.querySelectorAll('.sky-label').length,
    visibleLabels: document.querySelectorAll('.sky-label:not(.is-hidden)').length,
    fallbackHidden: document.querySelector('#fallback')?.hidden,
    dossierHidden: document.querySelector('#dossier')?.hidden,
    hour: document.querySelector('#hour')?.value,
    time: document.querySelector('#time-readout')?.textContent,
    status: document.querySelector('#status-stars')?.textContent,
    switches: document.querySelectorAll('.switch').length,
    sliders: document.querySelectorAll('input[type=range]').length,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  check(dom.title.includes('CAELUM'), 'page title identifies CAELUM');
  check(dom.h1?.trim() === 'CAELUM', 'title block renders CAELUM');
  check(dom.chips === 6, 'six constellation chips are rendered');
  check(dom.labels === 6, 'six sky labels are rendered');
  check(dom.visibleLabels >= 2, 'at least two sky labels are visible in the reference view', 'got ' + dom.visibleLabels);
  check(dom.fallbackHidden === true, 'WebGL fallback is hidden in the healthy run');
  check(dom.dossierHidden === true, 'dossier starts closed');
  check(dom.hour === '22' && dom.time === '22:00', 'time control starts at 22:00');
  check(/14,043/.test(dom.status || ''), 'status line reports 14,043 stars');
  check(dom.switches === 3, 'three layer switches are rendered');
  check(dom.sliders === 1, 'one time slider is rendered');
  check(dom.scrollWidth === dom.innerWidth, 'no horizontal overflow at 1600×900');

  const apiShape = await page.evaluate(() => {
    const a = window.__STAR_DOME__;
    const methods = ['getState', 'getMetrics', 'setHour', 'setView', 'select', 'clearSelection', 'triggerMeteor', 'setAutoTour', 'setConstellations', 'setFrame', 'setQuality', 'reset', 'focusPreset'];
    const state = a.getState();
    const required = ['ready', 'webgl2', 'hour', 'timeLabel', 'lstHours', 'lstLabel', 'yawDeg', 'pitchDeg', 'fovDeg', 'cameraAngleDeg', 'autoTour', 'showConstellations', 'showFrame', 'selected', 'visible', 'visibleCount', 'starCount', 'constellationCount', 'meteorActive', 'meteorPoints', 'frames', 'fps', 'quality', 'dpr', 'width', 'height', 'aspect', 'reducedMotion', 'renderer', 'readyMs', 'errors'];
    return {
      version: a.version,
      methods: methods.map((name) => [name, typeof a[name] === 'function']),
      missing: required.filter((key) => !(key in state)),
      metrics: typeof a.getMetrics() === 'object' && !!a.getMetrics().counts,
    };
  });
  check(apiShape.version === '1.0.0', 'QA API reports version 1.0.0');
  check(apiShape.methods.every(([, ok]) => ok), 'QA API exposes all documented methods');
  check(apiShape.missing.length === 0, 'getState exposes all documented fields', apiShape.missing.join(', '));
  check(apiShape.metrics === true, 'getMetrics exposes renderer/count metrics');

  await page.screenshot({ path: path.join(outDir, 'desktop-1600x900.png') });
  screenshots.desktop = 'desktop-1600x900.png';
  const desktopPng = await page.screenshot();
  const desktopImage = decode(desktopPng);
  const bright = brightFraction(desktopImage, 18);
  metrics.brightFraction = Number(bright.toFixed(4));
  check(bright > 0.12, 'reference frame has a rich star field, not a blank canvas', bright.toFixed(3) + ' bright pixels');

  /* time and visibility */
  await page.evaluate(() => {
    const el = document.querySelector('#hour');
    el.value = '26';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait(450);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  const at2 = await page.evaluate(() => ({ time: document.querySelector('#time-readout').textContent, label: document.querySelector('#time-meta').textContent }));
  check(state.timeLabel === '02:00' && at2.time === '02:00', 'time slider reaches 02:00');
  check(state.visibleCount < 6, 'constellation visibility changes with sidereal time', 'visible ' + state.visibleCount);
  check(/LST/.test(at2.label), 'time meta exposes a live sidereal clock');

  await page.evaluate(() => {
    const el = document.querySelector('#hour');
    el.value = '22';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait(250);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.visibleCount === 6, 'returning to 22:00 restores all six visible constellations');

  /* drag, wheel, selection */
  const yawBefore = state.yawDeg;
  await page.mouse.move(760, 360);
  await page.mouse.down();
  await page.mouse.move(920, 360, { steps: 8 });
  await page.mouse.up();
  await wait(350);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(Math.abs(state.yawDeg - yawBefore) > 8, 'horizontal drag turns the view', 'Δyaw ' + (state.yawDeg - yawBefore).toFixed(1) + '°');

  await page.mouse.move(760, 380);
  await page.mouse.wheel(0, -220);
  await wait(350);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.fovDeg < 67.5, 'wheel zooms the field of view in', 'fov ' + state.fovDeg + '°');

  await page.evaluate(() => {
    const a = window.__STAR_DOME__;
    a.setAutoTour(false);
    a.setView({ yawDeg: 180, pitchDeg: 20, fovDeg: 68, cameraAngleDeg: 210 });
  });
  await wait(500);
  await page.locator('.chip[data-id="cygnus"]').click();
  await wait(250);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  const dossier = await page.evaluate(() => ({
    hidden: document.querySelector('#dossier').hidden,
    zh: document.querySelector('#dossier-zh').textContent,
    en: document.querySelector('#dossier-en').textContent,
    story: document.querySelector('#dossier-story').textContent,
    brightest: document.querySelector('#dossier-brightest').textContent,
    pressed: document.querySelector('.chip[data-id="cygnus"]')?.getAttribute('aria-pressed'),
    visible: document.querySelector('#dossier-visibility').textContent,
  }));
  check(state.selected === 'cygnus', 'clicking a chip selects Cygnus');
  check(dossier.hidden === false && dossier.zh === '天鹅座' && dossier.en === 'Cygnus', 'dossier shows the selected constellation');
  check(dossier.story.includes('天津四') && dossier.brightest.includes('Deneb'), 'dossier carries authored story and brightest-star fact');
  check(dossier.pressed === 'true', 'selected chip exposes aria-pressed=true');
  check(/地平线以上/.test(dossier.visible), 'dossier reports current visibility');
  await page.screenshot({ path: path.join(outDir, 'selected-1600x900.png') });
  screenshots.selected = 'selected-1600x900.png';

  await page.locator('#dossier-close').click();
  await wait(150);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.selected === null, 'dossier close clears the selection');

  await page.locator('.sky-label[data-id="sagittarius"]').click();
  await wait(120);
  const labelSel = await page.evaluate(() => window.__STAR_DOME__.getState().selected);
  check(labelSel === 'sagittarius', 'clicking a sky label selects its constellation');
  await page.mouse.click(820, 760);
  await wait(150);
  const cleared = await page.evaluate(() => window.__STAR_DOME__.getState().selected);
  check(cleared === null, 'clicking empty sky clears the selection');

  /* layer switches */
  await page.locator('label.switch:has(#toggle-frame)').click();
  await wait(150);
  let layer = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(layer.showFrame === false, 'dome-frame toggle hides the structural layer');
  await page.locator('label.switch:has(#toggle-frame)').click();
  await page.locator('label.switch:has(#toggle-constellations)').click();
  await wait(200);
  layer = await page.evaluate(() => ({
    visibleLabels: document.querySelectorAll('.sky-label:not(.is-hidden)').length,
    state: window.__STAR_DOME__.getState(),
  }));
  check(layer.state.showConstellations === false && layer.visibleLabels === 0, 'constellation toggle hides lines and labels');
  await page.locator('label.switch:has(#toggle-constellations)').click();

  /* preset */
  await page.locator('.preset[data-preset="triangle"]').click();
  await wait(900);
  const presetState = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(Math.abs(presetState.yawDeg - 180) > 2 || Math.abs(presetState.pitchDeg - 20) > 2, 'preset changes the view toward the Summer Triangle');

  /* meteor shower */
  await page.evaluate(() => {
    const a = window.__STAR_DOME__;
    a.setAutoTour(false);
    a.setView({ yawDeg: 180, pitchDeg: 20, fovDeg: 68, cameraAngleDeg: 210 });
    a.clearSelection();
  });
  await wait(500);
  const beforeCanvas = await page.locator('#scene').screenshot();
  await page.locator('#meteor').click();
  await wait(650);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  const afterCanvas = await page.locator('#scene').screenshot();
  const diff = changedPixels(beforeCanvas, afterCanvas);
  check(state.meteorActive === true, 'meteor button starts the shower');
  check(state.meteorPoints > 0, 'meteor particles are generated', state.meteorPoints + ' points');
  check(diff.ratio > 0.0001, 'meteor shower measurably changes the rendered sky', (diff.ratio * 100).toFixed(3) + '% pixels');
  await page.screenshot({ path: path.join(outDir, 'meteor-1600x900.png') });
  screenshots.meteor = 'meteor-1600x900.png';
  metrics.meteorDiffRatio = Number(diff.ratio.toFixed(5));
  await wait(4600);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.meteorActive === false, 'meteor shower finishes and resets');
  const meteorLabel = await page.locator('#meteor-label').textContent();
  check(meteorLabel.includes('触发'), 'meteor button returns to its idle label');

  /* keyboard */
  await page.evaluate(() => {
    if (document.activeElement) document.activeElement.blur();
    const a = window.__STAR_DOME__;
    a.setView({ yawDeg: 180, pitchDeg: 20, fovDeg: 68, cameraAngleDeg: 210 });
    a.setHour(22);
    a.clearSelection();
    a.setConstellations(true);
  });
  await wait(250);
  const yawBeforeKey = (await page.evaluate(() => window.__STAR_DOME__.getState())).yawDeg;
  await page.keyboard.press('ArrowLeft');
  await wait(350);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(Math.abs(state.yawDeg - yawBeforeKey) > 2, 'arrow key turns the view');
  await page.keyboard.press('c');
  await wait(150);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.showConstellations === false, 'c key toggles constellation layer');
  await page.keyboard.press('c');
  await page.keyboard.press('1');
  await wait(150);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.selected === 'cygnus', '1 key selects the first constellation');
  await page.keyboard.press('Escape');
  await wait(100);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.selected === null, 'Escape clears selection');
  await page.keyboard.press(']');
  await wait(150);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.hour === 22.5, '] key advances time by 30 minutes');
  await page.keyboard.press('[');
  await page.keyboard.press('f');
  await wait(120);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.showFrame === false, 'f key toggles the dome frame');
  await page.keyboard.press('f');
  const autoBefore = (await page.evaluate(() => window.__STAR_DOME__.getState())).autoTour;
  await page.keyboard.press('a');
  await wait(120);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.autoTour === !autoBefore, 'a key toggles auto-tour');
  await page.keyboard.press('a');
  await page.keyboard.press('+');
  await wait(200);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.fovDeg < 67.5, '+ key zooms in');
  await page.keyboard.press('-');
  await page.keyboard.press('m');
  await wait(200);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.meteorActive === true, 'm key triggers the meteor shower');
  await page.keyboard.press('r');
  await wait(350);
  state = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(state.hour === 22 && state.showFrame === true && state.showConstellations === true, 'r key restores the reference view');
  check(state.autoTour === true, 'reset restores the default auto-tour');
  const camBefore = state.cameraAngleDeg;
  await wait(650);
  const autoState = await page.evaluate(() => window.__STAR_DOME__.getState());
  const camDelta = Math.abs(((autoState.cameraAngleDeg - camBefore + 540) % 360) - 180);
  check(camDelta > 0.15, 'auto-tour slowly orbits the camera while enabled', camDelta.toFixed(2) + '°');
  await page.evaluate(() => window.__STAR_DOME__.setAutoTour(false));

  /* network and console */
  const thirdParty = logs.requests.filter((url) => {
    if (url.startsWith('data:')) return false;
    try {
      return new URL(url).origin !== new URL(baseUrl).origin;
    } catch (err) {
      return true;
    }
  });
  metrics.desktopRequests = logs.requests.length;
  check(thirdParty.length === 0, 'no third-party or network resource is requested', thirdParty.join(', '));
  check(logs.consoleErrors.length === 0, 'no console errors during the desktop run', logs.consoleErrors.join(' | '));
  check(logs.pageErrors.length === 0, 'no uncaught page errors', logs.pageErrors.join(' | '));
  check(logs.failedRequests.length === 0, 'no failed requests', logs.failedRequests.join(' | '));

  /* 1280x720 layout */
  await page.setViewportSize({ width: 1280, height: 720 });
  await wait(500);
  const mid = await page.evaluate(() => {
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const title = document.querySelector('.title-block').getBoundingClientRect();
    const s = window.__STAR_DOME__.getState();
    return {
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      panel: { x: panel.x, y: panel.y, w: panel.width, h: panel.height },
      title: { x: title.x, y: title.y, w: title.width, h: title.height },
      state: s,
    };
  });
  check(mid.scrollW === mid.innerW, 'no horizontal overflow at 1280×720');
  check(mid.panel.x >= 0 && mid.panel.x + mid.panel.w <= mid.innerW + 0.5 && mid.panel.y >= 0 && mid.panel.y + mid.panel.h <= 720 + 0.5, 'console fits 1280×720');
  check(mid.title.x >= 0 && mid.title.x + mid.title.w <= mid.innerW, 'title fits 1280×720');
  check(mid.state.width === 1280 && mid.state.height === 720, 'renderer resized to 1280×720');
  await page.setViewportSize({ width: 1600, height: 900 });
  await wait(300);

  /* offline continuation */
  await desktop.context.setOffline(true);
  await page.evaluate(() => {
    window.__STAR_DOME__.setHour(23);
    window.__STAR_DOME__.triggerMeteor();
  });
  await wait(350);
  const offlineState = await page.evaluate(() => window.__STAR_DOME__.getState());
  check(offlineState.meteorActive === true && offlineState.hour === 23, 'scene keeps working offline after load');
  await desktop.context.close();

  /* ---------------- mobile ---------------- */
  const mobile = await openPage({ width: 390, height: 844 }, {
    isMobile: true,
    hasTouch: true,
    setup: async (p) => {
      await p.evaluate(() => {
        const a = window.__STAR_DOME__;
        a.setAutoTour(false);
        a.setQuality('high');
        a.setView({ yawDeg: 180, pitchDeg: 20, fovDeg: 68, cameraAngleDeg: 210 });
        a.setHour(22);
      });
      await wait(600);
    },
  });
  const m = await mobile.page.evaluate(() => {
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const title = document.querySelector('.title-block').getBoundingClientRect();
    return {
      scrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      panel: { x: panel.x, y: panel.y, w: panel.width, h: panel.height },
      title: { x: title.x, y: title.y, w: title.width, h: title.height },
      state: window.__STAR_DOME__.getState(),
    };
  });
  check(m.scrollW === m.innerW && m.bodyScrollW === m.innerW, 'no horizontal overflow at 390×844');
  check(m.panel.x >= 0 && m.panel.x + m.panel.w <= m.innerW + 0.5, 'mobile console fits the viewport width');
  check(m.panel.y + m.panel.h <= m.innerH + 0.5, 'mobile console fits the viewport height');
  check(m.title.x >= 0 && m.title.x + m.title.w <= m.innerW, 'mobile title fits the viewport');
  check(m.state.width === 390 && m.state.height === 844, 'renderer resized to the mobile viewport');
  check(m.state.webgl2 === true, 'WebGL2 remains active at 390×844');
  check(mobile.logs.consoleErrors.length === 0 && mobile.logs.pageErrors.length === 0, 'mobile run has no console/page errors');
  await mobile.page.screenshot({ path: path.join(outDir, 'mobile-390x844.png') });
  screenshots.mobile = 'mobile-390x844.png';
  metrics.mobile = m.state;
  await mobile.context.close();

  /* ---------------- reduced motion ---------------- */
  const reduced = await openPage({ width: 1280, height: 720 }, { reducedMotion: 'reduce' });
  await wait(500);
  const rState = await reduced.page.evaluate(() => ({
    state: window.__STAR_DOME__.getState(),
    autoChecked: document.querySelector('#toggle-auto').checked,
  }));
  check(rState.state.reducedMotion === true, 'prefers-reduced-motion is detected');
  check(rState.state.autoTour === false && rState.autoChecked === false, 'auto tour is off under reduced motion');
  check(reduced.logs.consoleErrors.length === 0, 'reduced-motion run has no console errors');
  await reduced.context.close();

  /* ---------------- WebGL2 failure ---------------- */
  const fallback = await openPage({ width: 1280, height: 720 }, {
    waitReady: false,
    initScript: () => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl2') return null;
        return original.call(this, type, ...args);
      };
    },
    setup: async (p) => {
      await p.waitForFunction(() => document.querySelector('#fallback') && !document.querySelector('#fallback').hidden, null, { timeout: 5000 });
    },
  });
  const fb = await fallback.page.evaluate(() => ({
    hidden: document.querySelector('#fallback').hidden,
    text: document.querySelector('#fallback-message').textContent,
    state: window.__STAR_DOME__.getState(),
  }));
  check(fb.hidden === false, 'WebGL2 loss shows the readable fallback');
  check(/WebGL2/i.test(fb.text), 'fallback explains the WebGL2 requirement');
  check(fb.state.ready === false && typeof fb.state.error === 'string', 'QA surface reports the failed state');
  await fallback.page.screenshot({ path: path.join(outDir, 'webgl-fallback.png') });
  screenshots.fallback = 'webgl-fallback.png';
  await fallback.context.close();

  metrics.durationSeconds = Number(((Date.now() - started) / 1000).toFixed(1));
  const results = {
    ok: true,
    startedAt: new Date(started).toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      browser: await browser.version(),
      browserPath: findChrome(),
      viewport: '1600x900',
    },
    checks,
    checkCount: checks.length,
    metrics,
    screenshots,
    logs: {
      desktop: {
        consoleErrors: logs.consoleErrors,
        pageErrors: logs.pageErrors,
        failedRequests: logs.failedRequests,
      },
    },
  };
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(`\nPASS — ${checks.length} checks in ${metrics.durationSeconds}s`);
  console.log('screenshots: ' + Object.values(screenshots).join(', '));
}

let failed = false;
try {
  await main();
} catch (err) {
  failed = true;
  console.error('\nFAIL — ' + (err && err.message ? err.message : err));
  try {
    fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err), checks }, null, 2) + '\n');
  } catch (writeErr) { /* ignore */ }
}
if (browser) await browser.close().catch(() => {});
if (server) server.kill();
process.exit(failed ? 1 : 0);
