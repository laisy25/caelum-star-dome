/* CAELUM / 星穹 — GLSL ES 3.00 sources (original). */
(function (global) {
  'use strict';

  const S = {};

  S.skyVertex = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  S.skyFragment = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 outColor;

uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uGalPole;
uniform vec3 uGalCenter;
uniform float uTanHalf;
uniform float uAspect;
uniform float uTime;

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash13(i);
  float b = hash13(i + vec3(1.0, 0.0, 0.0));
  float c = hash13(i + vec3(0.0, 1.0, 0.0));
  float d = hash13(i + vec3(1.0, 1.0, 0.0));
  float e = hash13(i + vec3(0.0, 0.0, 1.0));
  float g = hash13(i + vec3(1.0, 0.0, 1.0));
  float h = hash13(i + vec3(0.0, 1.0, 1.0));
  float k = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(a, b, f.x), mix(c, d, f.x), f.y),
    mix(mix(e, g, f.x), mix(h, k, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.07 + vec3(1.7, 9.2, 4.3);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec3 d = normalize(uForward + uRight * (vNdc.x * uAspect * uTanHalf) + uUp * (vNdc.y * uTanHalf));

  // World -> equatorial: A, B, C are the columns of the orthonormal eq->world map.
  vec3 eq = vec3(dot(uA, d), dot(uB, d), dot(uC, d));

  float b = dot(eq, uGalPole);
  float core = dot(eq, uGalCenter);

  // Low-altitude gradient.
  float h = clamp(d.y, 0.0, 1.0);
  vec3 zenith = vec3(0.006, 0.010, 0.022);
  vec3 horizon = vec3(0.020, 0.030, 0.055);
  vec3 sky = mix(horizon, zenith, pow(h, 0.55));

  // Warm/cool airglow and a faint horizon light-pollution band.
  sky += vec3(0.050, 0.031, 0.055) * exp(-h * 13.0) * 0.55;
  sky += vec3(0.008, 0.028, 0.038) * exp(-pow((h - 0.16) / 0.13, 2.0)) * 0.9;

  // Milky Way: a gaussian band with layered fractal cloud structure,
  // a dark dust lane, and a warmer galactic bulge near the centre.
  float bandWide = exp(-(b * b) / (2.0 * 0.31 * 0.31));
  float bandNarrow = exp(-(b * b) / (2.0 * 0.105 * 0.105));
  float coreMask = smoothstep(-0.25, 0.95, core);
  vec3 bandColor = mix(vec3(0.16, 0.23, 0.42), vec3(0.52, 0.36, 0.29), 0.35 + 0.4 * coreMask);
  bandColor = mix(bandColor, vec3(0.34, 0.27, 0.49), 0.22);

  if (bandWide > 0.01) {
    float n1 = fbm(eq * 4.6 + vec3(1.3, 0.7, 2.9));
    float n2 = fbm(eq * 11.0 + vec3(4.1, 2.2, 0.4));
    float dust = smoothstep(0.49, 0.72, fbm(eq * 7.4 + vec3(3.2, 0.4, 5.0)));
    float density = bandWide * (0.22 + 0.78 * n1) * (0.45 + 0.55 * bandNarrow) * (1.0 - 0.62 * dust);
    density *= 0.62 + 0.38 * coreMask;
    sky += bandColor * density * 0.62;
    sky += vec3(0.10, 0.13, 0.22) * bandWide * n2 * 0.07;
    // unresolved star dust, very faint and granular
    sky += bandColor * bandNarrow * smoothstep(0.60, 0.92, n2) * 0.22;
  }

  // A isolated soft glow at the galactic core.
  sky += vec3(0.42, 0.30, 0.22) * pow(max(core, 0.0), 9.0) * 0.16;

  // Below the horizon: deep ground haze that blends into the far floor.
  vec3 ground = vec3(0.007, 0.010, 0.017);
  sky = mix(ground, sky, smoothstep(-0.015, 0.002, d.y));

  // Fine film dither to avoid 8-bit banding.
  float dither = (hash13(vec3(gl_FragCoord.xy, 17.0)) - 0.5) / 255.0;
  sky += dither;

  outColor = vec4(sky, 1.0);
}`;

  S.starVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aEq;
layout(location = 1) in vec3 aColor;
layout(location = 2) in float aSize;
layout(location = 3) in float aBright;
layout(location = 4) in float aTwinkle;
layout(location = 5) in float aPhase;

uniform mat4 uViewProj;
uniform mat3 uM;
uniform float uTime;
uniform float uTwinkle;
uniform float uDpr;
uniform float uZoom;
uniform float uBoost;

out vec3 vColor;
out float vSpike;

void main() {
  vec3 worldDir = normalize(uM * aEq);
  vec3 world = worldDir * 30.0;
  gl_Position = uViewProj * vec4(world, 1.0);

  float altitudeFade = smoothstep(-0.015, 0.15, worldDir.y) * 0.86 + 0.14;
  float tw = 1.0 + uTwinkle * aTwinkle * sin(uTime * (0.55 + aPhase * 1.45) + aPhase * 6.2831853);
  vColor = aColor * aBright * altitudeFade * tw * uBoost;
  vSpike = smoothstep(4.2, 7.6, aSize);
  gl_PointSize = clamp(aSize * uDpr * uZoom, 1.0, 24.0);
}`;

  S.starFragment = `#version 300 es
precision highp float;
in vec3 vColor;
in float vSpike;
out vec4 outColor;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 5.2);
  float glow = exp(-r2 * 1.9) * 0.22;
  float cross = (
    exp(-abs(p.x) * 13.0) * exp(-abs(p.y) * 2.8) +
    exp(-abs(p.y) * 13.0) * exp(-abs(p.x) * 2.8)
  ) * 0.34 * vSpike;
  float a = core + glow + cross;
  if (a < 0.002) discard;
  outColor = vec4(vColor * a, 1.0);
}`;

  S.lineVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
out float vAlt;
void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);
  vAlt = normalize(aPos).y;
}`;

  S.lineFragment = `#version 300 es
