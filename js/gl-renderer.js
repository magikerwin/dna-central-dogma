/**
 * gl-renderer.js — Cryo-EM Subsurface Bioluminescence & GPU Ray-Marched
 * Smooth-SDF WebGL2 Molecular Renderer (zero dependencies, 2D fallback).
 *
 * Rendering Pipeline:
 *   Pass 0: Abyssal Cryo-EM backdrop with aqueous caustic shimmer & thermal tint
 *   Pass 1: Instanced opaque cylinders (subsurface wrap + wet specular)
 *   Pass 2: Instanced opaque spheres (nucleotides, phosphates, amino acids)
 *   Pass 3: Sorted translucent Fresnel spheres (bokeh, contact halos, sticky patch)
 *   Pass 4: GPU ray-marched smooth-SDF (smin) enzyme envelope with X-Ray active-site
 *           cutaway and pixel-exact gl_FragDepth occlusion against interior atoms
 */

const MAX_SPHERES = 3072;
const MAX_CYLS = 3072;
const MAX_TRANS = 256;
const MAX_SDF_LOBES = 24;

const SPHERE_STRIDE = 10; // px, py, pz, radius, r, g, b, rough, emissive, alpha
const CYL_STRIDE = 12;    // ax, ay, az, bx, by, bz, radius, r, g, b, emissive, alpha

// ── Matrix Math (column-major Float32Array, zero allocations) ──

export function mat4Perspective(out, fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(out, eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-6) { xx = 1; xy = 0; xz = 0; }
  else { xx /= len; xy /= len; xz /= len; }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Mul(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

// ── Procedural Unit Meshes ──

function createUnitSphere(latBands = 14, lonBands = 20) {
  const verts = [];
  const indices = [];
  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      verts.push(Math.cos(phi) * sinT, cosT, Math.sin(phi) * sinT);
    }
  }
  const stride = lonBands + 1;
  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const a = lat * stride + lon;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(indices) };
}

function createUnitCylinder(radialSegs = 12) {
  const verts = [];
  const norms = [];
  const indices = [];
  for (let i = 0; i <= radialSegs; i++) {
    const a = (i * 2 * Math.PI) / radialSegs;
    const cx = Math.cos(a), cy = Math.sin(a);
    verts.push(cx, cy, 0); norms.push(cx, cy, 0);
    verts.push(cx, cy, 1); norms.push(cx, cy, 0);
  }
  for (let i = 0; i < radialSegs; i++) {
    const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    indices.push(b0, b1, t0, t0, b1, t1);
  }
  const baseIdx = verts.length / 3;
  verts.push(0, 0, 0); norms.push(0, 0, -1);
  verts.push(0, 0, 1); norms.push(0, 0, 1);
  const ringStart = baseIdx + 2;
  for (let i = 0; i <= radialSegs; i++) {
    const a = (i * 2 * Math.PI) / radialSegs;
    const cx = Math.cos(a), cy = Math.sin(a);
    verts.push(cx, cy, 0); norms.push(0, 0, -1);
    verts.push(cx, cy, 1); norms.push(0, 0, 1);
  }
  for (let i = 0; i < radialSegs; i++) {
    const b0 = ringStart + i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    indices.push(baseIdx, b1, b0);
    indices.push(baseIdx + 1, t0, t1);
  }
  return {
    vertices: new Float32Array(verts),
    normals: new Float32Array(norms),
    indices: new Uint16Array(indices),
  };
}

function createUnitBox() {
  // [0..1]^3 box vertices & CCW triangles
  const vertices = new Float32Array([
    0, 0, 0,  1, 0, 0,  1, 1, 0,  0, 1, 0,
    0, 0, 1,  1, 0, 1,  1, 1, 1,  0, 1, 1,
  ]);
  const indices = new Uint16Array([
    0, 2, 1, 0, 3, 2, // -Z
    4, 5, 6, 4, 6, 7, // +Z
    0, 4, 7, 0, 7, 3, // -X
    1, 2, 6, 1, 6, 5, // +X
    0, 1, 5, 0, 5, 4, // -Y
    3, 7, 6, 3, 6, 2, // +Y
  ]);
  return { vertices, indices };
}

// ── GLSL ES 300 Shaders ──

