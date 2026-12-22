/**
 * dna-sim.js — Procedural 3D molecular geometry & choreography for all 5
 * Central Dogma chapters:
 *   01. B-DNA Double Helix
 *   02. Helicase & Replication Fork
 *   03. DNA Polymerase Replication (Leading + Okazaki Lagging)
 *   04. RNA Polymerase Transcription Bubble + mRNA Ribbon
 *   05. Ribosome Translation + tRNA + Folding 3D Polypeptide
 */

import { BASE_META, dnaComplement, translateCodingSequence } from './biology.js';

const HELIX_RISE = 0.47;
const HELIX_TWIST = (34.3 * Math.PI) / 180; // ~10.5 bp/turn (B-DNA)
const HELIX_RADIUS = 1.62;
const MINOR_GROOVE_ANGLE = (142 * Math.PI) / 180; // Real B-DNA asymmetric grooves

// Palette RGB (linear-friendly values)
const COL_BACKBONE_A = [0.74, 0.77, 0.84]; // Lunar titanium (5'->3' coding)
const COL_BACKBONE_B = [0.56, 0.60, 0.70]; // Brushed slate  (3'->5' template)
const COL_NEW_STRAND = [0.92, 0.42, 0.16]; // Signal orange/amber (new daughter)
const COL_MRNA_BACK  = [0.16, 0.74, 0.88]; // Sky cyan (mRNA backbone)
const COL_PRIMER     = [0.22, 0.78, 0.94]; // RNA primer on Okazaki
const COL_HBOND      = [0.85, 0.91, 0.98]; // Soft H-bond glow
const COL_HBOND_HOT  = [0.96, 0.44, 0.16]; // Strained H-bond at fork
const COL_HELICASE   = [0.08, 0.68, 0.64]; // Ocean teal enzyme
const COL_DNAPOL     = [0.22, 0.48, 0.94]; // Cobalt polymerase
const COL_RNAPOL     = [0.90, 0.40, 0.14]; // Signal vermilion RNA pol
const COL_RIBO_SM    = [0.22, 0.46, 0.88]; // 40S small subunit
const COL_RIBO_LG    = [0.09, 0.58, 0.56]; // 60S large subunit
const COL_TRNA       = [0.76, 0.72, 0.58]; // Warm lunar parchment tRNA stem

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Draws a nucleotide rung half from backbone point p0 toward p1,
 * with distinct purine (double-ring) vs pyrimidine (single-ring) silhouette.
 */
function drawBaseHalf(r, p0, p1, baseChar, frac, emissiveBoost = 0) {
  const meta = BASE_META[baseChar] || BASE_META.A;
  const col = meta.rgb;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];

  const ex = p0[0] + dx * frac;
  const ey = p0[1] + dy * frac;
  const ez = p0[2] + dz * frac;

  // Main base stem
  r.addCylinder(p0[0], p0[1], p0[2], ex, ey, ez, 0.082, col[0], col[1], col[2], emissiveBoost);

  // Aromatic ring tip (purines get double node silhouette, pyrimidines get single)
  if (meta.type === 'Purine') {
    const mx = p0[0] + dx * (frac * 0.62);
    const my = p0[1] + dy * (frac * 0.62);
    const mz = p0[2] + dz * (frac * 0.62);
    r.addSphere(mx, my, mz, 0.145, col[0], col[1], col[2], 0.28, emissiveBoost * 0.8);
    r.addSphere(ex, ey, ez, 0.135, col[0], col[1], col[2], 0.24, emissiveBoost);
  } else {
    r.addSphere(ex, ey, ez, 0.138, col[0], col[1], col[2], 0.24, emissiveBoost);
  }
}

/**
 * Draws 2 (A=T / A=U) or 3 (G≡C) hydrogen bond bridges between two opposing base tips.
 */
function drawHydrogenBonds(r, tipA, tipB, count, strain = 0, pulse = 0) {
  const mx = (tipA[0] + tipB[0]) * 0.5;
  const my = (tipA[1] + tipB[1]) * 0.5;
  const mz = (tipA[2] + tipB[2]) * 0.5;

  const cr = lerp(COL_HBOND[0], COL_HBOND_HOT[0], strain);
  const cg = lerp(COL_HBOND[1], COL_HBOND_HOT[1], strain);
  const cb = lerp(COL_HBOND[2], COL_HBOND_HOT[2], strain);
  const em = 0.25 + pulse * 0.55 + strain * 0.7;

  const spread = 0.085;
  for (let k = 0; k < count; k++) {
    const offset = (k - (count - 1) * 0.5) * spread;
    // Two dashed dots along the bond
    for (let d = 0; d < 2; d++) {
      const u = d === 0 ? 0.34 : 0.66;
      const bx = lerp(tipA[0], tipB[0], u);
      const by = lerp(tipA[1], tipB[1], u) + offset;
      const bz = lerp(tipA[2], tipB[2], u);
      r.addSphere(bx, by, bz, 0.042 + pulse * 0.014, cr, cg, cb, 0.2, em);
    }
  }
  // Center subtle highlight on high pulse
  if (pulse > 0.35) {
    r.addSphere(mx, my, mz, 0.04, cr, cg, cb, 0.2, em * 0.9);
  }
}

/**
 * Smooth segmented backbone tube connecting consecutive phosphate positions.
 */
