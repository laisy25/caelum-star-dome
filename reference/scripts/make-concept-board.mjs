#!/usr/bin/env node
// Generate the original concept board as SVG and render it to PNG.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const project = path.resolve(root, '..');
const inputs = path.join(project, 'inputs');

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(0x5eedc0de);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const stars = [];
const cx = 524, cy = 660;
while (stars.length < 290) {
  const x = 160 + rand() * 720;
  const y = 235 + rand() * 420;
  const dx = x - cx, dy = y - cy;
  if (Math.hypot(dx, dy) > 355) continue;
  if (y > 648) continue;
  const lum = Math.pow(rand(), 2.5);
  const r = 0.45 + 1.9 * Math.pow(lum, 1.6);
  const t = rand();
  const col = t < 0.6 ? '#f1f5ff' : t < 0.82 ? '#ffe6c4' : t < 0.94 ? '#b8ccff' : '#ffbd85';
  stars.push({ x, y, r, o: 0.32 + 0.68 * lum, c: col });
}

const ridge = [];
for (let x = 64; x <= 984; x += 14) {
  const y = 650
    + Math.sin(x * 0.021 + 0.7) * 11
    + Math.sin(x * 0.057 + 2.1) * 6
    + Math.sin(x * 0.13) * 2.5;
  ridge.push(`${x},${y.toFixed(1)}`);
}
const ridgePath = `M 64 650 L 64 651 L ${ridge.join(' L ')} L 984 651 L 984 742 L 64 742 Z`;
const groundRing = (rx, ry, o) => `<ellipse cx="524" cy="706" rx="${rx}" ry="${ry}" fill="none" stroke="#8aa4d4" stroke-opacity="${o}" stroke-width="1"/>`;