precision highp float;
in float vAlt;
uniform vec3 uColor;
uniform float uAltFade;
out vec4 outColor;
void main() {
  float fade = mix(1.0, smoothstep(-0.02, 0.075, vAlt), uAltFade);
  outColor = vec4(uColor * fade, 1.0);
}`;

  S.litVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vNormal;
out vec3 vColor;
void main() {
  vPos = aPos;
  vNormal = aNormal;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  S.litFragment = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNormal;
in vec3 vColor;
uniform vec3 uCamPos;
uniform vec3 uLightPos;
uniform vec3 uLightColor;
uniform vec3 uAmbient;
uniform vec3 uDirColor;
uniform vec3 uRimColor;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal);
  vec3 toLight = uLightPos - vPos;
  float dist = length(toLight);
  vec3 L = toLight / max(dist, 0.0001);
  float att = 1.0 / (1.0 + dist * dist * 0.38);
  float ndl = max(dot(N, L), 0.0);
  float ndd = max(dot(N, normalize(vec3(0.0, 1.0, 0.15))), 0.0);
  vec3 V = normalize(uCamPos - vPos);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  vec3 col = vColor * (uAmbient + uDirColor * ndd * 0.42 + uLightColor * ndl * att * 2.0);
  col += uRimColor * rim * (0.055 + 0.11 * ndd);
  outColor = vec4(col, 1.0);
}`;

  S.groundVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
out vec3 vPos;
void main() {
  vPos = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  S.groundFragment = `#version 300 es
precision highp float;
in vec3 vPos;
out vec4 outColor;
void main() {
  float r = length(vPos.xz);
  vec3 nearCol = vec3(0.022, 0.029, 0.046);
  vec3 farCol = vec3(0.007, 0.010, 0.017);
  vec3 col = mix(nearCol, farCol, smoothstep(1.0, 25.0, r));
  col += vec3(0.030, 0.020, 0.011) * exp(-r * 0.42);
  // faint radial sheen from the projector
  col += vec3(0.010, 0.013, 0.022) * smoothstep(0.0, 9.0, r) * exp(-r * 0.18);
  outColor = vec4(col, 1.0);
}`;

  S.haloVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aUv;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uSize;
out vec2 vUv;
void main() {
  vUv = aUv;
  vec3 world = uCenter + uRight * (aUv.x * uSize) + uUp * (aUv.y * uSize);
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

  S.haloFragment = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uColor;
out vec4 outColor;
void main() {
  float r = length(vUv);
  float a = exp(-r * r * 4.2) * (1.0 - smoothstep(0.72, 1.0, r));
  a += exp(-r * r * 16.0) * 0.35;
  outColor = vec4(uColor * a, 1.0);
}`;

  S.pointVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
layout(location = 2) in float aSize;
uniform mat4 uViewProj;
uniform float uDpr;
out vec3 vColor;
void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);
  gl_PointSize = clamp(aSize * uDpr, 1.0, 18.0);
  vColor = aColor;
}`;

  S.pointFragment = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 4.6) + exp(-r2 * 1.8) * 0.18;
  outColor = vec4(vColor * a, 1.0);
}`;

  S.emissiveVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vNormal;
void main() {
  vPos = aPos;
  vNormal = aNormal;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  S.emissiveFragment = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNormal;
uniform vec3 uCamPos;
uniform vec3 uColor;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vPos);
  float face = max(dot(N, V), 0.0);
  float center = pow(face, 2.2);
  vec3 col = uColor * (0.52 + 0.48 * center);
  outColor = vec4(col, 1.0);
}`;

  global.CaelumShaders = S;
})(window);
