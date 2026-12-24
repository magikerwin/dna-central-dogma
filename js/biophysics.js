/**
 * biophysics.js — Real-time zero-allocation biophysical solvers:
 *   - DuplexPhysics: Călugăreanu supercoiling (ΔLk = ΔTw + Wr), parallel-transport
 *     Bishop frames, transverse elastic pluck waves, Poland-Scheraga / Langevin
 *     thermal melting & PCR cycling, and Topoisomerase II relaxation.
 *   - WormChainRibbon: Verlet flexible single-stranded mRNA tail.
 *   - ProteinFolder: Off-lattice 3D force-directed molecular dynamics with
 *     hydrophobic collapse, electrostatics, salt bridges, Sickle-Cell sticky
 *     patch detection, and optical tweezer pulling.
 */

import { BASE_META, translateCodingSequence } from './biology.js?v=22';

export const DUPLEX_N = 36;
export const PROTEIN_MAX = 12;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Normalizes a vector in-place inside a Float32Array at offset o.
 */
function norm3(arr, o) {
  const len = Math.hypot(arr[o], arr[o + 1], arr[o + 2]) || 1;
  arr[o] /= len;
  arr[o + 1] /= len;
  arr[o + 2] /= len;
}

export class DuplexPhysics {
  constructor(n = DUPLEX_N) {
    this.n = n;

    // Topological torsion state
    this.sigma = 0.0;
    this.targetSigma = 0.0;
    this.sigmaVel = 0.0;
    this.deltaLk = 0.0;
    this.deltaTw = 0.0;
    this.writhe = 0.0;
    this.braidAmount = 0.0;
    this.topoTimer = 0.0; // >0 while Topoisomerase II clamp is actively relaxing DNA
    this.topoStoryStage = 0.0; // phase-driven Story Topo II progress in [0, 1]

    // Thermodynamic melting / PCR state
    this.tempC = 37.0;
    this.targetTempC = 37.0;
    this.pcrCycling = false;
    this.pcrPhase = 0.0;
    this.intactHBonds = n;
    this.totalHBonds = n * 2;
    this.meltedFraction = 0.0;
    this.centerOpenAvg = 0.0;
    this.endOpenAvg = 0.0;

    // Pre-allocated typed buffers (zero GC per frame)
    this.tmLocal = new Float32Array(n);
    this.open = new Float32Array(n);
    this.vOpen = new Float32Array(n);
    this.annealFlash = new Float32Array(n);

    // Transverse elastic wave displacement & velocity (3 floats per bp)
    this.uWave = new Float32Array(n * 3);
    this.vWave = new Float32Array(n * 3);
    this.bendStrain = new Float32Array(n);

    // Mechanical shear load & covalent double-strand break state (over-plucking past ~1.5 nN)
    this.shearLoad = 0.0;
    this.breakBp = -1;
    this.lastBreakBp = 17;
    this.breakGap = 0.0;
    this.breakRepairTimer = 0.0;
    this.ligaseFlash = 0.0;
    this.justSnapped = false;
    this.justRepaired = false;

    // Centerline and Bishop Parallel-Transport frame (3 floats per bp)
    this.center = new Float32Array(n * 3);
    this.tangent = new Float32Array(n * 3);
    this.normal = new Float32Array(n * 3);
    this.binormal = new Float32Array(n * 3);

    // Computed strand 3D backbone positions
    this.strandA = new Float32Array(n * 3);
    this.strandB = new Float32Array(n * 3);

    // Scratch vectors
    this._lastSeq = '';
    this._spinPhase = 0.0;
    this._theta = new Float32Array(n);
    this._tmpPrevT = new Float32Array(3);
    this._tmpCurT = new Float32Array(3);
    this._tmpAxis = new Float32Array(3);
    this._tmpOut = new Float32Array(3);
    this._hBondCounts = new Uint8Array(n);
  }

  setSequence(codingSeq) {
    if (codingSeq === this._lastSeq && codingSeq.length === this.n) return;
    this._lastSeq = codingSeq;
    let totalH = 0;
    for (let i = 0; i < this.n; i++) {
      const ch = codingSeq[i] || 'A';
      const meta = BASE_META[ch] || BASE_META.A;
      this._hBondCounts[i] = meta.hBonds;
      totalH += meta.hBonds;
    }
    this.totalHBonds = totalH;

    // Cooperative neighbor-smoothed local melting temperature
    for (let i = 0; i < this.n; i++) {
      const tMid = (BASE_META[codingSeq[i]] || BASE_META.A).tmBase;
      const tL = (BASE_META[codingSeq[Math.max(0, i - 1)]] || BASE_META.A).tmBase;
      const tR = (BASE_META[codingSeq[Math.min(this.n - 1, i + 1)]] || BASE_META.A).tmBase;
      this.tmLocal[i] = 0.22 * tL + 0.56 * tMid + 0.22 * tR;
    }
  }

  setTargetSigma(sig) {
    this.targetSigma = clamp(sig, -0.14, 0.16);
  }

  setTargetTemp(temp) {
    this.targetTempC = clamp(temp, 20, 98);
  }

  triggerTopoisomerase() {
    this.topoTimer = 1.65;
    this.targetSigma = 0.0;
    // Slight torsional recoil impulse for tactile feel
    this.sigmaVel -= Math.sign(this.sigma || 1) * 0.16;
  }

  triggerMechanicalBreak(bpIndex = 17) {
    const c = clamp(Math.round(bpIndex), 4, this.n - 5);
    this.breakBp = c;
    this.lastBreakBp = c;
    this.breakGap = Math.max(this.breakGap, 0.08);
    this.breakRepairTimer = 5.4;
    this.shearLoad = 1.0;
    this.justSnapped = true;
    // Severing both strands instantaneously relaxes stored superhelical torque
    this.targetSigma = 0.0;
    this.sigmaVel -= Math.sign(this.sigma || 1) * 0.24;
    // Local base-pair fraying at the freshly broken 3'-OH / 5'-P termini
    for (let i = Math.max(0, c - 2); i <= Math.min(this.n - 1, c + 3); i++) {
      const d = Math.abs(i - (c + 0.5));
      this.vOpen[i] += 7.2 * Math.exp(-d * d * 0.45);
    }
  }

  repairBreak() {
    if (this.breakBp < 0) return false;
    this.lastBreakBp = this.breakBp;
    this.breakBp = -1;
    this.shearLoad = 0.0;
    this.breakRepairTimer = 0.0;
    this.ligaseFlash = 1.0;
    this.justRepaired = true;
    const c = this.lastBreakBp;
    for (let i = Math.max(0, c - 2); i <= Math.min(this.n - 1, c + 3); i++) {
      this.annealFlash[i] = 1.0;
    }
    return true;
  }

