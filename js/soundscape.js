/**
 * soundscape.js — Zero-dependency procedural Web Audio molecular soundscape & haptics.
 * Pure Web Audio API synthesis + navigator.vibrate (graceful no-op if unavailable).
 */

const BASE_FREQS = {
  A: 440.0,   // A4
  T: 523.25,  // C5
  G: 587.33,  // D5
  C: 659.25,  // E5
  U: 783.99,  // G5
};

export class MolecularSoundscape {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.master = null;
    this.droneFilter = null;
    this.droneGain = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.lastBaseMs = 0;
    this.lastAnnealMs = 0;
    this.lastGuideMs = 0;
    this.lastHealthState = 'healthy';
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);

      // Subtle Cryo-EM ambient harmonic drone (55 Hz + 82.5 Hz fifth)
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 180;
      this.droneFilter.Q.value = 1.2;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;

      this.droneOscA = this.ctx.createOscillator();
      this.droneOscA.type = 'sine';
      this.droneOscA.frequency.value = 55.0;

      this.droneOscB = this.ctx.createOscillator();
      this.droneOscB.type = 'triangle';
      this.droneOscB.frequency.value = 82.5;

      this.droneOscA.connect(this.droneFilter);
      this.droneOscB.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      this.droneOscA.start();
      this.droneOscB.start();
      return true;
    } catch (_) {
      this.ctx = null;
      return false;
    }
  }

  // Called on first user gesture so browser autoplay policies unlock AudioContext seamlessly
  unlock() {
    if (!this.enabled) return false;
    if (!this._ensureContext()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _vibrate(pattern) {
    if (!this.enabled) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (_) {}
  }

  _tone(freq, { type = 'sine', gain = 0.055, attack = 0.006, decay = 0.18, delay = 0, endFreq = null } = {}) {
    if (!this.enabled || !this.ctx || !this.master) return;
    if (this.ctx.state === 'suspended') return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + attack + decay);
      }
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
      osc.connect(env);
      env.connect(this.master);
      osc.start(now);
      osc.stop(now + attack + decay + 0.03);
    } catch (_) {}
  }

  setEnabled(val, { chime = true } = {}) {
    const next = Boolean(val);
    this.enabled = next;
    if (next) {
      if (!this._ensureContext()) {
        this.enabled = false;
        return false;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (chime) {
        this._tone(329.63, { gain: 0.04, decay: 0.28, delay: 0.0 });
        this._tone(440.0, { gain: 0.04, decay: 0.34, delay: 0.06 });
        this._tone(659.25, { gain: 0.035, decay: 0.42, delay: 0.12 });
        this._vibrate(10);
      }
    } else if (this.ctx && this.droneGain) {
      const now = this.ctx.currentTime;
      this.droneGain.gain.cancelScheduledValues(now);
      this.droneGain.gain.setTargetAtTime(0.0, now, 0.08);
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled, { chime: true });
  }

  updateContinuous({ playing = true, sigma = 0, tempNorm = 0.2, mode = 'supercoil', healthState = 'healthy', stickyPatch = false } = {}) {
    this.lastHealthState = healthState;
    if (!this.ctx || !this.droneGain || !this.droneFilter || !this.droneOscA || !this.droneOscB) return;
    const now = this.ctx.currentTime;
    if (!this.enabled || !playing) {
      this.droneGain.gain.setTargetAtTime(0.0, now, 0.12);
      return;
    }
    const tension = Math.min(1, Math.abs(sigma) / 0.14);
    const heat = mode === 'melt' ? tempNorm : tempNorm * 0.35;
    const baseHz = 55.0 + tension * 11.0 + heat * 8.0;
    const ratio = healthState === 'mutated' ? 1.414 : healthState === 'warn' ? 1.46 : 1.5;
    const throb = healthState === 'mutated' && stickyPatch ? Math.sin(now * Math.PI * 4.4) * 32 : 0;
    this.droneOscA.frequency.setTargetAtTime(baseHz, now, 0.15);
    this.droneOscB.frequency.setTargetAtTime(baseHz * ratio, now, 0.22);
    this.droneFilter.frequency.setTargetAtTime(Math.max(90, 160 + tension * 160 + heat * 240 + throb), now, 0.15);
    this.droneGain.gain.setTargetAtTime(0.022 + tension * 0.008 + heat * 0.008, now, 0.20);
  }

  playBase(baseChar, force = false) {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (!force && nowMs - this.lastBaseMs < 95) return;
    this.lastBaseMs = nowMs;
    const f = BASE_FREQS[baseChar] || 440.0;
    this._tone(f, { type: 'sine', gain: 0.052, attack: 0.006, decay: 0.18 });
    this._tone(f * 2.0, { type: 'sine', gain: 0.014, attack: 0.005, decay: 0.11 });
  }

  playSlipGlitch() {
    if (!this.enabled) return;
    this._tone(523.25, { type: 'triangle', gain: 0.055, attack: 0.004, decay: 0.22, endFreq: 466.16 });
    this._tone(293.66, { type: 'triangle', gain: 0.046, attack: 0.006, decay: 0.24, delay: 0.02, endFreq: 277.18 });
    this._vibrate([12, 24, 14]);
  }

  playGuideTick(idx = 0) {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastGuideMs < 65) return;
    this.lastGuideMs = nowMs;
    const freq = 620 + Math.min(14, Math.max(0, idx)) * 34;
    this._tone(freq, { type: 'sine', gain: 0.022, attack: 0.003, decay: 0.075 });
  }

  playLigaseWeld() {
    if (!this.enabled) return;
    this._tone(330, { type: 'sine', gain: 0.048, attack: 0.012, decay: 0.34, endFreq: 660 });
    this._tone(495, { type: 'sine', gain: 0.032, attack: 0.014, decay: 0.36, delay: 0.045, endFreq: 990 });
    this._vibrate([10, 18, 16]);
  }

  playPluck(sigma = 0) {
    if (!this.enabled) return;
    const root = 115 + Math.min(1, Math.abs(sigma) / 0.15) * 50;
    this._tone(root, { type: 'triangle', gain: 0.095, attack: 0.005, decay: 0.36, endFreq: root * 0.94 });
    this._tone(root * 2.0, { type: 'sine', gain: 0.032, attack: 0.004, decay: 0.22 });
    this._vibrate(10);
  }

  playTopoRelax() {
    if (!this.enabled) return;
    this._tone(880, { type: 'sine', gain: 0.058, attack: 0.008, decay: 0.44, endFreq: 440 });
    this._tone(659.25, { type: 'sine', gain: 0.038, attack: 0.01, decay: 0.48, delay: 0.06, endFreq: 329.63 });
    this._vibrate(14);
  }

  playAnnealFlash() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastAnnealMs < 180) return;
    this.lastAnnealMs = nowMs;
    this._tone(1046.5, { type: 'sine', gain: 0.028, attack: 0.008, decay: 0.28 });
    this._tone(1318.5, { type: 'sine', gain: 0.022, attack: 0.008, decay: 0.32, delay: 0.04 });
  }

  playTweezerGrab() {
    if (!this.enabled) return;
    this._tone(587.33, { type: 'sine', gain: 0.042, attack: 0.004, decay: 0.09 });
    this._vibrate(8);
  }

  playTweezerRelease() {
    if (!this.enabled) return;
    [440.0, 554.37, 659.25].forEach((f, i) => {
      this._tone(f, { type: 'sine', gain: 0.042, attack: 0.008, decay: 0.26, delay: i * 0.055 });
    });
  }

  playCrisprLock() {
    if (!this.enabled) return;
    this._tone(220.0, { type: 'triangle', gain: 0.055, attack: 0.01, decay: 0.16, endFreq: 330.0 });
    this._vibrate(10);
  }

  playCrisprCut() {
    if (!this.enabled) return;
    // Twin HNH + RuvC glass snips (35ms apart)
    this._tone(1180, { type: 'triangle', gain: 0.068, attack: 0.003, decay: 0.11, delay: 0.0, endFreq: 310 });
    this._tone(980, { type: 'triangle', gain: 0.062, attack: 0.003, decay: 0.13, delay: 0.035, endFreq: 240 });
    this._vibrate([14, 26, 18]);
  }

  playHdrRepair() {
    if (!this.enabled) return;
    [349.23, 440.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      this._tone(f, { type: 'sine', gain: 0.038, attack: 0.015, decay: 0.58, delay: i * 0.048 });
    });
    this._vibrate([12, 20, 24]);
  }
}
