/**
 * dna-sim.js — Real-time biophysical 3D scene builder for all 6 DNA-SIM v4 modes:
 *   01 · supercoil  — Bishop-frame B-DNA, 3D plectonemic writhe, pluck waves & Topo II
 *   02 · melt       — Poland-Scheraga thermal denaturation, TATA bubbles & PCR flashes
 *   03 · replicate  — Smooth-SDF Cryo-EM Helicase + 2× Pol III + Okazaki fragments
 *   04 · transcribe — Cryo-EM RNA Pol II + seamless nucleotide-indexed Verlet mRNA
 *   05 · translate  — Smooth-SDF 80S + L-tRNA translocation + α-helical 3D ribbon
 *   06 · crispr     — SpCas9 PAM lock, 14-nt sgRNA R-loop, dual cleavage & HDR repair
 */

import { BASE_META, computeGcPercent, findCrisprTarget, translateCodingSequence } from './biology.js?v=18';
import { DUPLEX_N, DuplexPhysics, ProteinFolder, WormChainRibbon } from './biophysics.js?v=18';

const HELIX_RISE = 0.44;
const HELIX_TWIST = (34.3 * Math.PI) / 180;
const HELIX_RADIUS = 1.48;
const MINOR_GROOVE_ANGLE = (142 * Math.PI) / 180;

// Cryo-EM Bioluminescent Palette
const COL_BACKBONE_A = [0.78, 0.83, 0.90]; // Titanium lunar (coding 5'->3')
const COL_BACKBONE_B = [0.54, 0.62, 0.74]; // Cryo slate (template 3'->5')
const COL_NEW_STRAND = [0.96, 0.44, 0.16]; // Signal vermilion (daughter strand)
const COL_MRNA_BACK  = [0.16, 0.78, 0.94]; // Sky cyan (mRNA)
const COL_SGRNA_BACK = [0.92, 0.32, 0.96]; // Vivid electric magenta-violet (CRISPR sgRNA guide)
const COL_HDR_BACK   = [0.14, 0.96, 0.66]; // Radiant emerald (HDR healthy repair patch)
const COL_PRIMER     = [0.30, 0.88, 0.98]; // Cyan primer
const COL_HBOND      = [0.78, 0.94, 1.00]; // Cryo H-bond glow
const COL_HBOND_HOT  = [0.98, 0.36, 0.12]; // Thermal strain
const COL_ANNEAL     = [0.32, 0.98, 1.00]; // Re-annealing flash
const COL_HELICASE   = [0.08, 0.76, 0.72]; // Teal Cryo-EM Helicase
const COL_DNAPOL     = [0.18, 0.50, 0.96]; // Cobalt DNA Pol III
const COL_RNAPOL_A   = [0.24, 0.42, 0.94]; // Royal Indigo-Cobalt RNA Pol II clamp
const COL_RNAPOL_B   = [0.10, 0.74, 0.76]; // Ocean Teal RNA Pol II exit funnel
const COL_TOPO       = [0.12, 0.82, 0.76]; // Topoisomerase II clamp
const COL_RIBO_SM    = [0.18, 0.48, 0.92]; // 40S subunit
const COL_RIBO_LG    = [0.08, 0.68, 0.65]; // 60S subunit
const COL_TRNA       = [0.86, 0.78, 0.58]; // Cryo parchment tRNA
const COL_CAS9_REC   = [0.20, 0.48, 0.94]; // Cobalt SpCas9 REC lobe
const COL_CAS9_NUC   = [0.08, 0.74, 0.66]; // Emerald-Teal SpCas9 NUC/HNH/RuvC lobes
const COL_CAS9_PI    = [0.92, 0.66, 0.16]; // Gold SpCas9 PAM-interacting domain

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function sampleCatmullRom(pts, subdivs = 5) {
  if (pts.length < 2) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < subdivs; s++) {
      const t = s / subdivs;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function drawSplineTube(r, pts, radius, colA, colB = null, emissive = 0.08, subdivs = 5, opacity = 1.0) {
  if (pts.length < 2) return;
  const dense = sampleCatmullRom(pts, subdivs);
  const last = Math.max(1, dense.length - 1);
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i];
    const b = dense[i + 1];
    const u = i / last;
    const cr = colB ? lerp(colA[0], colB[0], u) : colA[0];
    const cg = colB ? lerp(colA[1], colB[1], u) : colA[1];
    const cb = colB ? lerp(colA[2], colB[2], u) : colA[2];
    r.addCylinder(a[0], a[1], a[2], b[0], b[1], b[2], radius, cr, cg, cb, emissive, opacity);
    if (opacity >= 0.98) {
      r.addSphere(b[0], b[1], b[2], radius * 1.03, cr, cg, cb, 0.22, emissive);
    }
  }
}

function rotateAroundAxis(vx, vy, vz, ax, ay, az, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const dot = vx * ax + vy * ay + vz * az;
  const cx = ay * vz - az * vy;
  const cy = az * vx - ax * vz;
  const cz = ax * vy - ay * vx;
  return [
    vx * c + cx * s + ax * dot * (1 - c),
    vy * c + cy * s + ay * dot * (1 - c),
    vz * c + cz * s + az * dot * (1 - c),
  ];
}

function drawDottedInteraction(r, a, b, col, emissive = 0.92, pearls = 3) {
  for (let k = 1; k <= pearls; k++) {
    const u = k / (pearls + 1);
    r.addSphere(
      lerp(a[0], b[0], u),
      lerp(a[1], b[1], u),
      lerp(a[2], b[2], u),
      0.038,
      col[0], col[1], col[2],
      0.18,
      emissive
    );
  }
}

function spotMul(bp, spot, minDim = 0.30) {
  if (!spot || spot.strength <= 0.01) return 1.0;
  if (spot.branch === 'lead' || spot.branch === 'lag') return 1.0;
  const d = bp < spot.startBp ? spot.startBp - bp : bp > spot.endBp ? bp - spot.endBp : 0;
  const focus = 1.0 - smoothstep(0.35, 3.1, d);
  return lerp(1.0, lerp(minDim, 1.08, focus), spot.strength);
}

function spotGlow(bp, spot) {
  if (!spot || spot.strength <= 0.01 || spot.branch === 'lead' || spot.branch === 'lag') return 0.0;
  const d = bp < spot.startBp ? spot.startBp - bp : bp > spot.endBp ? bp - spot.endBp : 0;
  return (1.0 - smoothstep(0.35, 2.2, d)) * spot.strength;
}

function drawBaseHalf(r, p0, p1, baseChar, frac, emissiveBoost = 0, dimScale = 1.0) {
  const meta = BASE_META[baseChar] || BASE_META.A;
  const col = meta.rgb;
  const cr = Math.min(1.0, col[0] * dimScale);
  const cg = Math.min(1.0, col[1] * dimScale);
  const cb = Math.min(1.0, col[2] * dimScale);
  const emScale = dimScale >= 0.99 ? 1.0 : Math.max(0.15, dimScale * dimScale);
  const em = emissiveBoost * emScale;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const ex = p0[0] + dx * frac;
  const ey = p0[1] + dy * frac;
  const ez = p0[2] + dz * frac;

  r.addCylinder(p0[0], p0[1], p0[2], ex, ey, ez, 0.080, cr, cg, cb, em);

  if (meta.type === 'Purine') {
    const mx = p0[0] + dx * (frac * 0.62);
    const my = p0[1] + dy * (frac * 0.62);
    const mz = p0[2] + dz * (frac * 0.62);
    r.addSphere(mx, my, mz, 0.140, cr, cg, cb, 0.24, em * 0.85);
    r.addSphere(ex, ey, ez, 0.132, cr, cg, cb, 0.20, em);
  } else {
    r.addSphere(ex, ey, ez, 0.135, cr, cg, cb, 0.20, em);
  }
}

function drawHydrogenBonds(r, tipA, tipB, count, strain = 0, pulse = 0, anneal = 0, dimScale = 1.0) {
  const mx = (tipA[0] + tipB[0]) * 0.5;
  const my = (tipA[1] + tipB[1]) * 0.5;
  const mz = (tipA[2] + tipB[2]) * 0.5;

  let cr = lerp(COL_HBOND[0], COL_HBOND_HOT[0], strain);
  let cg = lerp(COL_HBOND[1], COL_HBOND_HOT[1], strain);
  let cb = lerp(COL_HBOND[2], COL_HBOND_HOT[2], strain);
  if (anneal > 0.05) {
    cr = lerp(cr, COL_ANNEAL[0], anneal);
    cg = lerp(cg, COL_ANNEAL[1], anneal);
    cb = lerp(cb, COL_ANNEAL[2], anneal);
  }
  const emScale = dimScale >= 0.99 ? 1.0 : Math.max(0.15, dimScale * dimScale);
  cr = Math.min(1.0, cr * dimScale);
  cg = Math.min(1.0, cg * dimScale);
  cb = Math.min(1.0, cb * dimScale);
  const em = (0.34 + pulse * 0.55 + strain * 0.72 + anneal * 1.45) * emScale;
  const spread = 0.088;

  for (let k = 0; k < count; k++) {
    const offset = (k - (count - 1) * 0.5) * spread;
    for (let d = 0; d < 2; d++) {
      const u = d === 0 ? 0.33 : 0.67;
      const bx = lerp(tipA[0], tipB[0], u);
      const by = lerp(tipA[1], tipB[1], u) + offset;
      const bz = lerp(tipA[2], tipB[2], u);
      r.addSphere(bx, by, bz, 0.044 + pulse * 0.015 + anneal * 0.032, cr, cg, cb, 0.18, em);
    }
  }
  if (pulse > 0.35 || anneal > 0.25) {
    r.addSphere(mx, my, mz, 0.045 + anneal * 0.09, cr, cg, cb, 0.18, em * 0.9);
  }
}

function drawSmoothBackbone(r, pts, radius, col, emissive = 0.05, spotFn = null) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const dm = spotFn ? spotFn(i) : 1.0;
    const emScale = dm >= 0.99 ? 1.0 : Math.max(0.15, dm * dm);
    const cr = Math.min(1.0, col[0] * dm);
    const cg = Math.min(1.0, col[1] * dm);
    const cb = Math.min(1.0, col[2] * dm);
    const em = emissive * emScale;
    r.addSphere(p[0], p[1], p[2], radius * 1.44, cr, cg, cb, 0.24, em);
    if (i < pts.length - 1) {
      const q = pts[i + 1];
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 2)];
      const midX = 0.5 * (p[0] + q[0]) + 0.0625 * ((p[0] - pPrev[0]) + (q[0] - pNext[0]));
      const midY = 0.5 * (p[1] + q[1]) + 0.0625 * ((p[1] - pPrev[1]) + (q[1] - pNext[1]));
      const midZ = 0.5 * (p[2] + q[2]) + 0.0625 * ((p[2] - pPrev[2]) + (q[2] - pNext[2]));
      r.addCylinder(p[0], p[1], p[2], midX, midY, midZ, radius, cr, cg, cb, em);
      r.addCylinder(midX, midY, midZ, q[0], q[1], q[2], radius, cr, cg, cb, em);
    }
  }
}

function drawAmbientBokeh(r, time, tempNorm = 0.2) {
  // Background far-layer bokeh + subtle foreground soft orbs for true nuclear depth
  const count = 34;
  for (let i = 0; i < count; i++) {
    const seed = i * 1.6180339;
    const isNear = i >= 28;
    const speed = (isNear ? 0.09 : 0.038) + (i % 4) * 0.014 + tempNorm * 0.06;
    const ang = seed * 6.283 + time * speed;
    const rad = isNear ? 4.8 + (i % 3) * 1.1 : 6.4 + (i % 6) * 1.45;
    const x = Math.cos(ang) * rad;
    const z = isNear ? 3.2 + (i % 3) * 0.85 : Math.sin(ang) * rad - 2.6;
    const y = Math.sin(seed * 4.7 + time * (0.24 + tempNorm * 0.52)) * (isNear ? 5.2 : 8.0);
    const size = isNear ? 0.14 + (i % 2) * 0.07 : 0.07 + (i % 3) * 0.048;
    const warm = i % 4 === 0 || (tempNorm > 0.65 && i % 2 === 0);
    const col = warm ? [0.95, 0.48, 0.20] : [0.22, 0.68, 0.88];
    r.addSphere(x, y, z, size, col[0], col[1], col[2], 0.3, 0.28, isNear ? 0.12 : 0.22);
  }
}

/**
 * Bioluminescent dNTP / rNTP / ion motes spiralling gently inward into active catalytic sites.
 */
function drawSubstrateInflux(r, cx, cy, cz, time, count = 5, accentCol = [0.26, 0.90, 0.98]) {
  for (let k = 0; k < count; k++) {
    const u = (time * 0.42 + k / count) % 1.0;
    const ease = u * u * (3 - 2 * u);
    const rad = lerp(3.8, 0.55, ease);
    const ang = time * 1.3 + k * ((Math.PI * 2) / count) + ease * 2.2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(u * Math.PI) * 1.15 - (k % 2 === 0 ? 0.35 : -0.35) * (1 - ease);
    const z = cz + Math.sin(ang) * rad * 0.65;
    const fade = Math.sin(u * Math.PI);
    const col = k % 2 === 0 ? accentCol : [0.98, 0.78, 0.24];
    r.addSphere(x, y, z, 0.075 + fade * 0.045, col[0], col[1], col[2], 0.16, 0.95, 0.32 + fade * 0.42);
  }
}

function addSdfHelicase(r, cx, cy, cz, time, scale = 1.0) {
  const lobes = 6;
  const ringR = 1.32 * scale;
  const rot = time * 1.45;
  for (let k = 0; k < lobes; k++) {
    const a = rot + (k * Math.PI * 2) / lobes;
    const lx = cx + Math.cos(a) * ringR;
    const ly = cy + Math.sin(a * 2) * 0.14 * scale;
    const lz = cz + Math.sin(a) * ringR;
    r.addSdfLobe(lx, ly, lz, 0.72 * scale, COL_HELICASE[0], COL_HELICASE[1], COL_HELICASE[2]);
  }
  for (let a = 0; a < 2; a++) {
    const ang = time * 3.1 + a * Math.PI;
    r.addSphere(
      cx + Math.cos(ang) * (ringR + 0.68),
      cy - 0.12 + Math.sin(time * 4.2 + a) * 0.24,
      cz + Math.sin(ang) * (ringR + 0.68),
      0.12, 0.98, 0.82, 0.22, 0.12, 1.05
    );
  }
}

function addSdfDnaPolymerase(r, cx, cy, cz, sideSign, time) {
  const b = Math.sin(time * 3.8 + sideSign) * 0.05;
  r.addSdfLobe(cx, cy + 0.1, cz + 0.25, 0.92 + b, COL_DNAPOL[0], COL_DNAPOL[1], COL_DNAPOL[2]);
  r.addSdfLobe(cx + sideSign * 0.58, cy + 0.34, cz - 0.12, 0.78, COL_DNAPOL[0] + 0.06, COL_DNAPOL[1] + 0.12, COL_DNAPOL[2]);
  r.addSdfLobe(cx - sideSign * 0.45, cy - 0.35, cz - 0.18, 0.74, COL_DNAPOL[0], COL_DNAPOL[1] + 0.06, COL_DNAPOL[2]);
}