function drawSmoothBackbone(r, pts, radius, col, emissive = 0.04) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    // Phosphate bead
    r.addSphere(p[0], p[1], p[2], radius * 1.48, col[0], col[1], col[2], 0.28, emissive);
    if (i < pts.length - 1) {
      const q = pts[i + 1];
      // Slight Catmull-Rom midpoint smoothing for silky helical curves
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 2)];
      const midX = 0.5 * (p[0] + q[0]) + 0.0625 * ((p[0] - pPrev[0]) + (q[0] - pNext[0]));
      const midY = 0.5 * (p[1] + q[1]) + 0.0625 * ((p[1] - pPrev[1]) + (q[1] - pNext[1]));
      const midZ = 0.5 * (p[2] + q[2]) + 0.0625 * ((p[2] - pPrev[2]) + (q[2] - pNext[2]));
      r.addCylinder(p[0], p[1], p[2], midX, midY, midZ, radius, col[0], col[1], col[2], emissive);
      r.addCylinder(midX, midY, midZ, q[0], q[1], q[2], radius, col[0], col[1], col[2], emissive);
    }
  }
}

/**
 * Ambient floating molecular ions / water bokeh for rich 3D depth parallax.
 */
function drawAmbientBokeh(r, time) {
  const count = 28;
  for (let i = 0; i < count; i++) {
    const seed = i * 1.6180339;
    const ang = seed * 6.283 + time * (0.04 + (i % 4) * 0.012);
    const rad = 5.4 + (i % 7) * 1.15;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 1.5;
    const y = Math.sin(seed * 4.3 + time * 0.25) * 6.4;
    const size = 0.08 + (i % 3) * 0.045;
    const isWarm = i % 5 === 0;
    const col = isWarm ? [0.85, 0.55, 0.25] : [0.30, 0.56, 0.72];
    r.addSphere(x, y, z, size, col[0], col[1], col[2], 0.4, 0.18, 0.22);
  }
}

/**
 * Hexameric ring enzyme (DNA Helicase).
 */
function drawHelicaseRing(r, cx, cy, cz, time, scale = 1.0) {
  const lobes = 6;
  const ringR = 1.38 * scale;
  const rot = time * 1.65;
  for (let k = 0; k < lobes; k++) {
    const a = rot + (k * Math.PI * 2) / lobes;
    const lx = cx + Math.cos(a) * ringR;
    const ly = cy + Math.sin(a * 2) * 0.16 * scale;
    const lz = cz + Math.sin(a) * ringR;
    // Inner structural core + outer translucent cryo-EM shell
    r.addSphere(lx, ly, lz, 0.44 * scale, COL_HELICASE[0], COL_HELICASE[1], COL_HELICASE[2], 0.34, 0.14, 1.0);
    r.addSphere(lx, ly, lz, 0.72 * scale, COL_HELICASE[0], COL_HELICASE[1] + 0.12, COL_HELICASE[2] + 0.14, 0.25, 0.22, 0.34);
  }
  // Orbiting ATP energy sparks
  for (let a = 0; a < 2; a++) {
    const ang = time * 3.1 + a * Math.PI;
    const sx = cx + Math.cos(ang) * (ringR + 0.62);
    const sy = cy - 0.15 + Math.sin(time * 4.0 + a) * 0.28;
    const sz = cz + Math.sin(ang) * (ringR + 0.62);
    r.addSphere(sx, sy, sz, 0.13, 0.98, 0.78, 0.16, 0.15, 0.85);
  }
}

/**
 * Palm-fingers-thumb DNA Polymerase clamp around a synthesizing branch.
 */
function drawDnaPolymerase(r, cx, cy, cz, sideSign, time) {
  const pulse = Math.sin(time * 4.5 + sideSign) * 0.06;
  const lobes = [
    [0.0, 0.0, 0.35, 0.78],
    [sideSign * 0.65, 0.32, -0.15, 0.68],
    [-sideSign * 0.55, -0.35, -0.20, 0.64],
    [sideSign * 0.25, -0.45, 0.45, 0.56],
  ];
  for (let i = 0; i < lobes.length; i++) {
    const [ox, oy, oz, rad] = lobes[i];
    r.addSphere(cx + ox, cy + oy, cz + oz, (rad + pulse) * 0.62, COL_DNAPOL[0], COL_DNAPOL[1], COL_DNAPOL[2], 0.32, 0.12, 1.0);
    r.addSphere(cx + ox, cy + oy, cz + oz, (rad + pulse) * 1.12, COL_DNAPOL[0] + 0.08, COL_DNAPOL[1] + 0.14, COL_DNAPOL[2], 0.25, 0.20, 0.30);
  }
}

/**
 * Sculptural RNA Polymerase envelope around the transcription bubble.
 */
function drawRnaPolymerase(r, cx, cy, cz, time) {
  const breathe = Math.sin(time * 2.8) * 0.07;
  const shells = [
    [-0.95,  0.45,  0.40, 1.25],
    [ 0.95,  0.35, -0.30, 1.28],
    [ 0.15, -0.75,  0.55, 1.18],
    [-0.45, -0.60, -0.65, 1.15],
    [ 1.10, -0.45,  0.45, 0.95], // exit channel lip
  ];
  for (let i = 0; i < shells.length; i++) {
    const [ox, oy, oz, rad] = shells[i];
    r.addSphere(
      cx + ox, cy + oy, cz + oz,
      rad + breathe,
      COL_RNAPOL[0], COL_RNAPOL[1] + i * 0.03, COL_RNAPOL[2] + 0.04,
      0.30, 0.16, 0.24
    );
  }
}

/**
 * Translucent two-subunit Ribosome (40S small + 60S large) with catalytic cavity.
 */
