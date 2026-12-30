/* CAELUM / 星穹 — small dependency-free math helpers (column-major mat4). */
(function (global) {
  'use strict';

  const M = {};

  M.deg = (r) => (r * 180) / Math.PI;
  M.rad = (d) => (d * Math.PI) / 180;
  M.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  M.lerp = (a, b, t) => a + (b - a) * t;
  M.smoothstep = (a, b, x) => {
    const t = M.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  M.add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  M.sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  M.scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  M.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  M.cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  M.length = (a) => Math.hypot(a[0], a[1], a[2]);
  M.norm = (a) => {
    const l = M.length(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  M.identity = () => [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];

  M.mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return o;
  };

  M.perspective = (fovy, aspect, near, far) => {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ];
  };

  M.lookAt = (eye, target, up) => {
    const z = M.norm(M.sub(eye, target));
    const x = M.norm(M.cross(up, z));
    const y = M.cross(z, x);
    return [
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -M.dot(x, eye), -M.dot(y, eye), -M.dot(z, eye), 1,
    ];
  };

  M.transformPoint = (m, v) => {
    const x = v[0], y = v[1], z = v[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [
      (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
      w,
    ];
  };

  M.applyColumns = (eq, A, B, C) => [
    A[0] * eq[0] + B[0] * eq[1] + C[0] * eq[2],
    A[1] * eq[0] + B[1] * eq[1] + C[1] * eq[2],
    A[2] * eq[0] + B[2] * eq[1] + C[2] * eq[2],
  ];

  /* Equatorial (RA hours, Dec degrees) -> equatorial unit vector. */
  M.eqFromRaDec = (raHours, decDeg) => {
    const ra = M.rad(raHours * 15);
    const dec = M.rad(decDeg);
    const c = Math.cos(dec);
    return [c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec)];
  };

  /* Seeded PRNG (mulberry32). */
  M.prng = (seed) => {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* Box-Muller normal, deterministic. */
  M.gauss = (rand) => {
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  global.CaelumMath = M;
})(window);