function addSdfRnaPolymerase(r, cx, cy, cz, time) {
  const b = Math.sin(time * 2.4) * 0.05;
  // Royal Indigo-Cobalt main clamp & jaw lobes
  r.addSdfLobe(cx - 1.08, cy + 0.42, cz + 0.28, 1.38 + b, COL_RNAPOL_A[0], COL_RNAPOL_A[1], COL_RNAPOL_A[2]);
  r.addSdfLobe(cx + 0.82, cy + 0.48, cz - 0.34, 1.36 - b, COL_RNAPOL_A[0] - 0.04, COL_RNAPOL_A[1] + 0.08, COL_RNAPOL_A[2]);
  r.addSdfLobe(cx - 0.18, cy - 0.78, cz + 0.32, 1.24, COL_RNAPOL_A[0] + 0.02, COL_RNAPOL_A[1] + 0.06, COL_RNAPOL_A[2]);
  r.addSdfLobe(cx - 0.36, cy - 0.48, cz - 0.65, 1.20, COL_RNAPOL_A[0] - 0.04, COL_RNAPOL_A[1] + 0.10, COL_RNAPOL_A[2]);
  // Ocean Teal RNA exit funnel lobe
  r.addSdfLobe(cx + 1.38, cy - 1.05, cz + 0.38, 0.92, COL_RNAPOL_B[0], COL_RNAPOL_B[1], COL_RNAPOL_B[2]);
  r.addSdfLobe(cx + 0.96, cy - 0.38, cz + 0.18, 0.88, COL_RNAPOL_B[0], COL_RNAPOL_B[1] + 0.06, COL_RNAPOL_B[2]);
  // Catalytic Mg2+ active-site ion beacon
  r.addSphere(cx + 0.12, cy + 0.04, cz + 0.22, 0.13 + b * 0.4, 0.36, 0.98, 0.86, 0.1, 1.45);
}

function addSdfTopoisomerase(r, cx, cy, cz, time, scale = 1.0) {
  const s = Math.max(0.15, Math.min(1.1, scale));
  const pulse = Math.sin(time * 5.0) * 0.08 * s;
  r.addSdfLobe(cx - 1.45, cy, cz + 0.25, 1.15 * s + pulse, COL_TOPO[0], COL_TOPO[1], COL_TOPO[2]);
  r.addSdfLobe(cx + 1.45, cy, cz - 0.25, 1.15 * s + pulse, COL_TOPO[0], COL_TOPO[1], COL_TOPO[2]);
  r.addSdfLobe(cx, cy + 1.15, cz, 0.98 * s, 0.18, 0.88, 0.84);
  r.addSdfLobe(cx, cy - 1.15, cz, 0.98 * s, 0.18, 0.88, 0.84);
}

function addSdfRibosome(r, cx, cy, cz, time) {
  const b = Math.sin(time * 2.6) * 0.04;
  // 40S small subunit (cobalt blue)
  r.addSdfLobe(cx - 1.25, cy - 1.12, cz + 0.16, 1.22 + b, COL_RIBO_SM[0], COL_RIBO_SM[1], COL_RIBO_SM[2]);
  r.addSdfLobe(cx + 0.00, cy - 1.30, cz - 0.18, 1.32 + b, COL_RIBO_SM[0], COL_RIBO_SM[1] + 0.06, COL_RIBO_SM[2]);
  r.addSdfLobe(cx + 1.25, cy - 1.08, cz + 0.14, 1.18 + b, COL_RIBO_SM[0], COL_RIBO_SM[1], COL_RIBO_SM[2]);
  // 60S large subunit (ocean teal)
  r.addSdfLobe(cx - 1.42, cy + 1.05, cz - 0.26, 1.46 - b, COL_RIBO_LG[0], COL_RIBO_LG[1], COL_RIBO_LG[2]);
  r.addSdfLobe(cx + 0.02, cy + 1.42, cz - 0.38, 1.60 - b, COL_RIBO_LG[0], COL_RIBO_LG[1] + 0.08, COL_RIBO_LG[2]);
  r.addSdfLobe(cx + 1.42, cy + 1.02, cz - 0.20, 1.44 - b, COL_RIBO_LG[0], COL_RIBO_LG[1], COL_RIBO_LG[2]);
}

function addSdfCas9(r, cx, cy, cz, time, pamDir = 1, scale = 1.0) {
  if (scale < 0.05) return;
  const b = Math.sin(time * 2.5) * 0.04;
  // Recessed translucent Cas9 theater framing the surgical cut cleanly from behind
  r.addSdfLobe(cx - 1.55, cy - pamDir * 1.05, cz - 0.55, (1.32 + b) * scale, COL_CAS9_REC[0], COL_CAS9_REC[1], COL_CAS9_REC[2]);
  r.addSdfLobe(cx - 1.35, cy + pamDir * 0.25, cz - 0.72, 1.24 * scale, COL_CAS9_REC[0], COL_CAS9_REC[1] + 0.08, COL_CAS9_REC[2]);
  r.addSdfLobe(cx + 1.52, cy - pamDir * 0.85, cz - 0.68, (1.28 - b) * scale, COL_CAS9_NUC[0], COL_CAS9_NUC[1], COL_CAS9_NUC[2]);
  r.addSdfLobe(cx + 0.30, cy - pamDir * 1.65, cz - 0.78, 1.18 * scale, COL_CAS9_NUC[0] + 0.04, COL_CAS9_NUC[1] + 0.08, COL_CAS9_NUC[2]);
  r.addSdfLobe(cx + 1.35, cy + pamDir * 0.55, cz - 0.52, 1.18 * scale, COL_CAS9_NUC[0], COL_CAS9_NUC[1] + 0.05, COL_CAS9_NUC[2]);
  r.addSdfLobe(cx + 0.22, cy + pamDir * 1.85, cz - 0.42, 0.98 * scale, COL_CAS9_PI[0], COL_CAS9_PI[1], COL_CAS9_PI[2]);
}

/**
 * Sculpted curved 3D L-shaped folded tRNA ribbon adapter.
 */
function drawTrna(r, cx, cy, cz, anticodon, aaObj, hasCargo, cargoLift, tiltZ, opacity, mrnaTips = null) {
  if (opacity <= 0.04) return;
  const cosT = Math.cos(tiltZ);
  const sinT = Math.sin(tiltZ);
  const rot = (x, y, z) => [cx + x * cosT - y * sinT, cy + x * sinT + y * cosT, cz + z];

  // Classic 3D L-shaped RNA fold: Anticodon loop -> stem -> 90° D/TΨC elbow -> 3'-CCA acceptor arm
  const armPts = [
    rot(-0.08, 0.08, 0.00),
    rot(-0.05, 0.56, 0.06),
    rot(0.06, 1.08, 0.12),
    rot(0.32, 1.38, 0.08),
    rot(0.46, 1.54, -0.02),
    rot(0.18, 1.72, -0.06),
    rot(-0.02, 1.84, 0.00),
  ];
  const antiPts = [
    rot(-0.46, 0.04, 0.00),
    rot(0.00, 0.08, 0.02),
    rot(0.46, 0.04, 0.00),
  ];

  drawSplineTube(r, armPts, 0.092, COL_TRNA, [0.95, 0.90, 0.76], 0.10, 4, opacity);
  drawSplineTube(r, antiPts, 0.068, COL_TRNA, COL_TRNA, 0.12, 3, opacity);

  // Subtle D/TΨC elbow hairpin nodule
  const elbow = rot(0.46, 1.54, -0.02);
  r.addSphere(elbow[0], elbow[1], elbow[2], 0.155, 0.92, 0.84, 0.64, 0.24, 0.12, opacity);

  for (let b = 0; b < 3; b++) {
    const ch = anticodon[b] || 'A';
    const meta = BASE_META[ch] || BASE_META.A;
    const baseStart = rot((b - 1) * 0.44, 0.05, 0.0);
    const baseTip = rot((b - 1) * 0.44, -0.26, 0.0);
    r.addCylinder(baseStart[0], baseStart[1], baseStart[2], baseTip[0], baseTip[1], baseTip[2], 0.068, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.24, opacity);
    r.addSphere(baseTip[0], baseTip[1], baseTip[2], 0.108, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.20, 0.32, opacity);
    if (mrnaTips && mrnaTips[b] && opacity > 0.55) {
      drawHydrogenBonds(r, baseTip, mrnaTips[b], meta.hBonds, 0.0, 0.15, 0);
    }
  }

  if (hasCargo && aaObj) {
    const cca = rot(-0.02, 1.84, 0.00);
    const px = lerp(cca[0], 0.0, cargoLift);
    const py = lerp(cca[1] + 0.20, 1.65, cargoLift);
    const pz = lerp(cca[2], 0.02, cargoLift);
    r.addSphere(px, py, pz, 0.26, aaObj.rgb[0], aaObj.rgb[1], aaObj.rgb[2], 0.18, 0.34, opacity * (1 - cargoLift * 0.65));
  }
}

export class DnaSimulation {
  constructor() {
    this.duplex = new DuplexPhysics(DUPLEX_N);
    this.mrnaTail = new WormChainRibbon(DUPLEX_N);
    this.folder = new ProteinFolder(12);
    this.hitTargets = [];
    this.landmarks = [];
    this.lastMrnaPts = [];
    this.lastFoldSnapshot = { trnaX: [], resPos: [] };
    this.lastReplicateSnapshot = { leadPol: null, lagPol: null, lagTip: null, okCount: 0 };
    this.lastCrisprTarget = null;
    this.telemetry = {
      activeBp: 0,
      activeCodon: 0,
      enzyme: 'B-DNA Duplex',
      detail: '36 bp · ΔLk 0.0',
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
      focusY: 0,
      annealPeak: 0,
      crisprPhase: 'scan',
    };
  }