function drawRibosome(r, cx, cy, cz, time) {
  const b = Math.sin(time * 3.0) * 0.05;
  // Small subunit (40S) below mRNA
  const smallLobes = [
    [-1.2, -1.05,  0.25, 1.18],
    [ 0.0, -1.25, -0.20, 1.28],
    [ 1.2, -1.00,  0.20, 1.12],
  ];
  for (const [ox, oy, oz, rad] of smallLobes) {
    r.addSphere(cx + ox, cy + oy, cz + oz, rad + b, COL_RIBO_SM[0], COL_RIBO_SM[1], COL_RIBO_SM[2], 0.32, 0.14, 0.28);
  }
  // Large subunit (60S) above mRNA
  const largeLobes = [
    [-1.45,  1.25, -0.30, 1.52],
    [ 0.05,  1.65, -0.45, 1.68],
    [ 1.45,  1.20, -0.20, 1.48],
    [-0.65,  0.95,  0.75, 1.15],
    [ 0.85,  0.95,  0.70, 1.12],
  ];
  for (const [ox, oy, oz, rad] of largeLobes) {
    r.addSphere(cx + ox, cy + oy, cz + oz, rad - b, COL_RIBO_LG[0], COL_RIBO_LG[1], COL_RIBO_LG[2], 0.30, 0.14, 0.25);
  }
}

/**
 * L-shaped tRNA adapter with 3 anticodon bases at bottom and optional amino acid on top.
 */
function drawTrna(r, cx, cy, cz, anticodon, aaObj, hasCargo, tiltZ = 0, opacity = 1.0) {
  const cosT = Math.cos(tiltZ);
  const sinT = Math.sin(tiltZ);
  const rot = (x, y, z) => [cx + x * cosT - y * sinT, cy + x * sinT + y * cosT, cz + z];

  // Cloverleaf-to-L stem skeleton
  const pFoot = rot(0, 0.0, 0);
  const pMid  = rot(0, 1.05, 0.12);
  const pLoopL = rot(-0.48, 1.25, 0.28);
  const pLoopR = rot(0.46, 1.32, -0.18);
  const pTop  = rot(0.18, 2.25, 0.0);

  const c = COL_TRNA;
  r.addCylinder(pFoot[0], pFoot[1], pFoot[2], pMid[0], pMid[1], pMid[2], 0.11, c[0], c[1], c[2], 0.05, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pTop[0], pTop[1], pTop[2], 0.10, c[0], c[1], c[2], 0.05, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pLoopL[0], pLoopL[1], pLoopL[2], 0.08, c[0], c[1], c[2], 0.04, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pLoopR[0], pLoopR[1], pLoopR[2], 0.08, c[0], c[1], c[2], 0.04, opacity);
  r.addSphere(pLoopL[0], pLoopL[1], pLoopL[2], 0.22, c[0], c[1], c[2], 0.35, 0.06, opacity);
  r.addSphere(pLoopR[0], pLoopR[1], pLoopR[2], 0.22, c[0], c[1], c[2], 0.35, 0.06, opacity);

  // 3 Anticodon teeth at bottom pointing toward mRNA
  for (let b = 0; b < 3; b++) {
    const ch = anticodon[b] || 'A';
    const meta = BASE_META[ch] || BASE_META.A;
    const baseStart = rot((b - 1) * 0.42, 0.08, 0);
    const baseTip   = rot((b - 1) * 0.42, -0.34, 0);
    r.addCylinder(baseStart[0], baseStart[1], baseStart[2], baseTip[0], baseTip[1], baseTip[2], 0.075, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.18, opacity);
    r.addSphere(baseTip[0], baseTip[1], baseTip[2], 0.125, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.22, 0.24, opacity);
  }

  // Attached Amino Acid cargo sphere on top
  if (hasCargo && aaObj) {
    r.addSphere(pTop[0], pTop[1] + 0.22, pTop[2], 0.34, aaObj.rgb[0], aaObj.rgb[1], aaObj.rgb[2], 0.22, 0.22, opacity);
  }
}

export class DnaSimulation {
  constructor() {
    this.hitTargets = []; // Interactive base pair 3D anchors for hover/tap inspection
    this.telemetry = {
      activeBp: 0,
      activeCodon: 0,
      enzyme: 'B-DNA Duplex',
      detail: '27 bp · 9 codons',
    };
  }

  /**
   * Populates renderer primitives for the current chapter, progress [0..1],
   * wall clock `time`, and active coding DNA sequence.
   */
  buildScene(renderer, chapterId, progress, time, codingSeq, selectedBp = -1) {
    this.hitTargets.length = 0;
    const translated = translateCodingSequence(codingSeq);
    drawAmbientBokeh(renderer, time);

    switch (chapterId) {
      case 'helix':
        this._buildHelix(renderer, progress, time, translated, selectedBp);
        break;
      case 'unzip':
        this._buildUnzip(renderer, progress, time, translated, selectedBp);
        break;
      case 'replicate':
        this._buildReplicate(renderer, progress, time, translated, selectedBp);
        break;
      case 'transcribe':
        this._buildTranscribe(renderer, progress, time, translated, selectedBp);
        break;
      case 'translate':
        this._buildTranslate(renderer, progress, time, translated);
        break;
      default:
        this._buildHelix(renderer, progress, time, translated, selectedBp);
    }
    return this.telemetry;
  }

