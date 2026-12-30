/* CAELUM / 星穹 — original zero-dependency WebGL2 star-dome scene. */
(function () {
  'use strict';

  const M = window.CaelumMath;
  const S = window.CaelumShaders;
  const DATA = window.CAELUM_DATA;
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;
  const $ = (sel) => document.querySelector(sel);

  const canvas = $('#scene');
  const els = {
    hour: $('#hour'),
    timeReadout: $('#time-readout'),
    timeMeta: $('#time-meta'),
    toggleConstellations: $('#toggle-constellations'),
    toggleFrame: $('#toggle-frame'),
    toggleAuto: $('#toggle-auto'),
    meteor: $('#meteor'),
    meteorLabel: $('#meteor-label'),
    chips: $('#chips'),
    dossier: $('#dossier'),
    dossierZh: $('#dossier-zh'),
    dossierEn: $('#dossier-en'),
    dossierStory: $('#dossier-story'),
    dossierBrightest: $('#dossier-brightest'),
    dossierVisibility: $('#dossier-visibility'),
    dossierClose: $('#dossier-close'),
    dossierHint: $('#dossier-hint'),
    labelLayer: $('#labels'),
    statusStars: $('#status-stars'),
    statusVisible: $('#status-visible'),
    statusFov: $('#status-fov'),
    fallback: $('#fallback'),
    fallbackMessage: $('#fallback-message'),
  };

  const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const state = {
    ready: false,
    error: null,
    webgl2: false,
    gl: null,
    initStart: performance.now(),
    readyMs: 0,
    hour: DATA.meta.defaultHour,
    lstHours: DATA.meta.baseLstHours,
    yaw: Math.PI,
    targetYaw: Math.PI,
    pitch: 0.35,
    targetPitch: 0.35,
    fov: 68 * RAD,
    targetFov: 68 * RAD,
    camAngle: (210 * Math.PI) / 180,
    autoTour: true,
    showConstellations: true,
    showFrame: true,
    selected: null,
    visibleIds: [],
    starCount: 0,
    constellationCount: DATA.constellations.length,
    frames: 0,
    fps: 0,
    quality: 'auto',
    autoQuality: true,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    width: 0,
    height: 0,
    aspect: 1,
    viewProj: null,
    A: [0, 1, 0],
    B: [1, 0, 0],
    C: [0, 0, -1],
    Mmat: null,
    animTime: 0,
    reducedMotion: !!reducedQuery.matches,
    renderer: '',
    vendor: '',
    errors: [],
    labelStars: {},
    labelEls: {},
    chipEls: {},
    _fpsTime: 0,
    _fpsFrames: 0,
    _lastFovInt: 68,
    _lastNow: 0,
    _lowFpsStreak: 0,
    meteor: { active: false, elapsed: 0, items: [], duration: 4.4, seed: 0 },
    meteorPointCount: 0,
    meteorSeed: 0,
    nextAutoMeteor: 28,
  };

  window.__STAR_DOME_ERRORS__ = state.errors;
  const byId = {};
  for (const c of DATA.constellations) byId[c.id] = c;

  const gal = (function () {
    const pole = M.eqFromRaDec(DATA.meta.galacticPoleRaHours, DATA.meta.galacticPoleDecDeg);
    const center = M.eqFromRaDec(DATA.meta.galacticCenterRaHours, DATA.meta.galacticCenterDecDeg);
    const projected = M.sub(center, M.scale(pole, M.dot(center, pole)));
    const g1 = M.norm(projected);
    const g2 = M.norm(M.cross(pole, g1));
    return { pole, center, g1, g2 };
  })();

  const autoRand = M.prng(0xca3110);

  function wrap360(a) {
    return ((a % TAU) + TAU) % TAU;
  }
  function clamp(x, a, b) {
    return Math.min(b, Math.max(a, x));
  }
  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  function formatHours(hours) {
    const total = Math.round((((hours % 24) + 24) % 24) * 60);
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    return pad2(h) + ':' + pad2(m);
  }
  function computeLst() {
    return ((DATA.meta.baseLstHours + (state.hour - DATA.meta.defaultHour) * 1.0027379) % 24 + 24) % 24;
  }
  function updateBasis() {
    const lat = DATA.meta.latitudeDeg * RAD;
    const lst = state.lstHours;
    const H0 = lst * 15 * RAD;
    const A = [-Math.sin(H0), Math.cos(lat) * Math.cos(H0), Math.sin(lat) * Math.cos(H0)];
    const H1 = H0 - Math.PI / 2;
    const B = [-Math.sin(H1), Math.cos(lat) * Math.cos(H1), Math.sin(lat) * Math.cos(H1)];
    const C = [0, Math.sin(lat), -Math.cos(lat)];
    state.A = A;
    state.B = B;
    state.C = C;
    state.Mmat = [A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]];
  }

  /* ------------------------------------------------------------------ *
   * Geometry
   * ------------------------------------------------------------------ */

  function rotX(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
  }
  function rotZ(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
  }
  function rotY(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
  }

  function Mesh() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  Mesh.prototype.tri = function (a, b, c, na, nb, nc, col) {
    const p = this.p, n = this.n, cc = this.c;
    p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    for (let i = 0; i < 3; i++) cc.push(col[0], col[1], col[2]);
  };
  Mesh.prototype.quad = function (a, b, c, d, na, nb, nc, nd, col) {
    this.tri(a, b, c, na, nb, nc, col);
    this.tri(a, c, d, na, nc, nd, col);
  };
  Mesh.prototype.sphere = function (cx, cy, cz, r, latSeg, lonSeg, col) {
    const pt = (t, p) => {
      const st = Math.sin(t), ct = Math.cos(t);
      const nrm = [st * Math.cos(p), ct, st * Math.sin(p)];
      return { p: [cx + nrm[0] * r, cy + nrm[1] * r, cz + nrm[2] * r], n: nrm };
    };
    for (let i = 0; i < latSeg; i++) {
      const t0 = (Math.PI * i) / latSeg;
      const t1 = (Math.PI * (i + 1)) / latSeg;
      for (let j = 0; j < lonSeg; j++) {
        const p0 = (TAU * j) / lonSeg;
        const p1 = (TAU * (j + 1)) / lonSeg;
        const a = pt(t0, p0), b = pt(t1, p0), c = pt(t0, p1), d = pt(t1, p1);
        this.tri(a.p, b.p, c.p, a.n, b.n, c.n, col);
        this.tri(b.p, d.p, c.p, b.n, d.n, c.n, col);
      }
    }
  };
  Mesh.prototype.cylinder = function (cx, cy, cz, rTop, rBot, h, seg, col) {
    const yTop = cy + h / 2;
    const yBot = cy - h / 2;
    const slope = (rBot - rTop) / h;
    for (let i = 0; i < seg; i++) {
      const a0 = (TAU * i) / seg;
      const a1 = (TAU * (i + 1)) / seg;
      const n0 = M.norm([Math.cos(a0), slope, Math.sin(a0)]);
      const n1 = M.norm([Math.cos(a1), slope, Math.sin(a1)]);
      const t0 = [cx + Math.cos(a0) * rTop, yTop, cz + Math.sin(a0) * rTop];
      const t1 = [cx + Math.cos(a1) * rTop, yTop, cz + Math.sin(a1) * rTop];
      const b0 = [cx + Math.cos(a0) * rBot, yBot, cz + Math.sin(a0) * rBot];
      const b1 = [cx + Math.cos(a1) * rBot, yBot, cz + Math.sin(a1) * rBot];
      this.quad(t0, t1, b1, b0, n0, n1, n1, n0, col);
      if (rTop > 0.0001) {
        const cTop = [cx, yTop, cz];
        this.tri(cTop, t0, t1, [0, 1, 0], [0, 1, 0], [0, 1, 0], col);
      }
      if (rBot > 0.0001) {
        const cBot = [cx, yBot, cz];
        this.tri(cBot, b1, b0, [0, -1, 0], [0, -1, 0], [0, -1, 0], col);
      }
    }
  };
  Mesh.prototype.torus = function (cx, cy, cz, R, r, tubeSeg, ringSeg, col, rx, rz) {
    const point = (u, v) => {
      const cv = Math.cos(v), sv = Math.sin(v);
      let n = [cv * Math.cos(u), sv, cv * Math.sin(u)];
      let p = [(R + r * cv) * Math.cos(u), r * sv, (R + r * cv) * Math.sin(u)];
      if (rx) { n = rotX(n, rx); p = rotX(p, rx); }
      if (rz) { n = rotZ(n, rz); p = rotZ(p, rz); }
      return { p: [cx + p[0], cy + p[1], cz + p[2]], n: M.norm(n) };
    };
    for (let i = 0; i < ringSeg; i++) {
      const u0 = (TAU * i) / ringSeg;
      const u1 = (TAU * (i + 1)) / ringSeg;
      for (let j = 0; j < tubeSeg; j++) {
        const v0 = (TAU * j) / tubeSeg;
        const v1 = (TAU * (j + 1)) / tubeSeg;
        const a = point(u0, v0), b = point(u1, v0), c = point(u0, v1), d = point(u1, v1);
        this.quad(a.p, b.p, d.p, c.p, a.n, b.n, d.n, c.n, col);
      }
    }
  };
  Mesh.prototype.box = function (cx, cy, cz, hx, hy, hz, ry, col) {
    const faces = [
      { n: [1, 0, 0], c: [[hx, -hy, -hz], [hx, -hy, hz], [hx, hy, hz], [hx, hy, -hz]] },
      { n: [-1, 0, 0], c: [[-hx, -hy, hz], [-hx, -hy, -hz], [-hx, hy, -hz], [-hx, hy, hz]] },
      { n: [0, 1, 0], c: [[-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, -1, 0], c: [[-hx, -hy, hz], [hx, -hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz]] },
      { n: [0, 0, 1], c: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, 0, -1], c: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    ];
    for (const f of faces) {
      const n = ry ? rotY(f.n, ry) : f.n;
      const pts = f.c.map((v) => {
        const q = ry ? rotY(v, ry) : v;
        return [cx + q[0], cy + q[1], cz + q[2]];
      });
      this.quad(pts[0], pts[1], pts[2], pts[3], n, n, n, n, col);
    }
  };

  function toGeometry(mesh) {
    return {
      positions: new Float32Array(mesh.p),
      normals: new Float32Array(mesh.n),
      colors: new Float32Array(mesh.c),
      count: mesh.p.length / 3,
    };
  }

  function ridgeHeight(a, base, amp, phase) {
    return base + amp * (
      0.55 * (0.5 + 0.5 * Math.sin(a * 5 + phase)) +
      0.30 * (0.5 + 0.5 * Math.sin(a * 11 + phase * 1.7)) +
      0.15 * (0.5 + 0.5 * Math.sin(a * 23 + phase * 0.6))
    );
  }

  function buildRidge(radius, seg, base, amp, phase, color) {
    const mesh = new Mesh();
    for (let i = 0; i < seg; i++) {
      const a0 = (TAU * i) / seg;
      const a1 = (TAU * (i + 1)) / seg;
      const h0 = ridgeHeight(a0, base, amp, phase);
      const h1 = ridgeHeight(a1, base, amp, phase);
      const b0 = [Math.cos(a0) * radius, 0, Math.sin(a0) * radius];
      const b1 = [Math.cos(a1) * radius, 0, Math.sin(a1) * radius];
      const t0 = [Math.cos(a0) * radius, h0, Math.sin(a0) * radius];
      const t1 = [Math.cos(a1) * radius, h1, Math.sin(a1) * radius];
      const n0 = M.norm([-Math.cos(a0), 0.22, -Math.sin(a0)]);
      const n1 = M.norm([-Math.cos(a1), 0.22, -Math.sin(a1)]);
      mesh.quad(b0, b1, t1, t0, n0, n1, n1, n0, color);
    }
    return mesh;
  }

  function addLoopLines(arr, y, radius, seg) {
    for (let i = 0; i < seg; i++) {
      const a0 = (TAU * i) / seg;
      const a1 = (TAU * (i + 1)) / seg;
      arr.push(
        Math.cos(a0) * radius, y, Math.sin(a0) * radius,
        Math.cos(a1) * radius, y, Math.sin(a1) * radius
      );
    }
  }

  function buildFloorRings() {
    const arr = [];
    const radii = [1.18, 1.95, 2.95, 4.15, 5.65, 8.3, 10.6, 13.6, 17.2];
    for (const r of radii) addLoopLines(arr, 0.022, r, 128);
    return new Float32Array(arr);
  }

  function buildDomeRibs(R) {
    const arr = [];
    const meridians = 16;
    const segments = 28;
    for (let m = 0; m < meridians; m++) {
      const az = (TAU * m) / meridians;
      for (let i = 0; i < segments; i++) {
        const a0 = (Math.PI / 2) * (i / segments);
        const a1 = (Math.PI / 2) * ((i + 1) / segments);
        arr.push(
          Math.sin(az) * Math.cos(a0) * R, Math.sin(a0) * R, -Math.cos(az) * Math.cos(a0) * R,
          Math.sin(az) * Math.cos(a1) * R, Math.sin(a1) * R, -Math.cos(az) * Math.cos(a1) * R
        );
      }
    }
    const lats = [60, 80];
    for (const lat of lats) {
      const a = lat * RAD;
      addLoopLines(arr, Math.sin(a) * R, Math.cos(a) * R, 128);
    }
    return new Float32Array(arr);
  }

  function buildGround() {
    const arr = [0, 0, 0];
    const seg = 128;
    for (let i = 0; i <= seg; i++) {
      const a = (TAU * i) / seg;
      arr.push(Math.cos(a) * 27, 0, Math.sin(a) * 27);
    }
    return new Float32Array(arr);
  }

  function buildSceneGeometry() {
    const lit = new Mesh();
    const emissive = new Mesh();

    /* projector: plinth, column, armillary rings and a brass star ball */
    lit.cylinder(0, 0.05, 0, 0.74, 0.80, 0.10, 64, [0.068, 0.058, 0.046]);
    lit.torus(0, 0.105, 0, 0.72, 0.018, 8, 72, [0.34, 0.24, 0.13], 0, 0);
    lit.torus(0, 0.12, 0, 0.58, 0.008, 6, 64, [0.24, 0.17, 0.09], 0, 0);
    lit.cylinder(0, 0.67, 0, 0.052, 0.085, 1.14, 32, [0.15, 0.12, 0.075]);
    lit.torus(0, 1.245, 0, 0.15, 0.016, 8, 40, [0.34, 0.24, 0.13], 0, 0);
    lit.cylinder(0, 1.37, 0, 0.028, 0.038, 0.26, 24, [0.12, 0.095, 0.06]);
    lit.sphere(0, 1.515, 0, 0.075, 12, 18, [0.24, 0.17, 0.10]);
    lit.torus(0, 1.76, 0, 0.52, 0.012, 8, 72, [0.38, 0.27, 0.14], 1.02, 0.22);
    lit.torus(0, 1.76, 0, 0.42, 0.010, 8, 64, [0.35, 0.24, 0.12], -0.39, 1.13);
    lit.torus(0, 1.76, 0, 0.31, 0.008, 6, 56, [0.30, 0.21, 0.11], 0.24, 0.02);
    emissive.sphere(0, 1.76, 0, 0.22, 24, 36, [1, 1, 1]);

    /* two rings of dark seats with brass top rails and aisle gaps */
    const seats = 24;
    for (let i = 0; i < seats; i++) {
      if (i % 6 === 0) continue;
      const a = (TAU * i) / seats;
      const r = 7.6;
      const cx = Math.sin(a) * r;
      const cz = Math.cos(a) * r;
      const rot = a + Math.PI;
      lit.box(cx, 0.30, cz, 0.27, 0.30, 0.17, rot, [0.030, 0.034, 0.045]);
      lit.box(cx, 0.612, cz, 0.285, 0.011, 0.19, rot, [0.12, 0.09, 0.055]);
    }

    /* layered horizon silhouettes */
    const far = buildRidge(26.6, 220, 0.50, 1.30, 1.1, [0.050, 0.062, 0.090]);
    const near = buildRidge(22.7, 190, 0.10, 0.50, 2.4, [0.020, 0.027, 0.043]);
    for (const r of [far, near]) {
      lit.p.push(...r.p);
      lit.n.push(...r.n);
      lit.c.push(...r.c);
    }

    /* small warm settlement lights on the near ridge */
    const detailPoints = [];
    function pushPoint(x, y, z, col, size) {
      detailPoints.push(x, y, z, col[0], col[1], col[2], size);
    }
    for (let i = 0; i < 13; i++) {
      const a = (i * 0.61 + 0.37) % TAU;
      const r = 22.58;
      const h = ridgeHeight(a, 0.08, 0.38, 2.4);
      pushPoint(Math.cos(a) * r, h + 0.015, Math.sin(a) * r, [1.0, 0.66, 0.34], 1.4 + (i % 3) * 0.2);
    }
    /* a scattering of tiny lenses around the star ball */

    const lensCount = 28;
    for (let i = 0; i < lensCount; i++) {
      const z = 1 - (2 * (i + 0.5)) / lensCount;
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const phi = i * 2.399963229728653;
      pushPoint(
        Math.cos(phi) * rr * 0.236,
        1.76 + z * 0.236,
        Math.sin(phi) * rr * 0.236,
        [1.55, 1.23, 0.82],
        1.6 + (i % 4) * 0.35
      );
    }
    /* aisle markers */
    for (let i = 0; i < seats; i += 6) {
      const a = (TAU * i) / seats;
      pushPoint(Math.sin(a) * 7.35 + 0.1, 0.16, Math.cos(a) * 7.35 + 0.1, [1.0, 0.62, 0.30], 1.5);
    }

    return {
      lit: toGeometry(lit),
      emissive: toGeometry(emissive),
      ground: buildGround(),
      floorRings: buildFloorRings(),
      domeRibs: buildDomeRibs(26.9),
      detailPoints: new Float32Array(detailPoints),
    };
  }

  /* ------------------------------------------------------------------ *
   * Stars and constellation data
   * ------------------------------------------------------------------ */

  function generateStarBuffers() {
    const field = [];
    const rand = M.prng(0x5eedc0de);
    const FIELD = 14000;

    function pushStar(arr, eq, color, size, bright, twinkle, phase) {
      arr.push(eq[0], eq[1], eq[2], color[0], color[1], color[2], size, bright, twinkle, phase);
    }

    for (let i = 0; i < FIELD; i++) {
      let eq;
      if (i < FIELD * 0.42) {
        const z = clamp(M.gauss(rand) * 0.09, -0.42, 0.42);
        const cb = Math.sqrt(Math.max(0, 1 - z * z));
        let L;
        if (rand() < 0.38) L = M.gauss(rand) * 0.95;
        else L = rand() * TAU;
        eq = [
          (gal.g1[0] * Math.cos(L) + gal.g2[0] * Math.sin(L)) * cb + gal.pole[0] * z,
          (gal.g1[1] * Math.cos(L) + gal.g2[1] * Math.sin(L)) * cb + gal.pole[1] * z,
          (gal.g1[2] * Math.cos(L) + gal.g2[2] * Math.sin(L)) * cb + gal.pole[2] * z,
        ];
      } else {
        const z = rand() * 2 - 1;
        const phi = rand() * TAU;
        const rr = Math.sqrt(Math.max(0, 1 - z * z));
        eq = [rr * Math.cos(phi), rr * Math.sin(phi), z];
      }
      eq = M.norm(eq);
      const lum = Math.pow(rand(), 2.35);
      const bright = 0.14 + 1.72 * lum;
      const size = 0.9 + 4.9 * Math.pow(lum, 1.5);
      const t = rand();
      let color;
      if (t < 0.62) color = [0.80, 0.87, 1.0];
      else if (t < 0.84) color = [1.0, 0.92, 0.80];
      else if (t < 0.95) color = [0.64, 0.76, 1.0];
      else color = [1.0, 0.70, 0.50];
      const saturation = 0.35 + 0.65 * Math.min(1, lum * 2.2);
      color = [1 + (color[0] - 1) * saturation, 1 + (color[1] - 1) * saturation, 1 + (color[2] - 1) * saturation];
      const twinkle = (0.08 + 0.34 * rand()) * (1 - 0.55 * lum);
      pushStar(field, eq, color, size, bright, twinkle, rand());
    }

    const constellationPoints = [];
    const ranges = {};
    const labelStars = {};
    let cursor = 0;

    for (const c of DATA.constellations) {
      const start = cursor;
      let labelEq = null;
      for (const s of c.stars) {
        s.eq = M.eqFromRaDec(s.ra, s.dec);
        const lum = clamp((4.6 - s.mag) / 4.6, 0.12, 1.0);
        const size = 2.0 + 5.2 * lum;
        const bright = 0.72 + 1.55 * lum;
        let color;
        if (s.id === 'antares') color = [1.0, 0.52, 0.34];
        else if (s.id === 'vega') color = [0.68, 0.80, 1.0];
        else if (s.id === 'deneb') color = [0.94, 0.94, 1.0];
        else if (s.id === 'altair') color = [1.0, 0.97, 0.90];
        else if (c.id === 'ursaMajor') color = [0.96, 0.93, 0.87];
        else color = [0.88, 0.92, 1.0];
        pushStar(constellationPoints, s.eq, color, size, bright, 0.05, rand());
        cursor++;
        if (s.id === c.labelStar) labelEq = s.eq;
      }
      if (!labelEq) labelEq = c.stars[0].eq;
      labelStars[c.id] = labelEq;
      ranges[c.id] = { start, count: c.stars.length };
      c._edgesEq = c.lines.map(([a, b]) => [
        c.stars.find((s) => s.id === a).eq,
        c.stars.find((s) => s.id === b).eq,
      ]);
    }

    return {
      field: new Float32Array(field),
      constellation: new Float32Array(constellationPoints),
      fieldCount: FIELD,
      constellationCount: cursor,
      ranges,
      labelStars,
    };
  }

  /* ------------------------------------------------------------------ *
   * GPU helpers
   * ------------------------------------------------------------------ */

  const gfx = {
    programs: {},
    vaos: {},
    buffers: {},
    lineGroupRanges: {},
    lineVertexCount: 0,
    lineData: null,
    starRanges: {},
    starData: null,
    meteorMax: 12 * 28,
    meteorData: new Float32Array(12 * 28 * 7),
  };

  function compileShader(gl, type, source, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
      state.errors.push(label + ': ' + log);
      gl.deleteShader(sh);
      throw new Error(label + ': ' + log);
    }
    return sh;
  }

  function createProgram(gl, vsSource, fsSource, label) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, label + ':vs');
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, label + ':fs');
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'unknown link error';
      state.errors.push(label + ': ' + log);
      throw new Error(label + ': ' + log);
    }
    const u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, u };
  }

  function makeBuffer(gl, data, usage) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    return buf;
  }

  function makeVAO(gl, attrs, buffer) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const a of attrs) {
      gl.enableVertexAttribArray(a.loc);
      gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, a.stride, a.offset);
    }
    gl.bindVertexArray(null);
    return vao;
  }

  function prepareConstellationLines() {
    let total = 0;
    const ranges = {};
    for (const c of DATA.constellations) {
      const start = total;
      for (const edge of c._edgesEq) {
        total += 2; // two vertices per line
      }
      ranges[c.id] = { start, count: total - start };
    }
    gfx.lineGroupRanges = ranges;
    gfx.lineVertexCount = total;
    gfx.lineData = new Float32Array(total * 3);
  }

  function updateConstellationLines() {
    if (!gfx.lineData) return;
    const A = state.A, B = state.B, C = state.C;
    const R = 29.7;
    const arr = gfx.lineData;
    let cursor = 0;
    for (const c of DATA.constellations) {
      for (const [a, b] of c._edgesEq) {
        const wa = M.applyColumns(a, A, B, C);
        const wb = M.applyColumns(b, A, B, C);
        arr[cursor++] = wa[0] * R; arr[cursor++] = wa[1] * R; arr[cursor++] = wa[2] * R;
        arr[cursor++] = wb[0] * R; arr[cursor++] = wb[1] * R; arr[cursor++] = wb[2] * R;
      }
    }
    if (state.gl && gfx.buffers.constellationLines) {
      const gl = state.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gfx.buffers.constellationLines);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
    }
  }

  /* ------------------------------------------------------------------ *
   * UI
   * ------------------------------------------------------------------ */

  function buildUi() {
    for (const c of DATA.constellations) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.id = c.id;
      chip.textContent = c.zh;
      chip.setAttribute('aria-pressed', 'false');
      chip.addEventListener('click', () => select(c.id));
      els.chips.appendChild(chip);
      state.chipEls[c.id] = chip;

      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'sky-label is-hidden';
      label.dataset.id = c.id;
      label.textContent = c.zh;
      label.setAttribute('aria-label', '查看' + c.zh + '星座档案');
      label.addEventListener('click', (e) => {
        e.stopPropagation();
        select(c.id);
      });
      els.labelLayer.appendChild(label);
      state.labelEls[c.id] = label;
    }
    els.toggleAuto.checked = !state.reducedMotion;
    els.toggleConstellations.checked = state.showConstellations;
    els.toggleFrame.checked = state.showFrame;

    els.hour.addEventListener('input', () => setHour(parseFloat(els.hour.value)));
    els.toggleConstellations.addEventListener('change', () => setConstellations(els.toggleConstellations.checked));
    els.toggleFrame.addEventListener('change', () => setFrame(els.toggleFrame.checked));
    els.toggleAuto.addEventListener('change', () => setAutoTour(els.toggleAuto.checked));
    els.meteor.addEventListener('click', () => triggerMeteor());
    els.dossierClose.addEventListener('click', () => select(null));
    for (const btn of document.querySelectorAll('.preset')) {
      btn.addEventListener('click', () => focusPreset(btn.dataset.preset));
    }
  }

  function updateChips() {
    for (const c of DATA.constellations) {
      const el = state.chipEls[c.id];
      const active = state.selected === c.id;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function updateDossierVisibility() {
    if (!state.selected) return;
    const c = byId[state.selected];
    let maxAltitude = -1;
    for (const s of c.stars) {
      const wd = M.applyColumns(s.eq, state.A, state.B, state.C);
      if (wd[1] > maxAltitude) maxAltitude = wd[1];
    }
    els.dossierVisibility.textContent = maxAltitude > 0.02 ? '地平线以上 · 可见' : '地平线以下 · 当前不可见';
  }

  function select(id) {
    if (id !== null && id !== undefined && !byId[id]) return false;
    state.selected = id || null;
    const c = state.selected ? byId[state.selected] : null;
    updateChips();
    if (c) {
      els.dossierZh.textContent = c.zh;
      els.dossierEn.textContent = c.en;
      els.dossierStory.textContent = c.story;
      els.dossierBrightest.textContent = c.brightest;
      els.dossier.hidden = false;
      els.dossierHint.hidden = true;
      updateDossierVisibility();
    } else {
      els.dossier.hidden = true;
      els.dossierHint.hidden = false;
    }
    return true;
  }

  function computeVisibility() {
    const ids = [];
    for (const c of DATA.constellations) {
      let visible = false;
      for (const s of c.stars) {
        const wd = M.applyColumns(s.eq, state.A, state.B, state.C);
        if (wd[1] > 0.02) { visible = true; break; }
      }
      if (visible) ids.push(c.id);
    }
    state.visibleIds = ids;
  }

  function updateStatus() {
    const fovInt = Math.round(state.fov * DEG);
    state._lastFovInt = fovInt;
    els.statusFov.textContent = 'FOV ' + fovInt + '°';
    els.statusVisible.textContent = 'VISIBLE ' + state.visibleIds.length + '/' + state.constellationCount;
    els.statusStars.textContent = state.starCount.toLocaleString('en-US') + ' STARS';
  }

  function updateTimeUi() {
    const label = formatHours(state.hour);
    els.timeReadout.textContent = label;
    els.timeReadout.setAttribute('datetime', label);
    els.hour.value = String(state.hour);
    els.hour.setAttribute('aria-valuetext', label);
    els.timeMeta.textContent = DATA.meta.dateLabel + ' · LST ' + formatHours(state.lstHours) + ' · ' + DATA.meta.latitudeDeg + '°N';
  }

  function setHour(hour) {
    const h = clamp(Number(hour), 19, 29);
    if (!Number.isFinite(h)) return false;
    state.hour = h;
    state.lstHours = computeLst();
    updateBasis();
    updateConstellationLines();
    computeVisibility();
    updateTimeUi();
    updateStatus();
    updateDossierVisibility();
    if (state.viewProj) updateLabels();
    return true;
  }

  function setAutoTour(on) {
    state.autoTour = !!on;
    els.toggleAuto.checked = state.autoTour;
    return true;
  }
  function setConstellations(on) {
    state.showConstellations = !!on;
    els.toggleConstellations.checked = state.showConstellations;
    if (!state.showConstellations) {
      for (const id in state.labelEls) state.labelEls[id].classList.add('is-hidden');
    }
    return true;
  }
  function setFrame(on) {
    state.showFrame = !!on;
    els.toggleFrame.checked = state.showFrame;
    return true;
  }
  function setFovTarget(fov) {
    state.targetFov = clamp(fov, 48 * RAD, 88 * RAD);
    const fovInt = Math.round(state.fov * DEG);
    if (fovInt !== state._lastFovInt) updateStatus();
  }
  function setYawTarget(yaw) {
    state.targetYaw = yaw;
  }
  function animateViewTo(yaw, pitch, fov) {
    const target = wrap360(yaw);
    let delta = target - state.yaw;
    delta = ((delta + Math.PI) % TAU + TAU) % TAU - Math.PI;
    state.targetYaw = state.yaw + delta;
    state.targetPitch = clamp(pitch, -0.32, 1.22);
    state.targetFov = clamp(fov, 48 * RAD, 88 * RAD);
  }
  function focusEq(eq) {
    let wd = M.applyColumns(eq, state.A, state.B, state.C);
    if (wd[1] < 0.08) {
      setHour(DATA.meta.defaultHour);
      wd = M.applyColumns(eq, state.A, state.B, state.C);
    }
    const yaw = Math.atan2(wd[0], -wd[2]);
    const pitch = clamp(Math.asin(clamp(wd[1], -1, 1)), -0.10, 1.06);
    animateViewTo(yaw, pitch, 64 * RAD);
  }
  function focusPreset(name) {
    if (name === 'horizon') {
      animateViewTo(Math.PI, 0.03, 74 * RAD);
      return;
    }
    if (name === 'milky') {
      focusEq(gal.g1);
      return;
    }
    if (name === 'triangle') {
      const ids = ['vega', 'deneb', 'altair'];
      const sum = [0, 0, 0];
      for (const c of DATA.constellations) {
        for (const s of c.stars) {
          if (ids.includes(s.id)) {
            sum[0] += s.eq[0]; sum[1] += s.eq[1]; sum[2] += s.eq[2];
          }
        }
      }
      focusEq(M.norm(sum));
      return;
    }
    if (name === 'dipper') {
      const c = byId.ursaMajor;
      const sum = [0, 0, 0];
      for (const s of c.stars) {
        sum[0] += s.eq[0]; sum[1] += s.eq[1]; sum[2] += s.eq[2];
      }
      focusEq(M.norm(sum));
      return;
    }
  }

  function updateLabels() {
    if (!state.viewProj) return;
    const w = state.width, h = state.height;
    for (const c of DATA.constellations) {
      const el = state.labelEls[c.id];
      if (!el) continue;
      el.classList.toggle('is-selected', state.selected === c.id);
      if (!state.showConstellations) {
        el.classList.add('is-hidden');
        continue;
      }
      const wd = M.applyColumns(state.labelStars[c.id], state.A, state.B, state.C);
      if (wd[1] < 0.012) {
        el.classList.add('is-hidden');
        continue;
      }
      const clip = M.transformPoint(state.viewProj, [wd[0] * 30, wd[1] * 30, wd[2] * 30]);
      if (clip[3] <= 0 || clip[2] < -1 || clip[2] > 1) {
        el.classList.add('is-hidden');
        continue;
      }
      const x = (clip[0] * 0.5 + 0.5) * w;
      const y = (-clip[1] * 0.5 + 0.5) * h;
      if (x < 34 || x > w - 34 || y < 34 || y > h - 8) {
        el.classList.add('is-hidden');
        continue;
      }
      el.classList.remove('is-hidden');
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%, -140%)';
    }
  }

  function updateDossierOnTime() {
    updateDossierVisibility();
  }
  function updateLabelsOnly() {
    updateLabels();
  }

  /* ------------------------------------------------------------------ *
   * Meteors
   * ------------------------------------------------------------------ */

  function getForward(yaw, pitch) {
    return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  }
  function getRight(fwd) {
    return M.norm([-fwd[2], 0, fwd[0]]);
  }

  function triggerMeteor() {
    const fwd = getForward(state.yaw, state.pitch);
    const right = getRight(fwd);
    const up = M.cross(right, fwd);
    const seed = (0x9e3779b9 ^ Math.imul(++state.meteorSeed, 2654435761)) >>> 0;
    const rand = M.prng(seed);
    const items = [];
    const count = 11;
    for (let i = 0; i < count; i++) {
      const ax = (rand() * 2 - 1) * 0.66;
      const ay = (rand() * 2 - 1) * 0.40;
      let dir = M.norm(M.add(fwd, M.add(M.scale(right, ax), M.scale(up, ay))));
      if (dir[1] < 0.15) dir = M.norm([dir[0], dir[1] + 0.18, dir[2]]);
      let tan = M.add(
        M.scale(right, (rand() * 2 - 1) * 1.2),
        M.add(M.scale(up, 0.5 - rand() * 0.9), M.scale(fwd, -0.1))
      );
      tan = M.norm(tan);
      tan = M.sub(tan, M.scale(dir, M.dot(tan, dir)));
      if (M.length(tan) < 0.2) tan = right;
      tan = M.norm(tan);
      items.push({
        start: dir,
        tan,
        length: 0.055 + rand() * 0.08,
        duration: 0.55 + rand() * 0.68,
        delay: rand() * 2.0,
        brightness: 0.75 + rand() * 0.85,
        color: rand() < 0.45 ? [1.0, 0.82, 0.60] : [0.85, 0.91, 1.0],
      });
    }
    state.meteor = { active: true, elapsed: 0, items, duration: 4.5, seed };
    state.meteorPointCount = 0;
    state.nextAutoMeteor = state.animTime + 26 + autoRand() * 12;
    if (els.meteor) {
      els.meteor.classList.add('is-active');
      els.meteorLabel.textContent = '流星雨 · 进行中';
    }
    return true;
  }

  function stopMeteor() {
    state.meteor.active = false;
    state.meteor.elapsed = 0;
    state.meteor.items = [];
    state.meteorPointCount = 0;
    if (els.meteor) {
      els.meteor.classList.remove('is-active');
      els.meteorLabel.textContent = '触发流星雨';
    }
  }

  function updateMeteorBuffer(dt) {
    if (!state.meteor.active) {
      state.meteorPointCount = 0;
      return;
    }
    state.meteor.elapsed += dt;
    if (state.meteor.elapsed > state.meteor.duration) {
      stopMeteor();
      return;
    }
    const out = gfx.meteorData;
    const max = gfx.meteorMax;
    const trail = 28;
    let n = 0;
    for (const m of state.meteor.items) {
      const t = state.meteor.elapsed - m.delay;
      if (t < 0) continue;
      const p = t / m.duration;
      if (p > 1) continue;
      for (let k = 0; k < trail; k++) {
        const q = p - k * 0.018;
        if (q < 0) break;
        const ang = q * m.length;
        const dir = M.norm(M.add(M.scale(m.start, Math.cos(ang)), M.scale(m.tan, Math.sin(ang))));
        const head = Math.pow(1 - k / trail, 1.55) * (1 - 0.5 * p);
        const fade = head * m.brightness;
        const size = 2.0 + 3.8 * (1 - k / trail);
        const idx = n * 7;
        if (n >= max) break;
        out[idx] = dir[0] * 29.2;
        out[idx + 1] = dir[1] * 29.2;
        out[idx + 2] = dir[2] * 29.2;
        out[idx + 3] = m.color[0] * fade * 2.1;
        out[idx + 4] = m.color[1] * fade * 2.1;
        out[idx + 5] = m.color[2] * fade * 2.1;
        out[idx + 6] = size;
        n++;
      }
    }
    state.meteorPointCount = n;
    if (n > 0 && gfx.buffers.meteor) {
      const gl = state.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gfx.buffers.meteor);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, n * 7);
    }
  }

  /* ------------------------------------------------------------------ *
   * Interactions
   * ------------------------------------------------------------------ */

  const pointers = new Map();
  const drag = {
    active: false,
    moved: 0,
    startTime: 0,
    pinchStart: 0,
    pinchFov: 0,
  };

  function distanceBetween(p1, p2) {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  function pickAt(clientX, clientY) {
    const w = state.width, h = state.height;
    const x = (clientX / w) * 2 - 1;
    const y = 1 - (clientY / h) * 2;
    const fwd = getForward(state.yaw, state.pitch);
    const right = getRight(fwd);
    const up = M.cross(right, fwd);
    const tan = Math.tan(state.fov / 2);
    const dir = M.norm(M.add(fwd, M.add(M.scale(right, x * state.aspect * tan), M.scale(up, y * tan))));
    let best = -Infinity;
    let bestId = null;
    for (const c of DATA.constellations) {
      for (const s of c.stars) {
        const wd = M.applyColumns(s.eq, state.A, state.B, state.C);
        if (wd[1] < 0.01) continue;
        const d = M.dot(dir, wd);
        if (d > best) { best = d; bestId = c.id; }
      }
    }
    return best > Math.cos(3.4 * RAD) ? bestId : null;
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag.active = true;
      drag.moved = 0;
      drag.startTime = performance.now();
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      drag.pinchStart = distanceBetween(pts[0], pts[1]);
      drag.pinchFov = state.targetFov;
      drag.moved = 999;
    }
  }

  function onPointerMove(e) {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      if (drag.pinchStart > 0) {
        const d = distanceBetween(pts[0], pts[1]);
        if (d > 1) {
          const scale = drag.pinchStart / d;
          const next = clamp(drag.pinchFov * scale, 48 * RAD, 88 * RAD);
          state.targetFov = next;
          const fovInt = Math.round(state.fov * DEG);
          if (fovInt !== state._lastFovInt) updateStatus();
        }
      }
      drag.moved = 999;
      return;
    }

    if (!drag.active) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    state.targetYaw -= dx * 0.0034;
    state.targetPitch = clamp(state.targetPitch + dy * 0.0030, -0.32, 1.22);
  }

  function onPointerUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      const moved = drag.moved;
      const elapsed = performance.now() - drag.startTime;
      drag.active = false;
      if (moved < 6 && elapsed < 480) {
        const hit = pickAt(e.clientX, e.clientY);
        select(hit);
      }
    } else if (pointers.size === 1) {
      drag.moved = 999;
      drag.active = true;
      drag.startTime = performance.now();
    }
  }

  function onPointerCancel(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) drag.active = false;
  }

  function bindCanvas() {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', (e) => {
      if (pointers.size === 1 && e.pointerType === 'mouse' && drag.active) {
        // keep drag alive while the button is held; pointer capture handles it
      }
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      setFovTarget(state.targetFov + delta * 0.00062);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function onKeyDown(e) {
    const tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft': setYawTarget(state.targetYaw - 0.075); break;
      case 'ArrowRight': setYawTarget(state.targetYaw + 0.075); break;
      case 'ArrowUp': state.targetPitch = clamp(state.targetPitch + 0.055, -0.32, 1.22); break;
      case 'ArrowDown': state.targetPitch = clamp(state.targetPitch - 0.055, -0.32, 1.22); break;
      case '+':
      case '=': setFovTarget(state.targetFov - 2.5 * RAD); break;
      case '-':
      case '_': setFovTarget(state.targetFov + 2.5 * RAD); break;
      case '[': setHour(state.hour - 0.5); break;
      case ']': setHour(state.hour + 0.5); break;
      case 'c':
      case 'C': setConstellations(!state.showConstellations); break;
      case 'f':
      case 'F': setFrame(!state.showFrame); break;
      case 'a':
      case 'A': setAutoTour(!state.autoTour); break;
      case 'm':
      case 'M': triggerMeteor(); break;
      case 'r':
      case 'R': resetAll(); break;
      case 'Escape': select(null); break;
      default:
        if (/^[1-6]$/.test(e.key)) {
          const c = DATA.constellations[Number(e.key) - 1];
          if (c) select(c.id);
        } else {
          handled = false;
        }
    }
    if (handled) e.preventDefault();
  }

  function resetAll() {
    stopMeteor();
    setHour(DATA.meta.defaultHour);
    state.yaw = state.targetYaw = Math.PI;
    state.pitch = state.targetPitch = 0.35;
    state.fov = state.targetFov = 68 * RAD;
    state.camAngle = (210 * Math.PI) / 180;
    setAutoTour(!state.reducedMotion);
    setConstellations(true);
    setFrame(true);
    select(null);
    state.nextAutoMeteor = state.animTime + 28;
    updateStatus();
    return true;
  }

  /* ------------------------------------------------------------------ *
   * WebGL setup and render
   * ------------------------------------------------------------------ */

  function resize() {
    const w = Math.max(1, window.innerWidth || 1);
    const h = Math.max(1, window.innerHeight || 1);
    state.width = w;
    state.height = h;
    state.aspect = w / h;
    if (!state.gl) return;
    const gl = state.gl;
    const dw = Math.max(1, Math.round(w * state.dpr));
    const dh = Math.max(1, Math.round(h * state.dpr));
    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }
    gl.viewport(0, 0, dw, dh);
  }

  function setQuality(mode) {
    if (mode !== 'auto' && mode !== 'high' && mode !== 'low') return false;
    const base = window.devicePixelRatio || 1;
    state.autoQuality = mode === 'auto';
    state.quality = mode;
    if (mode === 'high') state.dpr = Math.min(base, 2);
    else if (mode === 'low') state.dpr = Math.min(base, 1);
    else state.dpr = Math.min(base, 2);
    resize();
    return true;
  }

  function setupGpu() {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    state.gl = gl;
    state.webgl2 = true;

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    state.renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    state.vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);

    gl.clearColor(0.01, 0.015, 0.03, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    const programs = gfx.programs;
    programs.sky = createProgram(gl, S.skyVertex, S.skyFragment, 'sky');
    programs.star = createProgram(gl, S.starVertex, S.starFragment, 'star');
    programs.line = createProgram(gl, S.lineVertex, S.lineFragment, 'line');
    programs.lit = createProgram(gl, S.litVertex, S.litFragment, 'lit');
    programs.ground = createProgram(gl, S.groundVertex, S.groundFragment, 'ground');
    programs.halo = createProgram(gl, S.haloVertex, S.haloFragment, 'halo');
    programs.point = createProgram(gl, S.pointVertex, S.pointFragment, 'point');
    programs.emissive = createProgram(gl, S.emissiveVertex, S.emissiveFragment, 'emissive');

    const geometry = buildSceneGeometry();
    const starData = gfx.starData;
    if (!starData) throw new Error('Star data was not prepared.');

    /* buffers */
    const buffers = gfx.buffers;
    buffers.ground = makeBuffer(gl, geometry.ground);
    buffers.lit = makeBuffer(gl, interleaveLit(geometry.lit));
    buffers.emissive = makeBuffer(gl, interleaveEmissive(geometry.emissive));
    buffers.floorRings = makeBuffer(gl, geometry.floorRings);
    buffers.domeRibs = makeBuffer(gl, geometry.domeRibs);
    buffers.detailPoints = makeBuffer(gl, geometry.detailPoints);
    buffers.constellationLines = makeBuffer(gl, gfx.lineData, gl.DYNAMIC_DRAW);
    buffers.starField = makeBuffer(gl, starData.field);
    buffers.constellationStars = makeBuffer(gl, starData.constellation);
    buffers.meteor = makeBuffer(gl, gfx.meteorData, gl.DYNAMIC_DRAW);

    /* sky quad */
    buffers.sky = makeBuffer(gl, new Float32Array([
      -1, -1, 1, -1, -1, 1, 1, 1,
    ]));
    gfx.vaos.sky = makeVAO(gl, [{ loc: 0, size: 2, stride: 8, offset: 0 }], buffers.sky);

    gfx.vaos.ground = makeVAO(gl, [{ loc: 0, size: 3, stride: 12, offset: 0 }], buffers.ground);
    gfx.vaos.lit = makeVAO(gl, [
      { loc: 0, size: 3, stride: 36, offset: 0 },
      { loc: 1, size: 3, stride: 36, offset: 12 },
      { loc: 2, size: 3, stride: 36, offset: 24 },
    ], buffers.lit);
    gfx.vaos.emissive = makeVAO(gl, [
      { loc: 0, size: 3, stride: 24, offset: 0 },
      { loc: 1, size: 3, stride: 24, offset: 12 },
    ], buffers.emissive);
    gfx.vaos.floorRings = makeVAO(gl, [{ loc: 0, size: 3, stride: 12, offset: 0 }], buffers.floorRings);
    gfx.vaos.domeRibs = makeVAO(gl, [{ loc: 0, size: 3, stride: 12, offset: 0 }], buffers.domeRibs);
    gfx.vaos.detailPoints = makeVAO(gl, [
      { loc: 0, size: 3, stride: 28, offset: 0 },
      { loc: 1, size: 3, stride: 28, offset: 12 },
      { loc: 2, size: 1, stride: 28, offset: 24 },
    ], buffers.detailPoints);
    gfx.vaos.constellationLines = makeVAO(gl, [{ loc: 0, size: 3, stride: 12, offset: 0 }], buffers.constellationLines);
    gfx.vaos.starField = makeVAO(gl, starAttrs(), buffers.starField);
    gfx.vaos.constellationStars = makeVAO(gl, starAttrs(), buffers.constellationStars);
    gfx.vaos.meteor = makeVAO(gl, [
      { loc: 0, size: 3, stride: 28, offset: 0 },
      { loc: 1, size: 3, stride: 28, offset: 12 },
      { loc: 2, size: 1, stride: 28, offset: 24 },
    ], buffers.meteor);

    /* halo quad */
    buffers.halo = makeBuffer(gl, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      1, -1, 1, 1, -1, 1,
    ]));
    gfx.vaos.halo = makeVAO(gl, [{ loc: 0, size: 2, stride: 8, offset: 0 }], buffers.halo);

    gfx.counts = {
      ground: geometry.ground.length / 3,
      lit: geometry.lit.count,
      emissive: geometry.emissive.count,
      floorRings: geometry.floorRings.length / 3,
      domeRibs: geometry.domeRibs.length / 3,
      detailPoints: geometry.detailPoints.length / 7,
      starField: starData.fieldCount,
      constellationStars: starData.constellationCount,
      constellationLines: gfx.lineVertexCount,
    };

    updateConstellationLines();
    resize();
    updateStatus();

    /* compile-time information for the QA surface */
    state.glVersion = gl.getParameter(gl.VERSION);
    state.glslVersion = gl.getParameter(gl.SHADING_LANGUAGE_VERSION);
    state.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  }

  function starAttrs() {
    return [
      { loc: 0, size: 3, stride: 40, offset: 0 },
      { loc: 1, size: 3, stride: 40, offset: 12 },
      { loc: 2, size: 1, stride: 40, offset: 24 },
      { loc: 3, size: 1, stride: 40, offset: 28 },
      { loc: 4, size: 1, stride: 40, offset: 32 },
      { loc: 5, size: 1, stride: 40, offset: 36 },
    ];
  }

  function interleaveLit(g) {
    const out = new Float32Array(g.count * 9);
    for (let i = 0; i < g.count; i++) {
      out[i * 9] = g.positions[i * 3];
      out[i * 9 + 1] = g.positions[i * 3 + 1];
      out[i * 9 + 2] = g.positions[i * 3 + 2];
      out[i * 9 + 3] = g.normals[i * 3];
      out[i * 9 + 4] = g.normals[i * 3 + 1];
      out[i * 9 + 5] = g.normals[i * 3 + 2];
      out[i * 9 + 6] = g.colors[i * 3];
      out[i * 9 + 7] = g.colors[i * 3 + 1];
      out[i * 9 + 8] = g.colors[i * 3 + 2];
    }
    return out;
  }

  function interleaveEmissive(g) {
    const out = new Float32Array(g.count * 6);
    for (let i = 0; i < g.count; i++) {
      out[i * 6] = g.positions[i * 3];
      out[i * 6 + 1] = g.positions[i * 3 + 1];
      out[i * 6 + 2] = g.positions[i * 3 + 2];
      out[i * 6 + 3] = g.normals[i * 3];
      out[i * 6 + 4] = g.normals[i * 3 + 1];
      out[i * 6 + 5] = g.normals[i * 3 + 2];
    }
    return out;
  }

  function render(now) {
    const gl = state.gl;
    if (!gl) return;
    const raw = (now - state._lastNow) / 1000;
    state._lastNow = now;
    const rawSeconds = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    const rawClamped = Math.min(rawSeconds, 0.5);
    const dt = Math.min(rawSeconds, 0.05);

    if (rawSeconds > 0.5 || document.hidden) {
      state._fpsTime = 0;
      state._fpsFrames = 0;
    }

    state.animTime += dt;

    if (state.autoTour) {
      state.camAngle = wrap360(state.camAngle + dt * 0.011);
    }
    if (state.autoTour && !state.reducedMotion && !state.meteor.active && state.animTime >= state.nextAutoMeteor) {
      triggerMeteor();
    }

    const k = state.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    state.yaw += (state.targetYaw - state.yaw) * k;
    state.pitch += (state.targetPitch - state.pitch) * k;
    state.fov += (state.targetFov - state.fov) * k;
    state.pitch = clamp(state.pitch, -0.32, 1.22);
    state.fov = clamp(state.fov, 48 * RAD, 88 * RAD);

    const fovInt = Math.round(state.fov * DEG);
    if (fovInt !== state._lastFovInt) updateStatus();

    const fwd = getForward(state.yaw, state.pitch);
    const right = getRight(fwd);
    const up = M.cross(right, fwd);
    const eye = [Math.sin(state.camAngle) * 2.4, 1.5, Math.cos(state.camAngle) * 2.4];
    const view = M.lookAt(eye, [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]], [0, 1, 0]);
    const proj = M.perspective(state.fov, state.aspect, 0.05, 80);
    const viewProj = M.mul(proj, view);
    state.viewProj = viewProj;
    const tanHalf = Math.tan(state.fov / 2);

    updateMeteorBuffer(dt);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    /* 1 — procedural sky */
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    {
      const p = gfx.programs.sky;
      gl.useProgram(p.prog);
      gl.uniform3fv(p.u.uForward, fwd);
      gl.uniform3fv(p.u.uRight, right);
      gl.uniform3fv(p.u.uUp, up);
      gl.uniform3fv(p.u.uA, state.A);
      gl.uniform3fv(p.u.uB, state.B);
      gl.uniform3fv(p.u.uC, state.C);
      gl.uniform3fv(p.u.uGalPole, gal.pole);
      gl.uniform3fv(p.u.uGalCenter, gal.center);
      gl.uniform1f(p.u.uTanHalf, tanHalf);
      gl.uniform1f(p.u.uAspect, state.aspect);
      gl.bindVertexArray(gfx.vaos.sky);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    /* 2 — ground */
    {
      const p = gfx.programs.ground;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.bindVertexArray(gfx.vaos.ground);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, gfx.counts.ground);
    }

    /* 3 — opaque lit geometry */
    {
      const p = gfx.programs.lit;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniform3fv(p.u.uCamPos, eye);
      gl.uniform3fv(p.u.uLightPos, [0, 1.76, 0]);
      gl.uniform3fv(p.u.uLightColor, [1.0, 0.72, 0.42]);
      gl.uniform3fv(p.u.uAmbient, [0.075, 0.085, 0.11]);
      gl.uniform3fv(p.u.uDirColor, [0.34, 0.42, 0.62]);
      gl.uniform3fv(p.u.uRimColor, [0.25, 0.32, 0.5]);
      gl.bindVertexArray(gfx.vaos.lit);
      gl.drawArrays(gl.TRIANGLES, 0, gfx.counts.lit);
    }

    /* 4 — glowing star ball */
    {
      const p = gfx.programs.emissive;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniform3fv(p.u.uCamPos, eye);
      gl.uniform3fv(p.u.uColor, [0.82, 0.62, 0.38]);
      gl.bindVertexArray(gfx.vaos.emissive);
      gl.drawArrays(gl.TRIANGLES, 0, gfx.counts.emissive);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);

    /* 5 — corona around the star ball */
    {
      const p = gfx.programs.halo;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniform3fv(p.u.uCenter, [0, 1.76, 0]);
      gl.uniform3fv(p.u.uRight, right);
      gl.uniform3fv(p.u.uUp, up);
      gl.uniform1f(p.u.uSize, 0.60);
      gl.uniform3fv(p.u.uColor, [0.26, 0.18, 0.095]);
      gl.bindVertexArray(gfx.vaos.halo);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* 6 — line layers */
    {
      const p = gfx.programs.line;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);

      gl.uniform3fv(p.u.uColor, [0.11, 0.15, 0.24]);
      gl.uniform1f(p.u.uAltFade, 0);
      gl.bindVertexArray(gfx.vaos.floorRings);
      gl.drawArrays(gl.LINES, 0, gfx.counts.floorRings);

      if (state.showFrame) {
        gl.uniform3fv(p.u.uColor, [0.105, 0.14, 0.235]);
        gl.uniform1f(p.u.uAltFade, 1);
        gl.bindVertexArray(gfx.vaos.domeRibs);
        gl.drawArrays(gl.LINES, 0, gfx.counts.domeRibs);
      }

      if (state.showConstellations) {
        gl.uniform1f(p.u.uAltFade, 1);
        gl.bindVertexArray(gfx.vaos.constellationLines);
        for (const c of DATA.constellations) {
          const range = gfx.lineGroupRanges[c.id];
          gl.uniform3fv(p.u.uColor, [0.62, 0.44, 0.24]);
          gl.drawArrays(gl.LINES, range.start, range.count);
        }
        if (state.selected) {
          const range = gfx.lineGroupRanges[state.selected];
          if (range) {
            gl.uniform3fv(p.u.uColor, [0.58, 0.98, 0.86]);
            gl.drawArrays(gl.LINES, range.start, range.count);
          }
        }
      }
    }

    /* 7 — stars */
    {
      const p = gfx.programs.star;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniformMatrix3fv(p.u.uM, false, state.Mmat);
      gl.uniform1f(p.u.uTime, state.animTime);
      gl.uniform1f(p.u.uTwinkle, state.reducedMotion ? 0.035 : 0.23);
      gl.uniform1f(p.u.uDpr, state.dpr);
      gl.uniform1f(p.u.uZoom, clamp(Math.tan(34 * RAD) / Math.tan(state.fov / 2), 0.65, 1.75));
      gl.uniform1f(p.u.uBoost, 1.0);
      gl.bindVertexArray(gfx.vaos.starField);
      gl.drawArrays(gl.POINTS, 0, gfx.counts.starField);
      gl.bindVertexArray(gfx.vaos.constellationStars);
      gl.drawArrays(gl.POINTS, 0, gfx.counts.constellationStars);
      if (state.selected) {
        const range = gfx.starRanges[state.selected];
        if (range) {
          gl.uniform1f(p.u.uBoost, 1.85);
          gl.drawArrays(gl.POINTS, range.start, range.count);
          gl.uniform1f(p.u.uBoost, 1.0);
        }
      }
    }

    /* 8 — small emissive details */
    {
      const p = gfx.programs.point;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniform1f(p.u.uDpr, state.dpr);
      gl.bindVertexArray(gfx.vaos.detailPoints);
      gl.drawArrays(gl.POINTS, 0, gfx.counts.detailPoints);
    }

    /* 9 — meteors */
    if (state.meteorPointCount > 0) {
      const p = gfx.programs.point;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(p.u.uViewProj, false, viewProj);
      gl.uniform1f(p.u.uDpr, state.dpr);
      gl.bindVertexArray(gfx.vaos.meteor);
      gl.drawArrays(gl.POINTS, 0, state.meteorPointCount);
    }

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    updateLabels();

    state.frames++;
    state._fpsFrames++;
    state._fpsTime += rawClamped;
    if (state._fpsTime >= 0.5) {
      state.fps = state._fpsFrames / state._fpsTime;
      state._fpsFrames = 0;
      state._fpsTime = 0;
      if (state.autoQuality && state.quality === 'auto' && state.dpr > 1.01) {
        if (state.fps < 27) state._lowFpsStreak++;
        else if (state.fps >= 32) state._lowFpsStreak = 0;
        if (state._lowFpsStreak >= 3) {
          state.dpr = 1;
          state.quality = 'low';
          state._lowFpsStreak = 0;
          resize();
        }
      }
    }

    if (!state.ready) {
      state.ready = true;
      state.readyMs = performance.now() - state.initStart;
      document.body.classList.add('is-ready');
    }
    requestAnimationFrame(render);
  }

  function loop(now) {
    try {
      render(now);
    } catch (err) {
      state.error = err && err.message ? err.message : String(err);
      state.errors.push(state.error);
      showFallback('渲染中断：' + state.error);
    }
  }

  function startRender() {
    state._lastNow = performance.now();
    requestAnimationFrame(loop);
  }

  function showFallback(message) {
    if (els.fallback) {
      els.fallback.hidden = false;
      if (els.fallbackMessage) els.fallbackMessage.textContent = message;
    }
    if (!state.error) state.error = message;
    state.ready = false;
  }

  /* ------------------------------------------------------------------ *
   * QA surface
   * ------------------------------------------------------------------ */

  function getState() {
    return {
      version: '1.0.0',
      ready: state.ready,
      webgl2: state.webgl2,
      error: state.error,
      hour: Number(state.hour.toFixed(2)),
      timeLabel: formatHours(state.hour),
      lstHours: Number(state.lstHours.toFixed(3)),
      lstLabel: formatHours(state.lstHours),
      yawDeg: Number((wrap360(state.yaw) * DEG).toFixed(2)),
      pitchDeg: Number((state.pitch * DEG).toFixed(2)),
      fovDeg: Number((state.fov * DEG).toFixed(2)),
      cameraAngleDeg: Number((wrap360(state.camAngle) * DEG).toFixed(2)),
      autoTour: state.autoTour,
      showConstellations: state.showConstellations,
      showFrame: state.showFrame,
      selected: state.selected,
      visible: state.visibleIds.slice(),
      visibleCount: state.visibleIds.length,
      starCount: state.starCount,
      constellationCount: state.constellationCount,
      meteorActive: state.meteor.active,
      meteorPoints: state.meteorPointCount,
      frames: state.frames,
      fps: Number(state.fps.toFixed(1)),
      quality: state.quality,
      dpr: state.dpr,
      width: state.width,
      height: state.height,
      aspect: Number(state.aspect.toFixed(4)),
      reducedMotion: state.reducedMotion,
      renderer: state.renderer,
      vendor: state.vendor,
      readyMs: Math.round(state.readyMs),
      errors: state.errors.slice(),
    };
  }

  function setView(v) {
    if (!v || typeof v !== 'object') return false;
    if (typeof v.yawDeg === 'number' && Number.isFinite(v.yawDeg)) {
      state.yaw = wrap360(v.yawDeg * RAD);
      state.targetYaw = state.yaw;
    }
    if (typeof v.pitchDeg === 'number' && Number.isFinite(v.pitchDeg)) {
      state.pitch = clamp(v.pitchDeg * RAD, -0.32, 1.22);
      state.targetPitch = state.pitch;
    }
    if (typeof v.fovDeg === 'number' && Number.isFinite(v.fovDeg)) {
      state.fov = clamp(v.fovDeg * RAD, 48 * RAD, 88 * RAD);
      state.targetFov = state.fov;
    }
    if (typeof v.cameraAngleDeg === 'number' && Number.isFinite(v.cameraAngleDeg)) {
      state.camAngle = wrap360(v.cameraAngleDeg * RAD);
    }
    updateStatus();
    return true;
  }

  function getMetrics() {
    return {
      webgl2: state.webgl2,
      glVersion: state.glVersion || null,
      glslVersion: state.glslVersion || null,
      renderer: state.renderer,
      vendor: state.vendor,
      maxTextureSize: state.maxTextureSize || null,
      starCount: state.starCount,
      constellationCount: state.constellationCount,
      counts: gfx.counts || null,
      errors: state.errors.slice(),
    };
  }

  const api = {
    version: '1.0.0',
    getState,
    getMetrics,
    setHour,
    setView,
    select,
    clearSelection: () => select(null),
    triggerMeteor,
    setAutoTour,
    setConstellations,
    setFrame,
    setQuality,
    reset: resetAll,
    focusPreset,
    // static data for verifiers (not fetched at runtime)
    data: DATA,
  };
  window.__STAR_DOME__ = api;

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  state.nextAutoMeteor = 28;
  state.lstHours = computeLst();
  updateBasis();
  gfx.starData = generateStarBuffers();
  state.starCount = gfx.starData.fieldCount + gfx.starData.constellationCount;
  state.labelStars = gfx.starData.labelStars;
  gfx.starRanges = gfx.starData.ranges;
  prepareConstellationLines();
  buildUi();
  bindCanvas();
  computeVisibility();
  updateConstellationLines();

  els.toggleAuto.checked = !state.reducedMotion;
  state.autoTour = !state.reducedMotion;
  setHour(DATA.meta.defaultHour);
  select(null);
  updateStatus();

  if (reducedQuery.addEventListener) {
    reducedQuery.addEventListener('change', (ev) => {
      state.reducedMotion = ev.matches;
      if (ev.matches) {
        setAutoTour(false);
      }
    });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    state._fpsTime = 0;
    state._fpsFrames = 0;
    state._lastNow = performance.now();
  });

  try {
    setupGpu();
    startRender();
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    state.error = message;
    state.errors.push(message);
    showFallback('无法启动 WebGL2 场景：' + message);
  }
})();