const BG_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.9999, 1.0);
}
`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uTempNorm;
uniform vec2 uRes;
uniform vec2 uParallax;
out vec4 outColor;

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  float r = length(p);

  // Subtle upward thermal convection shimmer above ~63°C in Melt
  float heatShimmer = smoothstep(0.55, 1.0, uTempNorm);
  vec2 pWarp = p;
  pWarp.x += sin(p.y * 16.0 - uTime * 3.8 + p.x * 5.0) * 0.008 * heatShimmer;

  // Abyssal Cryo-EM gradient (deep linear values before 1/2.2 gamma lift)
  vec3 edgeCol = mix(vec3(0.003, 0.007, 0.016), vec3(0.018, 0.005, 0.008), uTempNorm * 0.80);
  vec3 coreCol = mix(vec3(0.012, 0.032, 0.062), vec3(0.052, 0.018, 0.012), uTempNorm * 0.72);
  vec3 col = mix(coreCol, edgeCol, smoothstep(0.05, 0.88, r));

  // Soft aqueous caustic shimmer with genuine camera/tilt parallax
  vec2 pc = pWarp + uParallax * 0.14;
  float t = uTime * 0.35;
  float w1 = sin(pc.x * 5.2 + t + cos(pc.y * 4.4 - t * 0.8));
  float w2 = sin(pc.y * 6.0 - t * 0.7 + cos(pc.x * 4.8 + t * 0.6));
  float caustic = pow(clamp(0.5 + 0.5 * (w1 * w2), 0.0, 1.0), 4.0);
  vec3 causticCol = mix(vec3(0.025, 0.14, 0.24), vec3(0.22, 0.07, 0.03), uTempNorm);
  col += causticCol * caustic * 0.095 * (1.0 - smoothstep(0.15, 0.92, r));

  // Subtle diagonal volumetric Cryo-EM light shafts from upper-left key light
  vec2 ps = pWarp + uParallax * 0.18;
  float shaftCoord = dot(ps, vec2(-0.62, 0.78));
  float shaftWave = 0.5 + 0.5 * sin(shaftCoord * 8.5 + uTime * 0.18 + sin(shaftCoord * 3.2 - uTime * 0.12));
  float shaftMask = smoothstep(-0.3, 0.85, ps.y - ps.x * 0.35) * (1.0 - smoothstep(0.2, 1.05, r));
  vec3 shaftCol = mix(vec3(0.16, 0.52, 0.78), vec3(0.75, 0.28, 0.12), uTempNorm * 0.65);
  col += shaftCol * pow(shaftWave, 3.0) * shaftMask * 0.018;

  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}
`;

const SPHERE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec4 aPosRad;
layout(location = 2) in vec4 aColorRough;
layout(location = 3) in vec2 aEmissAlpha;

uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vColor;
out float vRough;
out float vEmissive;
out float vAlpha;

