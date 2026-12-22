/**
 * dna-sim.js — Real-time biophysical 3D scene builder for all 5 DNA-SIM v2 modes:
 *   01 · supercoil  — Bishop-frame B-DNA, 3D plectonemic writhe, pluck waves & Topo II
 *   02 · melt       — Poland-Scheraga thermal denaturation, TATA bubbles & PCR flashes
 *   03 · replicate  — Smooth-SDF Cryo-EM Helicase + 2× Pol III + Okazaki fragments
 *   04 · transcribe — Smooth-SDF Cryo-EM RNA Pol II + X-ray hybrid cleft + Verlet mRNA
 *   05 · translate  — Smooth-SDF 80S Ribosome + live 3D ProteinFolder MD + Tweezers
 */

import { BASE_META, computeGcPercent, translateCodingSequence } from './biology.js?v=2';
import { DUPLEX_N, DuplexPhysics, ProteinFolder, WormChainRibbon } from './biophysics.js?v=2';

const HELIX_RISE = 0.44;
const HELIX_TWIST = (34.3 * Math.PI) / 180;
const HELIX_RADIUS = 1.48;
const MINOR_GROOVE_ANGLE = (142 * Math.PI) / 180;

// Cryo-EM Bioluminescent Palette
const COL_BACKBONE_A = [0.78, 0.83, 0.90]; // Titanium lunar (coding 5'->3')
const COL_BACKBONE_B = [0.54, 0.62, 0.74]; // Cryo slate (template 3'->5')
const COL_NEW_STRAND = [0.96, 0.44, 0.16]; // Signal vermilion (daughter strand)
const COL_MRNA_BACK  = [0.16, 0.78, 0.94]; // Sky cyan (mRNA)
const COL_PRIMER     = [0.30, 0.88, 0.98]; // Cyan primer
const COL_HBOND      = [0.78, 0.94, 1.00]; // Cryo H-bond glow
const COL_HBOND_HOT  = [0.98, 0.36, 0.12]; // Thermal strain
const COL_ANNEAL     = [0.32, 0.98, 1.00]; // Re-annealing flash
const COL_HELICASE   = [0.08, 0.76, 0.72]; // Teal Cryo-EM Helicase
const COL_DNAPOL     = [0.18, 0.50, 0.96]; // Cobalt DNA Pol III
const COL_RNAPOL     = [0.94, 0.40, 0.15]; // Vermilion RNA Pol II
const COL_TOPO       = [0.12, 0.82, 0.76]; // Topoisomerase II clamp
const COL_RIBO_SM    = [0.18, 0.48, 0.92]; // 40S subunit
const COL_RIBO_LG    = [0.08, 0.68, 0.65]; // 60S subunit
const COL_TRNA       = [0.80, 0.76, 0.62]; // Parchment tRNA

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawBaseHalf(r, p0, p1, baseChar, frac, emissiveBoost = 0) {
  const meta = BASE_META[baseChar] || BASE_META.A;
  const col = meta.rgb;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const ex = p0[0] + dx * frac;
  const ey = p0[1] + dy * frac;
  const ez = p0[2] + dz * frac;

  r.addCylinder(p0[0], p0[1], p0[2], ex, ey, ez, 0.080, col[0], col[1], col[2], emissiveBoost);

  if (meta.type === 'Purine') {
    const mx = p0[0] + dx * (frac * 0.62);
    const my = p0[1] + dy * (frac * 0.62);
    const mz = p0[2] + dz * (frac * 0.62);
    r.addSphere(mx, my, mz, 0.140, col[0], col[1], col[2], 0.24, emissiveBoost * 0.85);
    r.addSphere(ex, ey, ez, 0.132, col[0], col[1], col[2], 0.20, emissiveBoost);
  } else {
    r.addSphere(ex, ey, ez, 0.135, col[0], col[1], col[2], 0.20, emissiveBoost);
  }
}