  applyPluck(bpIndex, dx, dy, dz) {
    const center = clamp(bpIndex, 0, this.n - 1);
    const dragMag = Math.hypot(dx, dy, dz);
    for (let i = 0; i < this.n; i++) {
      const d = i - center;
      const falloff = Math.exp(-(d * d) / 9.0);
      const o = i * 3;
      this.uWave[o] = clamp(this.uWave[o] + dx * falloff, -2.6, 2.6);
      this.uWave[o + 1] = clamp(this.uWave[o + 1] + dy * falloff, -1.6, 1.6);
      this.uWave[o + 2] = clamp(this.uWave[o + 2] + dz * falloff, -2.6, 2.6);
      if (dragMag > 0.06) {
        const weakScale = this._hBondCounts[i] === 2 ? 3.2 : 0.85;
        this.vOpen[i] += dragMag * weakScale * falloff;
      }
    }
    if (this.breakBp < 0 && dragMag > 0.14) {
      this.shearLoad = Math.min(1.15, this.shearLoad + dragMag * 0.22);
      if (this.shearLoad >= 1.0) {
        this.triggerMechanicalBreak(center);
      }
    }
  }

  pluckImpulse(bpIndex = 17, strength = 1.55) {
    const c = clamp(bpIndex, 0, this.n - 1);
    for (let i = 0; i < this.n; i++) {
      const d = i - c;
      const falloff = Math.exp(-(d * d) / 7.5);
      const o = i * 3;
      this.vWave[o] += strength * 14.0 * falloff;
      this.vWave[o + 2] += strength * 8.5 * falloff;
      // Bending wave pops open weak 2-bond A=T rungs far more readily than 3-bond G≡C clamps
      const hScale = this._hBondCounts[i] === 2 ? 5.8 : 1.35;
      this.vOpen[i] += strength * hScale * falloff;
    }
    if (this.breakBp < 0) {
      // 3 rapid strong plucks exceed the ~1.5 nN covalent phosphodiester shear limit
      this.shearLoad += 0.36 * (strength / 1.55);
      if (this.shearLoad >= 1.0) {
        this.triggerMechanicalBreak(c);
      }
    }
  }

  /**
   * Snap equilibrium state immediately (useful for deterministic QA & instant sliders).
   */
  settleInstant(time = 1.2) {
    this.sigma = this.targetSigma;
    this.sigmaVel = 0;
    this._spinPhase = 0.0;
    this.tempC = this.targetTempC;
    this.uWave.fill(0);
    this.vWave.fill(0);
    this.bendStrain.fill(0);
    this.shearLoad = 0.0;
    this.breakBp = -1;
    this.breakGap = 0.0;
    this.breakRepairTimer = 0.0;
    this.ligaseFlash = 0.0;
    this.justSnapped = false;
    this.justRepaired = false;
    for (let s = 0; s < 140; s++) {
      this.step(0.025, time + s * 0.025, this._lastSeq, true);
    }
  }

  step(dt, time, codingSeq, meltEnabled = true) {
    this.setSequence(codingSeq);
    const clampedDt = clamp(dt, 0.001, 0.032);
    const N = this.n;

    // 1. Optional PCR thermal cycling: 94°C -> 54°C -> 72°C (14s cycle)
    if (this.pcrCycling) {
      this.pcrPhase = (this.pcrPhase + clampedDt / 14.0) % 1.0;
      const u = this.pcrPhase;
      if (u < 0.36) {
        this.targetTempC = lerp(72, 95, smoothstep(0.0, 0.25, u));
      } else if (u < 0.72) {
        this.targetTempC = lerp(95, 52, smoothstep(0.36, 0.62, u));
      } else {
        this.targetTempC = lerp(52, 72, smoothstep(0.72, 0.92, u));
      }
    }

    // Smooth temperature approach
    this.tempC += (this.targetTempC - this.tempC) * (1 - Math.exp(-5.0 * clampedDt));

    // 2. Supercoiling spring-damper & Topoisomerase II relaxation timer
    if (this.topoTimer > 0) {
      this.topoTimer = Math.max(0, this.topoTimer - clampedDt);
      this.targetSigma = 0.0;
    }
    const sigStiff = this.topoTimer > 0 ? 52.0 : (this.topoStoryStage > 0 ? 26.0 : 34.0);
    const sigDamp = this.topoTimer > 0 ? 9.5 : (this.topoStoryStage > 0 ? 9.0 : 8.2);
    const sigAcc = sigStiff * (this.targetSigma - this.sigma) - sigDamp * this.sigmaVel;
    this.sigmaVel += sigAcc * clampedDt;
    this.sigma = clamp(this.sigma + this.sigmaVel * clampedDt, -0.15, 0.17);

    // Călugăreanu topological conservation: ΔLk = ΔTw + Wr
    this.deltaLk = this.sigma * (N / 10.5);
    const sigmaCrit = 0.035;
    const absSig = Math.abs(this.sigma);
    const sigSign = this.sigma >= 0 ? 1 : -1;
    if (absSig <= sigmaCrit) {
      this.braidAmount = 0.0;
      this.writhe = 0.0;
      this.deltaTw = this.deltaLk;
    } else {
      this.braidAmount = clamp((absSig - sigmaCrit) / 0.115, 0, 1);
      // Partition excess linking into 3D plectonemic writhe (~72% above buckling)
      const excessLk = sigSign * (absSig - sigmaCrit) * (N / 10.5);
      this.writhe = excessLk * 0.78 * (0.65 + 0.35 * this.braidAmount);
      this.deltaTw = this.deltaLk - this.writhe;
    }

    // 3. Transverse elastic pluck wave (4 sub-steps for crisp stability) + mechanical break dynamics
    const subSteps = 4;
    const dtSub = clampedDt / subSteps;
    const isBroken = this.breakBp >= 0;
    for (let st = 0; st < subSteps; st++) {
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        const iL = (isBroken && i === this.breakBp + 1) ? i : Math.max(0, i - 1);
        const iR = (isBroken && i === this.breakBp) ? i : Math.min(N - 1, i + 1);
        const oL = iL * 3;
        const oR = iR * 3;
        const endPin = (i === 0 || i === N - 1) ? 4.0 : 1.0;

        for (let k = 0; k < 3; k++) {
          const uC = this.uWave[o + k];
          const lap = this.uWave[oL + k] - 2 * uC + this.uWave[oR + k];
          const acc = 155.0 * lap - 18.0 * endPin * uC - 5.2 * this.vWave[o + k];
          this.vWave[o + k] += acc * dtSub;
        }
      }
      for (let i = 0; i < N * 3; i++) {
        this.uWave[i] += this.vWave[i] * dtSub;
      }
    }