  // ── CHAPTER 01: B-DNA DOUBLE HELIX ──
  _buildHelix(r, p, time, data, selectedBp) {
    const N = data.coding.length;
    const scanBp = p * (N - 1);
    const activeCodon = Math.min(data.codons.length - 1, Math.floor(scanBp / 3));
    const spin = time * 0.28;

    const ptsA = [];
    const ptsB = [];

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      // Subtle ocean-like thermal breathing wave along the helix
      const breath = Math.sin(time * 1.8 - i * 0.32) * 0.055;
      const rad = HELIX_RADIUS + breath;
      const theta = i * HELIX_TWIST + spin;

      const ax = Math.cos(theta) * rad;
      const az = Math.sin(theta) * rad;
      const bx = Math.cos(theta + MINOR_GROOVE_ANGLE) * rad;
      const bz = Math.sin(theta + MINOR_GROOVE_ANGLE) * rad;

      const pA = [ax, y, az];
      const pB = [bx, y, bz];
      ptsA.push(pA);
      ptsB.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];

      const codonIdx = Math.floor(i / 3);
      const isActiveCodon = codonIdx === activeCodon;
      const isSelected = i === selectedBp;
      const pulse = isSelected ? 0.95 : (isActiveCodon ? 0.55 : Math.max(0, 1 - Math.abs(i - scanBp) / 2.6) * 0.45);

      const fracA = 0.44 * metaA.lengthScale;
      const fracB = 0.44 * metaB.lengthScale;
      drawBaseHalf(r, pA, pB, baseA, fracA, pulse * 0.45);
      drawBaseHalf(r, pB, pA, baseB, fracB, pulse * 0.45);

