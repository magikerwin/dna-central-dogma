/**
 * gl-renderer.js — High-craft, zero-dependency WebGL2 instanced 3D molecular renderer
 * with automatic 2D-canvas depth-sorted fallback.
 *
 * Renders thousands of spheres (atoms, nucleotides, amino acids, enzyme lobes) and
 * cylinders (backbones, base rungs, H-bonds, peptide links) in 2–3 GPU draw calls
 * with zero per-frame JS heap allocations.
 */

const MAX_SPHERES = 3072;
const MAX_CYLS = 3072;
const MAX_TRANS = 256;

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
      const x = Math.cos(phi) * sinT;
      const y = cosT;
      const z = Math.sin(phi) * sinT;
      verts.push(x, y, z);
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
  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(indices),
  };
}

function createUnitCylinder(radialSegs = 14) {
  // Cylinder along +Z from z=0 to z=1, radius=1, with rounded end caps
  const verts = [];
  const norms = [];
  const indices = [];

  for (let i = 0; i <= radialSegs; i++) {
    const a = (i * 2 * Math.PI) / radialSegs;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    // bottom ring (z=0)
    verts.push(cx, cy, 0);
    norms.push(cx, cy, 0);
    // top ring (z=1)
    verts.push(cx, cy, 1);
    norms.push(cx, cy, 0);
  }
  for (let i = 0; i < radialSegs; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    indices.push(b0, b1, t0, t0, b1, t1);
  }

  // End caps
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
    const b0 = ringStart + i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    indices.push(baseIdx, b1, b0);
    indices.push(baseIdx + 1, t0, t1);
  }

  return {
    vertices: new Float32Array(verts),
    normals: new Float32Array(norms),
    indices: new Uint16Array(indices),
  };
}

// ── GLSL Shaders (WebGL2 ES 300) ──