    // Compute local mechanical bending curvature strain for H-bond breathing coupling
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const oL = Math.max(0, i - 1) * 3;
      const oR = Math.min(N - 1, i + 1) * 3;
      const lx = this.uWave[oL] - 2 * this.uWave[o] + this.uWave[oR];
      const ly = this.uWave[oL + 1] - 2 * this.uWave[o + 1] + this.uWave[oR + 1];
      const lz = this.uWave[oL + 2] - 2 * this.uWave[o + 2] + this.uWave[oR + 2];
      const lapMag = Math.hypot(lx, ly, lz);
      const velMag = Math.hypot(this.vWave[o], this.vWave[o + 1], this.vWave[o + 2]);
      this.bendStrain[i] = clamp(lapMag * 1.45 + velMag * 0.045, 0.0, 2.2);
    }

    // Update mechanical fracture gap, shear decay, and auto-Ligase repair timer
    if (this.breakBp >= 0) {
      this.breakGap += (1.0 - this.breakGap) * (1 - Math.exp(-9.0 * clampedDt));
      this.breakRepairTimer -= clampedDt;
      if (this.breakRepairTimer <= 0) {
        this.repairBreak();
      }
    } else {
      this.shearLoad *= Math.exp(-0.52 * clampedDt);
      if (this.shearLoad < 0.005) this.shearLoad = 0.0;
      this.breakGap *= Math.exp(-10.5 * clampedDt);
      if (this.breakGap < 0.002) this.breakGap = 0.0;
      this.ligaseFlash = Math.max(0, this.ligaseFlash - clampedDt * 1.45);
    }

    // 4. Poland-Scheraga / Langevin base-pair melting & re-annealing flashes
    const tempRatio = (this.tempC + 273.15) / 310.15;
    const torqueShift = 165.0 * Math.min(0, this.sigma + 0.025); // negative supercoil eases melting
    let intact = 0;
    let openCount = 0;
    let cSum = 0;
    let cCnt = 0;
    let eSum = 0;
    let eCnt = 0;

    for (let i = 0; i < N; i++) {
      const prevOpen = this.open[i];
      // Mechanical bending strain destabilizes 2-bond A=T pairs far more than 3-bond G≡C clamps
      const strainTempBoost = this.bendStrain[i] * (this._hBondCounts[i] === 2 ? 22.0 : 6.5);
      const effTemp = this.tempC - torqueShift + strainTempBoost;
      const diff = effTemp - this.tmLocal[i];
      const thermalNoise =
        (Math.sin(time * (6.2 + (i % 5) * 1.1) + i * 2.13) +
          0.5 * Math.cos(time * 11.4 + i * 3.71)) *
        0.055 *
        tempRatio;

      let eq = 0.025;
      if (meltEnabled) {
        const breathe = 0.03 + 0.11 * smoothstep(22, 65, effTemp);
        const meltRamp = smoothstep(-5.5, 9.0, diff);
        eq = breathe + meltRamp * (1.42 + 0.72 * smoothstep(9.0, 26.0, diff));
      } else {
        eq = 0.02 + 0.04 * smoothstep(22, 80, effTemp);
      }

      const oL = this.open[Math.max(0, i - 1)];
      const oR = this.open[Math.min(N - 1, i + 1)];
      const coop = 28.0 * (oL - 2 * prevOpen + oR);
      const spring = 38.0 * (eq + thermalNoise - prevOpen);
      const damp = -7.6 * this.vOpen[i];

      this.vOpen[i] += (spring + coop + damp) * clampedDt;
      const nextOpen = clamp(prevOpen + this.vOpen[i] * clampedDt, 0.0, 2.55);
      this.open[i] = nextOpen;

      // Re-annealing bioluminescent flash when H-bonds snap back shut
      if (prevOpen >= 0.36 && nextOpen < 0.36) {
        this.annealFlash[i] = 1.0;
      } else {
        this.annealFlash[i] = Math.max(0, this.annealFlash[i] - clampedDt * 1.1);
      }

      if (nextOpen < 0.42) intact += this._hBondCounts[i];
      if (nextOpen > 0.45) openCount++;

      if (i >= 11 && i <= 24) { cSum += nextOpen; cCnt++; }
      if (i <= 8 || i >= N - 9) { eSum += nextOpen; eCnt++; }
    }

    this.intactHBonds = intact;
    this.meltedFraction = openCount / N;
    this.centerOpenAvg = cSum / Math.max(1, cCnt);
    this.endOpenAvg = eSum / Math.max(1, eCnt);

    // 5. Compute smooth 3D Centerline C(s) interpolating Straight -> Plectoneme Braid
    // Right-handed B-DNA: positive supercoiling (σ > 0) forms a left-handed plectoneme,
    // negative supercoiling (σ < 0) forms a right-handed plectoneme.
    const b = this.braidAmount;
    const archGain = 4.0 * b * (1.0 - b) * 1.85;
    const halfTwistSign = this.sigma >= 0 ? 1 : -1;
    const activeSplitBp = this.breakBp >= 0 ? this.breakBp : this.lastBreakBp;

    for (let i = 0; i < N; i++) {
      const s = (i / (N - 1)) * 2.0 - 1.0; // [-1..+1]
      const syStraight = s * 7.8;

      const rSmooth = Math.sqrt(s * s + 0.026);
      const signSmooth = s / Math.sqrt(s * s + 0.018);
      const yBraid = 6.4 - 13.0 * rSmooth;
      const phi = -halfTwistSign * (0.95 + 1.35 * b) * Math.PI * rSmooth + time * 0.14 * b;
      const radBraid = 2.48 * (0.42 + 0.58 * smoothstep(0.0, 0.28, Math.abs(s)));
      const xBraid = signSmooth * radBraid * Math.cos(phi);
      const zBraid = signSmooth * radBraid * Math.sin(phi);

      const zArch = archGain * Math.cos(s * Math.PI * 0.5);
      const breathX = Math.sin(time * 1.7 - i * 0.26) * (0.045 + 0.03 * tempRatio);

      // Clean axial separation + subtle lateral recoil when covalent backbone is sheared
      let splitY = 0.0;
      let splitX = 0.0;
      if (this.breakGap > 0.005) {
        const upper = i > activeSplitBp;
        splitY = (upper ? 0.68 : -0.68) * this.breakGap;
        const nearEnd = Math.exp(-Math.pow((i - (activeSplitBp + 0.5)) / 3.8, 2));
        splitX = (upper ? 0.26 : -0.26) * this.breakGap * nearEnd;
      }

      const o = i * 3;
      this.center[o] = lerp(0.0, xBraid, b) + this.uWave[o] + breathX + splitX;
      this.center[o + 1] = lerp(syStraight, yBraid, b) + this.uWave[o + 1] + splitY;
      this.center[o + 2] = lerp(0.0, zBraid, b) + zArch + this.uWave[o + 2];
    }

    // 6. Parallel-Transport (Bishop) Frame (T, N, B) along C(s)
    for (let i = 0; i < N; i++) {
      const i0 = Math.max(0, i - 1) * 3;
      const i1 = Math.min(N - 1, i + 1) * 3;
      const o = i * 3;
      this.tangent[o] = this.center[i1] - this.center[i0];
      this.tangent[o + 1] = this.center[i1 + 1] - this.center[i0 + 1];
      this.tangent[o + 2] = this.center[i1 + 2] - this.center[i0 + 2];
      norm3(this.tangent, o);
    }

    // Seed initial Normal orthogonal to T_0
    let nx = 1, ny = 0, nz = 0;
    const t0x = this.tangent[0], t0y = this.tangent[1], t0z = this.tangent[2];
    if (Math.abs(t0x) > 0.85) { nx = 0; ny = 0; nz = 1; }
    let dot = nx * t0x + ny * t0y + nz * t0z;
    nx -= dot * t0x; ny -= dot * t0y; nz -= dot * t0z;
    let nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen; ny /= nLen; nz /= nLen;
    this.normal[0] = nx; this.normal[1] = ny; this.normal[2] = nz;
    this.binormal[0] = t0y * nz - t0z * ny;
    this.binormal[1] = t0z * nx - t0x * nz;
    this.binormal[2] = t0x * ny - t0y * nx;

    for (let i = 1; i < N; i++) {
      const pO = (i - 1) * 3;
      const o = i * 3;
      this._tmpPrevT[0] = this.tangent[pO];
      this._tmpPrevT[1] = this.tangent[pO + 1];
      this._tmpPrevT[2] = this.tangent[pO + 2];
      this._tmpCurT[0] = this.tangent[o];
      this._tmpCurT[1] = this.tangent[o + 1];
      this._tmpCurT[2] = this.tangent[o + 2];

      const ax = this._tmpPrevT[1] * this._tmpCurT[2] - this._tmpPrevT[2] * this._tmpCurT[1];
      const ay = this._tmpPrevT[2] * this._tmpCurT[0] - this._tmpPrevT[0] * this._tmpCurT[2];
      const az = this._tmpPrevT[0] * this._tmpCurT[1] - this._tmpPrevT[1] * this._tmpCurT[0];
      const sinA = Math.hypot(ax, ay, az);
      const cosA = clamp(
        this._tmpPrevT[0] * this._tmpCurT[0] +
          this._tmpPrevT[1] * this._tmpCurT[1] +
          this._tmpPrevT[2] * this._tmpCurT[2],
        -1,
        1
      );

      let pnx = this.normal[pO], pny = this.normal[pO + 1], pnz = this.normal[pO + 2];
      if (sinA > 1e-5) {
        const kx = ax / sinA, ky = ay / sinA, kz = az / sinA;
        const kDotN = kx * pnx + ky * pny + kz * pnz;
        const cx = ky * pnz - kz * pny;
        const cy = kz * pnx - kx * pnz;
        const cz = kx * pny - ky * pnx;
        const oneMinus = 1 - cosA;
        pnx = pnx * cosA + cx * sinA + kx * kDotN * oneMinus;
        pny = pny * cosA + cy * sinA + ky * kDotN * oneMinus;
        pnz = pnz * cosA + cz * sinA + kz * kDotN * oneMinus;
      }
      // Re-orthogonalize against T_i
      const proj = pnx * this._tmpCurT[0] + pny * this._tmpCurT[1] + pnz * this._tmpCurT[2];
      pnx -= proj * this._tmpCurT[0];
      pny -= proj * this._tmpCurT[1];
      pnz -= proj * this._tmpCurT[2];
      const len = Math.hypot(pnx, pny, pnz) || 1;
      this.normal[o] = pnx / len;
      this.normal[o + 1] = pny / len;
      this.normal[o + 2] = pnz / len;

      this.binormal[o] = this._tmpCurT[1] * this.normal[o + 2] - this._tmpCurT[2] * this.normal[o + 1];
      this.binormal[o + 1] = this._tmpCurT[2] * this.normal[o] - this._tmpCurT[0] * this.normal[o + 2];
      this.binormal[o + 2] = this._tmpCurT[0] * this.normal[o + 1] - this._tmpCurT[1] * this.normal[o];
    }

    // 7. Compute antiparallel B-DNA backbone positions (142° minor groove + cumulative C1-smooth twist + eye bubble)
    const baseTwist = (34.3 * Math.PI) / 180;
    const extraTwistPerBp = (this.deltaTw * 2 * Math.PI) / Math.max(1, N - 1);
    const minorGroove = (142 * Math.PI) / 180;

    // Smoothly turn face-on when melted so the eye bubble reads cleanly without spinning past the camera
    const meltHold = smoothstep(0.08, 0.30, this.meltedFraction);
    const wrapAngle = Math.atan2(Math.sin(this._spinPhase), Math.cos(this._spinPhase));
    const spinRate = lerp(0.14, -wrapAngle * 1.8, meltHold);
    this._spinPhase += spinRate * clampedDt;
    const spin = this._spinPhase + Math.sin(time * 0.45) * 0.07 * meltHold;

    // Cumulative twist integration prevents sawtooth zig-zag kinks at bubble edges
    this._theta[0] = 0.0;
    for (let i = 1; i < N; i++) {
      const opAvg = 0.5 * (this.open[i - 1] + this.open[i]);
      const stepTwist = baseTwist * (1.0 - 0.68 * Math.min(1.0, opAvg * 0.72)) + extraTwistPerBp;
      this._theta[i] = this._theta[i - 1] + stepTwist;
    }
    const midTheta = 0.5 * (this._theta[Math.floor((N - 1) / 2)] + this._theta[Math.ceil((N - 1) / 2)]);
    const baseRad = lerp(1.48, 1.08, this.braidAmount);

    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const op = this.open[i];
      const theta = (this._theta[i] - midTheta) + spin;
      const sepAngle = lerp(minorGroove, Math.PI, smoothstep(0.15, 0.85, op));
      const rad = baseRad + op * 0.64;
      const jitter = op > 0.2 ? Math.sin(time * (5.2 + (i % 4) * 1.1) + i * 1.7) * 0.045 * op : 0;

      const cA = Math.cos(theta), sA = Math.sin(theta);
      const cB = Math.cos(theta + sepAngle), sB = Math.sin(theta + sepAngle);

      this.strandA[o] = this.center[o] + (this.normal[o] * cA + this.binormal[o] * sA) * (rad + jitter);
      this.strandA[o + 1] = this.center[o + 1] + (this.normal[o + 1] * cA + this.binormal[o + 1] * sA) * (rad + jitter);
      this.strandA[o + 2] = this.center[o + 2] + (this.normal[o + 2] * cA + this.binormal[o + 2] * sA) * (rad + jitter);

      this.strandB[o] = this.center[o] + (this.normal[o] * cB + this.binormal[o] * sB) * (rad - jitter);
      this.strandB[o + 1] = this.center[o + 1] + (this.normal[o + 1] * cB + this.binormal[o + 1] * sB) * (rad - jitter);
      this.strandB[o + 2] = this.center[o + 2] + (this.normal[o + 2] * cB + this.binormal[o + 2] * sB) * (rad - jitter);
    }
  }
}