      const tipA = [lerp(ax, bx, fracA), y, lerp(az, bz, fracA)];
      const tipB = [lerp(bx, ax, fracB), y, lerp(bz, az, fracB)];
      drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, 0, pulse);

      this.hitTargets.push({
        bpIndex: i,
        x: (ax + bx) * 0.5,
        y,
        z: (az + bz) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: codonIdx,
      });
    }

    drawSmoothBackbone(r, ptsA, 0.145, COL_BACKBONE_A, 0.05);
    drawSmoothBackbone(r, ptsB, 0.145, COL_BACKBONE_B, 0.04);

    const activeIdx = Math.round(scanBp);
    const bA = data.coding[activeIdx];
    const bB = data.template[activeIdx];
    const hb = BASE_META[bA].hBonds;
    this.telemetry = {
      activeBp: activeIdx,
      activeCodon,
      enzyme: 'B-DNA Duplex',
      detail: `bp #${activeIdx + 1}: ${bA}${hb === 3 ? '≡' : '='}${bB} (${hb} H-bonds)`,
    };
  }

  // ── CHAPTER 02: HELICASE & REPLICATION FORK ──
  _buildUnzip(r, p, time, data, selectedBp) {
    const N = data.coding.length;
    const forkBp = lerp(2.5, N - 3.5, p);
    const forkY = (forkBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.20;

    const ptsA = [];
    const ptsB = [];

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      // Below forkBp => smoothly unzipped into organic Y-shaped replication fork
      const distBelow = forkBp - i;
      const open = smoothstep(-0.4, 9.2, distBelow);
      const bondOpen = smoothstep(-0.4, 3.2, distBelow);

      // Gradually damp helical radius while curving smoothly outward
      const theta = i * HELIX_TWIST + spin;
      const rad = HELIX_RADIUS * (1 - open * 0.62);

      const splayX = Math.pow(open, 1.35) * 3.05;
      const wave = Math.sin(time * 2.1 - i * 0.35) * 0.11 * open;

      const ax = Math.cos(theta) * rad - splayX;
      const az = Math.sin(theta) * rad + wave;
      const bx = Math.cos(theta + MINOR_GROOVE_ANGLE) * rad + splayX;
      const bz = Math.sin(theta + MINOR_GROOVE_ANGLE) * rad - wave;

      const pA = [ax, y, az];
      const pB = [bx, y, bz];
      ptsA.push(pA);
      ptsB.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const isSelected = i === selectedBp;

      // Direction each base points (inward toward partner or inward toward fork axis)
      const dirX = bx - ax;
      const dirZ = bz - az;
      const dist = Math.hypot(dirX, dirZ) || 1;
      const maxLenA = 1.25 * metaA.lengthScale;
      const maxLenB = 1.25 * metaB.lengthScale;
      const fracA = Math.min(0.44 * metaA.lengthScale, maxLenA / dist);
      const fracB = Math.min(0.44 * metaB.lengthScale, maxLenB / dist);

      const nearFork = Math.max(0, 1 - Math.abs(i - forkBp) / 2.2);
      const glow = isSelected ? 0.8 : nearFork * 0.65;

      drawBaseHalf(r, pA, pB, baseA, fracA, glow);
      drawBaseHalf(r, pB, pA, baseB, fracB, glow);

      // Hydrogen bonds stretch and break right at the helicase fork
      if (bondOpen < 0.36) {
        const tipA = [lerp(ax, bx, fracA), y, lerp(az, bz, fracA)];
        const tipB = [lerp(bx, ax, fracB), y, lerp(bz, az, fracB)];
        const strain = smoothstep(0.03, 0.34, bondOpen);
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, strain, nearFork);
      }

      this.hitTargets.push({
        bpIndex: i,
        x: (ax + bx) * 0.5,
        y,
        z: (az + bz) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    drawSmoothBackbone(r, ptsA, 0.142, COL_BACKBONE_A, 0.05);
    drawSmoothBackbone(r, ptsB, 0.142, COL_BACKBONE_B, 0.04);

    // Draw Hexameric DNA Helicase right at the replication fork
    drawHelicaseRing(r, 0, forkY + 0.18, 0, time, 1.04);

    const unzippedCount = Math.max(0, Math.min(N, Math.floor(forkBp)));
    this.telemetry = {
      activeBp: unzippedCount,
      activeCodon: Math.min(data.codons.length - 1, Math.floor(unzippedCount / 3)),
      enzyme: 'DNA Helicase (Hexamer)',
      detail: `${unzippedCount}/${N} base pairs unzipped`,
    };
  }

  // ── CHAPTER 03: DNA POLYMERASE REPLICATION (LEADING + OKAZAKI LAGGING) ──
  _buildReplicate(r, p, time, data, selectedBp) {
    const N = data.coding.length;
    const forkBp = lerp(4.5, N - 2.5, p);
    const forkY = (forkBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.14;

    const ptsParentL = [];
    const ptsParentR = [];
    const ptsNewL = [];
    const okChunks = []; // array of arrays for Okazaki fragments on lagging strand

    const leadFrontier = forkBp - 1.8;

    // Pre-calculate lagging strand Okazaki fragments (size 6 bp, built top-down)
    const fragSize = 6;
    const isLagBuilt = (i) => {
      if (i > forkBp - 2.2) return false;
      const fragIdx = Math.floor(i / fragSize);
      const fragTop = (fragIdx + 1) * fragSize - 1;
      const fragStartTime = (fragTop + 2.8) / N;
      const localProgress = (p - (fragStartTime - 0.12)) / 0.22;
      if (localProgress <= 0) return false;
      // Built in reverse direction: from fragTop downward to fragIdx*fragSize
      const builtDownTo = fragTop - localProgress * (fragSize + 0.5);
      return i >= builtDownTo;
    };

    let leadPolPos = null;
    let lagPolPos = null;
    let currentOk = null;

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      const distBelow = forkBp - i;
      const open = smoothstep(-0.5, 4.8, distBelow);

      // Above fork: single parent helix. Below fork: two daughter helices centered at x = -2.9 and x = +2.9!
      const branchCenter = open * 2.95;
      const localRad = lerp(HELIX_RADIUS, 1.15, open);
      const theta = i * HELIX_TWIST + spin;

      // Left branch parent (coding strand) & Right branch parent (template strand)
      const pLx = -branchCenter + Math.cos(theta) * localRad;
      const pLz = Math.sin(theta) * localRad;
      const pRx =  branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad;
      const pRz = Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad;

      const pL = [pLx, y, pLz];
      const pR = [pRx, y, pRz];
      ptsParentL.push(pL);
      ptsParentR.push(pR);

      const baseL = data.coding[i];
      const baseR = data.template[i];
      const metaL = BASE_META[baseL];
      const metaR = BASE_META[baseR];
      const isSelected = i === selectedBp;

      if (open < 0.15) {
        // Intact parental helix above fork
        const fracL = 0.44 * metaL.lengthScale;
        const fracR = 0.44 * metaR.lengthScale;
        drawBaseHalf(r, pL, pR, baseL, fracL, isSelected ? 0.7 : 0);
        drawBaseHalf(r, pR, pL, baseR, fracR, isSelected ? 0.7 : 0);
        const tipL = [lerp(pLx, pRx, fracL), y, lerp(pLz, pRz, fracL)];
        const tipR = [lerp(pRx, pLx, fracR), y, lerp(pRz, pLz, fracR)];
        drawHydrogenBonds(r, tipL, tipR, metaL.hBonds, smoothstep(0.02, 0.14, open), 0);
      } else {
        // Daughter partner positions on each branch
        const nLx = -branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad;
        const nLz = Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad;
        const nL = [nLx, y, nLz];

        const nRx = branchCenter + Math.cos(theta) * localRad;
        const nRz = Math.sin(theta) * localRad;
        const nR = [nRx, y, nRz];

        // Leading Strand (Left): continuous synthesis up to leadFrontier
        const leadBuilt = i <= leadFrontier;
        const fracL = 0.44 * metaL.lengthScale;
        const fracCompL = 0.44 * metaR.lengthScale;
        drawBaseHalf(r, pL, nL, baseL, fracL, isSelected ? 0.7 : 0);

        if (leadBuilt) {
          ptsNewL.push(nL);
          const fresh = Math.max(0, 1 - (leadFrontier - i) / 2.0);
          drawBaseHalf(r, nL, pL, baseR, fracCompL, fresh * 0.65);
          const tip1 = [lerp(pLx, nLx, fracL), y, lerp(pLz, nLz, fracL)];
          const tip2 = [lerp(nLx, pLx, fracCompL), y, lerp(nLz, pLz, fracCompL)];
          drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, fresh);
          leadPolPos = nL;
        }

        // Lagging Strand (Right): Okazaki fragments
        const lagBuilt = isLagBuilt(i);
        const fracR = 0.44 * metaR.lengthScale;
        const fracCompR = 0.44 * metaL.lengthScale;
        drawBaseHalf(r, pR, nR, baseR, fracR, isSelected ? 0.7 : 0);

        if (lagBuilt) {
          const isPrimer = (i % fragSize) === (fragSize - 1);
          if (!currentOk || (i % fragSize === 0)) {
            currentOk = { pts: [], isPrimerAtTop: true };
            okChunks.push(currentOk);
          }
          currentOk.pts.push({ pt: nR, isPrimer });
          drawBaseHalf(r, nR, pR, baseL, fracCompR, isPrimer ? 0.55 : 0.25);
          const tip1 = [lerp(pRx, nRx, fracR), y, lerp(pRz, nRz, fracR)];
          const tip2 = [lerp(nRx, pRx, fracCompR), y, lerp(nRz, pRz, fracCompR)];
          drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, 0.25);
          lagPolPos = nR;
        } else {
          currentOk = null;
        }
      }

      this.hitTargets.push({
        bpIndex: i,
        x: pLx,
        y,
        z: pLz,
        baseA: baseL,
        baseB: baseR,
        hBonds: metaL.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    drawSmoothBackbone(r, ptsParentL, 0.135, COL_BACKBONE_A, 0.04);
    drawSmoothBackbone(r, ptsParentR, 0.135, COL_BACKBONE_B, 0.04);

    if (ptsNewL.length > 0) {
      drawSmoothBackbone(r, ptsNewL, 0.135, COL_NEW_STRAND, 0.16);
    }

    // Draw Okazaki fragment segments with RNA primer tip highlight
    for (const chunk of okChunks) {
      for (let k = 0; k < chunk.pts.length; k++) {
        const cur = chunk.pts[k];
        const col = cur.isPrimer ? COL_PRIMER : COL_NEW_STRAND;
        r.addSphere(cur.pt[0], cur.pt[1], cur.pt[2], 0.19, col[0], col[1], col[2], 0.26, cur.isPrimer ? 0.35 : 0.16);
        if (k < chunk.pts.length - 1) {
          const nxt = chunk.pts[k + 1];
          r.addCylinder(cur.pt[0], cur.pt[1], cur.pt[2], nxt.pt[0], nxt.pt[1], nxt.pt[2], 0.13, col[0], col[1], col[2], 0.16);
        }
      }
    }

    // Helicase at fork + two DNA Polymerases
    drawHelicaseRing(r, 0, forkY + 0.15, 0, time, 0.96);
    if (leadPolPos) {
      drawDnaPolymerase(r, leadPolPos[0], leadPolPos[1], leadPolPos[2], -1, time);
      // Incoming free dNTPs arcing into Leading Polymerase
      for (let f = 0; f < 3; f++) {
        const u = (time * 0.9 + f * 0.33) % 1.0;
        const fx = leadPolPos[0] - (1 - u) * 2.8;
        const fy = leadPolPos[1] + Math.sin(u * Math.PI) * 1.1 + (f - 1) * 0.3;
        const fz = leadPolPos[2] + Math.cos(u * 4 + f) * 0.8;
        const ch = data.template[Math.min(N - 1, Math.floor(leadFrontier) + f) % N];
        const c = BASE_META[ch].rgb;
        r.addSphere(fx, fy, fz, 0.17, c[0], c[1], c[2], 0.22, 0.45);
      }
    }
    if (lagPolPos) {
      drawDnaPolymerase(r, lagPolPos[0], lagPolPos[1], lagPolPos[2], 1, time + 1.2);
    }

    const copied = Math.max(0, Math.min(N, Math.floor(leadFrontier)));
    this.telemetry = {
      activeBp: copied,
      activeCodon: Math.min(data.codons.length - 1, Math.floor(copied / 3)),
      enzyme: 'Helicase + 2× DNA Pol III',
      detail: `${copied}/${N} bp copied · ${okChunks.length} Okazaki fragment${okChunks.length === 1 ? '' : 's'}`,
    };
  }

  // ── CHAPTER 04: RNA POLYMERASE TRANSCRIPTION BUBBLE & mRNA ──
  _buildTranscribe(r, p, time, data, selectedBp) {
    const N = data.coding.length;
    const polBp = lerp(3.0, N - 3.0, p);
    const polY = (polBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.15;

    const ptsCoding = [];
    const ptsTemplate = [];
    const mrnaPts = [];
    const mrnaBases = [];

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      // Localized Gaussian transcription bubble (~9 bp wide) that closes behind RNA Pol!
      const d = (i - polBp) / 3.8;
      const bubble = Math.exp(-d * d);

      const theta = i * HELIX_TWIST + spin;
      const rad = HELIX_RADIUS;

      // Coding strand bows left (-x), Template strand bows right (+x) inside bubble
      const ax = Math.cos(theta) * rad * (1 - bubble * 0.35) - bubble * 1.55;
      const az = Math.sin(theta) * rad * (1 - bubble * 0.25);
      const bx = Math.cos(theta + MINOR_GROOVE_ANGLE) * rad * (1 - bubble * 0.35) + bubble * 1.45;
      const bz = Math.sin(theta + MINOR_GROOVE_ANGLE) * rad * (1 - bubble * 0.25);

      const pA = [ax, y, az];
      const pB = [bx, y, bz];
      ptsCoding.push(pA);
      ptsTemplate.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const isSelected = i === selectedBp;

      const dirLen = Math.hypot(bx - ax, bz - az) || 1;
      const fracA = Math.min(0.44 * metaA.lengthScale, 1.15 / dirLen);
      const fracB = Math.min(0.44 * metaB.lengthScale, 1.15 / dirLen);

      drawBaseHalf(r, pA, pB, baseA, fracA, isSelected ? 0.7 : 0);
      drawBaseHalf(r, pB, pA, baseB, fracB, isSelected ? 0.7 : bubble * 0.25);

      if (bubble < 0.26) {
        const tipA = [lerp(ax, bx, fracA), y, lerp(az, bz, fracA)];
        const tipB = [lerp(bx, ax, fracB), y, lerp(bz, az, fracB)];
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, smoothstep(0.05, 0.25, bubble), 0);
      }

      // Synthesized mRNA nucleotides: everything up to polBp + 0.5 has been transcribed!
      if (i <= polBp + 0.4) {
        const age = polBp - i; // 0 = right at active site, larger = peeled out exit channel!
        const rnaChar = data.mRNA[i];
        let mx, my, mz, tx, ty, tz;

        if (age < 3.6) {
          // Transient DNA-RNA hybrid paired against template strand inside the bubble
          const peel = smoothstep(2.0, 3.6, age);
          mx = lerp(bx - 1.15, bx + 1.45, peel);
          my = y;
          mz = lerp(bz + 0.25, bz + 0.95, peel);
          tx = bx; ty = y; tz = bz;
        } else {
          // Flowing single-stranded mRNA tail emerging rightward into cytoplasm
          const tail = age - 3.6;
          const waveX = Math.sin(time * 2.2 - tail * 0.55) * 0.26;
          const waveZ = Math.cos(time * 1.9 - tail * 0.48) * 0.42;
          mx = 2.65 + tail * 0.34 + waveX;
          my = polY - 1.65 - tail * 0.24 + Math.sin(tail * 0.7) * 0.22;
          mz = 0.85 + waveZ;
          tx = mx - 0.5; ty = my + 0.45; tz = mz + 0.2;
        }

        mrnaPts.push([mx, my, mz]);
        mrnaBases.push({ pos: [mx, my, mz], target: [tx, ty, tz], ch: rnaChar, age, bpIndex: i });
      }

      this.hitTargets.push({
        bpIndex: i,
        x: (ax + bx) * 0.5,
        y,
        z: (az + bz) * 0.5,
        baseA,
        baseB,
        hBonds: metaA.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    drawSmoothBackbone(r, ptsCoding, 0.138, COL_BACKBONE_A, 0.04);
    drawSmoothBackbone(r, ptsTemplate, 0.138, COL_BACKBONE_B, 0.04);

    // Draw nascent mRNA ribbon + its bases (highlight Uracil 'U' in Sky Cyan!)
    if (mrnaPts.length > 0) {
      drawSmoothBackbone(r, mrnaPts, 0.125, COL_MRNA_BACK, 0.22);
      for (const mb of mrnaBases) {
        const isUracil = mb.ch === 'U';
        const freshGlow = Math.max(0, 1 - mb.age / 2.2) * 0.55;
        const boost = (isUracil ? 0.45 : 0.12) + freshGlow;
        drawBaseHalf(r, mb.pos, mb.target, mb.ch, 0.65, boost);
      }
    }

    // Translucent RNA Polymerase clamping the bubble
    drawRnaPolymerase(r, 0.1, polY, 0.0, time);

    const transcribed = Math.max(0, Math.min(N, Math.floor(polBp + 0.5)));
    const activeCodon = Math.min(data.codons.length - 1, Math.floor(Math.max(0, transcribed - 1) / 3));
    const codonObj = data.codons[activeCodon];
    this.telemetry = {
      activeBp: Math.max(0, transcribed - 1),
      activeCodon,
      enzyme: 'RNA Polymerase II',
      detail: `${transcribed}/${N} nt mRNA · Active codon ${codonObj ? codonObj.codon : '---'}`,
    };
  }

  // ── CHAPTER 05: RIBOSOME TRANSLATION & 3D POLYPEPTIDE FOLDING ──
  _buildTranslate(r, p, time, data) {
    const N = data.mRNA.length;
    const codons = data.codons;
    const numCodons = codons.length;

    // Determine effective translation limit (stops early if nonsense STOP codon!)
    let stopIdx = numCodons;
    for (let c = 0; c < numCodons; c++) {
      if (codons[c].code === 'STOP') {
        stopIdx = c;
        break;
      }
    }

    // Continuous codon progress along mRNA (0 .. numCodons - 0.15)
    const rawStep = p * (numCodons - 0.15);
    const activeStep = Math.min(rawStep, stopIdx + 0.45);
    const activeCodonIdx = Math.min(numCodons - 1, Math.floor(activeStep));
    const subPhase = activeStep - Math.floor(activeStep); // [0..1] within current codon cycle
    const hitStop = rawStep >= stopIdx && stopIdx < numCodons;

    // Draw horizontal/gently waving mRNA strand sliding right-to-left through ribosome at x = 0
    const baseSpacing = 0.56;
    const centerBase = activeStep * 3 + 1.0;
    const mrnaPts = [];

    for (let i = 0; i < N; i++) {
      const dx = (i - centerBase) * baseSpacing;
      const dist = Math.abs(dx);
      // Slight gentle curve outside the ribosome clamp
      const curveY = -0.35 - Math.max(0, dist - 2.2) * 0.12 + Math.sin(time * 2.0 + i * 0.45) * 0.08 * Math.min(1, dist / 2.5);
      const curveZ = Math.cos(i * 0.35) * 0.15 * Math.min(1, dist / 3.0);

      const pos = [dx, curveY, curveZ];
      mrnaPts.push(pos);

      const ch = data.mRNA[i];
      const meta = BASE_META[ch] || BASE_META.A;
      const codonOfBase = Math.floor(i / 3);
      const isActive = codonOfBase === activeCodonIdx;
      const tip = [dx, curveY + 0.56, curveZ];

      r.addCylinder(dx, curveY, curveZ, tip[0], tip[1], tip[2], 0.08, meta.rgb[0], meta.rgb[1], meta.rgb[2], isActive ? 0.52 : 0.10);
      r.addSphere(tip[0], tip[1], tip[2], isActive ? 0.155 : 0.125, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.22, isActive ? 0.60 : 0.16);

      // Subtle codon triplet divider bead every 3 bases
      if (i % 3 === 0) {
        r.addSphere(dx - baseSpacing * 0.48, curveY - 0.18, curveZ, 0.06, 0.92, 0.94, 0.98, 0.3, 0.2);
      }

      this.hitTargets.push({
        bpIndex: i,
        x: dx,
        y: curveY + 0.3,
        z: curveZ,
        baseA: data.coding[i],
        baseB: ch,
        hBonds: meta.hBonds,
        codonIndex: codonOfBase,
      });
    }
    drawSmoothBackbone(r, mrnaPts, 0.135, COL_MRNA_BACK, 0.20);

    // Draw P-site, A-site, and departing E-site tRNA adapters
    const curCodon = codons[activeCodonIdx];
    const prevCodon = activeCodonIdx > 0 ? codons[activeCodonIdx - 1] : null;
    const nextCodon = activeCodonIdx + 1 < numCodons ? codons[activeCodonIdx + 1] : null;

    if (!hitStop && curCodon && curCodon.code !== 'STOP') {
      // P-site tRNA (at x = 0, docked on active codon)
      drawTrna(r, 0.0, 0.52, 0.0, curCodon.anticodon, curCodon, subPhase < 0.55, 0.0, 1.0);
    }

    // Incoming A-site tRNA descending from top-right
    if (!hitStop && nextCodon && nextCodon.code !== 'STOP') {
      const dock = smoothstep(0.15, 0.95, subPhase);
      const ax = lerp(2.85, 1.68, dock);
      const ay = lerp(2.65, 0.58, dock);
      const az = lerp(0.95, 0.08, dock);
      drawTrna(r, ax, ay, az, nextCodon.anticodon, nextCodon, true, lerp(-0.38, -0.08, dock), 1.0);
    }

    // Departing E-site empty tRNA drifting away top-left
    if (prevCodon && prevCodon.code !== 'STOP') {
      const exit = smoothstep(0.0, 0.88, subPhase);
      const ex = lerp(-1.68, -4.1, exit);
      const ey = lerp(0.65, 2.75, exit);
      const ez = lerp(0.1, 1.2, exit);
      drawTrna(r, ex, ey, ez, prevCodon.anticodon, null, false, lerp(0.08, 0.52, exit), 1.0 - exit * 0.72);
    }

    // Growing Folding 3D Polypeptide Chain emerging upward from the 60S ribosomal exit tunnel!
    const synthesizedCount = hitStop
      ? stopIdx
      : Math.min(stopIdx, Math.floor(activeStep) + (subPhase > 0.45 ? 1 : 0));

    const chainPts = [];
    for (let k = 0; k < synthesizedCount; k++) {
      const aa = codons[k];
      // Index from newest (0, at P-site) to oldest (synthesizedCount - 1, folded outside tunnel!)
      const ageFromTunnel = (synthesizedCount - 1 - k) + subPhase * 0.85;
      let px, py, pz;

      if (ageFromTunnel < 1.8) {
        // Emerging smoothly up through the 60S ribosomal exit tunnel
        px = 0.08 + Math.sin(ageFromTunnel * 1.3) * 0.14;
        py = 2.45 + ageFromTunnel * 0.56;
        pz = 0.05;
      } else {
        // Folding outside tunnel into a compact, cohesive 3D alpha-helix domain
        // Hydrophobic residues tuck slightly closer to the core
        const foldAge = ageFromTunnel - 1.8;
        const helixAngle = foldAge * 1.48 + time * 0.32;
        const isHydrophobic = aa.group === 'nonpolar';
        const foldRad = isHydrophobic ? 0.58 : 0.86;
        px = 0.45 + Math.cos(helixAngle) * foldRad + foldAge * 0.12;
        py = 3.45 + Math.sin(foldAge * 0.72) * 0.42 + foldAge * 0.22;
        pz = Math.sin(helixAngle) * foldRad;
      }
      chainPts.push({ pos: [px, py, pz], aa });
    }

    // Render peptide bonds & amino acid spheres
    for (let k = 0; k < chainPts.length; k++) {
      const { pos, aa } = chainPts[k];
      const isNewest = k === chainPts.length - 1;
      const rad = aa.group === 'start' ? 0.37 : 0.33;
      r.addSphere(pos[0], pos[1], pos[2], rad, aa.rgb[0], aa.rgb[1], aa.rgb[2], 0.18, isNewest ? 0.42 : 0.16);
      if (k > 0) {
        const prev = chainPts[k - 1].pos;
        r.addCylinder(prev[0], prev[1], prev[2], pos[0], pos[1], pos[2], 0.12, 0.84, 0.87, 0.92, 0.08);
      }
    }

    // Translucent 40S + 60S Ribosome shell framing the reaction
    drawRibosome(r, 0.0, 0.15, 0.0, time);

    const activeAa = codons[activeCodonIdx];
    this.telemetry = {
      activeBp: activeCodonIdx * 3,
      activeCodon: activeCodonIdx,
      enzyme: hitStop ? 'Release Factor (STOP)' : '80S Ribosome + tRNA',
      detail: hitStop
        ? `Terminated at ${codons[stopIdx].codon} (STOP) · ${synthesizedCount} aa folded`
        : `Codon ${activeAa.codon} → ${activeAa.code} (${activeAa.groupLabel}) · ${synthesizedCount} aa`,
    };
  }
}