function drawHydrogenBonds(r, tipA, tipB, count, strain = 0, pulse = 0, anneal = 0) {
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
  const em = 0.34 + pulse * 0.55 + strain * 0.72 + anneal * 1.45;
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

function drawSmoothBackbone(r, pts, radius, col, emissive = 0.05) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    r.addSphere(p[0], p[1], p[2], radius * 1.44, col[0], col[1], col[2], 0.24, emissive);
    if (i < pts.length - 1) {
      const q = pts[i + 1];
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

function drawAmbientBokeh(r, time, tempNorm = 0.2) {
  const count = 26;
  for (let i = 0; i < count; i++) {
    const seed = i * 1.6180339;
    const speed = 0.04 + (i % 4) * 0.014 + tempNorm * 0.06;
    const ang = seed * 6.283 + time * speed;
    const rad = 6.2 + (i % 6) * 1.4;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 2.2;
    const y = Math.sin(seed * 4.7 + time * (0.25 + tempNorm * 0.55)) * 7.8;
    const size = 0.075 + (i % 3) * 0.05;
    const warm = i % 4 === 0 || tempNorm > 0.65 && i % 2 === 0;
    const col = warm ? [0.95, 0.48, 0.20] : [0.22, 0.68, 0.88];
    r.addSphere(x, y, z, size, col[0], col[1], col[2], 0.3, 0.28, 0.24);
  }
}

/**
 * Adds a smooth-SDF Cryo-EM Hexameric Helicase ring.
 */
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
  // Orbiting ATP energy sparks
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
  const b = Math.sin(time * 2.6) * 0.06;
  r.addSdfLobe(cx - 1.05, cy + 0.42, cz + 0.35, 1.48 + b, COL_RNAPOL[0], COL_RNAPOL[1], COL_RNAPOL[2]);
  r.addSdfLobe(cx + 1.05, cy + 0.32, cz - 0.28, 1.45 - b, COL_RNAPOL[0] - 0.04, COL_RNAPOL[1] + 0.08, COL_RNAPOL[2] + 0.05);
  r.addSdfLobe(cx + 0.18, cy - 0.78, cz + 0.45, 1.32, COL_RNAPOL[0], COL_RNAPOL[1] + 0.04, COL_RNAPOL[2]);
  r.addSdfLobe(cx - 0.38, cy - 0.55, cz - 0.62, 1.28, COL_RNAPOL[0] - 0.05, COL_RNAPOL[1] + 0.06, COL_RNAPOL[2] + 0.08);
  r.addSdfLobe(cx + 1.22, cy - 0.42, cz + 0.42, 0.98, 0.96, 0.54, 0.22);
}

function addSdfTopoisomerase(r, cx, cy, cz, time) {
  const pulse = Math.sin(time * 5.0) * 0.08;
  r.addSdfLobe(cx - 1.45, cy, cz + 0.25, 1.15 + pulse, COL_TOPO[0], COL_TOPO[1], COL_TOPO[2]);
  r.addSdfLobe(cx + 1.45, cy, cz - 0.25, 1.15 + pulse, COL_TOPO[0], COL_TOPO[1], COL_TOPO[2]);
  r.addSdfLobe(cx, cy + 1.15, cz, 0.98, 0.18, 0.88, 0.84);
  r.addSdfLobe(cx, cy - 1.15, cz, 0.98, 0.18, 0.88, 0.84);
}

function addSdfRibosome(r, cx, cy, cz, time) {
  const b = Math.sin(time * 2.8) * 0.05;
  // 40S small subunit (cobalt blue)
  r.addSdfLobe(cx - 1.25, cy - 1.15, cz + 0.18, 1.28 + b, COL_RIBO_SM[0], COL_RIBO_SM[1], COL_RIBO_SM[2]);
  r.addSdfLobe(cx + 0.00, cy - 1.32, cz - 0.18, 1.38 + b, COL_RIBO_SM[0], COL_RIBO_SM[1] + 0.06, COL_RIBO_SM[2]);
  r.addSdfLobe(cx + 1.25, cy - 1.10, cz + 0.16, 1.24 + b, COL_RIBO_SM[0], COL_RIBO_SM[1], COL_RIBO_SM[2]);
  // 60S large subunit (ocean teal)
  r.addSdfLobe(cx - 1.45, cy + 1.18, cz - 0.28, 1.56 - b, COL_RIBO_LG[0], COL_RIBO_LG[1], COL_RIBO_LG[2]);
  r.addSdfLobe(cx + 0.05, cy + 1.58, cz - 0.42, 1.72 - b, COL_RIBO_LG[0], COL_RIBO_LG[1] + 0.08, COL_RIBO_LG[2]);
  r.addSdfLobe(cx + 1.45, cy + 1.15, cz - 0.20, 1.54 - b, COL_RIBO_LG[0], COL_RIBO_LG[1], COL_RIBO_LG[2]);
}

function drawTrna(r, cx, cy, cz, anticodon, aaObj, hasCargo, tiltZ = 0, opacity = 1.0) {
  const cosT = Math.cos(tiltZ);
  const sinT = Math.sin(tiltZ);
  const rot = (x, y, z) => [cx + x * cosT - y * sinT, cy + x * sinT + y * cosT, cz + z];

  const pFoot = rot(0, 0.0, 0);
  const pMid  = rot(0, 1.02, 0.10);
  const pLoopL = rot(-0.46, 1.22, 0.24);
  const pLoopR = rot(0.44, 1.28, -0.16);
  const pTop  = rot(0.16, 2.15, 0.0);

  const c = COL_TRNA;
  r.addCylinder(pFoot[0], pFoot[1], pFoot[2], pMid[0], pMid[1], pMid[2], 0.105, c[0], c[1], c[2], 0.08, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pTop[0], pTop[1], pTop[2], 0.095, c[0], c[1], c[2], 0.08, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pLoopL[0], pLoopL[1], pLoopL[2], 0.075, c[0], c[1], c[2], 0.06, opacity);
  r.addCylinder(pMid[0], pMid[1], pMid[2], pLoopR[0], pLoopR[1], pLoopR[2], 0.075, c[0], c[1], c[2], 0.06, opacity);
  r.addSphere(pLoopL[0], pLoopL[1], pLoopL[2], 0.21, c[0], c[1], c[2], 0.3, 0.08, opacity);
  r.addSphere(pLoopR[0], pLoopR[1], pLoopR[2], 0.21, c[0], c[1], c[2], 0.3, 0.08, opacity);

  for (let b = 0; b < 3; b++) {
    const ch = anticodon[b] || 'A';
    const meta = BASE_META[ch] || BASE_META.A;
    const baseStart = rot((b - 1) * 0.42, 0.06, 0);
    const baseTip   = rot((b - 1) * 0.42, -0.34, 0);
    r.addCylinder(baseStart[0], baseStart[1], baseStart[2], baseTip[0], baseTip[1], baseTip[2], 0.072, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.22, opacity);
    r.addSphere(baseTip[0], baseTip[1], baseTip[2], 0.12, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.20, 0.30, opacity);
  }

  if (hasCargo && aaObj) {
    r.addSphere(pTop[0], pTop[1] + 0.20, pTop[2], 0.32, aaObj.rgb[0], aaObj.rgb[1], aaObj.rgb[2], 0.18, 0.30, opacity);
  }
}

export class DnaSimulation {
  constructor() {
    this.duplex = new DuplexPhysics(DUPLEX_N);
    this.mrnaTail = new WormChainRibbon(DUPLEX_N);
    this.folder = new ProteinFolder(12);
    this.hitTargets = [];
    this.telemetry = {
      activeBp: 0,
      activeCodon: 0,
      enzyme: 'B-DNA Duplex',
      detail: '36 bp · ΔLk 0.0',
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
    };
  }

  buildScene(renderer, chapterId, progress, time, dt, codingSeq, selectedBp = -1, xRayEnabled = true) {
    this.hitTargets.length = 0;
    const translated = translateCodingSequence(codingSeq);

    // Step live biophysical solvers appropriate for active mode
    const meltMode = chapterId === 'melt' || chapterId === 'supercoil';
    if (chapterId === 'supercoil' || chapterId === 'melt' || chapterId === 'replicate') {
      this.duplex.step(dt, time, codingSeq, meltMode);
    }

    const tempNorm = Math.max(0, Math.min(1, (this.duplex.tempC - 20) / 78));
    renderer.setBackdropState(chapterId === 'melt' ? tempNorm : tempNorm * 0.45, time);
    drawAmbientBokeh(renderer, time, chapterId === 'melt' ? tempNorm : 0.12);

    switch (chapterId) {
      case 'supercoil':
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayEnabled, 'supercoil');
        break;
      case 'melt':
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayEnabled, 'melt');
        break;
      case 'replicate':
        this._buildReplicate(renderer, progress, time, translated, selectedBp, xRayEnabled);
        break;
      case 'transcribe':
        this._buildTranscribe(renderer, progress, time, dt, translated, selectedBp, xRayEnabled);
        break;
      case 'translate':
        this._buildTranslate(renderer, progress, time, dt, translated, xRayEnabled);
        break;
      default:
        this._buildSupercoilOrMelt(renderer, progress, time, translated, selectedBp, xRayEnabled, 'supercoil');
    }

    return this.telemetry;
  }

  // ── 01 · SUPERCOIL & 02 · MELT (Live 36-bp DuplexPhysics) ──
  _buildSupercoilOrMelt(r, _p, time, data, selectedBp, xRayEnabled, mode) {
    const N = data.coding.length;
    const dp = this.duplex;
    const ptsA = [];
    const ptsB = [];

    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const pA = [dp.strandA[o], dp.strandA[o + 1], dp.strandA[o + 2]];
      const pB = [dp.strandB[o], dp.strandB[o + 1], dp.strandB[o + 2]];
      ptsA.push(pA);
      ptsB.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const op = dp.open[i];
      const flash = dp.annealFlash[i];
      const isSelected = i === selectedBp;

      const dist = Math.hypot(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]) || 1;
      const fracA = Math.min(0.45 * metaA.lengthScale, (1.30 * metaA.lengthScale) / dist);
      const fracB = Math.min(0.45 * metaB.lengthScale, (1.30 * metaB.lengthScale) / dist);

      const thermalGlow = op > 0.25 ? Math.min(0.75, op * 0.42) : 0;
      const glow = isSelected ? 0.95 : Math.max(thermalGlow, flash * 0.95);
      drawBaseHalf(r, pA, pB, baseA, fracA, glow);
      drawBaseHalf(r, pB, pA, baseB, fracB, glow);

      if (op < 0.48 || flash > 0.1) {
        const tipA = [lerp(pA[0], pB[0], fracA), lerp(pA[1], pB[1], fracA), lerp(pA[2], pB[2], fracA)];
        const tipB = [lerp(pB[0], pA[0], fracB), lerp(pB[1], pA[1], fracB), lerp(pB[2], pA[2], fracB)];
        const strain = Math.min(1, op / 0.45);
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, strain, isSelected ? 0.7 : 0, flash);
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

    const backEmA = mode === 'melt' && dp.tempC > 68 ? 0.14 : 0.06;
    drawSmoothBackbone(r, ptsA, 0.132, COL_BACKBONE_A, backEmA);
    drawSmoothBackbone(r, ptsB, 0.132, COL_BACKBONE_B, backEmA * 0.85);

    // Summon Smooth-SDF Cryo-EM Topoisomerase II clamp during relaxation pulse
    if (dp.topoTimer > 0.02) {
      addSdfTopoisomerase(r, 0, 0, 0, time);
      r.setSdfCutaway(0, 0, 0, 2.05, xRayEnabled);
    }

    const gcPct = computeGcPercent(data.coding);
    const activeBp = selectedBp >= 0 ? selectedBp : Math.floor(N * 0.5);
    if (mode === 'supercoil') {
      this.telemetry = {
        activeBp,
        activeCodon: Math.floor(activeBp / 3),
        enzyme: dp.topoTimer > 0.02 ? 'Topoisomerase II Relaxing' : 'Topological B-DNA',
        detail: `σ ${dp.sigma >= 0 ? '+' : ''}${dp.sigma.toFixed(3)} · ΔLk ${dp.deltaLk >= 0 ? '+' : ''}${dp.deltaLk.toFixed(2)} · ΔTw ${dp.deltaTw.toFixed(2)} · Wr ${dp.writhe.toFixed(2)}`,
        stickyPatch: false,
        deltaG: 0,
        rg: 0,
      };
    } else {
      const pcrLabel = dp.pcrCycling
        ? (dp.tempC > 82 ? 'PCR: Denature' : dp.tempC < 61 ? 'PCR: Anneal' : 'PCR: Extend')
        : 'Thermal Duplex';
      this.telemetry = {
        activeBp,
        activeCodon: Math.floor(activeBp / 3),
        enzyme: pcrLabel,
        detail: `${Math.round(dp.tempC)}°C · ${dp.intactHBonds}/${dp.totalHBonds} H-bonds intact · ${Math.round(dp.meltedFraction * 100)}% melted · ${gcPct}% GC`,
        stickyPatch: false,
        deltaG: 0,
        rg: 0,
      };
    }
  }

  // ── 03 · REPLICATION FORK (Smooth-SDF Cryo-EM Replisome + X-Ray Cutaway) ──
  _buildReplicate(r, p, time, data, selectedBp, xRayEnabled) {
    const N = data.coding.length;
    const forkBp = lerp(6.0, N - 3.5, p);
    const forkY = (forkBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.14;

    const ptsParentL = [];
    const ptsParentR = [];
    const ptsNewL = [];
    const okChunks = [];
    const leadFrontier = forkBp - 2.0;
    const fragSize = 6;

    const isLagBuilt = (i) => {
      if (i > forkBp - 2.4) return false;
      const fragIdx = Math.floor(i / fragSize);
      const fragTop = (fragIdx + 1) * fragSize - 1;
      const fragStartTime = (fragTop + 3.0) / N;
      const localProgress = (p - (fragStartTime - 0.11)) / 0.20;
      if (localProgress <= 0) return false;
      const builtDownTo = fragTop - localProgress * (fragSize + 0.5);
      return i >= builtDownTo;
    };

    let leadPolPos = null;
    let lagPolPos = null;
    let currentOk = null;

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      const distBelow = forkBp - i;
      const open = smoothstep(-0.5, 5.4, distBelow);

      // Blend live pluck wave displacement into fork strands!
      const uO = i * 3;
      const wx = this.duplex.uWave[uO];
      const wy = this.duplex.uWave[uO + 1] * 0.4;
      const wz = this.duplex.uWave[uO + 2];

      const branchCenter = open * 3.05;
      const localRad = lerp(HELIX_RADIUS, 1.12, open);
      const theta = i * HELIX_TWIST + spin;

      const pL = [-branchCenter + Math.cos(theta) * localRad + wx, y + wy, Math.sin(theta) * localRad + wz];
      const pR = [branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad + wx, y + wy, Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad + wz];
      ptsParentL.push(pL);
      ptsParentR.push(pR);

      const baseL = data.coding[i];
      const baseR = data.template[i];
      const metaL = BASE_META[baseL];
      const metaR = BASE_META[baseR];
      const isSelected = i === selectedBp;

      if (open < 0.15) {
        const fracL = 0.44 * metaL.lengthScale;
        const fracR = 0.44 * metaR.lengthScale;
        drawBaseHalf(r, pL, pR, baseL, fracL, isSelected ? 0.8 : 0);
        drawBaseHalf(r, pR, pL, baseR, fracR, isSelected ? 0.8 : 0);
        const tipL = [lerp(pL[0], pR[0], fracL), y + wy, lerp(pL[2], pR[2], fracL)];
        const tipR = [lerp(pR[0], pL[0], fracR), y + wy, lerp(pR[2], pL[2], fracR)];
        drawHydrogenBonds(r, tipL, tipR, metaL.hBonds, smoothstep(0.02, 0.14, open), 0);
      } else {
        const nL = [-branchCenter + Math.cos(theta + MINOR_GROOVE_ANGLE) * localRad + wx, y + wy, Math.sin(theta + MINOR_GROOVE_ANGLE) * localRad + wz];
        const nR = [branchCenter + Math.cos(theta) * localRad + wx, y + wy, Math.sin(theta) * localRad + wz];

        const leadBuilt = i <= leadFrontier;
        const fracL = 0.44 * metaL.lengthScale;
        const fracCompL = 0.44 * metaR.lengthScale;
        drawBaseHalf(r, pL, nL, baseL, fracL, isSelected ? 0.8 : 0);
        if (leadBuilt) {
          ptsNewL.push(nL);
          const fresh = Math.max(0, 1 - (leadFrontier - i) / 2.2);
          drawBaseHalf(r, nL, pL, baseR, fracCompL, fresh * 0.72);
          const tip1 = [lerp(pL[0], nL[0], fracL), y + wy, lerp(pL[2], nL[2], fracL)];
          const tip2 = [lerp(nL[0], pL[0], fracCompL), y + wy, lerp(nL[2], pL[2], fracCompL)];
          drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, fresh);
          leadPolPos = nL;
        }

        const lagBuilt = isLagBuilt(i);
        const fracR = 0.44 * metaR.lengthScale;
        const fracCompR = 0.44 * metaL.lengthScale;
        drawBaseHalf(r, pR, nR, baseR, fracR, isSelected ? 0.8 : 0);
        if (lagBuilt) {
          const isPrimer = (i % fragSize) === (fragSize - 1);
          if (!currentOk || (i % fragSize === 0)) {
            currentOk = { pts: [] };
            okChunks.push(currentOk);
          }
          currentOk.pts.push({ pt: nR, isPrimer });
          drawBaseHalf(r, nR, pR, baseL, fracCompR, isPrimer ? 0.65 : 0.25);
          const tip1 = [lerp(pR[0], nR[0], fracR), y + wy, lerp(pR[2], nR[2], fracR)];
          const tip2 = [lerp(nR[0], pR[0], fracCompR), y + wy, lerp(nR[2], pR[2], fracCompR)];
          drawHydrogenBonds(r, tip1, tip2, metaL.hBonds, 0, 0.28);
          lagPolPos = nR;
        } else {
          currentOk = null;
        }
      }

      this.hitTargets.push({
        kind: 'bp',
        bpIndex: i,
        x: pL[0],
        y: pL[1],
        z: pL[2],
        baseA: baseL,
        baseB: baseR,
        hBonds: metaL.hBonds,
        codonIndex: Math.floor(i / 3),
      });
    }

    drawSmoothBackbone(r, ptsParentL, 0.128, COL_BACKBONE_A, 0.05);
    drawSmoothBackbone(r, ptsParentR, 0.128, COL_BACKBONE_B, 0.04);
    if (ptsNewL.length > 0) drawSmoothBackbone(r, ptsNewL, 0.128, COL_NEW_STRAND, 0.20);

    for (const chunk of okChunks) {
      for (let k = 0; k < chunk.pts.length; k++) {
        const cur = chunk.pts[k];
        const col = cur.isPrimer ? COL_PRIMER : COL_NEW_STRAND;
        r.addSphere(cur.pt[0], cur.pt[1], cur.pt[2], 0.18, col[0], col[1], col[2], 0.22, cur.isPrimer ? 0.42 : 0.18);
        if (k < chunk.pts.length - 1) {
          const nxt = chunk.pts[k + 1];
          r.addCylinder(cur.pt[0], cur.pt[1], cur.pt[2], nxt.pt[0], nxt.pt[1], nxt.pt[2], 0.12, col[0], col[1], col[2], 0.20);
        }
      }
    }

    // Ray-marched smooth-SDF Cryo-EM Replisome
    addSdfHelicase(r, 0, forkY + 0.16, 0, time, 0.96);
    if (leadPolPos) {
      addSdfDnaPolymerase(r, leadPolPos[0], leadPolPos[1], leadPolPos[2], -1, time);
      for (let f = 0; f < 3; f++) {
        const u = (time * 0.9 + f * 0.33) % 1.0;
        const ch = data.template[Math.min(N - 1, Math.floor(leadFrontier) + f) % N];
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
    }
    r.setSdfCutaway(0, forkY + 0.1, 0, 2.25, xRayEnabled);

    const copied = Math.max(0, Math.min(N, Math.floor(leadFrontier)));
    this.telemetry = {
      activeBp: copied,
      activeCodon: Math.min(data.codons.length - 1, Math.floor(copied / 3)),
      enzyme: 'Cryo-EM Helicase + 2× Pol III',
      detail: `${copied}/${N} bp copied · ${okChunks.length} Okazaki fragment${okChunks.length === 1 ? '' : 's'}`,
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
    };
  }

  // ── 04 · TRANSCRIPTION (Smooth-SDF RNA Pol II + Verlet mRNA Ribbon) ──
  _buildTranscribe(r, p, time, dt, data, selectedBp, xRayEnabled) {
    const N = data.coding.length;
    const polBp = lerp(4.0, N - 4.0, p);
    const polY = (polBp - (N - 1) * 0.5) * HELIX_RISE;
    const spin = time * 0.14;

    const ptsCoding = [];
    const ptsTemplate = [];
    const hybridPts = [];
    const hybridBases = [];
    let tailBaseCount = 0;

    for (let i = 0; i < N; i++) {
      const y = (i - (N - 1) * 0.5) * HELIX_RISE;
      const d = (i - polBp) / 4.2;
      const bubble = Math.exp(-d * d);
      const theta = i * HELIX_TWIST + spin;

      const pA = [
        Math.cos(theta) * HELIX_RADIUS * (1 - bubble * 0.32) - bubble * 1.62,
        y,
        Math.sin(theta) * HELIX_RADIUS * (1 - bubble * 0.25),
      ];
      const pB = [
        Math.cos(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - bubble * 0.32) + bubble * 1.52,
        y,
        Math.sin(theta + MINOR_GROOVE_ANGLE) * HELIX_RADIUS * (1 - bubble * 0.25),
      ];
      ptsCoding.push(pA);
      ptsTemplate.push(pB);

      const baseA = data.coding[i];
      const baseB = data.template[i];
      const metaA = BASE_META[baseA];
      const metaB = BASE_META[baseB];
      const isSelected = i === selectedBp;

      const dirLen = Math.hypot(pB[0] - pA[0], pB[2] - pA[2]) || 1;
      const fracA = Math.min(0.44 * metaA.lengthScale, 1.15 / dirLen);
      const fracB = Math.min(0.44 * metaB.lengthScale, 1.15 / dirLen);

      drawBaseHalf(r, pA, pB, baseA, fracA, isSelected ? 0.8 : 0);
      drawBaseHalf(r, pB, pA, baseB, fracB, isSelected ? 0.8 : bubble * 0.32);

      if (bubble < 0.28) {
        const tipA = [lerp(pA[0], pB[0], fracA), y, lerp(pA[2], pB[2], fracA)];
        const tipB = [lerp(pB[0], pA[0], fracB), y, lerp(pB[2], pA[2], fracB)];
        drawHydrogenBonds(r, tipA, tipB, metaA.hBonds, smoothstep(0.06, 0.26, bubble), 0);
      }

      if (i <= polBp + 0.4) {
        const age = polBp - i;
        if (age < 3.6) {
          const peel = smoothstep(2.0, 3.6, age);
          const mx = lerp(pB[0] - 1.15, pB[0] + 1.45, peel);
          const mz = lerp(pB[2] + 0.24, pB[2] + 0.90, peel);
          hybridPts.push([mx, y, mz]);
          hybridBases.push({ pos: [mx, y, mz], target: pB, ch: data.mRNA[i], age });
        } else {
          tailBaseCount++;
        }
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

    drawSmoothBackbone(r, ptsCoding, 0.130, COL_BACKBONE_A, 0.05);
    drawSmoothBackbone(r, ptsTemplate, 0.130, COL_BACKBONE_B, 0.04);

    if (hybridPts.length > 0) {
      drawSmoothBackbone(r, hybridPts, 0.122, COL_MRNA_BACK, 0.28);
      for (const hb of hybridBases) {
        const boost = (hb.ch === 'U' ? 0.58 : 0.16) + Math.max(0, 1 - hb.age / 2.2) * 0.55;
        drawBaseHalf(r, hb.pos, hb.target, hb.ch, 0.65, boost);
      }
    }

    // Update live Verlet WormChainRibbon for the exiting single-stranded mRNA tail
    const anchorX = 1.92;
    const anchorY = polY - 1.35;
    const anchorZ = 0.85;
    if (tailBaseCount > 0) {
      this.mrnaTail.update(tailBaseCount, anchorX, anchorY, anchorZ, dt, time);
      const tailPts = [];
      for (let t = 0; t < tailBaseCount; t++) {
        const o = t * 3;
        tailPts.push([this.mrnaTail.pos[o], this.mrnaTail.pos[o + 1], this.mrnaTail.pos[o + 2]]);
      }
      if (hybridPts.length > 0) {
        const h0 = hybridPts[0];
        r.addCylinder(h0[0], h0[1], h0[2], tailPts[0][0], tailPts[0][1], tailPts[0][2], 0.12, COL_MRNA_BACK[0], COL_MRNA_BACK[1], COL_MRNA_BACK[2], 0.28);
      }
      drawSmoothBackbone(r, tailPts, 0.118, COL_MRNA_BACK, 0.28);
      for (let t = 0; t < tailBaseCount; t++) {
        const baseIdx = Math.max(0, tailBaseCount - 1 - t);
        const ch = data.mRNA[baseIdx];
        const pt = tailPts[t];
        const tip = [pt[0] - 0.18, pt[1] + 0.42, pt[2] + 0.22];
        drawBaseHalf(r, pt, tip, ch, 0.82, ch === 'U' ? 0.65 : 0.18);
      }
    }

    // Ray-marched smooth-SDF Cryo-EM RNA Polymerase II with X-ray cutaway exposing DNA–RNA hybrid
    addSdfRnaPolymerase(r, 0.08, polY, 0.0, time);
    r.setSdfCutaway(0.18, polY, 0.12, 2.38, xRayEnabled);

    const transcribed = Math.max(0, Math.min(N, Math.floor(polBp + 0.5)));
    const activeCodon = Math.min(data.codons.length - 1, Math.floor(Math.max(0, transcribed - 1) / 3));
    const codonObj = data.codons[activeCodon];
    this.telemetry = {
      activeBp: Math.max(0, transcribed - 1),
      activeCodon,
      enzyme: 'Cryo-EM RNA Pol II',
      detail: `${transcribed}/${N} nt mRNA · Active ${codonObj ? codonObj.codon : '---'} · Verlet tail`,
      stickyPatch: false,
      deltaG: 0,
      rg: 0,
    };
  }

  // ── 05 · TRANSLATION & LIVE FORCE-DIRECTED 3D PROTEIN FOLDING ──
  _buildTranslate(r, p, time, dt, data, xRayEnabled) {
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
    const subPhase = activeStep - Math.floor(activeStep);
    const hitStop = rawStep >= stopIdx && stopIdx < numCodons;

    // Horizontal gently waving mRNA sliding through ribosome
    const baseSpacing = 0.50;
    const centerBase = activeStep * 3 + 1.0;
    const mrnaPts = [];
    for (let i = 0; i < N; i++) {
      const dx = (i - centerBase) * baseSpacing;
      const dist = Math.abs(dx);
      const curveY = -0.35 - Math.max(0, dist - 2.3) * 0.10 + Math.sin(time * 2.1 + i * 0.45) * 0.08 * Math.min(1, dist / 2.5);
      const curveZ = Math.cos(i * 0.35) * 0.14 * Math.min(1, dist / 3.0);
      mrnaPts.push([dx, curveY, curveZ]);

      const ch = data.mRNA[i];
      const meta = BASE_META[ch] || BASE_META.A;
      const isActive = Math.floor(i / 3) === activeCodonIdx;
      const tip = [dx, curveY + 0.54, curveZ];
      r.addCylinder(dx, curveY, curveZ, tip[0], tip[1], tip[2], 0.075, meta.rgb[0], meta.rgb[1], meta.rgb[2], isActive ? 0.58 : 0.12);
      r.addSphere(tip[0], tip[1], tip[2], isActive ? 0.15 : 0.12, meta.rgb[0], meta.rgb[1], meta.rgb[2], 0.20, isActive ? 0.68 : 0.18);
    }
    drawSmoothBackbone(r, mrnaPts, 0.128, COL_MRNA_BACK, 0.24);

    // Docking P, A, and E-site tRNAs
    const curCodon = codons[activeCodonIdx];
    const prevCodon = activeCodonIdx > 0 ? codons[activeCodonIdx - 1] : null;
    const nextCodon = activeCodonIdx + 1 < numCodons ? codons[activeCodonIdx + 1] : null;

    if (!hitStop && curCodon && curCodon.code !== 'STOP') {
      drawTrna(r, 0.0, 0.48, 0.0, curCodon.anticodon, curCodon, subPhase < 0.52, 0.0, 1.0);
    }
    if (!hitStop && nextCodon && nextCodon.code !== 'STOP') {
      const dock = smoothstep(0.15, 0.95, subPhase);
      drawTrna(r, lerp(2.8, 1.64, dock), lerp(2.6, 0.56, dock), lerp(0.9, 0.08, dock), nextCodon.anticodon, nextCodon, true, lerp(-0.36, -0.06, dock), 1.0);
    }
    if (prevCodon && prevCodon.code !== 'STOP') {
      const exit = smoothstep(0.0, 0.88, subPhase);
      drawTrna(r, lerp(-1.64, -4.0, exit), lerp(0.62, 2.7, exit), lerp(0.1, 1.15, exit), prevCodon.anticodon, null, false, lerp(0.08, 0.5, exit), 1.0 - exit * 0.72);
    }

    // Live 3D ProteinFolder off-lattice Molecular Dynamics!
    const synthesizedCount = hitStop
      ? stopIdx
      : Math.max(2, Math.min(stopIdx, Math.floor(activeStep) + (subPhase > 0.40 ? 1 : 0)));

    this.folder.setSequence(data.coding);
    this.folder.step(dt, synthesizedCount, time);

    const fp = this.folder.pos;
    // Draw covalent peptide chain & residues
    for (let k = 0; k < synthesizedCount; k++) {
      const aa = codons[k];
      const o = k * 3;
      const px = fp[o], py = fp[o + 1], pz = fp[o + 2];
      const isGrabbed = k === this.folder.grabbedResidue;
      const rad = aa.group === 'start' ? 0.39 : (aa.group === 'nonpolar' ? 0.35 : 0.33);
      r.addSphere(px, py, pz, rad, aa.rgb[0], aa.rgb[1], aa.rgb[2], 0.16, isGrabbed ? 0.95 : 0.24);
      if (k > 0) {
        const pO = (k - 1) * 3;
        r.addCylinder(fp[pO], fp[pO + 1], fp[pO + 2], px, py, pz, 0.11, 0.85, 0.90, 0.96, 0.10);
      }

      this.hitTargets.push({
        kind: 'residue',
        resIndex: k,
        x: px,
        y: py,
        z: pz,
        label: `${aa.code}${k + 1} (${aa.groupLabel})`,
        codonIndex: k,
      });
    }

    // Bioluminescent hydrophobic-core contact filaments (amber-gold)
    for (let c = 0; c < this.folder.hydroContacts.length; c++) {
      const [i, j] = this.folder.hydroContacts[c];
      const oI = i * 3, oJ = j * 3;
      r.addCylinder(fp[oI], fp[oI + 1], fp[oI + 2], fp[oJ], fp[oJ + 1], fp[oJ + 2], 0.036, 0.98, 0.78, 0.16, 0.95);
    }
    // Electrostatic salt-bridge arcs (sky-cyan)
    for (let c = 0; c < this.folder.saltBridges.length; c++) {
      const [i, j] = this.folder.saltBridges[c];
      const oI = i * 3, oJ = j * 3;
      r.addCylinder(fp[oI], fp[oI + 1], fp[oI + 2], fp[oJ], fp[oJ + 1], fp[oJ + 2], 0.042, 0.26, 0.82, 1.0, 1.15);
    }

    // Pulsing Sickle-Cell Hydrophobic Sticky Patch warning halo!
    if (this.folder.stickyPatch) {
      const sc = this.folder.stickyCenter;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
      r.addSphere(sc[0], sc[1], sc[2], 1.15 + pulse * 0.34, 0.98, 0.30, 0.14, 0.2, 0.85, 0.28 + pulse * 0.14);
    }

    // Optical tweezer laser cone when dragging a residue
    if (this.folder.grabbedResidue >= 0 && this.folder.grabbedResidue < synthesizedCount) {
      const gO = this.folder.grabbedResidue * 3;
      const gt = this.folder.grabTarget;
      r.addCylinder(fp[gO], fp[gO + 1], fp[gO + 2], gt[0], gt[1], gt[2], 0.055, 0.30, 0.96, 1.0, 1.5);
      r.addSphere(gt[0], gt[1], gt[2], 0.20, 0.42, 0.98, 1.0, 0.1, 1.2, 0.65);
    }

    // Ray-marched smooth-SDF Cryo-EM 80S Ribosome with X-ray catalytic tunnel cutaway
    addSdfRibosome(r, 0.0, 0.12, 0.0, time);
    r.setSdfCutaway(0.0, 0.52, 0.20, 2.32, xRayEnabled);

    const activeAa = codons[activeCodonIdx];
    const patchNote = this.folder.stickyPatch ? ' · ⚠ Sticky Patch' : '';
    this.telemetry = {
      activeBp: activeCodonIdx * 3,
      activeCodon: activeCodonIdx,
      enzyme: hitStop ? 'Release Factor (STOP)' : 'Cryo-EM 80S + MD Folder',
      detail: `ΔG ${this.folder.deltaG.toFixed(1)} kcal/mol · Rg ${this.folder.rg.toFixed(1)} Å · ${synthesizedCount} aa (${activeAa.code})${patchNote}`,
      stickyPatch: this.folder.stickyPatch,
      deltaG: this.folder.deltaG,
      rg: this.folder.rg,
    };
  }
}