/**
 * WormChainRibbon — Nucleotide-indexed Verlet polymer chain for the emerging
 * single-stranded mRNA ribbon. Indexing directly by nucleotide i ∈ [0, N-1]
 * eliminates 1-bp index shifting and snapping as RNA Pol II advances.
 */
export class WormChainRibbon {
  constructor(maxNodes = DUPLEX_N) {
    this.maxNodes = maxNodes;
    this.pos = new Float32Array(maxNodes * 3);
    this.prev = new Float32Array(maxNodes * 3);
    this.alive = new Uint8Array(maxNodes);
    this.initialized = false;
  }

  reset() {
    this.alive.fill(0);
    this.initialized = false;
  }

  updateTranscript(polBp, targetCurvePts, dt, time) {
    const maxLen = Math.min(this.maxNodes, targetCurvePts.length);
    if (maxLen === 0) return;
    const lastIdx = clamp(Math.floor(polBp), 0, maxLen - 1);
    const cDt = clamp(dt, 0.001, 0.032);
    const dt2 = cDt * cDt;
    const damp = 0.86;
    const pinAge = 5.5;
    const segLen = 0.42;

    if (!this.initialized) {
      this.alive.fill(0);
      this.initialized = true;
    }

    // 1. Seed new nucleotides smoothly onto the analytical guide spline and integrate free tail
    for (let i = 0; i <= lastIdx; i++) {
      const o = i * 3;
      const tp = targetCurvePts[i];
      const age = polBp - i;

      if (!this.alive[i] || age <= pinAge) {
        this.pos[o] = tp[0];
        this.pos[o + 1] = tp[1];
        this.pos[o + 2] = tp[2];
        this.prev[o] = tp[0];
        this.prev[o + 1] = tp[1];
        this.prev[o + 2] = tp[2];
        this.alive[i] = 1;
      } else {
        const freeAge = age - pinAge;
        const freeBlend = smoothstep(0.0, 2.2, freeAge);
        const vx = (this.pos[o] - this.prev[o]) * damp;
        const vy = (this.pos[o + 1] - this.prev[o + 1]) * damp;
        const vz = (this.pos[o + 2] - this.prev[o + 2]) * damp;
        this.prev[o] = this.pos[o];
        this.prev[o + 1] = this.pos[o + 1];
        this.prev[o + 2] = this.pos[o + 2];

        // Gentle spring tether keeps the sweeping ribbon legible while Verlet adds live fluid sway
        const tetherK = lerp(26.0, 7.5, smoothstep(0.0, 14.0, freeAge));
        const swayX = Math.sin(time * 1.9 - i * 0.42) * 1.6 * freeBlend;
        const swayY = Math.cos(time * 1.5 - i * 0.36) * 2.1 * freeBlend;
        const swayZ = Math.sin(time * 1.35 - i * 0.50) * 2.4 * freeBlend;

        const fx = (tp[0] - this.pos[o]) * tetherK + swayX;
        const fy = (tp[1] - this.pos[o + 1]) * tetherK + swayY;
        const fz = (tp[2] - this.pos[o + 2]) * tetherK + swayZ;

        this.pos[o] += vx + fx * dt2;
        this.pos[o + 1] += vy + fy * dt2;
        this.pos[o + 2] += vz + fz * dt2;
      }
    }

    // Deactivate un-synthesized future slots when scrubbing backwards
    for (let i = lastIdx + 1; i < this.maxNodes; i++) {
      this.alive[i] = 0;
    }

    // 2. Distance constraint relaxation outward from pinned exit channel (lastIdx -> 0)
    for (let iter = 0; iter < 4; iter++) {
      for (let i = lastIdx - 1; i >= 0; i--) {
        const ageI = polBp - i;
        if (ageI <= pinAge) {
          const tp = targetCurvePts[i];
          const o = i * 3;
          this.pos[o] = tp[0];
          this.pos[o + 1] = tp[1];
          this.pos[o + 2] = tp[2];
          continue;
        }
        const oA = (i + 1) * 3; // closer to Pol II exit
        const oB = i * 3;       // further toward 5' tip
        const dx = this.pos[oB] - this.pos[oA];
        const dy = this.pos[oB + 1] - this.pos[oA + 1];
        const dz = this.pos[oB + 2] - this.pos[oA + 2];
        const dist = Math.hypot(dx, dy, dz) || 1e-4;
        const relaxW = smoothstep(0.0, 2.2, ageI - pinAge);
        const diff = ((dist - segLen) / dist) * relaxW;
        if (polBp - (i + 1) <= pinAge) {
          this.pos[oB] -= dx * diff;
          this.pos[oB + 1] -= dy * diff;
          this.pos[oB + 2] -= dz * diff;
        } else {
          this.pos[oA] += dx * diff * 0.35;
          this.pos[oA + 1] += dy * diff * 0.35;
          this.pos[oA + 2] += dz * diff * 0.35;
          this.pos[oB] -= dx * diff * 0.65;
          this.pos[oB + 1] -= dy * diff * 0.65;
          this.pos[oB + 2] -= dz * diff * 0.65;
        }
      }
    }
  }
}