const starMarkup = stars.map((s) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(2)}" fill="${s.c}" opacity="${s.o.toFixed(2)}"/>`).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <radialGradient id="bg" cx="52%" cy="42%" r="75%">
      <stop offset="0" stop-color="#0a1221"/><stop offset="0.55" stop-color="#050a14"/><stop offset="1" stop-color="#02050b"/>
    </radialGradient>
    <radialGradient id="plate" cx="50%" cy="40%" r="70%">
      <stop offset="0" stop-color="#0e1a2d"/><stop offset="0.65" stop-color="#060c18"/><stop offset="1" stop-color="#03060d"/>
    </radialGradient>
    <linearGradient id="mw" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#2a3f68"/><stop offset="0.5" stop-color="#6b4a5a"/><stop offset="1" stop-color="#c08a63"/>
    </linearGradient>
    <radialGradient id="ball" cx="38%" cy="34%" r="70%">
      <stop offset="0" stop-color="#ffe9c6"/><stop offset="0.5" stop-color="#e3b87b"/><stop offset="1" stop-color="#7b562e"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffbf7a" stop-opacity="0.45"/><stop offset="0.55" stop-color="#ff9f5a" stop-opacity="0.12"/><stop offset="1" stop-color="#ff9f5a" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="domeClip"><path d="M 154 660 A 370 370 0 0 1 894 660 Z"/></clipPath>
    <clipPath id="plateClip"><rect x="64" y="220" width="920" height="520" rx="18"/></clipPath>
    <filter id="blur"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="blur2"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="2"/></filter>
  </defs>

  <rect width="1600" height="900" fill="#03060d"/>
  <rect width="1600" height="900" fill="url(#bg)"/>

  <!-- header -->
  <text x="64" y="70" font-family="Consolas, monospace" font-size="11" letter-spacing="3.2" fill="#d3a56c">VISUAL CODING · 3D SCENE · STAR DOME · MEDIUM</text>
  <text x="64" y="140" font-family="Palatino Linotype, Iowan Old Style, SimSun, serif" font-size="62" letter-spacing="7" fill="#eef4ff">CAELUM <tspan fill="#d3a56c">/</tspan> 星穹</text>
  <text x="66" y="174" font-family="Avenir Next, Segoe UI, Microsoft YaHei, sans-serif" font-size="15" letter-spacing="1" fill="rgba(238,244,255,0.62)">岑岭天文馆 · 穹顶剧场 / 视觉与交互规格</text>
  <text x="66" y="196" font-family="Consolas, monospace" font-size="9" letter-spacing="2.2" fill="rgba(238,244,255,0.34)">FICTIONAL COMMISSION · ORIGINAL SYNTHESIS · AI-PRODUCED · CC0 / MIT</text>

  <!-- illustration plate -->
  <rect x="64" y="220" width="920" height="520" rx="18" fill="url(#plate)" stroke="rgba(211,165,108,0.28)"/>
  <g clip-path="url(#plateClip)">
    <g clip-path="url(#domeClip)">
      <circle cx="${cx}" cy="${cy}" r="360" fill="#081225" opacity="0.55"/>
      <path d="M 120 700 C 300 575 500 430 690 320 C 770 274 840 245 930 215" fill="none" stroke="url(#mw)" stroke-width="170" stroke-opacity="0.46" stroke-linecap="round" filter="url(#blur)"/>
      <path d="M 150 690 C 330 575 520 445 700 330 C 780 282 850 250 930 224" fill="none" stroke="#bf8e68" stroke-width="46" stroke-opacity="0.34" stroke-linecap="round" filter="url(#blur2)"/>
      <path d="M 205 648 C 365 560 500 480 610 400" fill="none" stroke="#03060d" stroke-width="14" stroke-opacity="0.5" stroke-linecap="round" filter="url(#blur2)"/>
      ${starMarkup}
      <path d="M 154 660 A 370 370 0 0 1 894 660" fill="none" stroke="#7e97c6" stroke-opacity="0.2" stroke-width="1.3"/>
      <g fill="none" stroke="#7e97c6" stroke-opacity="0.1" stroke-width="1">
        <path d="M 524 660 L 524 290"/><path d="M 298 460 L 524 660 L 750 460"/><path d="M 194 578 L 854 578"/>
      </g>
    </g>
    <rect x="64" y="650" width="920" height="92" fill="#04070e"/>
    <path d="${ridgePath}" fill="#010307"/>
    <ellipse cx="524" cy="694" rx="352" ry="42" fill="none" stroke="#7e97c6" stroke-opacity="0.12"/>
    ${groundRing(280, 30, 0.14)}${groundRing(210, 22, 0.13)}${groundRing(150, 15, 0.12)}${groundRing(98, 10, 0.1)}
    <g fill="#0c111b" stroke="rgba(211,165,108,0.18)" stroke-width="0.7">
      ${Array.from({ length: 9 }, (_, i) => `<rect x="${700 + i * 24}" y="690" width="16" height="22" rx="4"/>`).join('')}
      ${Array.from({ length: 5 }, (_, i) => `<rect x="${104 + i * 24}" y="691" width="16" height="21" rx="4"/>`).join('')}
    </g>
    <circle cx="430" cy="601" r="118" fill="url(#glow)"/>
    <g fill="none" stroke="#d3a56c">
      <ellipse cx="430" cy="601" rx="73" ry="25" transform="rotate(-24 430 601)" stroke-opacity="0.78" stroke-width="2"/>
      <ellipse cx="430" cy="601" rx="61" ry="21" transform="rotate(44 430 601)" stroke-opacity="0.62" stroke-width="1.5"/>
      <ellipse cx="430" cy="601" rx="22" ry="70" transform="rotate(12 430 601)" stroke-opacity="0.45" stroke-width="1.2"/>
    </g>
    <rect x="402" y="614" width="56" height="13" rx="3" fill="#0c111b"/>
    <rect x="414" y="626" width="32" height="41" rx="5" fill="#080c14"/>
    <rect x="390" y="663" width="80" height="10" rx="4" fill="#070b12" stroke="rgba(211,165,108,0.3)" stroke-width="0.8"/>
    <circle cx="430" cy="601" r="33" fill="url(#ball)"/>
    <g fill="#fff1d4" opacity="0.85">
      ${Array.from({ length: 12 }, (_, i) => {
        const a = i * 0.55 + 0.3;
        return `<circle cx="${(430 + Math.cos(a) * 25).toFixed(1)}" cy="${(601 + Math.sin(a) * 25).toFixed(1)}" r="${(0.9 + (i % 3) * 0.3).toFixed(1)}"/>`;
      }).join('')}
    </g>

    <!-- annotation leaders -->
    <g font-family="Consolas, monospace" font-size="9" letter-spacing="1.6" fill="rgba(238,244,255,0.64)">
      <path d="M 672 330 L 772 372" stroke="rgba(238,244,255,0.25)" stroke-width="1"/>
      <text x="780" y="376">穹 顶 骨 架</text>
      <path d="M 600 470 L 676 452" stroke="rgba(238,244,255,0.25)" stroke-width="1"/>
      <text x="684" y="448">银 河 / 尘 埃 带</text>
      <path d="M 250 600 L 360 603" stroke="rgba(238,244,255,0.25)" stroke-width="1"/>
      <text x="170" y="594">黄 铜 投 射 器</text>
      <path d="M 804 676 L 742 686" stroke="rgba(238,244,255,0.25)" stroke-width="1"/>
      <text x="810" y="680">环 形 座 椅</text>
      <path d="M 126 636 L 196 650" stroke="rgba(238,244,255,0.25)" stroke-width="1"/>
      <text x="84" y="632">地 平 线 剪 影</text>
    </g>
  </g>
  <text x="84" y="716" font-family="Consolas, monospace" font-size="8" letter-spacing="2" fill="rgba(238,244,255,0.3)">REFERENCE VIEW / 1600 × 900 / DEFAULT 22:00 / LST 17:39 / 40°N</text>

  <!-- right column -->
  <g font-family="Segoe UI, Avenir Next, Microsoft YaHei, sans-serif">
    <text x="1026" y="80" font-family="Consolas, monospace" font-size="9" letter-spacing="2.4" fill="#d3a56c">REFERENCE / 01</text>
    <text x="1026" y="118" font-family="Palatino Linotype, Iowan Old Style, SimSun, serif" font-size="28" letter-spacing="3" fill="#eef4ff">一座会呼吸的穹顶</text>
    <text x="1026" y="142" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="11" letter-spacing="0.5" fill="rgba(238,244,255,0.58)">A procedural WebGL2 night sky for a planetarium lobby.</text>
    <text x="1026" y="172" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.5" fill="rgba(238,244,255,0.44)">14,043 STARS / 6 CONSTELLATIONS / 89 CHECKS</text>
    <text x="1026" y="190" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.5" fill="rgba(238,244,255,0.32)">ONE STATIC FOLDER / ZERO RUNTIME DEPENDENCIES</text>
    <text x="1026" y="244" font-family="Consolas, monospace" font-size="9" letter-spacing="2.4" fill="#d3a56c">01 / PALETTE</text>
    ${[
      ['#03060d', 'INK'], ['#0a1526', 'DEEP BLUE'], ['#eef4ff', 'FROST'],
      ['#d3a56c', 'BRASS'], ['#8fe8d5', 'MINT'], ['#ffb066', 'EMBER'],
    ].map(([c, n], i) => `
      <rect x="${1026 + i * 78}" y="260" width="68" height="42" rx="7" fill="${c}" stroke="rgba(238,244,255,0.14)"/>
      <text x="${1026 + i * 78}" y="316" font-family="Consolas, monospace" font-size="7.5" letter-spacing="0.6" fill="rgba(238,244,255,0.52)">${c}</text>
      <text x="${1026 + i * 78}" y="328" font-family="Consolas, monospace" font-size="7" letter-spacing="1.2" fill="rgba(238,244,255,0.32)">${n}</text>`).join('')}

    <text x="1026" y="366" font-family="Consolas, monospace" font-size="9" letter-spacing="2.4" fill="#d3a56c">02 / TYPE</text>
    <text x="1026" y="416" font-family="Palatino Linotype, Iowan Old Style, SimSun, serif" font-size="42" letter-spacing="5" fill="#eef4ff">CAELUM</text>
    <text x="1026" y="448" font-family="Palatino Linotype, SimSun, serif" font-size="20" letter-spacing="9" fill="#d3a56c">星 穹</text>
    <text x="1288" y="405" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="10" letter-spacing="0.4" fill="rgba(238,244,255,0.58)">Display serif / system stack</text>
    <text x="1288" y="420" font-family="Consolas, monospace" font-size="7.5" letter-spacing="1" fill="rgba(238,244,255,0.38)">NO WEBFONTS · NO NETWORK</text>
    <text x="1026" y="480" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.2" fill="rgba(238,244,255,0.42)">Avenir Next · Segoe UI · Microsoft YaHei · Consolas</text>

    <text x="1026" y="516" font-family="Consolas, monospace" font-size="9" letter-spacing="2.4" fill="#d3a56c">03 / LAYOUT</text>
    <rect x="1026" y="530" width="286" height="161" rx="10" fill="#050a14" stroke="rgba(238,244,255,0.16)"/>
    <rect x="1044" y="548" width="120" height="8" rx="2" fill="#eef4ff" opacity="0.85"/>
    <rect x="1044" y="562" width="86" height="5" rx="2" fill="#d3a56c" opacity="0.8"/>
    <rect x="1044" y="571" width="110" height="3" rx="1.5" fill="rgba(238,244,255,0.28)"/>
    <rect x="1208" y="544" width="86" height="133" rx="7" fill="#081021" stroke="rgba(211,165,108,0.34)"/>
    <rect x="1218" y="555" width="52" height="4" rx="2" fill="#d3a56c" opacity="0.8"/>
    ${Array.from({ length: 8 }, (_, i) => `<rect x="1218" y="${570 + i * 11}" width="${i % 3 === 0 ? 58 : 44}" height="2.5" rx="1.2" fill="rgba(238,244,255,${i % 3 === 0 ? 0.35 : 0.18})"/>`).join('')}
    <rect x="1044" y="660" width="90" height="4" rx="2" fill="rgba(238,244,255,0.2)"/>
    <text x="1044" y="684" font-family="Consolas, monospace" font-size="7" letter-spacing="1" fill="rgba(238,244,255,0.3)">TITLE / CONSOLE / STATUS / HINT</text>

    <text x="1330" y="550" font-family="Consolas, monospace" font-size="9" letter-spacing="2.4" fill="#d3a56c">04 / INTERACTION</text>
    <g font-size="10.5" fill="rgba(238,244,255,0.62)">
      <text x="1330" y="572">拖动环视 · 滚轮 / 双指缩放</text>
      <text x="1330" y="592">时间 19:00–05:00 · LST 联动</text>
      <text x="1330" y="612">星座连线 / 档案 / 选中高亮</text>
      <text x="1330" y="632">自动巡游 · 四导览 · 流星雨</text>
      <text x="1330" y="652">键盘 · ARIA · 减少动态效果</text>
      <text x="1330" y="672">390×844 底部抽屉 · 无横滚</text>
    </g>
    <text x="1330" y="700" font-family="Consolas, monospace" font-size="7.5" letter-spacing="1" fill="rgba(238,244,255,0.32)">ONE HORIZON / ONE HERO / ONE CONSOLE</text>
  </g>

  <line x1="64" y1="804" x2="1536" y2="804" stroke="rgba(211,165,108,0.22)"/>
  <text x="64" y="832" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.8" fill="rgba(238,244,255,0.4)">SOURCE: ORIGINAL SYNTHETIC COMMISSION · AI-PRODUCED · NOT A REAL CLIENT OR HUMAN PORTFOLIO WORK</text>
  <text x="64" y="850" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.8" fill="rgba(238,244,255,0.28)">AUTHORED CONTENT CC0 1.0 · CODE MIT · NO THIRD-PARTY VISUAL ASSETS · RUNTIME: WebGL2, ZERO DEPENDENCIES</text>
  <text x="1536" y="850" text-anchor="end" font-family="Consolas, monospace" font-size="8.5" letter-spacing="1.8" fill="rgba(238,244,255,0.32)">BOARD 01</text>
</svg>
`;

fs.mkdirSync(inputs, { recursive: true });
fs.writeFileSync(path.join(inputs, 'concept-board.svg'), svg, 'utf8');
console.log('wrote concept-board.svg');

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#03060d}svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: 'load' });
await page.screenshot({ path: path.join(inputs, 'concept-board.png') });
await browser.close();
console.log('wrote concept-board.png');