const SPHERE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec4 aPosRad;      // xyz = center, w = radius
layout(location = 2) in vec4 aColorRough;  // rgb = color, w = roughness
layout(location = 3) in vec2 aEmissAlpha;  // x = emissive, y = alpha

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
  vRough = 0.36;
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

  // Studio 3-point molecular lighting
  vec3 Lkey  = normalize(vec3(0.58, 0.72, 0.62));
  vec3 Lfill = normalize(vec3(-0.72, -0.25, 0.55));
  vec3 Lrim  = normalize(vec3(-0.25, 0.52, -0.82));

  // Subsurface-wrap diffuse for lush cryo-EM / studio feel
  float diffKey  = clamp((dot(N, Lkey) + 0.32) / 1.32, 0.0, 1.0);
  float diffFill = max(dot(N, Lfill), 0.0);
  float diffRim  = max(dot(N, Lrim), 0.0);

  // Hemisphere ambient
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(vec3(0.06, 0.07, 0.10), vec3(0.16, 0.17, 0.21), hemi);

  // Specular highlight (Blinn-Phong scaled by roughness)
  vec3 H = normalize(Lkey + V);
  float shininess = mix(96.0, 14.0, clamp(vRough, 0.0, 1.0));
  float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.65, 0.16, vRough);

  // Fresnel rim glow (stronger on translucent enzyme shells)
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

  vec3 lit = vColor * (ambient + diffKey * vec3(1.06, 1.02, 0.96) + diffFill * vec3(0.26, 0.42, 0.56))
           + vec3(1.0, 0.98, 0.95) * spec
           + mix(vec3(0.32, 0.54, 0.72), vColor * 1.45, 0.65) * (fresnel * (vAlpha < 0.95 ? 0.78 : 0.34) + diffRim * 0.16)
           + vColor * vEmissive;

  // Depth fog toward studio obsidian ground
  float dist = length(uCamPos - vWorldPos);
  float fog = clamp((dist - 16.0) / 28.0, 0.0, 0.78);
  lit = mix(lit, uFogColor, fog * fog);

  // Translucent shells get Fresnel-weighted edge opacity (glassy cryo-EM envelope)
  float finalAlpha = vAlpha;
  if (vAlpha < 0.98) {
    finalAlpha = clamp(vAlpha * (0.28 + 1.35 * fresnel), 0.04, 0.88);
  }

  vec3 mapped = pow(acesTone(lit), vec3(1.0 / 2.2));
  outColor = vec4(mapped, finalAlpha);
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

    // Pre-allocated CPU staging buffers (zero GC per frame)
    this.sphereBuf = new Float32Array(MAX_SPHERES * SPHERE_STRIDE);
    this.sphereCount = 0;

    this.cylBuf = new Float32Array(MAX_CYLS * CYL_STRIDE);
    this.cylCount = 0;

    this.transBuf = new Float32Array(MAX_TRANS * SPHERE_STRIDE);
    this.transCount = 0;
    this.transOrder = new Int32Array(MAX_TRANS);
    this.transDepths = new Float32Array(MAX_TRANS);
    this.transSorted = new Float32Array(MAX_TRANS * SPHERE_STRIDE);

    this.projMat = new Float32Array(16);
    this.viewMat = new Float32Array(16);
    this.viewProjMat = new Float32Array(16);
    this.camPos = [0, 0, 16];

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
    this.sphereProg = createProgram(gl, SPHERE_VS, MOLECULAR_FS);
    this.cylProg = createProgram(gl, CYL_VS, MOLECULAR_FS);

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

    gl.bindVertexArray(null);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.075, 0.082, 0.106, 1.0); // Module Obsidian #13151b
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

  beginFrame(eye, target) {
    this.sphereCount = 0;
    this.cylCount = 0;
    this.transCount = 0;
    this.camPos[0] = eye[0];
    this.camPos[1] = eye[1];
    this.camPos[2] = eye[2];

    const aspect = this.width / Math.max(1, this.height);
    mat4Perspective(this.projMat, (42 * Math.PI) / 180, aspect, 0.2, 120);
    mat4LookAt(this.viewMat, eye, target, [0, 1, 0]);
    mat4Mul(this.viewProjMat, this.projMat, this.viewMat);
  }

  addSphere(x, y, z, radius, r, g, b, rough = 0.35, emissive = 0.0, alpha = 1.0) {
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

  /**
   * Projects a 3D world point to normalized CSS pixel coordinates on canvas.
   */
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
    out.visible = ndcX >= -1.2 && ndcX <= 1.2 && ndcY >= -1.2 && ndcY <= 1.2;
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
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fogR = 0.075, fogG = 0.082, fogB = 0.106;

    // 1. Opaque cylinders
    if (this.cylCount > 0) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.useProgram(this.cylProg);
      gl.uniformMatrix4fv(this.cylLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.cylLocs.uCamPos, this.camPos);
      gl.uniform3f(this.cylLocs.uFogColor, fogR, fogG, fogB);

      gl.bindVertexArray(this.cylVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cylInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cylBuf.subarray(0, this.cylCount * CYL_STRIDE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.cylIndexCount, gl.UNSIGNED_SHORT, 0, this.cylCount);
    }

    // 2. Opaque spheres
    if (this.sphereCount > 0) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.useProgram(this.sphereProg);
      gl.uniformMatrix4fv(this.sphereLocs.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.sphereLocs.uCamPos, this.camPos);
      gl.uniform3f(this.sphereLocs.uFogColor, fogR, fogG, fogB);

      gl.bindVertexArray(this.sphereVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sphereBuf.subarray(0, this.sphereCount * SPHERE_STRIDE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.sphereIndexCount, gl.UNSIGNED_SHORT, 0, this.sphereCount);
    }

    // 3. Translucent spheres (enzyme shells, bokeh) sorted back-to-front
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
      // Insertion sort (very fast for n <= 256, zero allocation)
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

    gl.bindVertexArray(null);
  }

  _renderFallback2D() {
    const ctx = this.ctx2d;
    const w = this.width, h = this.height;
    ctx.fillStyle = '#13151b';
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
      const depth = (p1.cw + p2.cw) * 0.5;
      items.push({
        kind: 1, depth, x1: p1.sx, y1: p1.sy, x2: p2.sx, y2: p2.sy,
        rad: Math.max(1, (this.cylBuf[o + 6] / depth) * h * 0.85),
        r: Math.round(this.cylBuf[o + 7] * 255),
        g: Math.round(this.cylBuf[o + 8] * 255),
        b: Math.round(this.cylBuf[o + 9] * 255),
        a: this.cylBuf[o + 11],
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
          r: Math.round(buf[o + 4] * 255),
          g: Math.round(buf[o + 5] * 255),
          b: Math.round(buf[o + 6] * 255),
          a: buf[o + 9],
        });
      }
    };
    pushSphereArr(this.sphereBuf, this.sphereCount);
    pushSphereArr(this.transBuf, this.transCount);

    items.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.kind === 1) {
        ctx.strokeStyle = `rgba(${it.r},${it.g},${it.b},${it.a})`;
        ctx.lineWidth = it.rad * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(it.x1, it.y1);
        ctx.lineTo(it.x2, it.y2);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(${it.r},${it.g},${it.b},${it.a})`;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