/**
 * ProteinFolder — Live off-lattice 3D molecular dynamics with right-handed
 * α-helical hydrogen-bonding springs, chiral dihedral preference, continuous
 * fractional extrusion from the 60S tunnel, hydrophobic collapse, salt bridges,
 * Sickle-Cell sticky-residue tracking, and optical tweezer pulling.
 */
export class ProteinFolder {
  constructor(maxRes = PROTEIN_MAX) {
    this.maxRes = maxRes;
    this.pos = new Float32Array(maxRes * 3);
    this.vel = new Float32Array(maxRes * 3);
    this.force = new Float32Array(maxRes * 3);

    this.codons = [];
    this._lastKey = '';
    this.activeCount = 0;
    this._prevActiveCount = 0;

    // Optical tweezer interaction
    this.grabbedResidue = -1;
    this.grabTarget = new Float32Array([0, 4.5, 0]);

    // Biophysical telemetry
    this.deltaG = 0.0;
    this.rg = 0.0;
    this.hydroContacts = [];
    this.saltBridges = [];
    this.stickyPatch = false;
    this.stickyResidues = [];
    this.stickyCenter = [0, 4.2, 0];
  }

  _resetHelixPositions(codons, count = codons.length) {
    this.codons = codons;
    const total = codons.length;
    const n = clamp(count, 1, total);
    const helixTwist = (100 * Math.PI) / 180; // true right-handed α-helix: 3.6 res/turn
    for (let i = 0; i < total; i++) {
      const o = i * 3;
      const fromTunnel = Math.max(0, n - 1 - i);
      const ang = fromTunnel * helixTwist;
      const rad = fromTunnel === 0 ? 0.08 : fromTunnel === 1 ? 0.42 : 0.78;
      this.pos[o] = Math.cos(ang) * rad;
      this.pos[o + 1] = 2.30 + fromTunnel * 0.44;
      this.pos[o + 2] = -Math.sin(ang) * rad;
      this.vel[o] = 0;
      this.vel[o + 1] = 0;
      this.vel[o + 2] = 0;
    }
    this._prevActiveCount = 0;
  }