  buildScene(renderer, chapterId, progress, time, dt, codingSeq, selectedBp = -1, xRayBlend = 1.0, parallaxYaw = 0.0, parallaxPitch = 0.0, spotlight = null) {
    this.hitTargets.length = 0;
    this.landmarks.length = 0;
    const translated = translateCodingSequence(codingSeq);

    const meltMode = chapterId === 'melt' || chapterId === 'supercoil';
    if (chapterId === 'supercoil' || chapterId === 'melt' || chapterId === 'replicate') {
      this.duplex.step(dt, time, codingSeq, meltMode);
    }

    const tempNorm = Math.max(0, Math.min(1, (this.duplex.tempC - 20) / 78));
    renderer.setBackdropState(chapterId === 'melt' ? tempNorm : tempNorm * 0.45, time, parallaxYaw, parallaxPitch);
    drawAmbientBokeh(renderer, time, chapterId === 'melt' ? tempNorm : 0.12);

    switch (chapterId) {
      case 'supercoil':
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayBlend, 'supercoil', spotlight);
        break;
      case 'melt':
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayBlend, 'melt', spotlight);
        break;
      case 'replicate':
        this._buildReplicate(renderer, progress, time, translated, selectedBp, xRayBlend, spotlight);
        break;
      case 'transcribe':
        this._buildTranscribe(renderer, progress, time, dt, translated, selectedBp, xRayBlend, spotlight);
        break;
      case 'translate':
        this._buildTranslate(renderer, progress, time, dt, translated, xRayBlend, spotlight);
        break;
      case 'crispr':
        this._buildCrispr(renderer, progress, time, translated, selectedBp, xRayBlend, spotlight);
        break;
      default:
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayBlend, 'supercoil', spotlight);
    }

    return this.telemetry;
  }

  // ── 01 · SUPERCOIL & 02 · MELT (Live 36-bp DuplexPhysics) ──
  _buildSupercoilOrMelt(r, _p, time, data, selectedBp, xRayBlend, mode, spotlight = null) {
    const N = data.coding.length;
    const dp = this.duplex;
    const isSplit = dp.breakGap > 0.04;
    const splitBp = dp.breakBp >= 0 ? dp.breakBp : dp.lastBreakBp;
    const ptsALow = [];
    const ptsAHigh = [];
    const ptsBLow = [];
    const ptsBHigh = [];
    const idxLow = [];
    const idxHigh = [];

    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const pA = [dp.strandA[o], dp.strandA[o + 1], dp.strandA[o + 2]];
      const pB = [dp.strandB[o], dp.strandB[o + 1], dp.strandB[o + 2]];
      if (isSplit && i > splitBp) {
        ptsAHigh.push(pA);
        ptsBHigh.push(pB);
        idxHigh.push(i);
      } else {
        ptsALow.push(pA);
        ptsBLow.push(pB);
        idxLow.push(i);
      }

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const op = dp.open[i];
      const flash = dp.annealFlash[i];
      const strain = dp.bendStrain[i];
      const isSelected = i === selectedBp;
      const sf = spotMul(i, spotlight, 0.30);
      const sg = spotGlow(i, spotlight);

      const dist = Math.hypot(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]) || 1;
      const fracA = Math.min(0.45 * metaA.lengthScale, (1.30 * metaA.lengthScale) / dist);
      const fracB = Math.min(0.45 * metaB.lengthScale, (1.30 * metaB.lengthScale) / dist);

      const thermalGlow = op > 0.25 ? Math.min(0.75, op * 0.42) : 0;
      const strainGlow = strain > 0.35 ? Math.min(0.65, (strain - 0.35) * 0.55) : 0;
      const glow = (isSelected ? 0.95 : Math.max(thermalGlow, strainGlow, flash * 0.95)) + sg * 0.42;
      drawBaseHalf(r, pA, pB, baseA, fracA, glow, sf);
      drawBaseHalf(r, pB, pA, baseB, fracB, glow, sf);

      if (op < 0.48 || flash > 0.1) {
        const tipA = [lerp(pA[0], pB[0], fracA), lerp(pA[1], pB[1], fracA), lerp(pA[2], pB[2], fracA)];
        const tipB = [lerp(pB[0], pA[0], fracB), lerp(pB[1], pA[1], fracB), lerp(pB[2], pA[2], fracB)];
        const hStrain = Math.min(1, Math.max(op / 0.45, strain * 0.65));
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, hStrain, isSelected ? 0.7 : sg * 0.35, flash, sf);
      }

      this.hitTargets.push({
        kind: 'bp',
        bpIndex: i,
        x: (pA[0] + pB[0]) * 0.5,
        y: (pA[1] + pB[1]) * 0.5,
        z: (pA[2] + pB[2]) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: Math.floor(i / 3),
        open: op,
      });
    }

    const shearBoost = dp.shearLoad > 0.42 && dp.breakBp < 0 ? (dp.shearLoad - 0.42) * 0.35 : 0;
    const backEmA = (mode === 'melt' && dp.tempC > 68 ? 0.14 : 0.06) + shearBoost;
    const hasSpot = Boolean(spotlight && spotlight.strength > 0.01);
    const bbSpotLow = hasSpot ? (k) => spotMul(idxLow[k], spotlight, 0.38) : null;
    const bbSpotHigh = hasSpot ? (k) => spotMul(idxHigh[k], spotlight, 0.38) : null;
    if (ptsALow.length >= 2) drawSmoothBackbone(r, ptsALow, 0.132, COL_BACKBONE_A, backEmA, bbSpotLow);
    if (ptsAHigh.length >= 2) drawSmoothBackbone(r, ptsAHigh, 0.132, COL_BACKBONE_A, backEmA, bbSpotHigh);
    if (ptsBLow.length >= 2) drawSmoothBackbone(r, ptsBLow, 0.132, COL_BACKBONE_B, backEmA * 0.85, bbSpotLow);
    if (ptsBHigh.length >= 2) drawSmoothBackbone(r, ptsBHigh, 0.132, COL_BACKBONE_B, backEmA * 0.85, bbSpotHigh);

    // Glowing severed 3'-OH / 5'-P termini during mechanical double-strand break
    if (isSplit && ptsALow.length > 0 && ptsAHigh.length > 0) {
      const ends = [
        ptsALow[ptsALow.length - 1],
        ptsAHigh[0],
        ptsBLow[ptsBLow.length - 1],
        ptsBHigh[0],
      ];
      const pulse = 0.85 + 0.35 * Math.sin(time * 9.0);
      for (const e of ends) {
        r.addSphere(e[0], e[1], e[2], 0.215, 1.0, 0.34, 0.14, 0.12, 1.35 * pulse * dp.breakGap);
      }
      const midBreak = [
        (ends[0][0] + ends[1][0] + ends[2][0] + ends[3][0]) * 0.25,
        (ends[0][1] + ends[1][1] + ends[2][1] + ends[3][1]) * 0.25,
        (ends[0][2] + ends[1][2] + ends[2][2] + ends[3][2]) * 0.25,
      ];
      r.addSphere(midBreak[0], midBreak[1], midBreak[2], 0.52, 0.98, 0.38, 0.16, 0.2, 0.95, 0.22 * dp.breakGap);
      if (dp.breakBp >= 0) {
        this.landmarks.push({
          id: 'mech-dsb',
          label: `⚠ Mechanical Snap (bp ${splitBp + 1})`,
          x: midBreak[0],
          y: midBreak[1],
          z: midBreak[2],
          tone: 'alert',
          side: 'right',
          meta: { bp: splitBp + 1 },
        });
      }
    }

    // Emerald DNA Ligase halo pulsing around the resealed backbone junction
    if (dp.ligaseFlash > 0.04) {
      const lo = Math.min(N - 1, Math.max(0, dp.lastBreakBp)) * 3;
      const mx = (dp.strandA[lo] + dp.strandB[lo]) * 0.5;
      const my = (dp.strandA[lo + 1] + dp.strandB[lo + 1]) * 0.5;
      const mz = (dp.strandA[lo + 2] + dp.strandB[lo + 2]) * 0.5;
      r.addSphere(mx, my, mz, 0.48 + (1 - dp.ligaseFlash) * 0.32, 0.20, 0.96, 0.76, 0.18, 1.1, 0.36 * dp.ligaseFlash);
    }

    // Phase-driven Cryo-EM Topoisomerase II clamp (Story Mode) or timed pulse (Lab Mode)
    const storyTopo = dp.topoStoryStage || 0;
    const labTopo = dp.topoTimer > 0.02 ? Math.min(1, dp.topoTimer / 0.35) : 0;
    const topoPresence = storyTopo > 0.005
      ? smoothstep(0.0, 0.14, storyTopo) * (1.0 - smoothstep(0.84, 1.0, storyTopo))
      : labTopo;

    if (topoPresence > 0.04) {
      addSdfTopoisomerase(r, 0, 0, 0, time, 0.45 + 0.55 * topoPresence);
      r.setSdfCutaway(0, 0, 0, 2.05 * xRayBlend * topoPresence, xRayBlend > 0.02);

      if (storyTopo > 0.08 && storyTopo < 0.45) {
        // Clamping & transient gate opening: pulsing golden-amber gate-snip spark
        const gp = 0.85 + 0.30 * Math.sin(time * 9.5);
        r.addSphere(0.0, 0.05, 0.35, 0.20 * gp, 1.0, 0.80, 0.18, 0.08, 1.65);
        r.addSphere(0.0, 0.05, 0.35, 0.56 * gp, 1.0, 0.76, 0.16, 0.16, 1.10, 0.30 * topoPresence);
      } else if (storyTopo >= 0.45 && storyTopo < 0.80) {
        // Active untwisting: swirling cyan-teal tension-release sparks orbiting center
        for (let q = 0; q < 6; q++) {
          const qa = time * 4.2 + (q * Math.PI * 2) / 6;
          const qr = 1.05 + 0.22 * Math.sin(time * 3.0 + q);
          r.addSphere(
            Math.cos(qa) * qr,
            Math.sin(qa * 2.0) * 0.45,
            Math.sin(qa) * qr,
            0.095, 0.22, 0.90, 1.0, 0.10, 1.55
          );
        }
      } else if (storyTopo >= 0.80 && storyTopo < 0.98) {
        // Resealing flat: radiant emerald resealing halo around center
        const rp = 0.90 + 0.18 * Math.sin(time * 6.0);
        r.addSphere(0.0, 0.0, 0.0, 0.68 * rp, 0.16, 0.98, 0.70, 0.16, 1.18, 0.34 * topoPresence);
      }
    } else if (mode === 'supercoil' && Math.abs(dp.writhe) > 0.14) {
      // Subtle warm-amber coiled-tension halo around plectoneme apex while packed tight
      const aO = 17 * 3;
      const ap = 0.88 + 0.18 * Math.sin(time * 4.8);
      r.addSphere(
        dp.center[aO],
        dp.center[aO + 1],
        dp.center[aO + 2],
        0.72 * ap, 1.0, 0.72, 0.22, 0.16, 0.92, 0.18
      );
    }

    const gcPct = computeGcPercent(data.coding);
    const activeBp = dp.breakBp >= 0 ? dp.breakBp : (selectedBp >= 0 ? selectedBp : Math.floor(N * 0.5));
    let maxOpen = 0;
    let annealPeak = 0;
    for (let i = 0; i < N; i++) {
      const oi = dp.open[i];
      if (oi > maxOpen) maxOpen = oi;
      if (dp.annealFlash[i] > annealPeak) annealPeak = dp.annealFlash[i];
    }

    // Helper: steady midpoint of both strands at bpIdx (zero spin swing!)
    const midBpPt = (bpIdx) => {
      const o = bpIdx * 3;
      return [
        (dp.strandA[o] + dp.strandB[o]) * 0.5,
        (dp.strandA[o + 1] + dp.strandB[o + 1]) * 0.5,
        (dp.strandA[o + 2] + dp.strandB[o + 2]) * 0.5,
      ];
    };

    if (mode === 'supercoil') {
      const isCodeIntro = Boolean(spotlight && spotlight.highlightBp === 19 && Math.abs(dp.writhe) < 0.06);
      const cMid = midBpPt(19);
      if (isCodeIntro) {
        const pulse = 0.85 + 0.25 * Math.sin(time * 4.5);
        r.addSphere(cMid[0], cMid[1], cMid[2], 0.58 * pulse, 0.22, 0.82, 0.98, 0.16, 0.85, 0.22);
      }
      if (dp.breakBp < 0) {
        const coilPt = midBpPt(14);
        this.landmarks.push({
          id: 'coil-form',
          label: Math.abs(dp.writhe) > 0.12
            ? (dp.sigma > 0 ? 'Left-Handed Plectoneme' : 'Right-Handed Plectoneme')
            : 'Right-Handed B-DNA',
          x: coilPt[0],
          y: coilPt[1],
          z: coilPt[2],
          tone: 'cyan',
          side: 'right',
        });
      }
      const grPt = midBpPt(9);
      this.landmarks.push(
        topoPresence > 0.06
          ? { id: 'topo', label: 'Topo II Gate', x: -1.22, y: 0.15, z: 0.05, tone: 'teal', side: 'left' }
          : isCodeIntro
            ? {
                id: 'codon7',
                label: 'Word #7 · G-A-G (Glu)',
                x: cMid[0],
                y: cMid[1],
                z: cMid[2],
                tone: 'gold',
                side: 'left',
              }
            : {
                id: 'groove',
                label: 'Major / Minor Groove',
                x: grPt[0],
                y: grPt[1],
                z: grPt[2],
                tone: 'teal',
                side: 'left',
              }
      );
      this.telemetry = {
        activeBp,
        activeCodon: Math.floor(activeBp / 3),
        enzyme: dp.breakBp >= 0
          ? 'Mechanical Shear Break (DSB)'
          : dp.ligaseFlash > 0.1
            ? 'DNA Ligase Sealing Break'
            : topoPresence > 0.06
              ? 'Topoisomerase II Relaxing'
              : 'Topological B-DNA',
        detail: dp.breakBp >= 0
          ? `Backbone snapped @ bp ${splitBp + 1} (>1.5 nN) · Stored torque released`
          : `σ ${dp.sigma >= 0 ? '+' : ''}${dp.sigma.toFixed(3)} · ΔLk ${dp.deltaLk >= 0 ? '+' : ''}${dp.deltaLk.toFixed(2)} · ΔTw ${dp.deltaTw.toFixed(2)} · Wr ${dp.writhe.toFixed(2)}`,
        stickyPatch: false,
        deltaG: 0,
        rg: 0,
        focusY: 0,
        annealPeak,
        crisprPhase: 'scan',
      };
    } else {
      // Static midpoint of the longest contiguous A/T run (zero noisy rung hopping!)
      let bestStart = 12;
      let bestLen = 0;
      let curStart = -1;
      let curLen = 0;
      for (let i = 0; i < N; i++) {
        const ch = data.coding[i];
        if (ch === 'A' || ch === 'T') {
          if (curStart < 0) curStart = i;
          curLen++;
          if (curLen > bestLen) {
            bestLen = curLen;
            bestStart = curStart;
          }
        } else {
          curStart = -1;
          curLen = 0;
        }
      }
      const atCenterBp = bestLen > 0 ? Math.floor(bestStart + (bestLen - 1) * 0.5) : 17;
      if (maxOpen > 0.35 && dp.breakBp < 0) {
        const ao = atCenterBp * 3;
        this.landmarks.push({
          id: 'at-bubble',
          label: 'A=T Bubble (2 H-Bonds)',
          x: dp.strandA[ao],
          y: dp.strandA[ao + 1],
          z: dp.strandA[ao + 2],
          tone: 'alert',
          side: 'right',
        });
      }
      const gcPt = midBpPt(5);
      this.landmarks.push({
        id: 'gc-clamp',
        label: 'G≡C Clamp (3 H-Bonds)',
        x: gcPt[0],
        y: gcPt[1],
        z: gcPt[2],
        tone: 'teal',
        side: 'left',
      });
      const pcrLabel = dp.breakBp >= 0
        ? 'Mechanical Shear Break (DSB)'
        : dp.ligaseFlash > 0.1
          ? 'DNA Ligase Sealing Break'
          : dp.pcrCycling
            ? (dp.tempC > 82 ? 'PCR: Denature' : dp.tempC < 61 ? 'PCR: Anneal' : 'PCR: Extend')
            : 'Thermal Duplex';
      this.telemetry = {
        activeBp,
        activeCodon: Math.floor(activeBp / 3),
        enzyme: pcrLabel,
        detail: dp.breakBp >= 0
          ? `Backbone snapped @ bp ${splitBp + 1} (>1.5 nN) · Tap Repair Break`
          : `${Math.round(dp.tempC)}°C · ${dp.intactHBonds}/${dp.totalHBonds} H-bonds intact · ${Math.round(dp.meltedFraction * 100)}% melted · ${gcPct}% GC`,
        stickyPatch: false,
        deltaG: 0,
        rg: 0,
        focusY: 0,
        annealPeak,
        crisprPhase: 'scan',
      };
    }
  }

  // ── 03 · REPLICATION FORK (Continuous 60 FPS Dual-Branch Replisome + X-Ray Cutaway) ──
  _buildReplicate(r, p, time, data, selectedBp, xRayBlend, spotlight = null) {
    const N = data.coding.length;
    const forkBp = lerp(6.0, N - 3.5, p);
    const forkY = (forkBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.14;
    const uWave = this.duplex.uWave;
    const hasBranchSpot = Boolean(
      spotlight && spotlight.strength > 0.01 && (spotlight.branch === 'lead' || spotlight.branch === 'lag')
    );
    const leftBranchScale = hasBranchSpot
      ? lerp(1.0, spotlight.branch === 'lead' ? 1.06 : 0.34, spotlight.strength)
      : 1.0;
    const rightBranchScale = hasBranchSpot
      ? lerp(1.0, spotlight.branch === 'lag' ? 1.06 : 0.34, spotlight.strength)
      : 1.0;

    // Continuous fractional fork evaluator (zero allocations via scalar out write)
    const evalBranchPoint = (s, branchKind, out) => {
      const sc = Math.max(0, Math.min(N - 1, s));
      const i0 = Math.floor(sc);
      const i1 = Math.min(N - 1, i0 + 1);
      const f = sc - i0;
      const o0 = i0 * 3;
      const o1 = i1 * 3;
      const wx = lerp(uWave[o0], uWave[o1], f);
      const wy = lerp(uWave[o0 + 1], uWave[o1 + 1], f) * 0.4;
      const wz = lerp(uWave[o0 + 2], uWave[o1 + 2], f);
      const y = (s - (N - 1) * 0.5) * HELIX_RISE + wy;
      const open = smoothstep(-0.5, 5.4, forkBp - s);
      const branchCenter = open * 3.05;
      const localRad = lerp(HELIX_RADIUS, 1.12, open);
      const theta = s * HELIX_TWIST + spin;

      if (branchKind === 0) {
        // pL: left parental 3'->5' template
        out[0] = -branchCenter + Math.cos(theta) * localRad + wx;
        out[1] = y;
        out[2] = -Math.sin(theta) * localRad + wz;
      } else if (branchKind === 1) {
        // nL: left leading daughter 5'->3'
        out[0] = -branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad + wx;
        out[1] = y;
        out[2] = -Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad + wz;
      } else if (branchKind === 2) {
        // pR: right parental 5'->3' template
        out[0] = branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad + wx;
        out[1] = y;
        out[2] = -Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad + wz;
      } else {
        // nR: right lagging daughter (Okazaki 5'->3' downward)
        out[0] = branchCenter + Math.cos(theta) * localRad + wx;
        out[1] = y;
        out[2] = -Math.sin(theta) * localRad + wz;
      }
      return open;
    };

    const tmpA = [0, 0, 0];
    const tmpB = [0, 0, 0];

    const drawDaughterSegment = (
      sStart,
      sEnd,
      isRight,
      primerFromS,
      primerMix = 1.0,
      capScale = 1.0,
      sealedStart = false,
      branchScale = 1.0
    ) => {
      const dm = branchScale;
      const emMul = dm >= 0.99 ? 1.0 : Math.max(0.16, dm * dm);
      const nR0 = Math.min(1.0, COL_NEW_STRAND[0] * dm);
      const nG0 = Math.min(1.0, COL_NEW_STRAND[1] * dm);
      const nB0 = Math.min(1.0, COL_NEW_STRAND[2] * dm);
      const pR = Math.min(1.0, lerp(COL_NEW_STRAND[0], COL_PRIMER[0], primerMix) * dm);
      const pG = Math.min(1.0, lerp(COL_NEW_STRAND[1], COL_PRIMER[1], primerMix) * dm);
      const pB = Math.min(1.0, lerp(COL_NEW_STRAND[2], COL_PRIMER[2], primerMix) * dm);
      const nEm = 0.20 * emMul;
      const nJointEm = 0.18 * emMul;
      const pEm = lerp(0.20, 0.38, primerMix) * emMul;
      const pJointEm = lerp(0.18, 0.42, primerMix) * emMul;

      if (sEnd <= sStart + 0.005) {
        evalBranchPoint(sEnd, isRight ? 3 : 1, tmpA);
        const isP = sEnd >= primerFromS;
        r.addSphere(tmpA[0], tmpA[1], tmpA[2], 0.145 * capScale, isP ? pR : nR0, isP ? pG : nG0, isP ? pB : nB0, 0.22, isP ? pEm : nEm);
        return;
      }
      const kind = isRight ? 3 : 1;
      const step = 0.25;
      let sCur = sStart;
      evalBranchPoint(sCur, kind, tmpA);
      if (!sealedStart) {
        const isSP = sCur >= primerFromS;
        r.addSphere(tmpA[0], tmpA[1], tmpA[2], 0.132 * capScale, isSP ? pR : nR0, isSP ? pG : nG0, isSP ? pB : nB0, 0.22, isSP ? pEm : nEm);
      }

      while (sCur < sEnd) {
        const sNext = Math.min(sEnd, sCur + step);
        const sMid = (sCur + sNext) * 0.5;
        evalBranchPoint(sNext, kind, tmpB);
        const isPrimer = sMid >= primerFromS;
        r.addCylinder(tmpA[0], tmpA[1], tmpA[2], tmpB[0], tmpB[1], tmpB[2], 0.124, isPrimer ? pR : nR0, isPrimer ? pG : nG0, isPrimer ? pB : nB0, isPrimer ? pEm : nEm);
        tmpA[0] = tmpB[0];
        tmpA[1] = tmpB[1];
        tmpA[2] = tmpB[2];
        sCur = sNext;
      }

      const isEP = sEnd >= primerFromS;
      r.addSphere(tmpA[0], tmpA[1], tmpA[2], 0.132 * capScale, isEP ? pR : nR0, isEP ? pG : nG0, isEP ? pB : nB0, 0.22, isEP ? pEm : nEm);

      // Crisp phosphate joint spheres at integer base positions (skip duplicate at sealedStart)
      const iMin = sealedStart ? Math.floor(sStart) + 1 : Math.ceil(sStart);
      const iMax = Math.floor(sEnd);
      for (let idx = iMin; idx <= iMax; idx++) {
        evalBranchPoint(idx, kind, tmpA);
        const isPrimer = idx >= primerFromS;
        r.addSphere(tmpA[0], tmpA[1], tmpA[2], 0.175, isPrimer ? pR : nR0, isPrimer ? pG : nG0, isPrimer ? pB : nB0, 0.22, isPrimer ? pJointEm : nJointEm);
      }
    };

    // Fragment schedule tied directly to forkBp (zero mismatched clocks, zero 1-bp fencepost holes)
    const fragSize = 6;
    const fragCount = 5;
    const frags = [];
    for (let m = 0; m < fragCount; m++) {
      const bStart = m * fragSize;
      const bEnd = bStart + fragSize - 1;
      const prevEnd = m === 0 ? 0 : bStart - 1;
      const sStop = m === 0 ? 0.0 : prevEnd + 0.32;
      const forkInit = m === 0 ? 5.6 : bEnd + 1.2;
      const forkEnd = m === 0 ? 10.4 : forkInit + 4.2;
      frags.push({ m, bStart, bEnd, prevEnd, sStop, forkInit, forkEnd, sealP: 1.0, primerMix: 1.0 });
    }
    for (let m = 0; m < fragCount; m++) {
      const fr = frags[m];
      fr.sealP = m === 0 ? 1.0 : smoothstep(fr.forkEnd, fr.forkEnd + 2.0, forkBp);
      fr.primerMix =
        m < fragCount - 1
          ? 1.0 - smoothstep(frags[m + 1].forkEnd - 0.5, frags[m + 1].forkEnd + 1.6, forkBp)
          : 1.0;
    }

    const ptsParentL = [];
    const ptsParentR = [];
    const leadFrontier = Math.max(0.35, Math.min(N - 2.0, forkBp - 1.85));

    // Leading branch continuous daughter helix (left, 5'->3' upward)
    drawDaughterSegment(0, leadFrontier, false, 1e9, 1.0, 1.0, false, leftBranchScale);
    const leadPolPos = [0, 0, 0];
    evalBranchPoint(leadFrontier, 1, leadPolPos);

    // Lagging branch continuous Okazaki fragments + Pol I primer replacement + DNA Ligase sealing
    let okCount = 0;
    let activeLagTipPos = null;
    const lagSegments = [];
    for (let m = 0; m < fragCount; m++) {
      const fr = frags[m];
      if (forkBp <= fr.forkInit) continue;
      okCount++;
      const u = Math.max(0, Math.min(1, (forkBp - fr.forkInit) / (fr.forkEnd - fr.forkInit)));
      const sPolTip = lerp(fr.bEnd, fr.sStop, u);
      const sDrawStart = u < 1.0 ? sPolTip : lerp(fr.sStop, fr.prevEnd, fr.sealP);
      const capScale = smoothstep(0.0, 0.30, forkBp - fr.forkInit);
      const sealedStart = m > 0 && fr.sealP > 0.98;
      drawDaughterSegment(sDrawStart, fr.bEnd, true, fr.bEnd - 1.05, fr.primerMix, capScale, sealedStart, rightBranchScale);

      if (m > 0 && fr.sealP > 0.02 && fr.sealP < 0.98) {
        evalBranchPoint(fr.prevEnd, 3, tmpA);
        const ligPulse = Math.sin(fr.sealP * Math.PI);
        r.addSphere(tmpA[0], tmpA[1], tmpA[2], 0.23 + ligPulse * 0.05, 0.24, 0.95, 0.76, 0.18, 0.85, 0.42 * ligPulse);
      }

      if (forkBp <= fr.forkEnd) {
        activeLagTipPos = [0, 0, 0];
        evalBranchPoint(sPolTip, 3, activeLagTipPos);
      }
      lagSegments.push({
        m,
        sStart: sDrawStart,
        sEnd: fr.bEnd,
        primerMix: fr.primerMix,
        sealP: fr.sealP,
      });
    }

    // Continuous C1 Lagging DNA Pol III trajectory (tracks active 3' tip, arcs smoothly between fragments)
    let lagPolPos = null;
    let lagActivelySynthesizing = false;
    for (let m = 0; m < fragCount; m++) {
      const fr = frags[m];
      if (forkBp >= fr.forkInit && forkBp <= fr.forkEnd) {
        const u = Math.max(0, Math.min(1, (forkBp - fr.forkInit) / (fr.forkEnd - fr.forkInit)));
        const sTip = lerp(fr.bEnd, fr.sStop, u);
        lagPolPos = [0, 0, 0];
        evalBranchPoint(sTip, 3, lagPolPos);
        lagActivelySynthesizing = true;
        break;
      }
      if (m < fragCount - 1) {
        const nxt = frags[m + 1];
        if (forkBp > fr.forkEnd && forkBp < nxt.forkInit) {
          const w = smoothstep(0, 1, (forkBp - fr.forkEnd) / (nxt.forkInit - fr.forkEnd));
          evalBranchPoint(fr.sStop, 3, tmpA);
          evalBranchPoint(nxt.bEnd, 3, tmpB);
          const arc = Math.sin(w * Math.PI);
          lagPolPos = [
            lerp(tmpA[0], tmpB[0], w) + arc * 0.85,
            lerp(tmpA[1], tmpB[1], w),
            lerp(tmpA[2], tmpB[2], w) + arc * 0.25,
          ];
          break;
        }
      }
    }
    if (!lagPolPos && forkBp > frags[fragCount - 1].forkEnd) {
      lagPolPos = [0, 0, 0];
      evalBranchPoint(frags[fragCount - 1].sStop, 3, lagPolPos);
    }

    for (let i = 0; i < N; i++) {
      const pL = [0, 0, 0];
      const pR = [0, 0, 0];
      const open = evalBranchPoint(i, 0, pL);
      evalBranchPoint(i, 2, pR);
      ptsParentL.push(pL);
      ptsParentR.push(pR);

      // Left parental strand is 3'->5' template so continuous 5'->3' leading daughter matches coding sequence
      const baseL = data.template[i];
      const baseR = data.coding[i];
      const metaL = BASE_META[baseL];
      const metaR = BASE_META[baseR];
      const isSelected = i === selectedBp;
      const baseSpot = spotMul(i, spotlight, 0.34);
      const lDim = hasBranchSpot ? (open < 0.15 ? 0.65 : leftBranchScale) : baseSpot;
      const rDim = hasBranchSpot ? (open < 0.15 ? 0.65 : rightBranchScale) : baseSpot;

      if (open < 0.15) {
        const fracL = 0.44 * metaL.lengthScale;
        const fracR = 0.44 * metaR.lengthScale;
        const dDim = hasBranchSpot ? 0.65 : baseSpot;
        drawBaseHalf(r, pL, pR, baseL, fracL, isSelected ? 0.8 : 0, dDim);
        drawBaseHalf(r, pR, pL, baseR, fracR, isSelected ? 0.8 : 0, dDim);
        const tipL = [lerp(pL[0], pR[0], fracL), lerp(pL[1], pR[1], fracL), lerp(pL[2], pR[2], fracL)];
        const tipR = [lerp(pR[0], pL[0], fracR), lerp(pR[1], pL[1], fracR), lerp(pR[2], pL[2], fracR)];
        drawHydrogenBonds(r, tipL, tipR, metaL.hBonds, smoothstep(0.02, 0.14, open), 0, 0, dDim);
      } else {
        const nL = [0, 0, 0];
        const nR = [0, 0, 0];
        evalBranchPoint(i, 1, nL);
        evalBranchPoint(i, 3, nR);

        const fracL = 0.44 * metaL.lengthScale;
        const fracCompL = 0.44 * metaR.lengthScale;
        drawBaseHalf(r, pL, nL, baseL, fracL, isSelected ? 0.8 : 0, lDim);
        const leadGrow = smoothstep(-0.15, 0.65, leadFrontier - i);
        if (leadGrow > 0.02) {
          const curFracL = fracCompL * leadGrow;
          const fresh = Math.max(0, 1 - Math.max(0, leadFrontier - i) / 2.2) * 0.72;
          drawBaseHalf(r, nL, pL, baseR, curFracL, fresh, lDim);
          if (leadGrow > 0.58) {
            const tip1 = [lerp(pL[0], nL[0], fracL), lerp(pL[1], nL[1], fracL), lerp(pL[2], nL[2], fracL)];
            const tip2 = [lerp(nL[0], pL[0], curFracL), lerp(nL[1], pL[1], curFracL), lerp(nL[2], pL[2], curFracL)];
            drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, fresh, 0, lDim);
          }
        }

        const fracR = 0.44 * metaR.lengthScale;
        const fracCompR = 0.44 * metaL.lengthScale;
        drawBaseHalf(r, pR, nR, baseR, fracR, isSelected ? 0.8 : 0, rDim);
        const m = Math.floor(i / fragSize);
        let lagGrow = 0;
        let isPrimer = false;
        let lagPrimerMix = 1.0;
        if (m < fragCount) {
          const fr = frags[m];
          if (forkBp > fr.forkInit && i <= fr.bEnd) {
            const u = Math.max(0, Math.min(1, (forkBp - fr.forkInit) / (fr.forkEnd - fr.forkInit)));
            const sPolTip = lerp(fr.bEnd, fr.sStop, u);
            lagGrow = smoothstep(-0.15, 0.65, i - sPolTip);
            isPrimer = i === fr.bEnd;
            lagPrimerMix = fr.primerMix;
          }
        }
        if (lagGrow > 0.02) {
          const curFracR = fracCompR * lagGrow;
          const lagGlow = isPrimer ? lerp(0.22, 0.65, lagPrimerMix) : 0.22 + (1 - lagGrow) * 0.35;
          drawBaseHalf(r, nR, pR, baseL, curFracR, lagGlow, rDim);
          if (lagGrow > 0.58) {
            const tip1 = [lerp(pR[0], nR[0], fracR), lerp(pR[1], nR[1], fracR), lerp(pR[2], nR[2], fracR)];
            const tip2 = [lerp(nR[0], pR[0], curFracR), lerp(nR[1], pR[1], curFracR), lerp(nR[2], pR[2], curFracR)];
            drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, 0.28, 0, rDim);
          }
        }
      }

      this.hitTargets.push({
        kind: 'bp',
        bpIndex: i,
        x: pL[0],
        y: pL[1],
        z: pL[2],
        baseA: baseR,
        baseB: baseL,
        hBonds: metaL.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    const bbSpotL = hasBranchSpot
      ? (idx) => (idx > forkBp ? 0.65 : leftBranchScale)
      : (spotlight && spotlight.strength > 0.01 ? (idx) => spotMul(idx, spotlight, 0.38) : null);
    const bbSpotR = hasBranchSpot
      ? (idx) => (idx > forkBp ? 0.65 : rightBranchScale)
      : (spotlight && spotlight.strength > 0.01 ? (idx) => spotMul(idx, spotlight, 0.38) : null);
    drawSmoothBackbone(r, ptsParentL, 0.128, COL_BACKBONE_B, 0.05, bbSpotL);
    drawSmoothBackbone(r, ptsParentR, 0.128, COL_BACKBONE_A, 0.05, bbSpotR);

    addSdfHelicase(r, 0, forkY + 0.16, 0, time, 0.96);
    if (leadPolPos) {
      addSdfDnaPolymerase(r, leadPolPos[0], leadPolPos[1], leadPolPos[2], -1, time);
      for (let f = 0; f < 3; f++) {
        const u = (time * 0.9 + f * 0.33) % 1.0;
        const ch = data.coding[Math.min(N - 1, Math.floor(leadFrontier) + f) % N];
        const c = BASE_META[ch].rgb;
        r.addSphere(
          leadPolPos[0] - (1 - u) * 3.0,
          leadPolPos[1] + Math.sin(u * Math.PI) * 1.15 + (f - 1) * 0.3,
          leadPolPos[2] + Math.cos(u * 4 + f) * 0.85,
          0.16, c[0], c[1], c[2], 0.2, 0.55
        );
      }
    }
    if (lagPolPos) {
      addSdfDnaPolymerase(r, lagPolPos[0], lagPolPos[1], lagPolPos[2], 1, time + 1.4);
      if (lagActivelySynthesizing) {
        for (let f = 0; f < 3; f++) {
          const uDntp = (time * 0.9 + f * 0.33 + 0.18) % 1.0;
          const ch = data.template[Math.min(N - 1, Math.max(0, Math.floor(forkBp) - f)) % N];
          const c = BASE_META[ch].rgb;
          r.addSphere(
            lagPolPos[0] + (1 - uDntp) * 2.8,
            lagPolPos[1] + Math.sin(uDntp * Math.PI) * 1.1 + (f - 1) * 0.3,
            lagPolPos[2] + Math.sin(uDntp * 4 + f) * 0.8,
            0.16, c[0], c[1], c[2], 0.2, 0.55
          );
        }
      }
    }
    drawSubstrateInflux(r, 0, forkY + 0.16, 0, time, 5, [0.98, 0.56, 0.22]);
    r.setSdfCutaway(0, forkY + 0.1, 0, 2.25 * xRayBlend, xRayBlend > 0.02);

    const hasWarnSpot = Boolean(spotlight && spotlight.warnBp >= 0 && spotlight.warnBp < N);
    const hasSlipSpot = Boolean(spotlight && spotlight.highlightBp >= 0 && spotlight.highlightBp < N);
    if (hasWarnSpot || hasSlipSpot) {
      const sb = hasSlipSpot ? spotlight.highlightBp : spotlight.warnBp;
      const pSlipL = [0, 0, 0];
      const nSlipL = [0, 0, 0];
      evalBranchPoint(sb, 0, pSlipL);
      evalBranchPoint(sb, 1, nSlipL);
      const sx = (pSlipL[0] + nSlipL[0]) * 0.5;
      const sy = (pSlipL[1] + nSlipL[1]) * 0.5;
      const sz = (pSlipL[2] + nSlipL[2]) * 0.5;

      if (hasSlipSpot) {
        // Blazing vermilion-orange live slip core + pulsing beacon + expanding shockwave + orbiting alert sparks
        const pulse = 0.88 + 0.28 * Math.sin(time * 9.0);
        const wave = (time * 1.45) % 1.0;
        r.addSphere(sx, sy, sz, 0.28 * pulse, 1.0, 0.34, 0.06, 0.08, 1.75);
        r.addSphere(sx, sy, sz, 0.68 * pulse, 1.0, 0.38, 0.10, 0.16, 1.20, 0.38);
        r.addSphere(sx, sy, sz, 0.45 + wave * 0.85, 1.0, 0.44, 0.14, 0.18, 1.15, (1 - wave) * 0.28);
        for (let q = 0; q < 6; q++) {
          const qa = time * 3.4 + (q * Math.PI * 2) / 6;
          r.addSphere(sx + Math.cos(qa) * 0.64, sy + Math.sin(qa * 2) * 0.10, sz + Math.sin(qa) * 0.64, 0.055, 1.0, 0.48, 0.16, 0.10, 1.65);
        }
        this.landmarks.push({
          id: 'slip-typo',
          label: '⚠ Slip! #20 A→T',
          x: sx,
          y: sy,
          z: sz,
          tone: 'alert',
          side: 'left',
        });
      } else {
        // Early-Warning Anticipation: pulsing golden-amber target reticle + contracting radar rings before the slip!
        const pulse = 0.86 + 0.24 * Math.sin(time * 7.5);
        const radar = (time * 1.35) % 1.0;
        r.addSphere(sx, sy, sz, 0.24 * pulse, 1.0, 0.82, 0.14, 0.10, 1.55);
        r.addSphere(sx, sy, sz, 0.56 * pulse, 1.0, 0.78, 0.16, 0.16, 1.05, 0.30);
        r.addSphere(sx, sy, sz, 0.36 + (1.0 - radar) * 0.72, 1.0, 0.84, 0.22, 0.18, 1.0, radar * 0.26);
        for (let q = 0; q < 4; q++) {
          const qa = time * 2.8 + (q * Math.PI * 2) / 4;
          r.addSphere(sx + Math.cos(qa) * 0.56, sy + Math.sin(qa) * 0.56, sz, 0.052, 1.0, 0.84, 0.22, 0.10, 1.55);
        }
        this.landmarks.push({
          id: 'slip-warn',
          label: '⏳ Watch #20 (A)…',
          x: sx,
          y: sy,
          z: sz,
          tone: 'gold',
          side: 'left',
        });
      }
    }

    this.landmarks.push({ id: 'helicase', label: 'Hexameric Helicase', x: 0.82, y: forkY + 0.16, z: 0.0, tone: 'teal', side: 'right' });
    if (leadPolPos && !hasSlipSpot && !hasWarnSpot) {
      this.landmarks.push({ id: 'leading', label: 'Leading 5′→3′', x: leadPolPos[0], y: leadPolPos[1], z: leadPolPos[2], tone: 'gold', side: 'left' });
    }
    if (lagPolPos) {
      this.landmarks.push({ id: 'okazaki', label: 'Okazaki Lagging', x: lagPolPos[0], y: lagPolPos[1], z: lagPolPos[2], tone: 'cyan', side: 'right' });
    }

    this.lastReplicateSnapshot = {
      leadPol: leadPolPos ? [leadPolPos[0], leadPolPos[1], leadPolPos[2]] : null,
      lagPol: lagPolPos ? [lagPolPos[0], lagPolPos[1], lagPolPos[2]] : null,
      lagTip: activeLagTipPos ? [activeLagTipPos[0], activeLagTipPos[1], activeLagTipPos[2]] : null,
      okCount,
      lagSegments,
    };

    const copied = Math.max(0, Math.min(N, Math.floor(leadFrontier)));
    this.telemetry = {
      activeBp: copied,
      activeCodon: Math.min(data.codons.length - 1, Math.floor(copied / 3)),
      enzyme: 'Cryo-EM Helicase + 2× Pol III',
      detail: `${copied}/${N} bp copied (5′→3′) · ${okCount} Okazaki fragment${okCount === 1 ? '' : 's'}`,
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
      focusY: forkY,
      annealPeak: 0,
      crisprPhase: 'scan',
    };
  }

  // ── 04 · TRANSCRIPTION (Cryo-EM RNA Pol II + Continuous Nucleotide-Indexed mRNA) ──
  _buildTranscribe(r, p, time, dt, data, selectedBp, xRayBlend, spotlight = null) {
    const N = data.coding.length;
    const polBp = lerp(4.0, N - 3.5, p);
    const polY = (polBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.14;
    const duplexX = -0.55;

    const ptsCoding = [];
    const ptsTemplate = [];
    const guidePts = [];

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      const d = (i - polBp) / 4.4;
      const bubble = Math.exp(-d * d);
      const theta = i * HELIX_TWIST + spin;

      // True right-handed B-DNA: (cos(theta), y, -sin(theta)) shifted left for balanced mobile framing
      const pA = [
        duplexX + Math.cos(theta) * HELIX_RADIUS * (1 - bubble * 0.30) - bubble * 1.65,
        y,
        -Math.sin(theta) * HELIX_RADIUS * (1 - bubble * 0.25),
      ];
      const pB = [
        duplexX + Math.cos(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - bubble * 0.30) + bubble * 1.48,
        y,
        -Math.sin(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - bubble * 0.25),
      ];
      ptsCoding.push(pA);
      ptsTemplate.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const isSelected = i === selectedBp;
      const sf = spotMul(i, spotlight, 0.30);
      const sg = spotGlow(i, spotlight);

      const dirLen = Math.hypot(pB[0] - pA[0], pB[2] - pA[2]) || 1;
      const fracA = Math.min(0.44 * metaA.lengthScale, 1.15 / dirLen);
      const fracB = Math.min(0.44 * metaB.lengthScale, 1.15 / dirLen);

      drawBaseHalf(r, pA, pB, baseA, fracA, (isSelected ? 0.8 : 0) + sg * 0.42, sf);
      drawBaseHalf(r, pB, pA, baseB, fracB, (isSelected ? 0.8 : bubble * 0.32) + sg * 0.42, sf);

      if (spotlight && spotlight.strength > 0.05 && spotlight.highlightBp === i) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.8);
        r.addSphere((pA[0] + pB[0]) * 0.5, y, (pA[2] + pB[2]) * 0.5, 0.32 + pulse * 0.04, 1.0, 0.56, 0.20, 0.2, 1.1, 0.34 * spotlight.strength);
      }

      if (bubble < 0.28) {
        const tipA = [lerp(pA[0], pB[0], fracA), y, lerp(pA[2], pB[2], fracA)];
        const tipB = [lerp(pB[0], pA[0], fracB), y, lerp(pB[2], pA[2], fracB)];
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, smoothstep(0.06, 0.26, bubble), sg * 0.3, 0, sf);
      }

      // Single C1-smooth analytical guide curve from DNA-RNA hybrid cleft -> exit channel -> cytoplasmic sweep
      const age = polBp - i;
      const cleftX = duplexX + 0.35;
      const cleftZ = 0.28;
      const dxC = cleftX - pB[0];
      const dzC = cleftZ - pB[2];
      const dLen = Math.hypot(dxC, dzC) || 1;
      const pPaired = [
        pB[0] + (dxC / dLen) * 1.24,
        y,
        pB[2] + (dzC / dLen) * 1.24,
      ];

      const exitX = duplexX + 2.05;
      const exitY = polY - 1.95;
      const exitZ = 0.52;
      const s = Math.max(0, age - 4.5);
      const pSweep = [
        exitX + s * 0.34,
        exitY - Math.sin(Math.min(s, 18) * 0.085) * 2.4 - s * 0.04,
        exitZ + Math.sin(s * 0.42) * 0.28,
      ];
      const w = smoothstep(2.6, 5.2, age);
      guidePts.push([
        lerp(pPaired[0], pSweep[0], w),
        lerp(pPaired[1], pSweep[1], w),
        lerp(pPaired[2], pSweep[2], w),
      ]);

      this.hitTargets.push({
        kind: 'bp',
        bpIndex: i,
        x: (pA[0] + pB[0]) * 0.5,
        y,
        z: (pA[2] + pB[2]) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    const bbSpot = spotlight && spotlight.strength > 0.01 ? (idx) => spotMul(idx, spotlight, 0.38) : null;
    drawSmoothBackbone(r, ptsCoding, 0.130, COL_BACKBONE_A, 0.05, bbSpot);
    drawSmoothBackbone(r, ptsTemplate, 0.130, COL_BACKBONE_B, 0.04, bbSpot);

    // Step nucleotide-indexed Verlet ribbon (zero 1-bp shifting or popping!)
    const lastIdx = Math.max(0, Math.min(N - 1, Math.floor(polBp)));
    const polFrac = Math.max(0, Math.min(1, polBp - lastIdx));
    this.mrnaTail.updateTranscript(polBp, guidePts, dt, time);

    const mrnaPts = [];
    for (let i = 0; i <= lastIdx; i++) {
      const o = i * 3;
      mrnaPts.push([this.mrnaTail.pos[o], this.mrnaTail.pos[o + 1], this.mrnaTail.pos[o + 2]]);
    }
    if (lastIdx + 1 < N && polFrac > 0.02) {
      const cur = mrnaPts[lastIdx];
      const nxt = guidePts[lastIdx + 1];
      mrnaPts.push([lerp(cur[0], nxt[0], polFrac), lerp(cur[1], nxt[1], polFrac), lerp(cur[2], nxt[2], polFrac)]);
    }
    this.lastMrnaPts = mrnaPts;

    if (mrnaPts.length >= 2) {
      drawSplineTube(r, mrnaPts, 0.114, COL_MRNA_BACK, [0.30, 0.90, 1.0], 0.26, 4, 1.0);
    }
    let mrnaTypoPos = null;
    let hybridAnchor = null;

    // Highlight parent DNA typo #20 clearly inside the duplex so cause -> copy is unmistakable
    if (spotlight && spotlight.highlightBp >= 0 && spotlight.highlightBp < N) {
      const hb = spotlight.highlightBp;
      const dMidX = (ptsCoding[hb][0] + ptsTemplate[hb][0]) * 0.5;
      const dMidY = (ptsCoding[hb][1] + ptsTemplate[hb][1]) * 0.5;
      const dMidZ = (ptsCoding[hb][2] + ptsTemplate[hb][2]) * 0.5;
      const dPulse = 0.88 + 0.22 * Math.sin(time * 6.5);
      r.addSphere(dMidX, dMidY, dMidZ, 0.22 * dPulse, 1.0, 0.36, 0.08, 0.10, 1.55);
      r.addSphere(dMidX, dMidY, dMidZ, 0.54 * dPulse, 1.0, 0.40, 0.10, 0.16, 1.15, 0.34 * Math.max(0.55, spotlight.strength));
    }

    for (let i = 0; i <= lastIdx; i++) {
      const pt = mrnaPts[i];
      const ch = data.mRNA[i];
      const meta = BASE_META[ch] || BASE_META.A;
      const age = polBp - i;
      const rSf = spotMul(i, spotlight, 0.36);
      const rSg = spotGlow(i, spotlight);

      // Local backbone tangent for strictly orthogonal ribonucleotide base stacking
      const pPrev = mrnaPts[Math.max(0, i - 1)];
      const pNext = mrnaPts[Math.min(mrnaPts.length - 1, i + 1)];
      let tx = pNext[0] - pPrev[0];
      let ty = pNext[1] - pPrev[1];
      let tz = pNext[2] - pPrev[2];
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen; ty /= tLen; tz /= tLen;

      // Perpendicular normal rotated gently along RNA ribbon
      let nx = ty;
      let ny = -tx;
      let nz = 0;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-4) { nx = 0; ny = 1; nz = 0; }
      else { nx /= nLen; ny /= nLen; }
      const rotN = rotateAroundAxis(nx, ny, nz, tx, ty, tz, i * 0.42);

      // Inside hybrid cleft (<3.4 nt), orient base smoothly straight toward template strand pB
      const pB = ptsTemplate[i];
      let hx = pB[0] - pt[0];
      let hy = pB[1] - pt[1];
      let hz = pB[2] - pt[2];
      const hLen = Math.hypot(hx, hy, hz) || 1;
      hx /= hLen; hy /= hLen; hz /= hLen;

      const freeBlend = smoothstep(2.4, 3.8, age);
      let bx = lerp(hx, rotN[0], freeBlend);
      let by = lerp(hy, rotN[1], freeBlend);
      let bz = lerp(hz, rotN[2], freeBlend);
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;

      const isMutMrna = Boolean(spotlight && spotlight.highlightBp === i);
      const baseLen = isMutMrna ? 0.66 : (age < 3.0 ? 0.62 : 0.48);
      const tip = [pt[0] + bx * baseLen, pt[1] + by * baseLen, pt[2] + bz * baseLen];
      const boost = (ch === 'U' ? 0.62 : 0.18) + Math.max(0, 1 - age / 2.2) * 0.50 + rSg * 0.45;

      if (isMutMrna) {
        // Blazing vermilion-orange mutant #20 U on mRNA ribbon + fiery pulsing halo + orbiting alert pearls!
        const pulse = 0.5 + 0.5 * Math.sin(time * 6.2);
        const wave = (time * 1.25) % 1.0;
        r.addCylinder(pt[0], pt[1], pt[2], tip[0], tip[1], tip[2], 0.105, 1.0, 0.34, 0.08, 1.55);
        r.addSphere(tip[0], tip[1], tip[2], 0.25 + pulse * 0.04, 1.0, 0.32, 0.06, 0.08, 1.75);
        r.addSphere(tip[0], tip[1], tip[2], 0.56 + pulse * 0.14, 1.0, 0.38, 0.10, 0.16, 1.25, 0.44);
        r.addSphere(tip[0], tip[1], tip[2], 0.38 + wave * 0.62, 1.0, 0.48, 0.16, 0.18, 1.15, (1 - wave) * 0.28);
        for (let q = 0; q < 5; q++) {
          const qa = time * 3.0 + (q * Math.PI * 2) / 5;
          r.addSphere(
            tip[0] + Math.cos(qa) * 0.52,
            tip[1] + Math.sin(qa) * 0.52,
            tip[2] + Math.sin(qa * 2) * 0.12,
            0.052, 1.0, 0.48, 0.16, 0.10, 1.65
          );
        }
        mrnaTypoPos = tip;
      } else {
        drawBaseHalf(r, pt, tip, ch, 1.0, boost, rSf);
      }

      // Draw DNA-RNA hybrid hydrogen-bond pearls right inside the X-Ray active-site cleft
      if (age >= -0.2 && age < 2.9) {
        const dirLen = Math.hypot(pB[0] - ptsCoding[i][0], pB[2] - ptsCoding[i][2]) || 1;
        const fracB = Math.min(0.44 * BASE_META[data.template[i]].lengthScale, 1.15 / dirLen);
        const tplTip = [
          lerp(pB[0], ptsCoding[i][0], fracB),
          pB[1],
          lerp(pB[2], ptsCoding[i][2], fracB),
        ];
        drawHydrogenBonds(r, tip, tplTip, meta.hBonds, 0.0, 0.25, Math.max(0, 1 - age / 1.4) * 0.45, rSf);
        if (i === lastIdx) {
          hybridAnchor = [(tip[0] + tplTip[0]) * 0.5, (tip[1] + tplTip[1]) * 0.5, (tip[2] + tplTip[2]) * 0.5];
        }
      }
    }

    addSdfRnaPolymerase(r, duplexX + 0.42, polY - 0.15, 0.0, time);
    drawSubstrateInflux(r, duplexX + 0.42, polY - 0.15, 0.15, time, 5, [0.22, 0.88, 1.0]);
    r.setSdfCutaway(duplexX + 0.45, polY - 0.12, 0.18, 2.38 * xRayBlend, xRayBlend > 0.02);

    const hybPt = hybridAnchor || [duplexX + 0.15, polY - 0.15, 0.2];
    const hasHb = Boolean(spotlight && spotlight.highlightBp >= 0 && spotlight.highlightBp < N);
    const hb = hasHb ? spotlight.highlightBp : -1;
    const typoStage = !hasHb
      ? 'none'
      : polBp < hb - 1.2
        ? 'approaching'
        : polBp <= hb + 1.8
          ? 'copying'
          : 'copied';
    const hybTone = typoStage === 'approaching' ? 'gold' : typoStage === 'copying' ? 'alert' : 'cyan';

    if (mrnaTypoPos) {
      this.landmarks.push({
        id: 'mrna-typo',
        label: '⚠ Mutant U (#20 · GUG)',
        x: mrnaTypoPos[0],
        y: mrnaTypoPos[1],
        z: mrnaTypoPos[2],
        tone: 'alert',
        side: 'left',
      });
      this.landmarks.push({
        id: 'hybrid',
        label: 'DNA–RNA Hybrid (U=A)',
        x: hybPt[0],
        y: hybPt[1],
        z: hybPt[2],
        tone: hybTone,
        side: 'right',
        meta: { typoStage },
      });
    } else {
      this.landmarks.push({
        id: 'hybrid',
        label: 'DNA–RNA Hybrid (U=A)',
        x: hybPt[0],
        y: hybPt[1],
        z: hybPt[2],
        tone: hybTone,
        side: 'left',
        meta: { typoStage },
      });
      if (mrnaPts.length > 6) {
        const tp = mrnaPts[Math.min(mrnaPts.length - 1, Math.max(2, Math.floor(mrnaPts.length * 0.35)))];
        this.landmarks.push({ id: 'mrna-tail', label: '5′ Verlet mRNA Tail', x: tp[0], y: tp[1], z: tp[2], tone: 'teal', side: 'right' });
      }
    }

    const transcribed = Math.max(0, Math.min(N, Math.floor(polBp + 0.5)));
    const activeCodon = Math.min(data.codons.length - 1, Math.floor(Math.max(0, transcribed - 1) / 3));
    const codonObj = data.codons[activeCodon];
    this.telemetry = {
      activeBp: Math.max(0, transcribed - 1),
      activeCodon,
      enzyme: 'Cryo-EM RNA Pol II',
      detail: `${transcribed}/${N} nt 5′→3′ mRNA · Codon ${codonObj ? codonObj.codon : '---'} · Verlet ribbon`,
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
      focusY: polY,
      annealPeak: 0,
      crisprPhase: 'scan',
    };
  }

  // ── 05 · TRANSLATION & α-HELICAL 3D PROTEIN FOLDING ──
  _buildTranslate(r, p, time, dt, data, xRayBlend, spotlight = null) {
    const N = data.mRNA.length;
    const codons = data.codons;
    const numCodons = codons.length;

    let stopIdx = numCodons;
    for (let c = 0; c < numCodons; c++) {
      if (codons[c].code === 'STOP') {
        stopIdx = c;
        break;
      }
    }

    const rawStep = p * (numCodons - 0.12);
    const activeStep = Math.min(rawStep, stopIdx + 0.45);
    const activeCodonIdx = Math.min(numCodons - 1, Math.floor(activeStep));
    const hitStop = rawStep >= stopIdx && stopIdx < numCodons;

    // Gently curved 3D mRNA biopolymer threading through the 40S decoding cleft
    const baseSpacing = 0.46;
    const centerBase = activeStep * 3 + 1.0;
    const mrnaPts = [];
    for (let i = 0; i < N; i++) {
      const dx = (i - centerBase) * baseSpacing;
      const dist = Math.abs(dx);
      const arch = Math.max(0, dist - 2.0);
      const curveY = Math.max(-3.8, -0.52 - arch * arch * 0.055 + Math.sin(time * 1.9 + i * 0.42) * 0.06 * Math.min(1, dist / 2.6));
      const curveZ = -arch * arch * 0.04 + Math.cos(i * 0.35) * 0.10 * Math.min(1, dist / 2.8);
      mrnaPts.push([dx, curveY, curveZ]);
    }
    drawSplineTube(r, mrnaPts, 0.118, COL_MRNA_BACK, [0.30, 0.90, 1.0], 0.24, 3, 1.0);

    const mrnaTips = [];
    for (let i = 0; i < N; i++) {
      const pt = mrnaPts[i];
      const pPrev = mrnaPts[Math.max(0, i - 1)];
      const pNext = mrnaPts[Math.min(N - 1, i + 1)];
      let tx = pNext[0] - pPrev[0];
      let ty = pNext[1] - pPrev[1];
      const tLen = Math.hypot(tx, ty) || 1;
      tx /= tLen; ty /= tLen;
      const nx = -ty;
      const ny = tx;

      const ch = data.mRNA[i];
      const meta = BASE_META[ch] || BASE_META.A;
      const isActive = Math.floor(i / 3) === activeCodonIdx;
      const mSf = spotMul(i, spotlight, 0.36);
      const mSg = spotGlow(i, spotlight);
      const mEmScale = mSf >= 0.99 ? 1.0 : Math.max(0.16, mSf * mSf);
      const tip = [pt[0] + nx * 0.48, pt[1] + ny * 0.48, pt[2]];
      mrnaTips.push(tip);
      const isMutMrna = Boolean(spotlight && spotlight.highlightBp === i);
      const cr = isMutMrna ? 1.0 : Math.min(1.0, meta.rgb[0] * mSf);
      const cg = isMutMrna ? 0.34 : Math.min(1.0, meta.rgb[1] * mSf);
      const cb = isMutMrna ? 0.08 : Math.min(1.0, meta.rgb[2] * mSf);
      r.addCylinder(pt[0], pt[1], pt[2], tip[0], tip[1], tip[2], isMutMrna ? 0.098 : 0.068, cr, cg, cb, isMutMrna ? 1.55 : ((isActive ? 0.58 : 0.12) + mSg * 0.42) * mEmScale);
      r.addSphere(tip[0], tip[1], tip[2], isMutMrna ? 0.21 : (isActive ? 0.135 : 0.108), cr, cg, cb, isMutMrna ? 0.10 : 0.20, isMutMrna ? 1.75 : ((isActive ? 0.68 : 0.18) + mSg * 0.45) * mEmScale);
      if (isMutMrna) {
        const mp = 0.5 + 0.5 * Math.sin(time * 6.5);
        r.addSphere(tip[0], tip[1], tip[2], 0.48 + mp * 0.12, 1.0, 0.38, 0.10, 0.16, 1.20, 0.40);
        for (let q = 0; q < 4; q++) {
          const qa = time * 3.2 + (q * Math.PI * 2) / 4;
          r.addSphere(tip[0] + Math.cos(qa) * 0.44, tip[1] + Math.sin(qa) * 0.44, tip[2], 0.048, 1.0, 0.48, 0.16, 0.10, 1.65);
        }
      }
    }

    // Continuous rel = c - activeStep L-shaped tRNAs (zero teleportation across codon boundaries!)
    const trnaXList = [];
    const cStart = Math.max(0, activeCodonIdx - 2);
    const cEnd = Math.min(stopIdx - 1, activeCodonIdx + 2);
    for (let c = cStart; c <= cEnd; c++) {
      const codonObj = codons[c];
      if (!codonObj || codonObj.code === 'STOP') continue;
      const rel = c - activeStep;
      if (rel < -2.1 || rel > 2.1) continue;

      let tx, ty, tz, tiltZ, opacity, hasCargo, cargoLift;
      if (rel >= -1.0 && rel <= 1.0) {
        tx = rel * 1.38;
        ty = 0.18;
        tz = 0.04;
        tiltZ = -rel * 0.09;
        opacity = 1.0;
        hasCargo = rel > 0.04 && !hitStop;
        cargoLift = rel < 0.28 ? smoothstep(0.28, 0.0, rel) : 0.0;
      } else if (rel > 1.0) {
        const u = (rel - 1.0) / 1.1;
        tx = lerp(1.38, 3.6, u);
        ty = lerp(0.18, 2.1, u * u);
        tz = lerp(0.04, 1.1, u);
        tiltZ = lerp(-0.09, -0.45, u);
        opacity = 1.0 - smoothstep(0.25, 1.0, u);
        hasCargo = !hitStop;
        cargoLift = 0.0;
      } else {
        const u = (-1.0 - rel) / 1.1;
        tx = lerp(-1.38, -3.6, u);
        ty = lerp(0.18, 2.1, u * u);
        tz = lerp(0.04, 1.1, u);
        tiltZ = lerp(0.09, 0.45, u);
        opacity = 1.0 - smoothstep(0.25, 1.0, u);
        hasCargo = false;
        cargoLift = 0.0;
      }

      const tips = Math.abs(rel) < 1.08
        ? [mrnaTips[c * 3], mrnaTips[c * 3 + 1], mrnaTips[c * 3 + 2]]
        : null;
      drawTrna(r, tx, ty, tz, codonObj.anticodon, codonObj, hasCargo, cargoLift, tiltZ, opacity, tips);
      trnaXList.push({ codon: c, x: tx, rel });
    }

    // Continuous fractional polypeptide elongation & α-helical folding
    const extrudedFloat = hitStop ? stopIdx : Math.max(2.0, Math.min(stopIdx, activeStep + 1.45));
    this.folder.setSequence(data.coding);
    this.folder.step(dt, extrudedFloat, time);
    const n = this.folder.activeCount;
    const fp = this.folder.pos;

    // Build continuous C->N Catmull-Rom backbone tube emerging from the 60S PTC exit tunnel
    const backbonePts = [[0.0, 1.15, 0.05], [0.0, 1.72, 0.02]];
    for (let k = n - 1; k >= 0; k--) {
      const o = k * 3;
      backbonePts.push([fp[o], fp[o + 1], fp[o + 2]]);
    }
    drawSplineTube(r, backbonePts, 0.132, [0.36, 0.88, 0.96], [0.88, 0.91, 0.96], 0.14, 5, 1.0);

    // Estimate helical centerline XZ for clean outward Cα -> Cβ sidechain orientation
    let axisX = 0, axisZ = 0;
    for (let k = 0; k < n; k++) {
      axisX += fp[k * 3];
      axisZ += fp[k * 3 + 2];
    }
    axisX /= Math.max(1, n);
    axisZ /= Math.max(1, n);

    const sidechainPos = [];
    const resSnap = [];
    const stickySet = new Set(this.folder.stickyResidues);

    for (let k = 0; k < n; k++) {
      const aa = codons[k];
      const o = k * 3;
      const px = fp[o], py = fp[o + 1], pz = fp[o + 2];
      resSnap.push([px, py, pz]);

      // Small Cα node on smooth ribbon
      r.addSphere(px, py, pz, 0.155, 0.84, 0.90, 0.96, 0.22, 0.10);

      // Outward radial + curvature normal
      let rx = px - axisX;
      let rz = pz - axisZ;
      const rLen = Math.hypot(rx, rz);
      if (rLen < 0.12) {
        const ang = k * 1.745;
        rx = Math.cos(ang);
        rz = -Math.sin(ang);
      } else {
        rx /= rLen;
        rz /= rLen;
      }
      const pPrevO = Math.max(0, k - 1) * 3;
      const pNextO = Math.min(n - 1, k + 1) * 3;
      let bx = (px - fp[pPrevO]) + (px - fp[pNextO]);
      let by = (py - fp[pPrevO + 1]) + (py - fp[pNextO + 1]);
      let bz = (pz - fp[pPrevO + 2]) + (pz - fp[pNextO + 2]);
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;

      let nx = rx * 0.65 + bx * 0.35;
      let ny = by * 0.25;
      let nz = rz * 0.65 + bz * 0.35;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      const sx = px + nx * 0.42;
      const sy = py + ny * 0.42;
      const sz = pz + nz * 0.42;
      sidechainPos.push([sx, sy, sz]);

      const isGrabbed = k === this.folder.grabbedResidue;
      const isSticky = stickySet.has(k);
      const rad = aa.group === 'start' ? 0.29 : (aa.group === 'nonpolar' ? 0.27 : 0.25);
      const resSf = spotMul(k * 3 + 1, spotlight, 0.38);
      const resSg = spotGlow(k * 3 + 1, spotlight);
      const resEmScale = resSf >= 0.99 ? 1.0 : Math.max(0.18, resSf * resSf);
      const scR = Math.min(1.0, aa.rgb[0] * (isSticky ? Math.max(resSf, 0.85) : resSf));
      const scG = Math.min(1.0, aa.rgb[1] * (isSticky ? Math.max(resSf, 0.85) : resSf));
      const scB = Math.min(1.0, aa.rgb[2] * (isSticky ? Math.max(resSf, 0.85) : resSf));

      r.addCylinder(px, py, pz, sx, sy, sz, 0.068, scR, scG, scB, (0.14 + resSg * 0.35) * resEmScale);
      r.addSphere(sx, sy, sz, rad, scR, scG, scB, 0.16, (isGrabbed ? 0.95 : (isSticky ? 0.58 : 0.26) + resSg * 0.45) * resEmScale);

      // Localized pulsing vermilion aura + orbiting warning ring ONLY on exposed Sickle-Cell cluster residues
      if (isSticky) {
        const stickyReveal = k === 6 ? smoothstep(5.35, 6.55, activeStep) : 1.0;
        if (stickyReveal > 0.04) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + k * 0.8);
          const auraR = (0.42 + pulse * 0.07) * (0.45 + 0.55 * stickyReveal);
          r.addSphere(sx, sy, sz, auraR, 0.98, 0.30, 0.14, 0.20, 0.95 * stickyReveal, (0.40 + pulse * 0.16) * stickyReveal);
          const ringR = (0.48 + pulse * 0.05) * (0.55 + 0.45 * stickyReveal);
          for (let q = 0; q < 6; q++) {
            const qa = time * 2.2 + (q * Math.PI * 2) / 6 + k;
            r.addSphere(
              sx + Math.cos(qa) * ringR,
              sy + Math.sin(qa * 2) * 0.06,
              sz + Math.sin(qa) * ringR,
              0.044 * stickyReveal, 1.0, 0.42, 0.18, 0.12, 1.35 * stickyReveal
            );
          }
        }
      }

      this.hitTargets.push({
        kind: 'residue',
        resIndex: k,
        x: sx,
        y: sy,
        z: sz,
        label: `${aa.code}${k + 1} (${aa.groupLabel})`,
        codonIndex: k,
      });
    }

    // Delicate dotted non-covalent interactions between sidechains (max 4 each — zero stick clutter!)
    const maxHydro = Math.min(4, this.folder.hydroContacts.length);
    for (let c = 0; c < maxHydro; c++) {
      const [i, j] = this.folder.hydroContacts[c];
      drawDottedInteraction(r, sidechainPos[i], sidechainPos[j], [0.98, 0.78, 0.18], 0.90, 3);
    }
    const maxSalt = Math.min(4, this.folder.saltBridges.length);
    for (let c = 0; c < maxSalt; c++) {
      const [i, j] = this.folder.saltBridges[c];
      drawDottedInteraction(r, sidechainPos[i], sidechainPos[j], [0.28, 0.86, 1.0], 1.15, 3);
    }

    if (this.folder.grabbedResidue >= 0 && this.folder.grabbedResidue < n) {
      const sp = sidechainPos[this.folder.grabbedResidue];
      const gt = this.folder.grabTarget;
      r.addCylinder(sp[0], sp[1], sp[2], gt[0], gt[1], gt[2], 0.052, 0.30, 0.96, 1.0, 1.5);
      r.addSphere(gt[0], gt[1], gt[2], 0.19, 0.42, 0.98, 1.0, 0.1, 1.2, 0.65);
    }

    this.lastFoldSnapshot = { trnaX: trnaXList, resPos: resSnap };

    addSdfRibosome(r, 0.0, 0.05, 0.0, time);
    drawSubstrateInflux(r, 0.0, 0.25, 0.15, time, 5, [0.92, 0.78, 0.34]);
    r.setSdfCutaway(0.0, 0.48, 0.22, 2.34 * xRayBlend, xRayBlend > 0.02);

    const hasIncomingMut = Boolean(spotlight && spotlight.highlightBp >= 0 && spotlight.highlightBp < mrnaTips.length && activeStep < 5.95);
    if (hasIncomingMut) {
      const mpMut = mrnaTips[spotlight.highlightBp];
      this.landmarks.push({ id: 'mrna-mut-incoming', label: '⏳ Mutant GUG Entering', x: mpMut[0], y: mpMut[1], z: mpMut[2], tone: 'alert', side: 'right' });
    } else if (this.folder.stickyPatch && this.folder.stickyResidues.length > 0 && sidechainPos.length > 6) {
      const sIdx = this.folder.stickyResidues.includes(6) ? 6 : this.folder.stickyResidues[0];
      const sp = sidechainPos[sIdx] || sidechainPos[Math.max(0, n - 1)];
      const sCode = codons[sIdx] ? `${codons[sIdx].code}${sIdx + 1}` : 'Val';
      this.landmarks.push({ id: 'sticky', label: `⚠ ${sCode} Sticky Patch`, x: sp[0], y: sp[1], z: sp[2], tone: 'alert', side: 'right', meta: { code: sCode } });
    } else if (sidechainPos.length > 0) {
      const midR = Math.floor(sidechainPos.length * 0.4);
      const mp = sidechainPos[midR];
      this.landmarks.push({ id: 'helix', label: 'Right-Handed α-Helix', x: mp[0], y: mp[1], z: mp[2], tone: 'cyan', side: 'right' });
    }
    const decBp = Math.min(N - 1, Math.max(0, activeCodonIdx * 3 + 1));
    const decPt = mrnaPts[decBp] || [-0.45, -0.52, 0.05];
    this.landmarks.push({ id: 'decode', label: '40S Decoding (A→P→E)', x: decPt[0], y: decPt[1], z: decPt[2], tone: 'gold', side: 'left' });

    const activeAa = codons[activeCodonIdx];
    const patchNote = this.folder.stickyPatch ? ' · ⚠ Sticky Patch' : '';
    this.telemetry = {
      activeBp: activeCodonIdx * 3,
      activeCodon: activeCodonIdx,
      enzyme: hitStop ? 'Release Factor (STOP)' : 'Cryo-EM 80S + α-Helix MD',
      detail: `ΔG ${this.folder.deltaG.toFixed(1)} kcal/mol · Rg ${this.folder.rg.toFixed(1)} Å · ${n} aa (${activeAa.code})${patchNote}`,
      stickyPatch: this.folder.stickyPatch,
      deltaG: this.folder.deltaG,
      rg: this.folder.rg,
      focusY: 1.35,
      annealPeak: 0,
      crisprPhase: 'scan',
    };
  }

  // ── 06 · CRISPR-Cas9 (4-Stage Visual Surgery: 1. Kit & Scan → 2. Match & Proofread → 3. Twin Snip → 4. Copy & Reseal) ──
  _buildCrispr(r, p, time, data, selectedBp, xRayBlend, spotlight = null) {
    const N = data.coding.length;
    const target = findCrisprTarget(data.coding);
    this.lastCrisprTarget = target;

    const cutY = target.pamFound
      ? (target.cutBp - (N - 1) * 0.5) * HELIX_RISE
      : 0.0;
    const pamY = (target.pamStart + 1 - (N - 1) * 0.5) * HELIX_RISE;
    const pamDir = target.strand === 'coding' ? 1 : -1;
    // Gentle front-facing framing so the surgical kit, guide, blades & patch always face the viewer cleanly
    const spin = Math.sin(time * 0.30) * 0.14 + 0.12;

    // 4-stage surgery schedule — STRICTLY ONE primary molecular actor per phase (zero overlap!):
    //   Stage 0 (0.00..0.25): ONLY golden scanner ring glides up & locks 5'-NGG-3' PAM
    //   Stage 1 (0.25..0.50): Golden ring dims; ONLY magenta sgRNA guide zips 1/14 -> 14/14 with sparks
    //   Stage 2 (0.50..0.74): Guide clears cleanly; ONLY twin HNH & RuvC V-blades slice a bold 1.75-unit open gap, then retract before 0.73
    //   Stage 3 (0.74..1.00): Blades gone; compact curved emerald A patch glides into gap, flips #20 T -> A, and Ligase welds shut
    const scanP = smoothstep(0.02, 0.21, p);
    const pamLockPulse = target.pamFound ? Math.sin(smoothstep(0.18, 0.27, p) * Math.PI) : 0.0;
    const scanRingFade = 1.0 - smoothstep(0.24, 0.35, p) * 0.88;
    const zipP = target.pamFound ? smoothstep(0.25, 0.49, p) : 0.0;
    const guideVerified = zipP >= 0.88;
    // Cleanly retract & hide magenta guide as Step 3 Snip begins so the cut site is 100% unobstructed
    const guideVisible = 1.0 - smoothstep(0.50, 0.56, p);
    const scissorIn = target.pamFound ? smoothstep(0.50, 0.57, p) : 0.0;
    const scissorOut = target.pamFound ? smoothstep(0.66, 0.72, p) : 0.0;
    const scissorApproach = scissorIn * (1.0 - scissorOut);
    const cutP = target.pamFound ? smoothstep(0.53, 0.63, p) : 0.0;
    const hdrAppear = target.pamFound ? smoothstep(0.73, 0.78, p) : 0.0;
    const hdrDock = target.pamFound ? smoothstep(0.74, 0.83, p) : 0.0;
    const hdrCopy = target.pamFound ? smoothstep(0.82, 0.90, p) : 0.0;
    const hdrExit = target.pamFound ? smoothstep(0.90, 0.98, p) : 0.0;
    const hdrSeal = target.pamFound ? smoothstep(0.89, 0.98, p) : 0.0;
    const hdrClose = smoothstep(0.87, 0.96, p);
    const healGlow = smoothstep(0.85, 0.96, p);

    const casY = target.pamFound
      ? lerp(-4.8, cutY - pamDir * 0.10, smoothstep(0.0, 0.22, p))
      : Math.sin(time * 1.45) * 4.5;
    const casScale = 1.0 - smoothstep(0.92, 1.0, p) * 0.22;

    // Bold, unmistakable 1.75-unit vertical surgical gap during Snip -> Paste, welding completely shut (0.0) by p >= 0.96
    const cutGap = cutP * (1.0 - hdrClose) * 1.75;
    const protoLen = Math.max(1, target.protospacerEnd - target.protospacerStart + 1);
    const zippedCount = zipP * protoLen;

    // Compact 5-bp emerald donor patch tightly focused across the cut site and Base #20 (never oversized!)
    const hdrStart = Math.max(0, target.cutBp - 1);
    const hdrEnd = Math.min(N - 1, Math.max(target.cutBp + 2, target.pamStart + 1));
    const hdrSpan = Math.max(1, hdrEnd - hdrStart + 1);

    // Built-in surgical focus spotlight even in Lab mode so peripheral rungs never distract
    const effSpotlight = spotlight && spotlight.strength > 0.05
      ? spotlight
      : {
          startBp: Math.max(0, target.protospacerStart - 1),
          endBp: Math.min(N - 1, target.pamStart + 3),
          strength: 0.58,
          branch: 'none',
          highlightBp: target.cutBp,
        };

    const ptsCodingLow = [];
    const ptsCodingHigh = [];
    const ptsTemplateLow = [];
    const ptsTemplateHigh = [];
    const idxCodingLow = [];
    const idxCodingHigh = [];
    const idxTemplateLow = [];
    const idxTemplateHigh = [];
    const sgPts = [];
    const sgTips = [];
    const hdrPts = [];
    let pamAnchor = null;
    let dsbAnchor = null;
    let targetBaseAnchor = null;
    let targetBaseRightAnchor = null;

    for (let i = 0; i < N; i++) {
      const inProto = i >= target.protospacerStart && i <= target.protospacerEnd;
      const inPam = i >= target.pamStart && i <= target.pamStart + 2;

      const distFromSeed = target.strand === 'coding'
        ? (target.protospacerEnd - i)
        : (i - target.protospacerStart);
      const localZip = inProto
        ? smoothstep(distFromSeed - 0.5, distFromSeed + 1.2, zippedCount)
        : 0.0;

      // Clean axial separation across the double-strand break (upstream <= cutBp vs downstream > cutBp)
      const axialShift = i <= target.cutBp ? -cutGap * 0.5 : cutGap * 0.5;
      const y = (i - (N - 1) * 0.5) * HELIX_RISE + axialShift;
      const theta = i * HELIX_TWIST + spin;

      // Open a tidy pocket during Step 2 Match, then relax cleanly during Step 3/4 so the open cut & patch read effortlessly
      const pocketRelax = 1.0 - smoothstep(0.50, 0.60, p) * 0.68 - hdrClose * 0.32;
      const pocketOpen = localZip * Math.max(0.0, pocketRelax);
      const splayLeft = pocketOpen * 1.48;
      const splayRight = pocketOpen * 1.32;
      const pA = [
        Math.cos(theta) * HELIX_RADIUS * (1 - pocketOpen * 0.20) - splayLeft,
        y,
        -Math.sin(theta) * HELIX_RADIUS * (1 - pocketOpen * 0.20),
      ];
      const pB = [
        Math.cos(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - pocketOpen * 0.20) + splayRight,
        y,
        -Math.sin(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - pocketOpen * 0.20),
      ];

      if (i === target.pamStart + 1) {
        pamAnchor = pB[0] >= pA[0] ? pB : pA;
      }
      if (i === target.cutBp) {
        dsbAnchor = pA[0] <= pB[0] ? pA : pB;
      }
      const isHighlightBp = spotlight && spotlight.highlightBp === i;
      if (isHighlightBp) {
        targetBaseAnchor = [(pA[0] + pB[0]) * 0.5, y, (pA[2] + pB[2]) * 0.5];
        targetBaseRightAnchor = pB[0] >= pA[0] ? pB : pA;
      } else if (!targetBaseRightAnchor && i === target.pamStart) {
        targetBaseRightAnchor = pB[0] >= pA[0] ? pB : pA;
      }

      if (cutGap > 0.08 && i > target.cutBp) {
        ptsCodingHigh.push(pA);
        ptsTemplateHigh.push(pB);
        idxCodingHigh.push(i);
        idxTemplateHigh.push(i);
      } else {
        ptsCodingLow.push(pA);
        ptsTemplateLow.push(pB);
        idxCodingLow.push(i);
        idxTemplateLow.push(i);
      }

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const isSelected = i === selectedBp;
      const isCutSite = i === target.cutBp || i === target.cutBp + 1;
      const sf = spotMul(i, effSpotlight, 0.34);
      const sg = spotGlow(i, effSpotlight);

      const dirLen = Math.hypot(pB[0] - pA[0], pB[2] - pA[2]) || 1;
      const fracA = Math.min(0.44 * metaA.lengthScale, 1.15 / dirLen);
      const fracB = Math.min(0.44 * BASE_META[baseB].lengthScale, 1.15 / dirLen);

      const pamGlow = inPam && target.pamFound ? (0.48 + scanP * 0.52 + pamLockPulse * 0.45) * (1 - smoothstep(0.50, 0.65, p) * 0.72) : 0;
      const cutGlow = isCutSite ? cutP * (1 - hdrClose * 0.80) * 1.15 : 0;
      const repairGlow = (isCutSite || i === target.pamStart) ? healGlow * 0.98 : 0;
      const baseGlow = (isSelected ? 0.85 : Math.max(pamGlow, cutGlow, repairGlow)) + sg * 0.30;
      drawBaseHalf(r, pA, pB, baseA, fracA, baseGlow, sf);
      drawBaseHalf(r, pB, pA, baseB, fracB, baseGlow, sf);

      // Golden-amber PAM beacon halos around the 3-bp 5'-NGG-3' address tag (bright during Scan, calm during Match)
      if (inPam && target.pamFound && scanP > 0.18 && p < 0.52) {
        const mx = (pA[0] + pB[0]) * 0.5;
        const mz = (pA[2] + pB[2]) * 0.5;
        const pamHaloFade = 1.0 - smoothstep(0.32, 0.52, p) * 0.70;
        r.addSphere(mx, y, mz, 0.38 + pamLockPulse * 0.08, 1.0, 0.80, 0.16, 0.18, 1.0 + pamLockPulse * 0.4, 0.24 * scanP * pamHaloFade);
      }

      if (pocketOpen < 0.26 && !(cutGap > 0.12 && isCutSite)) {
        const tipA = [lerp(pA[0], pB[0], fracA), y, lerp(pA[2], pB[2], fracA)];
        const tipB = [lerp(pB[0], pA[0], fracB), y, lerp(pB[2], pA[2], fracB)];
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, smoothstep(0.06, 0.24, pocketOpen), sg * 0.32, healGlow * (isCutSite ? 0.85 : 0), sf);
      }

      // Stage 2 Actor: Electric magenta-violet 14-nt sgRNA Guide Ribbon (clears cleanly when Step 3 Snip starts!)
      if (inProto && localZip > 0.08 && guideVisible > 0.03) {
        const targetPt = target.strand === 'coding' ? pB : pA;
        const nonTargetPt = target.strand === 'coding' ? pA : pB;
        const dx = nonTargetPt[0] - targetPt[0];
        const dz = nonTargetPt[2] - targetPt[2];
        const dLen = Math.hypot(dx, dz) || 1;
        const guideRetract = (1.0 - guideVisible) * 1.45;
        const gPt = [
          targetPt[0] + (dx / dLen) * 1.16 - guideRetract,
          y,
          targetPt[2] + (dz / dLen) * 1.16 + 0.18,
        ];
        sgPts.push(gPt);
        const checkWave = Math.exp(-Math.pow((zippedCount - distFromSeed) * 1.4, 2));
        sgTips.push({ gPt, targetPt, base: data.mRNA[i], localZip: localZip * guideVisible, checkWave });
      }

      // Stage 4 Actor: Compact curved emerald HDR Donor Patch mirroring the left DNA curve, sliding straight into the gap!
      if (target.pamFound && hdrAppear > 0.02 && hdrExit < 0.98 && i >= hdrStart && i <= hdrEnd) {
        const slideX = lerp(-2.35, -0.34, hdrDock) - hdrExit * 1.85;
        const slideZ = lerp(0.55, 0.22, hdrDock);
        // Use a tidy gently curved emerald backbone along the left face of the helix (never twisting behind!)
        const curveX = -HELIX_RADIUS * 0.92 + Math.cos(theta) * 0.22 + slideX;
        const curveZ = 0.28 + Math.sin(theta) * 0.20 + slideZ;
        const hPt = [curveX, y, curveZ];
        // Short natural-length tooth target pointing strictly inward (+0.58 units, NEVER stretching across the helix!)
        const toothTarget = [curveX + 0.58, y, curveZ - 0.08];
        const donorCh = (i === target.pamStart && data.coding[i] === 'T') ? 'A' : data.coding[i];
        const k = i - hdrStart;
        const localCopy = hdrCopy > 0.02
          ? smoothstep(k - 0.35, k + 0.85, hdrCopy * (hdrSpan + 1.0))
          : 0.0;
        const bpMid = [(pA[0] + pB[0]) * 0.5, y, (pA[2] + pB[2]) * 0.5];
        hdrPts.push({ hPt, toothTarget, bpMid, ch: donorCh, localCopy, isMutTarget: i === target.pamStart });
      }

      this.hitTargets.push({
        kind: 'bp',
        bpIndex: i,
        x: (pA[0] + pB[0]) * 0.5,
        y,
        z: (pA[2] + pB[2]) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    // Draw clean intact or severed upstream & downstream DNA backbone segments
    const bbSpotCL = (k) => spotMul(idxCodingLow[k], effSpotlight, 0.42);
    const bbSpotCH = (k) => spotMul(idxCodingHigh[k], effSpotlight, 0.42);
    const bbSpotTL = (k) => spotMul(idxTemplateLow[k], effSpotlight, 0.42);
    const bbSpotTH = (k) => spotMul(idxTemplateHigh[k], effSpotlight, 0.42);
    if (ptsCodingLow.length >= 2) drawSmoothBackbone(r, ptsCodingLow, 0.132, COL_BACKBONE_A, 0.05, bbSpotCL);
    if (ptsCodingHigh.length >= 2) drawSmoothBackbone(r, ptsCodingHigh, 0.132, COL_BACKBONE_A, 0.05, bbSpotCH);
    if (ptsTemplateLow.length >= 2) drawSmoothBackbone(r, ptsTemplateLow, 0.132, COL_BACKBONE_B, 0.04, bbSpotTL);
    if (ptsTemplateHigh.length >= 2) drawSmoothBackbone(r, ptsTemplateHigh, 0.132, COL_BACKBONE_B, 0.04, bbSpotTH);

    // Stage 1 Actor: Golden PAM Scanner Ring gliding up helix + lock pulse (fades out cleanly as Step 2 Match starts)
    const ringY = lerp(-4.6, pamY, scanP);
    const ringR = lerp(2.35, 1.72, scanP);
    if (target.pamFound && p < 0.46) {
      const ringAlpha = scanRingFade * (1 - smoothstep(0.35, 0.46, p)) * 0.94;
      if (ringAlpha > 0.04) {
        const segs = 16;
        for (let s = 0; s < segs; s++) {
          const a0 = (s / segs) * Math.PI * 2 + time * 0.65;
          const a1 = ((s + 0.68) / segs) * Math.PI * 2 + time * 0.65;
          r.addCylinder(
            Math.cos(a0) * ringR, ringY, Math.sin(a0) * ringR,
            Math.cos(a1) * ringR, ringY, Math.sin(a1) * ringR,
            0.048, 1.0, 0.80, 0.18, 0.15, 0.95 * ringAlpha
          );
        }
        if (scanP < 0.94) {
          for (let q = 0; q < 4; q++) {
            const qa = time * 3.2 + (q * Math.PI) / 2;
            r.addSphere(Math.cos(qa) * (ringR + 0.14), ringY, Math.sin(qa) * (ringR + 0.14), 0.068, 1.0, 0.86, 0.24, 0.10, 1.45);
          }
        }
      }
      if (pamLockPulse > 0.02) {
        r.addSphere(0, pamY, 0.1, 0.85 + pamLockPulse * 0.90, 1.0, 0.82, 0.20, 0.16, 1.25 * pamLockPulse, 0.26 * pamLockPulse);
      }
    }

    // Stage 3 Actor: Bold Twin Converging V-Blades (clamp, cut, and retract completely BEFORE Step 4!)
    const bladeAlpha = scissorIn * (1.0 - scissorOut);
    if (bladeAlpha > 0.03 && target.pamFound) {
      const bladeAngle = lerp(0.46, 0.08, scissorApproach);
      const bladeLen = 1.40;
      const ruvcX = lerp(-2.75, -0.34, scissorApproach);
      const hnhX = lerp(2.75, 0.34, scissorApproach);
      const dyBlade = Math.sin(bladeAngle) * bladeLen;
      const dxBlade = Math.cos(bladeAngle) * bladeLen;
      // Left RuvC V-blade (amber-vermilion)
      r.addCylinder(ruvcX - dxBlade, cutY + dyBlade, 0.45, ruvcX + 0.16, cutY, 0.45, 0.068 * bladeAlpha, 1.0, 0.46, 0.14, 0.12, 1.45 * bladeAlpha);
      r.addCylinder(ruvcX - dxBlade, cutY - dyBlade, 0.45, ruvcX + 0.16, cutY, 0.45, 0.068 * bladeAlpha, 1.0, 0.46, 0.14, 0.12, 1.45 * bladeAlpha);
      // Right HNH V-blade (emerald-cyan)
      r.addCylinder(hnhX + dxBlade, cutY + dyBlade, 0.45, hnhX - 0.16, cutY, 0.45, 0.068 * bladeAlpha, 0.18, 0.96, 0.84, 0.12, 1.45 * bladeAlpha);
      r.addCylinder(hnhX + dxBlade, cutY - dyBlade, 0.45, hnhX - 0.16, cutY, 0.45, 0.068 * bladeAlpha, 0.18, 0.96, 0.84, 0.12, 1.45 * bladeAlpha);
      r.addSphere(ruvcX + 0.16, cutY, 0.45, 0.125 * bladeAlpha, 1.0, 0.62, 0.18, 0.10, 1.65);
      r.addSphere(hnhX - 0.16, cutY, 0.45, 0.125 * bladeAlpha, 0.24, 1.0, 0.88, 0.10, 1.65);
    }

    const snipBurst = target.pamFound ? Math.sin(smoothstep(0.55, 0.63, p) * Math.PI) : 0.0;
    if (snipBurst > 0.02) {
      r.addSphere(0, cutY, 0.30, 0.48 + snipBurst * 1.15, 1.0, 0.44, 0.14, 0.18, 1.25 * snipBurst, 0.26 * snipBurst);
    }

    // Highlight the 4 cleanly severed backbone termini while the surgical gap is open
    const gapGlowFade = 1.0 - smoothstep(0.86, 0.95, p);
    if (cutGap > 0.12 && gapGlowFade > 0.05 && ptsCodingLow.length > 0 && ptsCodingHigh.length > 0) {
      const cLo = ptsCodingLow[ptsCodingLow.length - 1];
      const cHi = ptsCodingHigh[0];
      const tLo = ptsTemplateLow[ptsTemplateLow.length - 1];
      const tHi = ptsTemplateHigh[0];
      const endCol = p >= 0.84 ? [0.16, 0.98, 0.70] : [1.0, 0.36, 0.14];
      for (const e of [cLo, cHi, tLo, tHi]) {
        r.addSphere(e[0], e[1], e[2], 0.22, endCol[0], endCol[1], endCol[2], 0.10, 1.45 * gapGlowFade);
      }
    }

    // Stage 2 Actor: Vivid electric magenta-violet sgRNA guide ribbon (only visible during Step 2 Match!)
    if (sgPts.length >= 2 && guideVisible > 0.03) {
      drawSplineTube(r, sgPts, 0.128, COL_SGRNA_BACK, [0.58, 0.88, 1.0], (guideVerified ? 0.72 : 0.46) * guideVisible, 4, guideVisible);
      const anchor = target.strand === 'coding' ? sgPts[sgPts.length - 1] : sgPts[0];
      const handlePts = [
        anchor,
        [anchor[0] - 0.95, anchor[1] + 0.24, anchor[2] + 0.35],
        [anchor[0] - 1.85, anchor[1] + 0.72, anchor[2] + 0.22],
        [anchor[0] - 2.25, anchor[1] + 1.38, anchor[2] + 0.05],
        [anchor[0] - 1.72, anchor[1] + 1.85, anchor[2] - 0.12],
        [anchor[0] - 1.25, anchor[1] + 1.32, anchor[2] - 0.06],
      ];
      drawSplineTube(r, handlePts, 0.095, COL_SGRNA_BACK, [0.96, 0.52, 0.98], 0.34 * guideVisible, 4, guideVisible);
    }
    for (const st of sgTips) {
      if (st.localZip <= 0.08) continue;
      drawBaseHalf(r, st.gPt, st.targetPt, st.base, 0.68, (0.44 + (guideVerified ? 0.30 : 0.0)) * guideVisible);
      if (st.localZip > 0.28) {
        drawHydrogenBonds(r, st.gPt, st.targetPt, BASE_META[st.base].hBonds, 0.0, 0.30 + st.checkWave * 0.45, st.localZip * 0.45);
      }
      if (st.checkWave > 0.15 && !guideVerified) {
        const mx = (st.gPt[0] + st.targetPt[0]) * 0.5;
        const my = (st.gPt[1] + st.targetPt[1]) * 0.5;
        const mz = (st.gPt[2] + st.targetPt[2]) * 0.5 + 0.12;
        r.addSphere(mx, my, mz, 0.145 * st.checkWave, 0.86, 0.96, 1.0, 0.10, 1.75 * st.checkWave);
      }
    }

    // Stage 4 Actor: Tidy curved emerald HDR Donor Patch with fixed short teeth + single focused A -> #20 transfer orb!
    const patchAlpha = hdrAppear * (1.0 - hdrExit);
    if (hdrPts.length >= 2 && patchAlpha > 0.03) {
      const hLine = hdrPts.map((x) => x.hPt);
      drawSplineTube(r, hLine, 0.142, COL_HDR_BACK, [0.72, 1.0, 0.56], 0.72 * patchAlpha, 4, patchAlpha);
      for (const hp of hdrPts) {
        // Fixed-length natural base tooth (0.58 units) pointing neatly inward — zero stretched laser bars!
        drawBaseHalf(r, hp.hPt, hp.toothTarget, hp.ch, 1.0, (0.55 + hp.localCopy * 0.85) * patchAlpha);
        // Focused emerald letter A transfer orb gliding cleanly onto Base #20 (T -> A)
        if (hp.isMutTarget && hp.localCopy > 0.05 && hp.localCopy < 0.98) {
          const ox = lerp(hp.toothTarget[0], hp.bpMid[0], hp.localCopy);
          const oy = lerp(hp.toothTarget[1], hp.bpMid[1], hp.localCopy);
          const oz = lerp(hp.toothTarget[2], hp.bpMid[2], hp.localCopy);
          r.addSphere(ox, oy, oz, 0.21, 0.18, 1.0, 0.72, 0.08, 1.85);
          drawDottedInteraction(r, hp.toothTarget, hp.bpMid, [0.18, 1.0, 0.72], 1.45 * patchAlpha, 4);
        }
        if (hp.isMutTarget && hp.localCopy > 0.45) {
          const rip = Math.sin(smoothstep(0.45, 0.98, hp.localCopy) * Math.PI);
          r.addSphere(hp.bpMid[0], hp.bpMid[1], hp.bpMid[2], 0.38 + rip * 0.62, 0.16, 1.0, 0.70, 0.14, 1.40 * Math.max(0.35, rip), 0.34 * Math.max(0.35, rip));
        }
      }
    }

    // Sweeping Emerald DNA Ligase Reseal Ring closing the double-strand break completely shut
    if (hdrSeal > 0.04 && hdrSeal < 0.98 && target.pamFound) {
      const sealY = lerp(cutY - 1.4, cutY + 1.6, hdrSeal);
      const sealFade = Math.sin(hdrSeal * Math.PI);
      const segs = 14;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2 + time * 1.4;
        const a1 = ((s + 0.72) / segs) * Math.PI * 2 + time * 1.4;
        r.addCylinder(
          Math.cos(a0) * 1.68, sealY, Math.sin(a0) * 1.68,
          Math.cos(a1) * 1.68, sealY, Math.sin(a1) * 1.68,
          0.052, 0.18, 1.0, 0.74, 0.12, 1.45 * sealFade
        );
      }
    }

    // Single Target Base #20 Visual Anchor: vermilion until rewritten at p >= 0.86, radiant emerald once healed!
    if (targetBaseAnchor) {
      const isHealed = p >= 0.86;
      const pulse = 0.88 + 0.18 * Math.sin(time * (isHealed ? 5.0 : 6.5));
      if (isHealed) {
        r.addSphere(targetBaseAnchor[0], targetBaseAnchor[1], targetBaseAnchor[2], 0.60 * pulse, 0.16, 0.98, 0.70, 0.16, 1.28, 0.34);
      } else {
        r.addSphere(targetBaseAnchor[0], targetBaseAnchor[1], targetBaseAnchor[2], 0.50 * pulse, 1.0, 0.38, 0.10, 0.16, 1.08, 0.25);
      }
    }

    addSdfCas9(r, 0.08, casY, 0.0, time, pamDir, casScale);
    r.setSdfCutaway(0.12, cutY, 0.35, 3.15 * xRayBlend * casScale, xRayBlend > 0.02);

    // Exact 4-Stage Landmarks (always <= 2 opposite-side pins — matching ONLY the active stage!)
    const pamPt = pamAnchor || [1.2, pamY, 0.0];
    const hdrMidPt = hdrPts.length > 0 ? hdrPts[Math.floor(hdrPts.length * 0.5)].hPt : [-1.8, cutY, 0.4];
    if (p < 0.25) {
      if (p < 0.18 && target.pamFound) {
        this.landmarks.push({
          id: 'pam-scan',
          label: 'Scanning for TGG…',
          x: ringR * 0.88,
          y: ringY,
          z: 0.15,
          tone: 'gold',
          side: 'right',
        });
      } else {
        this.landmarks.push({
          id: 'pam',
          label: target.pamFound ? `PAM 5′-${target.pamSeq}-3′` : 'PAM Mismatch',
          x: pamPt[0],
          y: pamPt[1],
          z: pamPt[2],
          tone: 'gold',
          side: 'right',
          meta: { pamFound: target.pamFound, pamSeq: target.pamSeq },
        });
      }
      if (targetBaseRightAnchor && spotlight && spotlight.highlightBp >= 0) {
        this.landmarks.push({
          id: 'crispr-typo',
          label: 'Target Typo #20 (T)',
          x: targetBaseAnchor ? targetBaseAnchor[0] - 0.65 : -1.1,
          y: targetBaseRightAnchor[1],
          z: targetBaseRightAnchor[2],
          tone: 'alert',
          side: 'left',
        });
      }
    } else if (p < 0.50) {
      if (sgPts.length > 0) {
        const sp = sgPts[Math.floor(sgPts.length * 0.5)];
        this.landmarks.push({
          id: 'rloop',
          label: '14-nt sgRNA R-Loop',
          x: sp[0],
          y: sp[1],
          z: sp[2],
          tone: 'violet',
          side: 'left',
          meta: { verified: guideVerified },
        });
      }
      this.landmarks.push({
        id: 'pam',
        label: target.pamFound ? `PAM 5′-${target.pamSeq}-3′` : 'PAM Mismatch',
        x: pamPt[0],
        y: pamPt[1],
        z: pamPt[2],
        tone: 'gold',
        side: 'right',
        meta: { pamFound: target.pamFound, pamSeq: target.pamSeq },
      });
    } else if (p < 0.74) {
      const dsbPt = dsbAnchor || [-1.1, cutY, 0.0];
      this.landmarks.push({ id: 'dsb', label: 'HNH + RuvC Cut (DSB)', x: dsbPt[0], y: dsbPt[1], z: dsbPt[2], tone: 'alert', side: 'left' });
      if (targetBaseRightAnchor && spotlight && spotlight.highlightBp >= 0) {
        this.landmarks.push({ id: 'crispr-typo', label: 'Target Typo #20 (T)', x: targetBaseRightAnchor[0], y: targetBaseRightAnchor[1], z: targetBaseRightAnchor[2], tone: 'alert', side: 'right' });
      } else {
        this.landmarks.push({
          id: 'pam',
          label: target.pamFound ? `PAM 5′-${target.pamSeq}-3′` : 'PAM Mismatch',
          x: pamPt[0],
          y: pamPt[1],
          z: pamPt[2],
          tone: 'gold',
          side: 'right',
          meta: { pamFound: target.pamFound, pamSeq: target.pamSeq },
        });
      }
    } else {
      const sealPinPt = hdrSeal > 0.25 ? [-1.55, cutY, 0.25] : hdrMidPt;
      this.landmarks.push({
        id: 'hdr',
        label: 'HDR Donor Template',
        x: sealPinPt[0],
        y: sealPinPt[1],
        z: sealPinPt[2],
        tone: 'teal',
        side: 'left',
        meta: { sealed: hdrSeal > 0.25 },
      });
      if (p >= 0.86 && targetBaseRightAnchor && spotlight && spotlight.highlightBp >= 0) {
        this.landmarks.push({ id: 'crispr-healed', label: '✓ Base #20: T → A', x: targetBaseRightAnchor[0], y: targetBaseRightAnchor[1], z: targetBaseRightAnchor[2], tone: 'teal', side: 'right' });
      } else if (targetBaseRightAnchor && spotlight && spotlight.highlightBp >= 0) {
        this.landmarks.push({ id: 'crispr-typo', label: 'Target Typo #20 (T)', x: targetBaseRightAnchor[0], y: targetBaseRightAnchor[1], z: targetBaseRightAnchor[2], tone: 'alert', side: 'right' });
      } else {
        this.landmarks.push({
          id: 'pam',
          label: target.pamFound ? `PAM 5′-${target.pamSeq}-3′` : 'PAM Mismatch',
          x: pamPt[0],
          y: pamPt[1],
          z: pamPt[2],
          tone: 'gold',
          side: 'right',
          meta: { pamFound: target.pamFound, pamSeq: target.pamSeq },
        });
      }
    }

    const crisprPhase = !target.pamFound
      ? 'mismatch'
      : p >= 0.74
        ? 'hdr'
        : p >= 0.50
          ? 'cut'
          : p >= 0.24
            ? 'zip'
            : p >= 0.16
              ? 'lock'
              : 'scan';

    const phaseLabel = !target.pamFound
      ? 'PAM MISMATCH · Requires 5′-NGG-3′'
      : crisprPhase === 'hdr'
        ? `4/4 PASTE · ${hdrSeal > 0.25 ? 'Ligase Sealing' : 'Copying Healthy A'} @ bp ${target.pamStart + 1}`
        : crisprPhase === 'cut'
          ? `3/4 SNIP · Twin Cut @ bp ${target.cutBp + 1}`
          : crisprPhase === 'zip'
            ? `2/4 MATCH · ${Math.round(zipP * protoLen)}/${protoLen} nt verified`
            : crisprPhase === 'lock'
              ? `1/4 SCAN · PAM ${target.pamSeq} locked`
              : '1/4 SCAN · Searching 5′-NGG-3′';

    this.telemetry = {
      activeBp: target.cutBp,
      activeCodon: Math.min(data.codons.length - 1, Math.floor(target.cutBp / 3)),
      enzyme: target.pamFound ? 'Cryo-EM SpCas9 · sgRNA' : 'SpCas9 Scanning (No PAM)',
      detail: `${phaseLabel} · ${target.pamFound ? `5′-NGG-3′ (${target.strand})` : 'Mutate back GG/CC'}`,
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
      focusY: casY,
      annealPeak: 0,
      crisprPhase,
      crisprCutGap: cutGap,
      crisprMatchedCount: target.pamFound ? Math.round(zipP * protoLen) : 0,
      crisprSealing: hdrSeal > 0.25,
    };
  }
}