void main() {
  vec3 worldPos = aPosRad.xyz + aLocalPos * aPosRad.w;
  vWorldPos = worldPos;
  vNormal = aLocalPos;
  vColor = aColorRough.rgb;
  vRough = aColorRough.w;
  vEmissive = aEmissAlpha.x;
  vAlpha = aEmissAlpha.y;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const CYL_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec3 aLocalNorm;
layout(location = 2) in vec3 aStart;
layout(location = 3) in vec3 aEnd;
layout(location = 4) in float aRadius;
layout(location = 5) in vec3 aColor;
layout(location = 6) in vec2 aEmissAlpha;

uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vColor;
out float vRough;
out float vEmissive;
out float vAlpha;

void main() {
  vec3 axis = aEnd - aStart;
  float len = max(length(axis), 0.0001);
  vec3 fwd = axis / len;
  vec3 refUp = abs(fwd.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 right = normalize(cross(refUp, fwd));
  vec3 up = cross(fwd, right);

  vec3 worldPos = aStart
    + right * (aLocalPos.x * aRadius)
    + up    * (aLocalPos.y * aRadius)
    + fwd   * (aLocalPos.z * len);

  vec3 worldNorm = normalize(
    right * aLocalNorm.x +
    up    * aLocalNorm.y +
    fwd   * aLocalNorm.z
  );

  vWorldPos = worldPos;
  vNormal = worldNorm;
  vColor = aColor;
  vRough = 0.28;
  vEmissive = aEmissAlpha.x;
  vAlpha = aEmissAlpha.y;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const MOLECULAR_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vColor;
in float vRough;
in float vEmissive;
in float vAlpha;

uniform vec3 uCamPos;
uniform vec3 uFogColor;

out vec4 outColor;

vec3 acesTone(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);

  vec3 Lkey  = normalize(vec3(0.55, 0.74, 0.62));
  vec3 Lfill = normalize(vec3(-0.74, -0.22, 0.58));
  vec3 Lrim  = normalize(vec3(-0.22, 0.52, -0.82));

  // Subsurface wrap + back-lit translucency for Cryo-EM organic sheen
  float diffKey  = clamp((dot(N, Lkey) + 0.34) / 1.34, 0.0, 1.0);
  float diffFill = max(dot(N, Lfill), 0.0);
  float sssBack  = pow(clamp(dot(V, -Lkey) * 0.5 + 0.5, 0.0, 1.0), 2.8) * (1.0 - max(dot(N, Lkey), 0.0));

  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(vec3(0.05, 0.08, 0.12), vec3(0.14, 0.19, 0.25), hemi);

  // Dual specular: crisp wet clear-coat + soft satin lobe
  vec3 H = normalize(Lkey + V);
  float shininess = mix(116.0, 18.0, clamp(vRough, 0.0, 1.0));
  float specTight = pow(max(dot(N, H), 0.0), shininess) * mix(0.75, 0.18, vRough);
  float specSoft  = pow(max(dot(N, H), 0.0), 16.0) * 0.14;

  // Grazing bioluminescent Fresnel rim
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  float diffRim = max(dot(N, Lrim), 0.0);

  vec3 lit = vColor * (ambient + diffKey * vec3(1.04, 1.01, 0.96) + diffFill * vec3(0.24, 0.48, 0.68) + sssBack * 0.42)
           + vec3(0.95, 0.98, 1.0) * (specTight + specSoft)
           + mix(vColor * 1.35, vec3(0.82, 0.94, 1.0), 0.24) * (fresnel * (vAlpha < 0.95 ? 0.90 : 0.36) + diffRim * 0.18)
           + vColor * vEmissive;

  // Atmospheric Cryo-EM depth fog
  float dist = length(uCamPos - vWorldPos);
  float fog = clamp((dist - 19.0) / 30.0, 0.0, 0.72);
  lit = mix(lit, uFogColor, fog * fog);

  float finalAlpha = vAlpha;
  if (vAlpha < 0.98) {
    finalAlpha = clamp(vAlpha * (0.36 + 1.35 * fresnel), 0.04, 0.90);
  }

  vec3 mapped = pow(acesTone(lit), vec3(1.0 / 2.2));
  outColor = vec4(mapped, finalAlpha);
}
`;

// ── GPU Ray-Marched Smooth-SDF Cryo-EM Enzyme Shell with X-Ray Cutaway ──

const SDF_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aUnitBox;
uniform vec3 uBboxMin;
uniform vec3 uBboxMax;
uniform mat4 uViewProj;
out vec3 vWorldPos;

void main() {
  vec3 wp = mix(uBboxMin, uBboxMax, aUnitBox);
  vWorldPos = wp;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

const SDF_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;

uniform vec3 uCamPos;
uniform mat4 uViewProj;
uniform vec3 uBboxMin;
uniform vec3 uBboxMax;
uniform int uLobeCount;
uniform vec4 uLobes[${MAX_SDF_LOBES}];      // xyz = center, w = radius
uniform vec3 uLobeCols[${MAX_SDF_LOBES}];   // rgb = enzyme tint
uniform vec4 uCutaway;                      // xyz = active-site center, w = radius (<=0 disabled)
uniform float uTime;

out vec4 outColor;

vec4 sminColor(float a, vec3 colA, float b, vec3 colB, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  float m = h * h * 0.25;
  float d = min(a, b) - m * k;
  float t = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return vec4(mix(colB, colA, t), d);
}

float smax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}

vec4 mapEnzyme(vec3 p) {
  float d = 1e4;
  vec3 col = vec3(0.10, 0.65, 0.68);
  for (int i = 0; i < ${MAX_SDF_LOBES}; i++) {
    if (i >= uLobeCount) break;
    vec4 lobe = uLobes[i];
    float li = length(p - lobe.xyz) - lobe.w;
    vec4 blended = sminColor(d, col, li, uLobeCols[i], 0.68);
    col = blended.rgb;
    d = blended.a;
  }
  // Subtle organic cryo-EM surface micro-ripple
  d += (sin(p.x * 3.1 + uTime * 0.9) * cos(p.y * 2.9 - uTime * 0.7) * sin(p.z * 3.3 + uTime * 0.6)) * 0.045;
  return vec4(col, d);
}

float mapShellWithCut(vec3 p, out vec3 baseCol, out float cutEdge) {
  vec4 res = mapEnzyme(p);
  baseCol = res.rgb;
  float d = res.a;
  cutEdge = 0.0;
  if (uCutaway.w > 0.01) {
    // Camera-biased spherical active-site cutaway exposing interior DNA/RNA/protein
    vec3 camDir = normalize(uCamPos - uCutaway.xyz);
    vec3 cutCenter = uCutaway.xyz + camDir * (uCutaway.w * 0.52);
    float dCut = -(length(p - cutCenter) - uCutaway.w);
    float diff = abs(d - dCut);
    cutEdge = smoothstep(0.42, 0.0, diff);
    d = smax(d, dCut, 0.34);
  }
  return d;
}

vec3 calcNormal(vec3 p) {
  vec3 dummyCol;
  float dummyEdge;
  float e = 0.032;
  vec2 k = vec2(1.0, -1.0);
  return normalize(
    k.xyy * mapShellWithCut(p + k.xyy * e, dummyCol, dummyEdge) +
    k.yyx * mapShellWithCut(p + k.yyx * e, dummyCol, dummyEdge) +
    k.yxy * mapShellWithCut(p + k.yxy * e, dummyCol, dummyEdge) +
    k.xxx * mapShellWithCut(p + k.xxx * e, dummyCol, dummyEdge)
  );
}

vec3 acesTone(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 rd = normalize(vWorldPos - uCamPos);

  // Slab ray-AABB intersection
  vec3 invRd = 1.0 / (rd + vec3(1e-6));
  vec3 t0 = (uBboxMin - uCamPos) * invRd;
  vec3 t1 = (uBboxMax - uCamPos) * invRd;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tEnter = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
  float tExit = min(min(tmax.x, tmax.y), tmax.z);
  if (tExit <= tEnter) discard;

  // Sphere tracing (28 bounded steps for steady mobile 60 FPS)
  float t = tEnter;
  bool hit = false;
  vec3 pHit = vec3(0.0);
  vec3 baseCol = vec3(0.10, 0.65, 0.68);
  float cutEdge = 0.0;

  for (int i = 0; i < 30; i++) {
    vec3 p = uCamPos + rd * t;
    float d = mapShellWithCut(p, baseCol, cutEdge);
    if (d < 0.025) {
      hit = true;
      pHit = p;
      break;
    }
    t += max(d * 0.92, 0.06);
    if (t > tExit) break;
  }

  if (!hit) discard;

  // Pixel-exact depth write so opaque interior atoms occlude back enzyme wall cleanly
  vec4 clip = uViewProj * vec4(pHit, 1.0);
  float ndcZ = clip.z / clip.w;
  gl_FragDepth = clamp(ndcZ * 0.5 + 0.5, 0.0, 1.0);

  vec3 N = calcNormal(pHit);
  vec3 V = -rd;
  vec3 Lkey = normalize(vec3(0.55, 0.74, 0.62));
  vec3 H = normalize(Lkey + V);

  float ndv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndv, 2.35);
  float diff = clamp((dot(N, Lkey) + 0.35) / 1.35, 0.0, 1.0);
  float spec = pow(max(dot(N, H), 0.0), 48.0) * 0.55;

  // Bioluminescent Cryo-EM glass + crisp glowing X-ray cutaway lip
  vec3 rimTint = mix(baseCol * 2.05, vec3(0.86, 0.95, 1.0), 0.22);
  vec3 cutGlow = mix(vec3(0.38, 0.90, 1.0), baseCol * 1.8 + vec3(0.35, 0.22, 0.08), 0.45) * (cutEdge * 1.35);

  vec3 col = baseCol * (0.28 + 0.78 * diff)
           + rimTint * (fresnel * 1.45)
           + vec3(0.92, 0.97, 1.0) * spec
           + cutGlow;

  // Low center opacity keeps interior DNA/RNA razor-sharp; rim & cut edge pop cleanly
  float alpha = clamp(0.14 + fresnel * 0.64 + cutEdge * 0.44 + spec * 0.25, 0.09, 0.88);
  outColor = vec4(pow(acesTone(col), vec3(1.0 / 2.2)), alpha);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile error: ${info}`);
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export class MolecularRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;

    // Pre-allocated staging buffers (zero GC per frame)
    this.sphereBuf = new Float32Array(MAX_SPHERES * SPHERE_STRIDE);
    this.sphereCount = 0;

    this.cylBuf = new Float32Array(MAX_CYLS * CYL_STRIDE);
    this.cylCount = 0;

    this.transBuf = new Float32Array(MAX_TRANS * SPHERE_STRIDE);
    this.transCount = 0;
    this.transOrder = new Int32Array(MAX_TRANS);
    this.transDepths = new Float32Array(MAX_TRANS);
    this.transSorted = new Float32Array(MAX_TRANS * SPHERE_STRIDE);

    // Smooth-SDF Cryo-EM enzyme lobes
    this.sdfLobes = new Float32Array(MAX_SDF_LOBES * 4);
    this.sdfCols = new Float32Array(MAX_SDF_LOBES * 3);
    this.sdfCount = 0;
    this.sdfCutaway = new Float32Array([0, 0, 0, 0]);
    this.sdfBboxMin = new Float32Array(3);
    this.sdfBboxMax = new Float32Array(3);

    this.tempNorm = 0.2;
    this.bgTime = 0.0;
    this.parallaxX = 0.0;
    this.parallaxY = 0.0;

    this.projMat = new Float32Array(16);
    this.viewMat = new Float32Array(16);
    this.viewProjMat = new Float32Array(16);
    this.camPos = new Float32Array([0, 0, 20]);

    this.mode = 'none';
    this.gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });

    if (this.gl) {
      try {
        this._initWebGL2(this.gl);
        this.mode = 'webgl2';
      } catch (err) {
        console.warn('WebGL2 init failed, using 2D fallback:', err);
        this.gl = null;
      }
    }

    if (!this.gl) {
      this.ctx2d = canvas.getContext('2d');
      this.mode = '2d-fallback';
      this._fallbackList = [];
    }
  }

  _initWebGL2(gl) {
    this.bgProg = createProgram(gl, BG_VS, BG_FS);
    this.sphereProg = createProgram(gl, SPHERE_VS, MOLECULAR_FS);
    this.cylProg = createProgram(gl, CYL_VS, MOLECULAR_FS);
    this.sdfProg = createProgram(gl, SDF_VS, SDF_FS);

    this.bgLocs = {
      uTime: gl.getUniformLocation(this.bgProg, 'uTime'),
      uTempNorm: gl.getUniformLocation(this.bgProg, 'uTempNorm'),
      uRes: gl.getUniformLocation(this.bgProg, 'uRes'),
      uParallax: gl.getUniformLocation(this.bgProg, 'uParallax'),
    };
    this.sphereLocs = {
      uViewProj: gl.getUniformLocation(this.sphereProg, 'uViewProj'),
      uCamPos: gl.getUniformLocation(this.sphereProg, 'uCamPos'),
      uFogColor: gl.getUniformLocation(this.sphereProg, 'uFogColor'),
    };
    this.cylLocs = {
      uViewProj: gl.getUniformLocation(this.cylProg, 'uViewProj'),
      uCamPos: gl.getUniformLocation(this.cylProg, 'uCamPos'),
      uFogColor: gl.getUniformLocation(this.cylProg, 'uFogColor'),
    };
    this.sdfLocs = {
      uCamPos: gl.getUniformLocation(this.sdfProg, 'uCamPos'),
      uViewProj: gl.getUniformLocation(this.sdfProg, 'uViewProj'),
      uBboxMin: gl.getUniformLocation(this.sdfProg, 'uBboxMin'),
      uBboxMax: gl.getUniformLocation(this.sdfProg, 'uBboxMax'),
      uLobeCount: gl.getUniformLocation(this.sdfProg, 'uLobeCount'),
      uLobes: gl.getUniformLocation(this.sdfProg, 'uLobes[0]'),
      uLobeCols: gl.getUniformLocation(this.sdfProg, 'uLobeCols[0]'),
      uCutaway: gl.getUniformLocation(this.sdfProg, 'uCutaway'),
      uTime: gl.getUniformLocation(this.sdfProg, 'uTime'),
    };

    // Empty VAO for fullscreen backdrop triangle
    this.bgVao = gl.createVertexArray();

    // Sphere VAO
    const sphereMesh = createUnitSphere(14, 20);
    this.sphereIndexCount = sphereMesh.indices.length;
    this.sphereVao = gl.createVertexArray();
    gl.bindVertexArray(this.sphereVao);
    const sVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sVbo);
    gl.bufferData(gl.ARRAY_BUFFER, sphereMesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const sIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphereMesh.indices, gl.STATIC_DRAW);

    this.sphereInstVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereInstVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.sphereBuf.byteLength, gl.DYNAMIC_DRAW);
    const sBytes = SPHERE_STRIDE * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, sBytes, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, sBytes, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, sBytes, 32);
    gl.vertexAttribDivisor(3, 1);

    // Cylinder VAO
    const cylMesh = createUnitCylinder(12);
    this.cylIndexCount = cylMesh.indices.length;
    this.cylVao = gl.createVertexArray();
    gl.bindVertexArray(this.cylVao);
    const cVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cVbo);
    gl.bufferData(gl.ARRAY_BUFFER, cylMesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const cNbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cNbo);
    gl.bufferData(gl.ARRAY_BUFFER, cylMesh.normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    const cIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cylMesh.indices, gl.STATIC_DRAW);

    this.cylInstVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cylInstVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.cylBuf.byteLength, gl.DYNAMIC_DRAW);
    const cBytes = CYL_STRIDE * 4;
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, cBytes, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, cBytes, 12);
    gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, cBytes, 24);
    gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 3, gl.FLOAT, false, cBytes, 28);
    gl.vertexAttribDivisor(5, 1);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 2, gl.FLOAT, false, cBytes, 40);
    gl.vertexAttribDivisor(6, 1);

    // SDF Ray-March Bounding Box VAO
    const boxMesh = createUnitBox();
    this.boxIndexCount = boxMesh.indices.length;
    this.boxVao = gl.createVertexArray();
    gl.bindVertexArray(this.boxVao);
    const bVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bVbo);
    gl.bufferData(gl.ARRAY_BUFFER, boxMesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const bIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, boxMesh.indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  resize(cssWidth, cssHeight) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.round(cssWidth * this.dpr));
    this.height = Math.max(1, Math.round(cssHeight * this.dpr));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, this.width, this.height);
    }
  }

  setBackdropState(tempNorm, time, camYaw = 0, camPitch = 0) {
    this.tempNorm = Math.max(0, Math.min(1, tempNorm));
    this.bgTime = time;
    this.parallaxX = camYaw;
    this.parallaxY = camPitch;
  }

  beginFrame(eye, target) {
    this.sphereCount = 0;
    this.cylCount = 0;
    this.transCount = 0;
    this.sdfCount = 0;
    this.sdfCutaway[3] = 0.0;

    this.camPos[0] = eye[0];
    this.camPos[1] = eye[1];
    this.camPos[2] = eye[2];

    const aspect = this.width / Math.max(1, this.height);
    mat4Perspective(this.projMat, (42 * Math.PI) / 180, aspect, 0.2, 130);
    mat4LookAt(this.viewMat, eye, target, [0, 1, 0]);
    mat4Mul(this.viewProjMat, this.projMat, this.viewMat);
  }

  addSphere(x, y, z, radius, r, g, b, rough = 0.28, emissive = 0.0, alpha = 1.0) {
    if (alpha < 0.98) {
      if (this.transCount >= MAX_TRANS) return;
      const o = this.transCount * SPHERE_STRIDE;
      const buf = this.transBuf;
      buf[o] = x; buf[o + 1] = y; buf[o + 2] = z; buf[o + 3] = radius;
      buf[o + 4] = r; buf[o + 5] = g; buf[o + 6] = b; buf[o + 7] = rough;
      buf[o + 8] = emissive; buf[o + 9] = alpha;
      this.transCount++;
      return;
    }
    if (this.sphereCount >= MAX_SPHERES) return;
    const o = this.sphereCount * SPHERE_STRIDE;
    const buf = this.sphereBuf;
    buf[o] = x; buf[o + 1] = y; buf[o + 2] = z; buf[o + 3] = radius;
    buf[o + 4] = r; buf[o + 5] = g; buf[o + 6] = b; buf[o + 7] = rough;
    buf[o + 8] = emissive; buf[o + 9] = 1.0;
    this.sphereCount++;
  }

  addCylinder(ax, ay, az, bx, by, bz, radius, r, g, b, emissive = 0.0, alpha = 1.0) {
    if (this.cylCount >= MAX_CYLS) return;
    const o = this.cylCount * CYL_STRIDE;
    const buf = this.cylBuf;
    buf[o] = ax; buf[o + 1] = ay; buf[o + 2] = az;
    buf[o + 3] = bx; buf[o + 4] = by; buf[o + 5] = bz;
    buf[o + 6] = radius;
    buf[o + 7] = r; buf[o + 8] = g; buf[o + 9] = b;
    buf[o + 10] = emissive; buf[o + 11] = alpha;
    this.cylCount++;
  }

  addSdfLobe(x, y, z, radius, r, g, b) {
    if (this.sdfCount >= MAX_SDF_LOBES) return;
    const o4 = this.sdfCount * 4;
    this.sdfLobes[o4] = x;
    this.sdfLobes[o4 + 1] = y;
    this.sdfLobes[o4 + 2] = z;
    this.sdfLobes[o4 + 3] = radius;

    const o3 = this.sdfCount * 3;
    this.sdfCols[o3] = r;
    this.sdfCols[o3 + 1] = g;
    this.sdfCols[o3 + 2] = b;
    this.sdfCount++;
  }

  setSdfCutaway(cx, cy, cz, cutRadius, enabled) {
    this.sdfCutaway[0] = cx;
    this.sdfCutaway[1] = cy;
    this.sdfCutaway[2] = cz;
    this.sdfCutaway[3] = enabled ? cutRadius : 0.0;
  }

  project(x, y, z, out) {
    const m = this.viewProjMat;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.001) {
      out.visible = false;
      return out;
    }
    const ndcX = cx / cw;
    const ndcY = cy / cw;
    out.x = (ndcX * 0.5 + 0.5) * (this.width / this.dpr);
    out.y = (0.5 - ndcY * 0.5) * (this.height / this.dpr);
    out.depth = cz / cw;
    out.visible = ndcX >= -1.25 && ndcX <= 1.25 && ndcY >= -1.25 && ndcY <= 1.25;
    return out;
  }

  endFrame() {
    if (this.gl) {
      this._renderWebGL2();
    } else if (this.ctx2d) {
      this._renderFallback2D();
    }
  }

  _renderWebGL2() {
    const gl = this.gl;
    const fogR = 0.008 + this.tempNorm * 0.024;
    const fogG = 0.018 - this.tempNorm * 0.007;
    const fogB = 0.036 - this.tempNorm * 0.018;

    // Pass 0 — Abyssal Cryo-EM caustic backdrop (no depth write)
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProg);
    gl.uniform1f(this.bgLocs.uTime, this.bgTime);
    gl.uniform1f(this.bgLocs.uTempNorm, this.tempNorm);
    gl.uniform2f(this.bgLocs.uRes, this.width, this.height);
    gl.uniform2f(this.bgLocs.uParallax, this.parallaxX, this.parallaxY);
    gl.bindVertexArray(this.bgVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.cullFace(gl.BACK);

    // Pass 1 — Opaque cylinders
    if (this.cylCount > 0) {
      gl.useProgram(this.cylProg);
      gl.uniformMatrix4fv(this.cylLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.cylLocs.uCamPos, this.camPos);
      gl.uniform3f(this.cylLocs.uFogColor, fogR, fogG, fogB);
      gl.bindVertexArray(this.cylVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cylInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cylBuf.subarray(0, this.cylCount * CYL_STRIDE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.cylIndexCount, gl.UNSIGNED_SHORT, 0, this.cylCount);
    }

    // Pass 2 — Opaque spheres
    if (this.sphereCount > 0) {
      gl.useProgram(this.sphereProg);
      gl.uniformMatrix4fv(this.sphereLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.sphereLocs.uCamPos, this.camPos);
      gl.uniform3f(this.sphereLocs.uFogColor, fogR, fogG, fogB);
      gl.bindVertexArray(this.sphereVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sphereBuf.subarray(0, this.sphereCount * SPHERE_STRIDE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.sphereIndexCount, gl.UNSIGNED_SHORT, 0, this.sphereCount);
    }

    // Pass 3 — Sorted translucent spheres (bokeh, contact halos, sticky patch warning)
    if (this.transCount > 0) {
      const n = this.transCount;
      const cx = this.camPos[0], cy = this.camPos[1], cz = this.camPos[2];
      for (let i = 0; i < n; i++) {
        const o = i * SPHERE_STRIDE;
        const dx = this.transBuf[o] - cx;
        const dy = this.transBuf[o + 1] - cy;
        const dz = this.transBuf[o + 2] - cz;
        this.transDepths[i] = dx * dx + dy * dy + dz * dz;
        this.transOrder[i] = i;
      }
      for (let i = 1; i < n; i++) {
        const keyIdx = this.transOrder[i];
        const keyD = this.transDepths[keyIdx];
        let j = i - 1;
        while (j >= 0 && this.transDepths[this.transOrder[j]] < keyD) {
          this.transOrder[j + 1] = this.transOrder[j];
          j--;
        }
        this.transOrder[j + 1] = keyIdx;
      }
      for (let i = 0; i < n; i++) {
        const src = this.transOrder[i] * SPHERE_STRIDE;
        const dst = i * SPHERE_STRIDE;
        for (let k = 0; k < SPHERE_STRIDE; k++) {
          this.transSorted[dst + k] = this.transBuf[src + k];
        }
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.sphereProg);
      gl.uniformMatrix4fv(this.sphereLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.sphereLocs.uCamPos, this.camPos);
      gl.uniform3f(this.sphereLocs.uFogColor, fogR, fogG, fogB);
      gl.bindVertexArray(this.sphereVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.transSorted.subarray(0, n * SPHERE_STRIDE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.sphereIndexCount, gl.UNSIGNED_SHORT, 0, n);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // Pass 4 — GPU Ray-Marched Smooth-SDF Cryo-EM Enzyme Shell (with X-Ray Cutaway + gl_FragDepth)
    if (this.sdfCount > 0) {
      let minX = 1e6, minY = 1e6, minZ = 1e6;
      let maxX = -1e6, maxY = -1e6, maxZ = -1e6;
      for (let i = 0; i < this.sdfCount; i++) {
        const o = i * 4;
        const lx = this.sdfLobes[o], ly = this.sdfLobes[o + 1], lz = this.sdfLobes[o + 2], lr = this.sdfLobes[o + 3];
        if (lx - lr < minX) minX = lx - lr;
        if (ly - lr < minY) minY = ly - lr;
        if (lz - lr < minZ) minZ = lz - lr;
        if (lx + lr > maxX) maxX = lx + lr;
        if (ly + lr > maxY) maxY = ly + lr;
        if (lz + lr > maxZ) maxZ = lz + lr;
      }
      const pad = 1.15;
      this.sdfBboxMin[0] = minX - pad; this.sdfBboxMin[1] = minY - pad; this.sdfBboxMin[2] = minZ - pad;
      this.sdfBboxMax[0] = maxX + pad; this.sdfBboxMax[1] = maxY + pad; this.sdfBboxMax[2] = maxZ + pad;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.cullFace(gl.FRONT); // Back-face box tracing works even when camera is inside AABB

      gl.useProgram(this.sdfProg);
      gl.uniform3fv(this.sdfLocs.uCamPos, this.camPos);
      gl.uniformMatrix4fv(this.sdfLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.sdfLocs.uBboxMin, this.sdfBboxMin);
      gl.uniform3fv(this.sdfLocs.uBboxMax, this.sdfBboxMax);
      gl.uniform1i(this.sdfLocs.uLobeCount, this.sdfCount);
      gl.uniform4fv(this.sdfLocs.uLobes, this.sdfLobes);
      gl.uniform3fv(this.sdfLocs.uLobeCols, this.sdfCols);
      gl.uniform4fv(this.sdfLocs.uCutaway, this.sdfCutaway);
      gl.uniform1f(this.sdfLocs.uTime, this.bgTime);

      gl.bindVertexArray(this.boxVao);
      gl.drawElements(gl.TRIANGLES, this.boxIndexCount, gl.UNSIGNED_SHORT, 0);

      gl.cullFace(gl.BACK);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  }

  _renderFallback2D() {
    const ctx = this.ctx2d;
    const w = this.width, h = this.height;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    const m = this.viewProjMat;
    const items = this._fallbackList;
    items.length = 0;

    const projXY = (x, y, z) => {
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw <= 0.1) return null;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * 0.5 + 0.5) * w;
      const sy = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * 0.5) * h;
      return { sx, sy, cw };
    };

    for (let i = 0; i < this.cylCount; i++) {
      const o = i * CYL_STRIDE;
      const p1 = projXY(this.cylBuf[o], this.cylBuf[o + 1], this.cylBuf[o + 2]);
      const p2 = projXY(this.cylBuf[o + 3], this.cylBuf[o + 4], this.cylBuf[o + 5]);
      if (!p1 || !p2) continue;
      items.push({
        kind: 1, depth: (p1.cw + p2.cw) * 0.5, x1: p1.sx, y1: p1.sy, x2: p2.sx, y2: p2.sy,
        rad: Math.max(1, (this.cylBuf[o + 6] / ((p1.cw + p2.cw) * 0.5)) * h * 0.85),
        r: Math.round(this.cylBuf[o + 7] * 255), g: Math.round(this.cylBuf[o + 8] * 255),
        b: Math.round(this.cylBuf[o + 9] * 255), a: this.cylBuf[o + 11],
      });
    }

    const pushSphereArr = (buf, count) => {
      for (let i = 0; i < count; i++) {
        const o = i * SPHERE_STRIDE;
        const p = projXY(buf[o], buf[o + 1], buf[o + 2]);
        if (!p) continue;
        items.push({
          kind: 0, depth: p.cw, x: p.sx, y: p.sy,
          rad: Math.max(1.2, (buf[o + 3] / p.cw) * h * 0.85),
          r: Math.round(buf[o + 4] * 255), g: Math.round(buf[o + 5] * 255),
          b: Math.round(buf[o + 6] * 255), a: buf[o + 9],
        });
      }
    };
    pushSphereArr(this.sphereBuf, this.sphereCount);
    pushSphereArr(this.transBuf, this.transCount);

    for (let i = 0; i < this.sdfCount; i++) {
      const o4 = i * 4, o3 = i * 3;
      const p = projXY(this.sdfLobes[o4], this.sdfLobes[o4 + 1], this.sdfLobes[o4 + 2]);
      if (!p) continue;
      items.push({
        kind: 0, depth: p.cw + 0.5, x: p.sx, y: p.sy,
        rad: Math.max(2, (this.sdfLobes[o4 + 3] / p.cw) * h * 0.85),
        r: Math.round(this.sdfCols[o3] * 255), g: Math.round(this.sdfCols[o3 + 1] * 255),
        b: Math.round(this.sdfCols[o3 + 2] * 255), a: 0.24,
      });
    }

    items.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.kind === 1) {
        ctx.strokeStyle = `rgba(${it.r},${it.g},${it.b},${it.a})`;
        ctx.lineWidth = it.rad * 2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(${it.r},${it.g},${it.b},${it.a})`;
        ctx.beginPath(); ctx.arc(it.x, it.y, it.rad, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