  setSequence(codingSeq) {
    if (codingSeq === this._lastKey) return;
    const prevKey = this._lastKey;
    this._lastKey = codingSeq;
    const data = translateCodingSequence(codingSeq);
    this.codons = data.codons;
    if (!prevKey || prevKey.length !== codingSeq.length) {
      this._resetHelixPositions(data.codons, this.activeCount || data.codons.length);
    } else {
      // Gentle energy kick when mutating live so the new fold visibly rearranges
      for (let i = 0; i < this.codons.length; i++) {
        if (prevKey.slice(i * 3, i * 3 + 3) !== codingSeq.slice(i * 3, i * 3 + 3)) {
          const o = i * 3;
          this.vel[o] += (i % 2 === 0 ? 1 : -1) * 1.4;
          this.vel[o + 1] += 1.0;
          this.vel[o + 2] += 1.2;
        }
      }
    }
  }

  unfoldPulse() {
    const n = this.activeCount || this.codons.length;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      this.vel[o] += (i % 2 === 0 ? 1 : -1) * 1.6;
      this.vel[o + 1] += 3.6 + (n - 1 - i) * 0.30;
      this.vel[o + 2] += Math.sin(i * 1.7) * 1.8;
    }
  }

  setGrab(resIdx, x, y, z) {
    this.grabbedResidue = resIdx;
    if (resIdx >= 0) {
      this.grabTarget[0] = x;
      this.grabTarget[1] = y;
      this.grabTarget[2] = z;
    }
  }

  clearGrab() {
    this.grabbedResidue = -1;
  }

  settleInstant(extrudedFloat, time = 1.0) {
    const n = clamp(Math.ceil(extrudedFloat), 2, this.codons.length);
    this._resetHelixPositions(this.codons, n);
    this._prevActiveCount = n;
    for (let s = 0; s < 48; s++) {
      this.step(0.025, extrudedFloat, time + s * 0.025);
    }
  }

  step(dt, extrudedFloat, time) {
    const maxLen = this.codons.length;
    if (maxLen === 0 || extrudedFloat <= 0) {
      this.activeCount = 0;
      this._prevActiveCount = 0;
      this.deltaG = 0;
      this.rg = 0;
      this.hydroContacts.length = 0;
      this.saltBridges.length = 0;
      this.stickyResidues.length = 0;
      this.stickyPatch = false;
      return;
    }

    const ef = clamp(extrudedFloat, 2.0, maxLen);
    const n = clamp(Math.ceil(ef), 2, maxLen);
    const fracRaw = ef - Math.floor(ef);
    const frac = fracRaw < 1e-4 ? 1.0 : fracRaw;

    // Continuous C1 elongation: new residue spawns inside the 60S tunnel and rises smoothly
    if (n > this._prevActiveCount) {
      if (this._prevActiveCount === 0) {
        this._resetHelixPositions(this.codons, n);
      } else {
        for (let i = this._prevActiveCount; i < n; i++) {
          const o = i * 3;
          this.pos[o] = 0.0;
          this.pos[o + 1] = lerp(1.95, 2.35, frac);
          this.pos[o + 2] = 0.0;
          this.vel[o] = 0.0;
          this.vel[o + 1] = 0.45;
          this.vel[o + 2] = 0.0;
        }
      }
    }
    this._prevActiveCount = n;
    this.activeCount = n;

    const totalDt = clamp(dt, 0.004, 0.032);
    const subSteps = 12;
    const dtSub = Math.min(0.004, totalDt / subSteps);
    const anchorNewestY = lerp(1.95, 2.55, frac);
    const anchorPrevY = lerp(2.55, 3.05, frac);
    const coreX = 0.0;
    const coreY = 4.65;
    const coreZ = 0.0;

    for (let st = 0; st < subSteps; st++) {
      this.force.fill(0);

      // Smoothly cross-faded tunnel exit anchors (zero spring snap when n increments!)
      const newestO = (n - 1) * 3;
      const newestK = 80.0 + 45.0 * frac;
      this.force[newestO] += newestK * (0.0 - this.pos[newestO]);
      this.force[newestO + 1] += newestK * (anchorNewestY - this.pos[newestO + 1]);
      this.force[newestO + 2] += newestK * (0.0 - this.pos[newestO + 2]);

      if (n >= 2) {
        const prevO = (n - 2) * 3;
        const prevK = 36.0 * (1.0 - frac * 0.65);
        this.force[prevO] += prevK * (0.18 - this.pos[prevO]);
        this.force[prevO + 1] += prevK * (anchorPrevY - this.pos[prevO + 1]);
        this.force[prevO + 2] += prevK * (0.12 - this.pos[prevO + 2]);
      }

      // Gentle upward clearance & radial solvent preference
      for (let i = 0; i < n - 1; i++) {
        const o = i * 3;
        if (this.pos[o + 1] < 2.95) {
          this.force[o + 1] += (2.95 - this.pos[o + 1]) * 48.0;
        }
        // Subtle vertical alignment keeping the α-helical domain standing proud above 60S
        const fromTunnel = n - 1 - i;
        const targetY = 2.55 + fromTunnel * 0.42;
        this.force[o + 1] += (targetY - this.pos[o + 1]) * 5.2;

        const aa = this.codons[i];
        const rx = this.pos[o] - coreX;
        const ry = this.pos[o + 1] - coreY;
        const rz = this.pos[o + 2] - coreZ;
        const rLen = Math.hypot(rx, ry, rz) || 1e-4;
        const solK = aa.hydrophobicity > 0.2 ? -3.6 * aa.hydrophobicity : 2.6 * Math.abs(aa.hydrophobicity);
        const cap = rLen > 2.35 && solK > 0 ? -2.2 * (rLen - 2.35) : solK;
        this.force[o] += (rx / rLen) * cap;
        this.force[o + 1] += (ry / rLen) * cap * 0.35;
        this.force[o + 2] += (rz / rLen) * cap;

        // Subtle thermal breathing
        this.force[o] += Math.sin(time * 3.4 + i * 2.5 + st * 0.3) * 0.48;
        this.force[o + 2] += Math.cos(time * 3.1 + i * 1.9 + st * 0.3) * 0.48;
      }

      // 1. Covalent peptide bond springs (i .. i+1)
      for (let i = 0; i < n - 1; i++) {
        const oA = i * 3, oB = (i + 1) * 3;
        const dx = this.pos[oB] - this.pos[oA];
        const dy = this.pos[oB + 1] - this.pos[oA + 1];
        const dz = this.pos[oB + 2] - this.pos[oA + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = 175.0 * (d - 0.86) / d;
        this.force[oA] += dx * f; this.force[oA + 1] += dy * f; this.force[oA + 2] += dz * f;
        this.force[oB] -= dx * f; this.force[oB + 1] -= dy * f; this.force[oB + 2] -= dz * f;
      }

      // 2. Angle bend springs (i .. i+2) — Proline forces a crisp β-turn kink
      for (let i = 0; i < n - 2; i++) {
        const oA = i * 3, oB = (i + 2) * 3;
        const r13 = this.codons[i + 1].code === 'Pro' ? 1.16 : 1.34;
        const dx = this.pos[oB] - this.pos[oA];
        const dy = this.pos[oB + 1] - this.pos[oA + 1];
        const dz = this.pos[oB + 2] - this.pos[oA + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = 58.0 * (d - r13) / d;
        this.force[oA] += dx * f; this.force[oA + 1] += dy * f; this.force[oA + 2] += dz * f;
        this.force[oB] -= dx * f; this.force[oB + 1] -= dy * f; this.force[oB + 2] -= dz * f;
      }

      // 3. α-Helical H-bond springs (i .. i+3 and i .. i+4), attenuated at Pro/Gly breakers
      for (let i = 0; i < n - 3; i++) {
        const hasBreaker =
          this.codons[i + 1].code === 'Pro' || this.codons[i + 2].code === 'Pro' ||
          this.codons[i + 1].code === 'Gly' || this.codons[i + 2].code === 'Gly';
        const k14 = hasBreaker ? 9.0 : 36.0;
        const oA = i * 3, oB = (i + 3) * 3;
        const dx = this.pos[oB] - this.pos[oA];
        const dy = this.pos[oB + 1] - this.pos[oA + 1];
        const dz = this.pos[oB + 2] - this.pos[oA + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = k14 * (d - 1.54) / d;
        this.force[oA] += dx * f; this.force[oA + 1] += dy * f; this.force[oA + 2] += dz * f;
        this.force[oB] -= dx * f; this.force[oB + 1] -= dy * f; this.force[oB + 2] -= dz * f;
      }
      for (let i = 0; i < n - 4; i++) {
        const hasBreaker =
          this.codons[i + 1].code === 'Pro' || this.codons[i + 2].code === 'Pro' || this.codons[i + 3].code === 'Pro' ||
          this.codons[i + 1].code === 'Gly' || this.codons[i + 2].code === 'Gly';
        const k15 = hasBreaker ? 5.5 : 22.0;
        const oA = i * 3, oB = (i + 4) * 3;
        const dx = this.pos[oB] - this.pos[oA];
        const dy = this.pos[oB + 1] - this.pos[oA + 1];
        const dz = this.pos[oB + 2] - this.pos[oA + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = k15 * (d - 1.94) / d;
        this.force[oA] += dx * f; this.force[oA + 1] += dy * f; this.force[oA + 2] += dz * f;
        this.force[oB] -= dx * f; this.force[oB + 1] -= dy * f; this.force[oB + 2] -= dz * f;
      }

      // 4. Right-handed chiral dihedral preference (zero net momentum pair force)
      for (let i = 0; i < n - 3; i++) {
        if (this.codons[i + 1].code === 'Pro' || this.codons[i + 2].code === 'Pro') continue;
        const o0 = i * 3, o1 = (i + 1) * 3, o2 = (i + 2) * 3, o3 = (i + 3) * 3;
        const u1x = this.pos[o1] - this.pos[o0];
        const u1y = this.pos[o1 + 1] - this.pos[o0 + 1];
        const u1z = this.pos[o1 + 2] - this.pos[o0 + 2];
        const u2x = this.pos[o2] - this.pos[o1];
        const u2y = this.pos[o2 + 1] - this.pos[o1 + 1];
        const u2z = this.pos[o2 + 2] - this.pos[o1 + 2];
        const u3x = this.pos[o3] - this.pos[o2];
        const u3y = this.pos[o3 + 1] - this.pos[o2 + 1];
        const u3z = this.pos[o3 + 2] - this.pos[o2 + 2];

        const bx = u1y * u2z - u1z * u2y;
        const by = u1z * u2x - u1x * u2z;
        const bz = u1x * u2y - u1y * u2x;
        const bLen = Math.hypot(bx, by, bz);
        const u3Len = Math.hypot(u3x, u3y, u3z);
        if (bLen > 0.05 && u3Len > 0.05) {
          const bnx = bx / bLen, bny = by / bLen, bnz = bz / bLen;
          const proj = (u3x * bnx + u3y * bny + u3z * bnz) / u3Len;
          const fChiral = 18.0 * (0.50 - proj);
          this.force[o3] += bnx * fChiral;
          this.force[o3 + 1] += bny * fChiral;
          this.force[o3 + 2] += bnz * fChiral;
          this.force[o2] -= bnx * fChiral;
          this.force[o2 + 1] -= bny * fChiral;
          this.force[o2 + 2] -= bnz * fChiral;
        }
      }

      // 5. Pairwise steric repulsion (stronger r < 0.98 prevents self-crossing!), hydrophobic collapse & electrostatics
      for (let i = 0; i < n; i++) {
        const aaI = this.codons[i];
        const oI = i * 3;
        for (let j = i + 2; j < n; j++) {
          const aaJ = this.codons[j];
          const oJ = j * 3;
          const dx = this.pos[oJ] - this.pos[oI];
          const dy = this.pos[oJ + 1] - this.pos[oI + 1];
          const dz = this.pos[oJ + 2] - this.pos[oI + 2];
          const r2 = dx * dx + dy * dy + dz * dz + 1e-4;
          const r = Math.sqrt(r2);

          let fScalar = 0.0;
          if (r < 0.98) {
            fScalar -= 165.0 * (0.98 - r);
          }
          if (aaI.group === 'nonpolar' && aaJ.group === 'nonpolar' && r > 1.0 && r < 4.0) {
            const strength = (aaI.hydrophobicity + aaJ.hydrophobicity) * 0.5;
            if (strength > 0) {
              fScalar += 12.5 * strength * smoothstep(4.0, 1.5, r);
            }
          }
          if (aaI.charge !== 0 && aaJ.charge !== 0) {
            const qProd = aaI.charge * aaJ.charge; // +1 repel, -1 attract
            fScalar -= (5.6 * qProd) / (r2 + 0.45);
          }

          const fx = (dx / r) * fScalar;
          const fy = (dy / r) * fScalar;
          const fz = (dz / r) * fScalar;
          this.force[oI] += fx; this.force[oI + 1] += fy; this.force[oI + 2] += fz;
          this.force[oJ] -= fx; this.force[oJ + 1] -= fy; this.force[oJ + 2] -= fz;
        }
      }

      // 6. Optical tweezer spring when user grabs a residue
      if (this.grabbedResidue >= 0 && this.grabbedResidue < n) {
        const gO = this.grabbedResidue * 3;
        this.force[gO] += 185.0 * (this.grabTarget[0] - this.pos[gO]);
        this.force[gO + 1] += 185.0 * (this.grabTarget[1] - this.pos[gO + 1]);
        this.force[gO + 2] += 185.0 * (this.grabTarget[2] - this.pos[gO + 2]);
      }

      // Integrate (overdamped Verlet-Euler with speed clamp)
      const damp = 0.87;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        this.vel[o] = (this.vel[o] + this.force[o] * dtSub) * damp;
        this.vel[o + 1] = (this.vel[o + 1] + this.force[o + 1] * dtSub) * damp;
        this.vel[o + 2] = (this.vel[o + 2] + this.force[o + 2] * dtSub) * damp;
        const sp = Math.hypot(this.vel[o], this.vel[o + 1], this.vel[o + 2]);
        if (sp > 5.0) {
          const s = 5.0 / sp;
          this.vel[o] *= s; this.vel[o + 1] *= s; this.vel[o + 2] *= s;
        }
        this.pos[o] += this.vel[o] * dtSub;
        this.pos[o + 1] += this.vel[o + 1] * dtSub;
        this.pos[o + 2] += this.vel[o + 2] * dtSub;
      }
    }

    // Compute live biophysical fold telemetry (Rg, ΔG, contacts, Sickle-Cell sticky residues)
    let comX = 0, comY = 0, comZ = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      comX += this.pos[o];
      comY += this.pos[o + 1];
      comZ += this.pos[o + 2];
    }
    comX /= n; comY /= n; comZ /= n;

    let rgSum = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const dx = this.pos[o] - comX;
      const dy = this.pos[o + 1] - comY;
      const dz = this.pos[o + 2] - comZ;
      rgSum += dx * dx + dy * dy + dz * dz;
    }
    this.rg = Math.sqrt(rgSum / n) * 4.2;

    this.hydroContacts.length = 0;
    this.saltBridges.length = 0;
    this.stickyResidues.length = 0;
    let deltaG = -0.35 * n;
    let strongHydroCount = 0;
    let strongHydroPairs = 0;
    let sX = 0, sY = 0, sZ = 0;
    const candidateSticky = [];

    for (let i = 0; i < n; i++) {
      const aaI = this.codons[i];
      const oI = i * 3;
      const extrudedI = this.pos[oI + 1] > 2.85;
      const strongI = aaI.group === 'nonpolar' && aaI.hydrophobicity > 0.7 && extrudedI;
      if (strongI) {
        strongHydroCount++;
        candidateSticky.push(i);
        sX += this.pos[oI]; sY += this.pos[oI + 1]; sZ += this.pos[oI + 2];
      }
      for (let j = i + 2; j < n; j++) {
        const aaJ = this.codons[j];
        const oJ = j * 3;
        const r = Math.hypot(
          this.pos[oJ] - this.pos[oI],
          this.pos[oJ + 1] - this.pos[oI + 1],
          this.pos[oJ + 2] - this.pos[oI + 2]
        );
        if (aaI.group === 'nonpolar' && aaJ.group === 'nonpolar' && r < 2.25) {
          this.hydroContacts.push([i, j]);
          deltaG -= 1.10;
        }
        if (strongI && aaJ.group === 'nonpolar' && aaJ.hydrophobicity > 0.7 && this.pos[oJ + 1] > 2.85 && r < 2.85) {
          strongHydroPairs++;
        }
        if (aaI.charge * aaJ.charge < 0 && r < 2.55) {
          this.saltBridges.push([i, j]);
          deltaG -= 1.40;
        }
      }
    }

    this.stickyPatch = strongHydroCount >= 3 && strongHydroPairs >= 2;
    if (this.stickyPatch) {
      for (let k = 0; k < candidateSticky.length; k++) {
        this.stickyResidues.push(candidateSticky[k]);
      }
      deltaG += 1.65 * strongHydroCount;
    }
    if (strongHydroCount > 0) {
      this.stickyCenter[0] = sX / strongHydroCount;
      this.stickyCenter[1] = sY / strongHydroCount;
      this.stickyCenter[2] = sZ / strongHydroCount;
    }
    this.deltaG = deltaG;
  }
}
