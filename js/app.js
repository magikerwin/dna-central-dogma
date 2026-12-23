/**
 * app.js — Interactive DNA-SIM v5 controller:
 *   - 6 biophysical modes with unobstructed bezel stage, context-aware deck & Full Tour
 *   - Procedural Web Audio soundscape + haptics, depth parallax & active-site macro follow
 *   - Projected collision-free 3D landmark pins & Fullscreen Cinema Mode
 *   - Native 2-finger pinch-to-zoom + Optical Tweezers + live CRISPR HDR Repair
 */

import {
  BASES,
  BASE_META,
  CHAPTERS,
  SEQUENCE_PRESETS,
  analyzeMutations,
  translateCodingSequence,
} from './biology.js?v=5.1';
import { MolecularRenderer } from './gl-renderer.js?v=5.1';
import { DnaSimulation } from './dna-sim.js?v=5.1';
import { MolecularSoundscape } from './soundscape.js?v=5.1';

const MIN_CAM_DIST = 7.2;
const MAX_CAM_DIST = 32.0;

const canvas = document.getElementById('dna-canvas');
const stageModule = document.getElementById('stage-module');
const viewportWrap = document.getElementById('viewport-wrap');
const stageVeil = document.getElementById('stage-veil');
const pinLayer = document.getElementById('pin-layer');
const fpsLabel = document.getElementById('fps-readout');
const modeLabel = document.getElementById('engine-readout');

// HUD elements
const hudKicker = document.getElementById('hud-kicker');
const hudTitle = document.getElementById('hud-title');
const hudDetail = document.getElementById('hud-detail');
const captionText = document.getElementById('caption-text');
const captionStep = document.getElementById('caption-step');
const bpInspector = document.getElementById('bp-inspector');

// Tools
const xRayBtn = document.getElementById('xray-btn');
const pinsBtn = document.getElementById('pins-btn');
const soundBtn = document.getElementById('sound-btn');
const zoomInBtn = document.getElementById('zoom-in-btn');
const zoomOutBtn = document.getElementById('zoom-out-btn');
const resetCamBtn = document.getElementById('reset-cam-btn');
const cinemaBtn = document.getElementById('cinema-btn');

// Mode selector
const chapterBtns = Array.from(document.querySelectorAll('[data-chapter]'));
const tourBtns = Array.from(document.querySelectorAll('[data-tour-toggle]'));

// Context-aware deck panels
const deckSupercoil = document.getElementById('deck-supercoil');
const deckMelt = document.getElementById('deck-melt');
const deckTimeline = document.getElementById('deck-timeline');

// Supercoil controls
const sigmaSlider = document.getElementById('sigma-slider');
const sigmaReadout = document.getElementById('sigma-readout');
const topoBtn = document.getElementById('topo-btn');
const pluckCoilBtn = document.getElementById('pluck-coil-btn');
const topoTelemetry = document.getElementById('topo-telemetry');

// Melt controls
const tempSlider = document.getElementById('temp-slider');
const tempReadout = document.getElementById('temp-readout');
const pcrBtn = document.getElementById('pcr-btn');
const pluckMeltBtn = document.getElementById('pluck-melt-btn');
const meltTelemetry = document.getElementById('melt-telemetry');

// Timeline / Folding / CRISPR controls
const playBtn = document.getElementById('play-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const scrubber = document.getElementById('scrubber');
const timeReadout = document.getElementById('time-readout');
const speedBtns = Array.from(document.querySelectorAll('[data-speed]'));
const unfoldBtn = document.getElementById('unfold-btn');
const crisprRepairBtn = document.getElementById('crispr-repair-btn');

// Mutation Lab
const presetBtns = Array.from(document.querySelectorAll('[data-preset]'));
const mutatePresetBtn = document.getElementById('mutate-preset-btn');
const resetSeqBtn = document.getElementById('reset-seq-btn');
const mutBadge = document.getElementById('mut-badge');
const mutSummary = document.getElementById('mut-summary');
const geneNote = document.getElementById('gene-note');
const codonStrip = document.getElementById('codon-strip');

const renderer = new MolecularRenderer(canvas);
const sim = new DnaSimulation();
const sound = new MolecularSoundscape();

if (modeLabel) {
  modeLabel.textContent = renderer.mode === 'webgl2' ? 'WEBGL2 · SDF' : '3D CANVAS';
}

// Pre-allocated 3D landmark pin DOM pool (zero innerHTML / allocations inside rAF)
const pinPool = [];
if (pinLayer) {
  for (let i = 0; i < 3; i++) {
    const el = document.createElement('div');
    el.className = 'pin-callout is-right';
    el.dataset.tone = 'cyan';
    const dot = document.createElement('span');
    dot.className = 'pin-dot';
    const leader = document.createElement('span');
    leader.className = 'pin-leader';
    const pill = document.createElement('span');
    pill.className = 'pin-pill';
    el.appendChild(dot);
    el.appendChild(leader);
    el.appendChild(pill);
    pinLayer.appendChild(el);
    pinPool.push({ el, pill, lastText: '', lastTone: 'cyan', lastLeft: false, visible: false });
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const state = {
  chapterIdx: 0,
  progress: 0.54,
  tourPhase: 0.0,
  tourTopoFired: false,
  playing: true,
  speed: 1.0,
  autoTour: false,
  xRay: true,
  xRayBlend: 1.0,
  showPins: true,
  cinema: false,
  simTime: 0.8,
  presetId: 'hemoglobin',
  codingSeq: SEQUENCE_PRESETS.hemoglobin.coding,
  selectedBp: -1,
  transitionTimer: 0,
  pendingChapterIdx: -1,

  // Smooth orbital camera + subtle hover/gyro micro-parallax
  camYaw: CHAPTERS[0].camera.yaw,
  camPitch: CHAPTERS[0].camera.pitch,
  camDist: CHAPTERS[0].camera.dist,
  camTargetY: CHAPTERS[0].camera.targetY,
  targetYaw: CHAPTERS[0].camera.yaw,
  targetPitch: CHAPTERS[0].camera.pitch,
  targetDist: CHAPTERS[0].camera.dist,
  targetY: CHAPTERS[0].camera.targetY,
  parallaxYaw: 0.0,
  parallaxPitch: 0.0,
  gyroBaseBeta: null,
  gyroBaseGamma: null,
  userOrbited: false,
  macroBypass: false,
  lastFocusY: 0.0,

  cssW: 800,
  cssH: 450,
  inView: true,
  docHidden: false,
  rafId: 0,
  lastTs: 0,

  lastCaption: '',
  lastDetail: '',
  lastActiveCodon: -1,
  lastPct: -1,
  lastSoundBp: -1,
  lastSoundCodon: -1,
  lastCrisprPhase: '',
  visiblePinCount: 0,
  fpsFrames: 0,
  fpsAccum: 0,
};

let codonCells = [];

function measureViewport() {
  const rect = viewportWrap.getBoundingClientRect();
  state.cssW = Math.max(1, rect.width);
  state.cssH = Math.max(1, rect.height);
  renderer.resize(state.cssW, state.cssH);
}

const ro = new ResizeObserver(() => measureViewport());
ro.observe(viewportWrap);
window.addEventListener('resize', measureViewport, { passive: true });
measureViewport();

const io = new IntersectionObserver(
  (entries) => {
    state.inView = entries[0]?.isIntersecting ?? true;
    syncLoopState();
  },
  { threshold: 0.02 }
);
io.observe(viewportWrap);

document.addEventListener('visibilitychange', () => {
  state.docHidden = document.hidden;
  syncLoopState();
});

function syncCrisprButton() {
  if (!crisprRepairBtn) return;
  const preset = SEQUENCE_PRESETS[state.presetId];
  const isMutated = state.codingSeq !== preset.coding;
  crisprRepairBtn.textContent = isMutated ? 'HDR Repair WT' : 'Inject Target Edit';
}

function syncDeckPanels() {
  const id = CHAPTERS[state.chapterIdx].id;
  deckSupercoil.classList.toggle('is-visible', id === 'supercoil');
  deckMelt.classList.toggle('is-visible', id === 'melt');
  deckTimeline.classList.toggle('is-visible', id !== 'supercoil' && id !== 'melt');
  unfoldBtn.style.display = id === 'translate' ? 'inline-flex' : 'none';
  if (crisprRepairBtn) {
    crisprRepairBtn.style.display = id === 'crispr' ? 'inline-flex' : 'none';
    syncCrisprButton();
  }
}

function syncTourButtons() {
  tourBtns.forEach((btn) => {
    btn.classList.toggle('is-on', state.autoTour);
    btn.textContent = state.autoTour ? 'Tour: On' : 'Tour: Off';
  });
}

function requestGyroIfNeeded() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().catch(() => {});
  }
}

function setCinema(val) {
  state.cinema = Boolean(val);
  if (stageModule) {
    stageModule.classList.toggle('is-cinema', state.cinema);
    if (state.cinema && stageModule.requestFullscreen && !document.fullscreenElement) {
      stageModule.requestFullscreen().catch(() => {});
    } else if (!state.cinema && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }
  if (cinemaBtn) {
    cinemaBtn.classList.toggle('is-cinema-on', state.cinema);
    cinemaBtn.setAttribute('aria-pressed', state.cinema ? 'true' : 'false');
    cinemaBtn.textContent = state.cinema ? '✕' : '⛶';
  }
  window.setTimeout(() => measureViewport(), 40);
}

const pinProj = { x: 0, y: 0, depth: 0, visible: false };
const pinUsedYs = [];

function updatePins() {
  if (!pinPool.length) return;
  if (!state.showPins) {
    for (let i = 0; i < pinPool.length; i++) {
      if (pinPool[i].visible) {
        pinPool[i].el.style.opacity = '0';
        pinPool[i].visible = false;
      }
    }
    state.visiblePinCount = 0;
    return;
  }

  const maxPins = state.cssW < 480 ? 2 : 3;
  const lms = sim.landmarks;
  pinUsedYs.length = 0;
  let slot = 0;

  for (let i = 0; i < lms.length && slot < maxPins && slot < pinPool.length; i++) {
    const lm = lms[i];
    renderer.project(lm.x, lm.y, lm.z, pinProj);
    if (!pinProj.visible) continue;

    let sx = clamp(pinProj.x, 18, state.cssW - 18);
    let sy = clamp(pinProj.y, 26, state.cssH - 26);

    // Push slightly outward cleanly & skip overlapping secondary pins
    let overlaps = false;
    for (let u = 0; u < pinUsedYs.length; u++) {
      if (Math.abs(sy - pinUsedYs[u]) < 42) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    pinUsedYs.push(sy);

    // Pick side negative space so pills never cover the central DNA/enzyme or clip past edges
    let placeLeft = sx < state.cssW * 0.48;
    if (placeLeft && sx < 138) placeLeft = false;
    if (!placeLeft && sx > state.cssW - 148) placeLeft = true;

    const node = pinPool[slot];
    if (node.lastText !== lm.label) {
      node.pill.textContent = lm.label;
      node.lastText = lm.label;
    }
    if (node.lastTone !== lm.tone) {
      node.el.dataset.tone = lm.tone;
      node.lastTone = lm.tone;
    }
    if (node.lastLeft !== placeLeft) {
      node.el.classList.toggle('is-left', placeLeft);
      node.el.classList.toggle('is-right', !placeLeft);
      node.lastLeft = placeLeft;
    }
    const tx = placeLeft ? `calc(${sx.toFixed(1)}px - 100% + 3px)` : `${(sx - 3).toFixed(1)}px`;
    node.el.style.transform = `translate3d(${tx}, calc(${sy.toFixed(1)}px - 50%), 0)`;
    node.el.style.opacity = '1';
    node.visible = true;
    slot++;
  }

  for (let i = slot; i < pinPool.length; i++) {
    if (pinPool[i].visible) {
      pinPool[i].el.style.opacity = '0';
      pinPool[i].visible = false;
    }
  }
  state.visiblePinCount = slot;
}

/**
 * Smoothly transitions between modes:
 *  - Twist (0) <-> Melt (1): shares live DuplexPhysics molecule -> zero veil, continuous morph!
 *  - All other transitions: smooth 210ms Cryo-EM optical veil crossfade + camera glide.
 */
function cancelTransitionVeil() {
  if (state.transitionTimer) {
    clearTimeout(state.transitionTimer);
    state.transitionTimer = 0;
  }
  state.pendingChapterIdx = -1;
  if (stageVeil) stageVeil.classList.remove('is-fading');
}

function transitionToChapter(nextIdx, resetProgress = true, instant = false) {
  const targetIdx = (nextIdx + CHAPTERS.length) % CHAPTERS.length;
  const prevIdx = state.chapterIdx;
  const isPhysicsMorph =
    (prevIdx === 0 && targetIdx === 1) || (prevIdx === 1 && targetIdx === 0);

  // Never cancel and restart an in-flight crossfade to the exact same destination
  if (!instant && state.transitionTimer && state.pendingChapterIdx === targetIdx) {
    return;
  }

  cancelTransitionVeil();

  if (instant || isPhysicsMorph || !stageVeil || prevIdx === targetIdx) {
    applyChapterImmediate(targetIdx, resetProgress);
    return;
  }

  // Smooth Cryo-EM optical crossfade
  state.pendingChapterIdx = targetIdx;
  stageVeil.classList.add('is-fading');
  state.transitionTimer = window.setTimeout(() => {
    applyChapterImmediate(targetIdx, resetProgress);
    state.transitionTimer = window.setTimeout(() => {
      if (stageVeil) stageVeil.classList.remove('is-fading');
      state.transitionTimer = 0;
      state.pendingChapterIdx = -1;
    }, 35);
  }, 190);
}

function applyChapterImmediate(idx, resetProgress = true) {
  state.chapterIdx = (idx + CHAPTERS.length) % CHAPTERS.length;
  const ch = CHAPTERS[state.chapterIdx];
  state.lastSoundBp = -1;
  state.lastSoundCodon = -1;
  state.lastCrisprPhase = '';
  state.macroBypass = false;

  if (resetProgress) {
    if (ch.id === 'translate') {
      state.progress = state.autoTour ? 0.06 : 0.88;
      if (state.autoTour) sim.folder._prevActiveCount = 0;
    } else if (ch.id === 'crispr') {
      state.progress = state.autoTour ? 0.04 : 0.68;
    } else if (ch.id === 'replicate' || ch.id === 'transcribe') {
      state.progress = state.autoTour ? 0.08 : 0.56;
      if (ch.id === 'transcribe') sim.mrnaTail.reset();
    } else {
      state.progress = 0.0;
    }
  }

  state.tourPhase = 0.0;
  state.tourTopoFired = false;
  state.selectedBp = -1;
  sim.folder.clearGrab();
  bpInspector.classList.remove('is-visible');

  // Smooth biophysical handoffs between Twist <-> Melt -> Machinery
  if (ch.id === 'melt') {
    // Unwind any supercoiling smoothly when entering Melt so TATA bubbles open cleanly
    sim.duplex.setTargetSigma(0.0);
    sigmaSlider.value = '0';
    sigmaReadout.textContent = '+0.000';
    if (!state.autoTour && sim.duplex.targetTempC < 42 && !sim.duplex.pcrCycling) {
      sim.duplex.setTargetTemp(72);
      tempSlider.value = '72';
      tempReadout.textContent = '72°C';
    }
  } else if (ch.id === 'supercoil') {
    sim.duplex.pcrCycling = false;
    pcrBtn.classList.remove('is-on');
    pcrBtn.setAttribute('aria-pressed', 'false');
    sim.duplex.setTargetTemp(37.0);
    tempSlider.value = '37';
    tempReadout.textContent = '37°C';
  } else {
    sim.duplex.pcrCycling = false;
    pcrBtn.classList.remove('is-on');
    pcrBtn.setAttribute('aria-pressed', 'false');
    sim.duplex.setTargetSigma(0.0);
    sim.duplex.setTargetTemp(37.0);
  }

  state.targetYaw = ch.camera.yaw;
  state.targetPitch = ch.camera.pitch;
  state.targetDist = state.cssW < 520 ? ch.camera.dist * 1.15 : ch.camera.dist;
  state.targetY = ch.camera.targetY;
  state.userOrbited = false;

  chapterBtns.forEach((btn, i) => {
    const active = i === state.chapterIdx;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  hudKicker.textContent = ch.kicker;
  hudTitle.textContent = `${ch.num} · ${ch.title}`;
  captionStep.textContent = `${ch.num} / 0${CHAPTERS.length}`;
  syncDeckPanels();
  state.lastCaption = '';
  updateCaptionAndScrubber();
  renderOnce();
}

function updateCaptionAndScrubber() {
  const ch = CHAPTERS[state.chapterIdx];
  let activeCap = ch.captions[0].text;
  if (ch.id === 'supercoil') {
    if (sim.duplex.topoTimer > 0.05) activeCap = ch.captions[2].text;
    else if (sim.duplex.sigma < -0.04) activeCap = ch.captions[1].text;
    else activeCap = ch.captions[0].text;
  } else if (ch.id === 'melt') {
    if (sim.duplex.pcrCycling) activeCap = ch.captions[2].text;
    else if (state.presetId === 'tata') activeCap = ch.captions[1].text;
    else activeCap = ch.captions[0].text;
  } else {
    for (let i = 0; i < ch.captions.length; i++) {
      if (state.progress >= ch.captions[i].at) activeCap = ch.captions[i].text;
    }
  }
  if (activeCap !== state.lastCaption) {
    captionText.textContent = activeCap;
    state.lastCaption = activeCap;
  }

  const pct = Math.round(state.progress * 100);
  if (pct !== state.lastPct) {
    scrubber.value = String(Math.round(state.progress * 1000));
    timeReadout.textContent = `${pct}%`;
    state.lastPct = pct;
  }
}

// ── Live 36-bp Sequence & Mutation Lab ──
function renderMutationLab() {
  const preset = SEQUENCE_PRESETS[state.presetId];
  const data = translateCodingSequence(state.codingSeq);
  const analysis = analyzeMutations(preset.coding, state.codingSeq);

  mutBadge.textContent = analysis.status;
  mutBadge.setAttribute('data-tone', analysis.badgeTone);
  mutSummary.textContent = analysis.summary;
  geneNote.textContent = `${preset.gene} — ${preset.note}`;
  mutatePresetBtn.textContent = preset.mutationPreset.label;

  presetBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.preset === state.presetId);
  });

  sim.duplex.setSequence(state.codingSeq);
  sim.folder.setSequence(state.codingSeq);

  codonStrip.textContent = '';
  codonCells = [];

  for (let c = 0; c < data.codons.length; c++) {
    const codon = data.codons[c];
    const cell = document.createElement('div');
    cell.className = 'codon-cell' + (codon.translated ? '' : ' is-stopped');

    const idxEl = document.createElement('span');
    idxEl.className = 'codon-idx';
    idxEl.textContent = `C${c + 1}`;
    cell.appendChild(idxEl);

    const baseRow = document.createElement('div');
    baseRow.className = 'base-row';

    for (let k = 0; k < 3; k++) {
      const basePos = c * 3 + k;
      const ch = state.codingSeq[basePos];
      const wildCh = preset.coding[basePos];

      const keyBtn = document.createElement('button');
      keyBtn.type = 'button';
      keyBtn.className = 'base-key' + (ch !== wildCh ? ' is-mutated' : '');
      keyBtn.dataset.base = ch;
      keyBtn.title = `Base #${basePos + 1} (${BASE_META[ch].name}) — tap to mutate`;
      keyBtn.textContent = ch;
      keyBtn.addEventListener('click', () => {
        const nextBase = BASES[(BASES.indexOf(ch) + 1) % BASES.length];
        state.codingSeq =
          state.codingSeq.slice(0, basePos) + nextBase + state.codingSeq.slice(basePos + 1);
        state.selectedBp = basePos;
        sound.playBase(nextBase, true);
        renderMutationLab();
        renderOnce();
      });
      baseRow.appendChild(keyBtn);
    }
    cell.appendChild(baseRow);

    const rnaEl = document.createElement('div');
    rnaEl.className = 'mrna-triplet';
    for (let k = 0; k < 3; k++) {
      const rch = codon.codon[k];
      if (rch === 'U') {
        const span = document.createElement('span');
        span.className = 'u-char';
        span.textContent = 'U';
        rnaEl.appendChild(span);
      } else {
        rnaEl.appendChild(document.createTextNode(rch));
      }
    }
    cell.appendChild(rnaEl);

    const aaEl = document.createElement('div');
    aaEl.className = 'aa-chip';
    aaEl.style.background = codon.hex;
    if (codon.group === 'nonpolar') aaEl.style.color = '#14151a';
    aaEl.textContent = codon.code;
    aaEl.title = `${codon.full} (${codon.groupLabel})`;
    cell.appendChild(aaEl);

    codonStrip.appendChild(cell);
    codonCells.push(cell);
  }
  state.lastActiveCodon = -1;
  syncCrisprButton();
}

// ── Multi-Touch Pinch-to-Zoom + Direct 3D Pluck / Optical Tweezer / Orbit ──
const activePointers = new Map();
let dragMode = 'none'; // 'orbit' | 'pluck' | 'tweezer' | 'pinch'
let dragMoved = false;
let grabIndex = -1;
let grabOrigin = [0, 0, 0];
let grabScreenStart = [0, 0];
let lastX = 0;
let lastY = 0;
let pinchStartSpan = 100;
let pinchStartDist = 20;
const projTmp = { x: 0, y: 0, depth: 0, visible: false };

function getPinchSpan() {
  const pts = Array.from(activePointers.values());
  if (pts.length < 2) return 100;
  return Math.max(20, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
}

// Prevent iOS/Safari browser-level zoom when 2 fingers touch the 3D canvas
canvas.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length >= 2) {
      e.preventDefault();
    }
  },
  { passive: false }
);

canvas.addEventListener('pointerdown', (e) => {
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pointerType: e.pointerType });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {}

  // Two-finger pinch-in / pinch-out zoom!
  if (activePointers.size === 2) {
    sim.folder.clearGrab();
    dragMode = 'pinch';
    dragMoved = true;
    grabIndex = -1;
    pinchStartSpan = getPinchSpan();
    pinchStartDist = state.targetDist;
    return;
  }

  if (activePointers.size > 2) return;

  const rect = canvas.getBoundingClientRect();
  const lx = e.clientX - rect.left;
  const ly = e.clientY - rect.top;
  lastX = e.clientX;
  lastY = e.clientY;
  grabScreenStart[0] = lx;
  grabScreenStart[1] = ly;
  dragMoved = false;

  let best = null;
  let bestDist = 32;
  for (let i = 0; i < sim.hitTargets.length; i++) {
    const ht = sim.hitTargets[i];
    renderer.project(ht.x, ht.y, ht.z, projTmp);
    if (!projTmp.visible) continue;
    const d = Math.hypot(projTmp.x - lx, projTmp.y - ly);
    if (d < bestDist) {
      bestDist = d;
      best = ht;
    }
  }

  if (best && best.kind === 'residue') {
    dragMode = 'tweezer';
    grabIndex = best.resIndex;
    grabOrigin = [best.x, best.y, best.z];
    sim.folder.setGrab(grabIndex, best.x, best.y, best.z);
    sound.playTweezerGrab();
    bpInspector.textContent = `OPTICAL TWEEZER · ${best.label}`;
    bpInspector.classList.add('is-visible');
  } else if (best && best.kind === 'bp' && e.pointerType !== 'touch') {
    dragMode = 'pluck';
    grabIndex = best.bpIndex;
    state.selectedBp = best.bpIndex;
    grabOrigin = [best.x, best.y, best.z];
  } else {
    dragMode = 'orbit';
    grabIndex = -1;
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pointerType: e.pointerType });

  if (activePointers.size >= 2 && dragMode === 'pinch') {
    const currentSpan = getPinchSpan();
    const ratio = pinchStartSpan / currentSpan;
    state.targetDist = clamp(pinchStartDist * ratio, MIN_CAM_DIST, MAX_CAM_DIST);
    if (!state.playing) renderOnce();
    return;
  }

  if (dragMode === 'none' || activePointers.size !== 1) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
  lastX = e.clientX;
  lastY = e.clientY;

  if (dragMode === 'tweezer' && grabIndex >= 0) {
    const rect = canvas.getBoundingClientRect();
    const totalDx = (e.clientX - rect.left) - grabScreenStart[0];
    const totalDy = (e.clientY - rect.top) - grabScreenStart[1];
    const scale = state.camDist * 0.0028;
    const rightX = Math.cos(state.camYaw);
    const rightZ = -Math.sin(state.camYaw);
    sim.folder.setGrab(
      grabIndex,
      grabOrigin[0] + rightX * totalDx * scale,
      grabOrigin[1] - totalDy * scale,
      grabOrigin[2] + rightZ * totalDx * scale
    );
  } else if (dragMode === 'pluck' && grabIndex >= 0) {
    const scale = state.camDist * 0.0022;
    const rightX = Math.cos(state.camYaw);
    const rightZ = -Math.sin(state.camYaw);
    sim.duplex.applyPluck(grabIndex, rightX * dx * scale, -dy * scale * 0.5, rightZ * dx * scale);
  } else if (dragMode === 'orbit') {
    state.userOrbited = true;
    state.targetYaw -= dx * 0.0085;
    state.targetPitch = clamp(state.targetPitch + dy * 0.0065, -0.72, 0.78);
  }
  if (!state.playing) renderOnce();
});

function releasePointer(e) {
  const wasSingle = activePointers.size === 1;
  activePointers.delete(e.pointerId);

  // Cleanly hand off from 2-finger pinch back to 1-finger orbit without camera jump
  if (activePointers.size === 1) {
    const rem = Array.from(activePointers.values())[0];
    lastX = rem.x;
    lastY = rem.y;
    dragMode = 'orbit';
    dragMoved = true;
    return;
  }

  if (wasSingle && !dragMoved && dragMode !== 'pinch') {
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    let best = null;
    let bestDist = 34;
    for (let i = 0; i < sim.hitTargets.length; i++) {
      const ht = sim.hitTargets[i];
      renderer.project(ht.x, ht.y, ht.z, projTmp);
      if (!projTmp.visible) continue;
      const d = Math.hypot(projTmp.x - lx, projTmp.y - ly);
      if (d < bestDist) {
        bestDist = d;
        best = ht;
      }
    }
    if (best && best.kind === 'bp') {
      state.selectedBp = best.bpIndex;
      const pairChar = best.hBonds === 3 ? '≡' : '=';
      const openTxt = best.open > 0.45 ? ' · MELTED' : '';
      bpInspector.textContent = `BP #${best.bpIndex + 1} · ${best.baseA}${pairChar}${best.baseB} (${best.hBonds}H) · C${best.codonIndex + 1}${openTxt}`;
      bpInspector.classList.add('is-visible');
      sim.duplex.pluckImpulse(best.bpIndex, 1.15);
      sound.playBase(best.baseA, true);
      sound.playPluck(sim.duplex.sigma);
    } else if (best && best.kind === 'residue') {
      bpInspector.textContent = `RESIDUE ${best.label}`;
      bpInspector.classList.add('is-visible');
    } else {
      state.selectedBp = -1;
      bpInspector.classList.remove('is-visible');
    }
  }

  if (dragMode === 'tweezer') {
    sim.folder.clearGrab();
    sound.playTweezerRelease();
  }
  if (activePointers.size === 0) {
    dragMode = 'none';
    grabIndex = -1;
  }
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    state.targetDist = clamp(state.targetDist + e.deltaY * 0.015, MIN_CAM_DIST, MAX_CAM_DIST);
    if (!state.playing) renderOnce();
  },
  { passive: false }
);

// ── UI Button Bindings ──
chapterBtns.forEach((btn, i) => {
  btn.addEventListener('click', () => transitionToChapter(i, true, false));
});

xRayBtn.addEventListener('click', () => {
  state.xRay = !state.xRay;
  xRayBtn.classList.toggle('is-xray-on', state.xRay);
  xRayBtn.setAttribute('aria-pressed', state.xRay ? 'true' : 'false');
  renderOnce();
});

if (pinsBtn) {
  pinsBtn.addEventListener('click', () => {
    state.showPins = !state.showPins;
    pinsBtn.classList.toggle('is-pins-on', state.showPins);
    pinsBtn.setAttribute('aria-pressed', state.showPins ? 'true' : 'false');
    updatePins();
  });
}

if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    const on = sound.toggle();
    soundBtn.classList.toggle('is-sound-on', on);
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    requestGyroIfNeeded();
  });
}

if (cinemaBtn) {
  cinemaBtn.addEventListener('click', () => {
    setCinema(!state.cinema);
    requestGyroIfNeeded();
  });
}

document.addEventListener('fullscreenchange', () => {
  const fsActive = Boolean(document.fullscreenElement);
  if (!fsActive && state.cinema) {
    setCinema(false);
  }
});

// Subtle pointer-hover & device-orientation micro-parallax for Cryo-EM depth optics
viewportWrap.addEventListener('pointermove', (e) => {
  if (dragMode !== 'none' || e.pointerType !== 'mouse') return;
  const rect = viewportWrap.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const nx = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
  const ny = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  state.parallaxYaw = nx * 0.035;
  state.parallaxPitch = ny * 0.022;
});

viewportWrap.addEventListener('pointerleave', () => {
  state.parallaxYaw = 0.0;
  state.parallaxPitch = 0.0;
});

window.addEventListener(
  'deviceorientation',
  (e) => {
    if (e.beta === null || e.gamma === null) return;
    if (state.gyroBaseBeta === null || state.gyroBaseGamma === null) {
      state.gyroBaseBeta = e.beta;
      state.gyroBaseGamma = e.gamma;
      return;
    }
    const dGamma = clamp((e.gamma - state.gyroBaseGamma) / 30, -1, 1);
    const dBeta = clamp((e.beta - state.gyroBaseBeta) / 30, -1, 1);
    state.parallaxYaw = dGamma * 0.05;
    state.parallaxPitch = dBeta * 0.05;
  },
  { passive: true }
);

zoomInBtn.addEventListener('click', () => {
  state.targetDist = clamp(state.targetDist - 2.6, MIN_CAM_DIST, MAX_CAM_DIST);
  renderOnce();
});

zoomOutBtn.addEventListener('click', () => {
  state.targetDist = clamp(state.targetDist + 2.6, MIN_CAM_DIST, MAX_CAM_DIST);
  renderOnce();
});

resetCamBtn.addEventListener('click', () => {
  const ch = CHAPTERS[state.chapterIdx];
  state.targetYaw = ch.camera.yaw;
  state.targetPitch = ch.camera.pitch;
  state.targetDist = state.cssW < 520 ? ch.camera.dist * 1.15 : ch.camera.dist;
  state.targetY = ch.camera.targetY;
  state.userOrbited = false;
  state.macroBypass = false;
  renderOnce();
});

sigmaSlider.addEventListener('input', () => {
  state.autoTour = false;
  syncTourButtons();
  const s = Number(sigmaSlider.value) / 1000;
  sim.duplex.setTargetSigma(s);
  sigmaReadout.textContent = `${s >= 0 ? '+' : ''}${s.toFixed(3)}`;
  updateCaptionAndScrubber();
});

topoBtn.addEventListener('click', () => {
  sim.duplex.triggerTopoisomerase();
  sound.playTopoRelax();
  sigmaSlider.value = '0';
  sigmaReadout.textContent = '+0.000';
  updateCaptionAndScrubber();
});

pluckCoilBtn.addEventListener('click', () => {
  sim.duplex.pluckImpulse(17, 1.8);
  sound.playPluck(sim.duplex.sigma);
});
pluckMeltBtn.addEventListener('click', () => {
  sim.duplex.pluckImpulse(17, 1.6);
  sound.playPluck(sim.duplex.sigma);
});

tempSlider.addEventListener('input', () => {
  state.autoTour = false;
  syncTourButtons();
  const t = Number(tempSlider.value);
  sim.duplex.pcrCycling = false;
  pcrBtn.classList.remove('is-on');
  pcrBtn.setAttribute('aria-pressed', 'false');
  sim.duplex.setTargetTemp(t);
  tempReadout.textContent = `${t}°C`;
});

pcrBtn.addEventListener('click', () => {
  sim.duplex.pcrCycling = !sim.duplex.pcrCycling;
  pcrBtn.classList.toggle('is-on', sim.duplex.pcrCycling);
  pcrBtn.setAttribute('aria-pressed', sim.duplex.pcrCycling ? 'true' : 'false');
  updateCaptionAndScrubber();
});

function setPlaying(val) {
  state.playing = val;
  playBtn.textContent = val ? 'Pause' : 'Play';
  playBtn.setAttribute('aria-pressed', val ? 'true' : 'false');
  syncLoopState();
}

playBtn.addEventListener('click', () => setPlaying(!state.playing));
prevBtn.addEventListener('click', () => transitionToChapter(state.chapterIdx - 1, true, false));
nextBtn.addEventListener('click', () => transitionToChapter(state.chapterIdx + 1, true, false));

scrubber.addEventListener('input', () => {
  state.progress = Number(scrubber.value) / 1000;
  state.lastPct = -1;
  updateCaptionAndScrubber();
  renderOnce();
});

speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = Number(btn.dataset.speed);
    speedBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

tourBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.autoTour = !state.autoTour;
    state.tourPhase = 0.0;
    state.tourTopoFired = false;
    if (state.autoTour) {
      sim.duplex.pcrCycling = false;
      pcrBtn.classList.remove('is-on');
      pcrBtn.setAttribute('aria-pressed', 'false');
      if (!state.playing) setPlaying(true);
    }
    syncTourButtons();
  });
});

unfoldBtn.addEventListener('click', () => {
  sim.folder.unfoldPulse();
});

if (crisprRepairBtn) {
  crisprRepairBtn.addEventListener('click', () => {
    const preset = SEQUENCE_PRESETS[state.presetId];
    const isMutated = state.codingSeq !== preset.coding;
    if (isMutated) {
      // Splice wild-type HDR donor template into live 36-bp sequence and showcase ligation
      state.codingSeq = preset.coding;
      state.selectedBp = preset.mutationPreset.index;
      state.progress = 0.92;
      state.lastPct = -1;
      sound.playHdrRepair();
      renderMutationLab();
      updateCaptionAndScrubber();
      renderOnce();
    } else {
      mutatePresetBtn.click();
      state.progress = 0.68;
      state.lastPct = -1;
      sound.playCrisprLock();
      updateCaptionAndScrubber();
      renderOnce();
    }
  });
}

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.presetId = btn.dataset.preset;
    state.codingSeq = SEQUENCE_PRESETS[state.presetId].coding;
    state.selectedBp = -1;
    renderMutationLab();
    if (CHAPTERS[state.chapterIdx].id === 'melt') updateCaptionAndScrubber();
    renderOnce();
  });
});

mutatePresetBtn.addEventListener('click', () => {
  const preset = SEQUENCE_PRESETS[state.presetId];
  const mp = preset.mutationPreset;
  state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
  state.selectedBp = mp.index;
  renderMutationLab();
  renderOnce();
});

resetSeqBtn.addEventListener('click', () => {
  state.codingSeq = SEQUENCE_PRESETS[state.presetId].coding;
  state.selectedBp = -1;
  renderMutationLab();
  renderOnce();
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'Escape' && state.cinema) {
    setCinema(false);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!state.playing);
  } else if (e.key >= '1' && e.key <= '6') {
    transitionToChapter(Number(e.key) - 1, true, false);
  }
});

// ── Full-Tour Continuous Choreography across All 6 Modes ──
function stepFullTour(dt) {
  if (state.transitionTimer) return;
  const ch = CHAPTERS[state.chapterIdx];
  if (ch.id === 'supercoil') {
    state.tourPhase += (dt * state.speed) / 9.5;
    if (state.tourPhase < 0.56) {
      const targetS = 0.14 * Math.sin((state.tourPhase / 0.56) * Math.PI * 0.5);
      sim.duplex.setTargetSigma(targetS);
      sigmaSlider.value = String(Math.round(targetS * 1000));
      sigmaReadout.textContent = `${targetS >= 0 ? '+' : ''}${targetS.toFixed(3)}`;
    } else if (!state.tourTopoFired) {
      state.tourTopoFired = true;
      sim.duplex.triggerTopoisomerase();
      sigmaSlider.value = '0';
      sigmaReadout.textContent = '+0.000';
    }
    if (state.tourPhase >= 1.0) {
      state.tourPhase = 1.0;
      // Morph directly into Melt (zero veil, same live 36-bp duplex!)
      transitionToChapter(1, true, false);
      return;
    }
    updateCaptionAndScrubber();
  } else if (ch.id === 'melt') {
    if (sim.duplex.pcrCycling) {
      sim.duplex.pcrCycling = false;
      pcrBtn.classList.remove('is-on');
      pcrBtn.setAttribute('aria-pressed', 'false');
    }
    state.tourPhase += (dt * state.speed) / 9.5;
    let targetT = 37;
    if (state.tourPhase < 0.42) {
      targetT = 37 + (74 - 37) * (state.tourPhase / 0.42);
    } else if (state.tourPhase < 0.68) {
      targetT = 74 + (94 - 74) * ((state.tourPhase - 0.42) / 0.26);
    } else {
      targetT = 94 - (94 - 50) * ((state.tourPhase - 0.68) / 0.32);
    }
    sim.duplex.setTargetTemp(targetT);
    const rT = Math.round(sim.duplex.tempC);
    tempSlider.value = String(rT);
    tempReadout.textContent = `${rT}°C`;
    if (state.tourPhase >= 1.0) {
      state.tourPhase = 1.0;
      transitionToChapter(2, true, false);
      return;
    }
    updateCaptionAndScrubber();
  }
}

// ── Render Loop ──
const eyeVec = [0, 0, 21];
const targetVec = [0, 0, 0];

function renderFrame(dt) {
  const ch = CHAPTERS[state.chapterIdx];
  const damp = 1 - Math.exp(-8.5 * Math.max(dt, 0.016));
  const autoDrift = state.userOrbited ? 0 : Math.sin(state.simTime * 0.34) * 0.14;

  const macroActive =
    !state.userOrbited &&
    !state.macroBypass &&
    (ch.id === 'replicate' || ch.id === 'transcribe' || ch.id === 'crispr');
  const focusGoalY = macroActive
    ? ch.camera.targetY + (state.lastFocusY - ch.camera.targetY) * 0.3
    : state.targetY;
  const macroZoomFactor =
    state.playing && !state.userOrbited && !state.macroBypass
      ? (ch.id === 'crispr' && state.progress >= 0.54 && state.progress <= 0.8) ||
        (ch.id === 'transcribe' && state.progress >= 0.35 && state.progress <= 0.65)
        ? 0.9
        : 1.0
      : 1.0;

  state.camYaw += (state.targetYaw + autoDrift - state.camYaw) * damp;
  state.camPitch += (state.targetPitch - state.camPitch) * damp;
  state.camDist += (state.targetDist * macroZoomFactor - state.camDist) * damp;
  state.camTargetY += (focusGoalY - state.camTargetY) * damp;

  // Smoothly open/close Cryo-EM X-Ray active-site cutaway
  const targetXRay = state.xRay ? 1.0 : 0.0;
  state.xRayBlend += (targetXRay - state.xRayBlend) * (1 - Math.exp(-9.5 * Math.max(dt, 0.016)));

  const effYaw = state.camYaw + state.parallaxYaw;
  const effPitch = clamp(state.camPitch + state.parallaxPitch, -0.78, 0.82);
  const cp = Math.cos(effPitch);
  eyeVec[0] = Math.sin(effYaw) * cp * state.camDist;
  eyeVec[1] = state.camTargetY + Math.sin(effPitch) * state.camDist;
  eyeVec[2] = Math.cos(effYaw) * cp * state.camDist;
  targetVec[0] = 0;
  targetVec[1] = state.camTargetY;
  targetVec[2] = 0;

  renderer.beginFrame(eyeVec, targetVec);
  const tel = sim.buildScene(
    renderer,
    ch.id,
    state.progress,
    state.simTime,
    dt,
    state.codingSeq,
    state.selectedBp,
    state.xRayBlend,
    effYaw - ch.camera.yaw,
    effPitch - ch.camera.pitch
  );
  renderer.endFrame();

  if (typeof tel.focusY === 'number') {
    state.lastFocusY += (tel.focusY - state.lastFocusY) * damp;
  }

  updatePins();

  sound.updateContinuous({
    playing: state.playing,
    sigma: sim.duplex.sigma,
    tempNorm: clamp((sim.duplex.tempC - 20) / 78, 0, 1),
    mode: ch.id,
  });

  if (state.playing) {
    if (ch.id === 'melt' && tel.annealPeak > 0.65) {
      sound.playAnnealFlash();
    } else if (
      (ch.id === 'replicate' || ch.id === 'transcribe') &&
      tel.activeBp !== state.lastSoundBp &&
      tel.activeBp >= 0 &&
      tel.activeBp < state.codingSeq.length
    ) {
      sound.playBase(state.codingSeq[tel.activeBp]);
      state.lastSoundBp = tel.activeBp;
    } else if (
      ch.id === 'translate' &&
      tel.activeCodon !== state.lastSoundCodon &&
      tel.activeCodon >= 0
    ) {
      const tr = translateCodingSequence(state.codingSeq);
      const c = tr.codons[tel.activeCodon];
      if (c) sound.playBase(c.codon[0]);
      state.lastSoundCodon = tel.activeCodon;
    } else if (ch.id === 'crispr' && tel.crisprPhase && tel.crisprPhase !== state.lastCrisprPhase) {
      if (state.lastCrisprPhase !== '') {
        if (tel.crisprPhase === 'lock') sound.playCrisprLock();
        else if (tel.crisprPhase === 'cut') sound.playCrisprCut();
        else if (tel.crisprPhase === 'hdr') sound.playHdrRepair();
      }
      state.lastCrisprPhase = tel.crisprPhase;
    }
  }

  const detailLine = `${tel.enzyme} · ${tel.detail}`;
  if (detailLine !== state.lastDetail) {
    hudDetail.textContent = detailLine;
    state.lastDetail = detailLine;
  }

  if (ch.id === 'supercoil') {
    topoTelemetry.textContent = `ΔTw ${sim.duplex.deltaTw.toFixed(2)} · Wr ${sim.duplex.writhe.toFixed(2)}`;
  } else if (ch.id === 'melt') {
    meltTelemetry.textContent = `${Math.round(sim.duplex.meltedFraction * 100)}% melted`;
    if (sim.duplex.pcrCycling) {
      const rT = Math.round(sim.duplex.tempC);
      tempSlider.value = String(rT);
      tempReadout.textContent = `${rT}°C`;
    }
  }

  if (tel.activeCodon !== state.lastActiveCodon) {
    for (let i = 0; i < codonCells.length; i++) {
      codonCells[i].classList.toggle('is-active', i === tel.activeCodon);
    }
    state.lastActiveCodon = tel.activeCodon;
  }
}

function renderOnce() {
  renderFrame(0.016);
}

function tick(ts) {
  state.rafId = 0;
  if (!state.inView || state.docHidden) return;

  const rawDt = state.lastTs ? (ts - state.lastTs) / 1000 : 0.016;
  state.lastTs = ts;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  if (state.playing) {
    const ch = CHAPTERS[state.chapterIdx];
    state.simTime += dt * state.speed;
    if (ch.id === 'supercoil' || ch.id === 'melt') {
      if (state.autoTour) {
        stepFullTour(dt);
      } else if (sim.duplex.pcrCycling || sim.duplex.topoTimer > 0) {
        updateCaptionAndScrubber();
      }
    } else {
      state.progress += (dt * state.speed) / ch.durationSec;
      if (state.progress >= 1.0) {
        if (state.autoTour) {
          state.progress = 1.0;
          if (!state.transitionTimer) {
            transitionToChapter(state.chapterIdx + 1, true, false);
          }
        } else if (!state.transitionTimer) {
          // Smooth veil loop reset instead of jarring jump
          state.progress = 1.0;
          if (stageVeil) {
            stageVeil.classList.add('is-fading');
            state.transitionTimer = window.setTimeout(() => {
              state.progress = 0.06;
              if (ch.id === 'transcribe') sim.mrnaTail.reset();
              if (ch.id === 'translate') sim.folder._prevActiveCount = 0;
              state.lastPct = -1;
              updateCaptionAndScrubber();
              state.transitionTimer = window.setTimeout(() => {
                stageVeil.classList.remove('is-fading');
                state.transitionTimer = 0;
              }, 35);
            }, 190);
          } else {
            state.progress = 0.06;
          }
        }
      }
      updateCaptionAndScrubber();
    }
  }

  renderFrame(dt);

  state.fpsFrames++;
  state.fpsAccum += rawDt;
  if (state.fpsAccum >= 0.45) {
    const fps = Math.round(state.fpsFrames / state.fpsAccum);
    if (fpsLabel) fpsLabel.textContent = `${Math.min(120, Math.max(1, fps))} FPS`;
    state.fpsFrames = 0;
    state.fpsAccum = 0;
  }

  state.rafId = requestAnimationFrame(tick);
}

function syncLoopState() {
  if (state.inView && !state.docHidden) {
    if (!state.rafId) {
      state.lastTs = 0;
      state.rafId = requestAnimationFrame(tick);
    }
  } else if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
  }
}

// Deterministic QA & physics verification API
window.__DNA_APP__ = {
  setPreset(presetId) {
    state.presetId = presetId;
    state.codingSeq = SEQUENCE_PRESETS[presetId].coding;
    state.selectedBp = -1;
    renderMutationLab();
  },
  applyPresetMutation() {
    mutatePresetBtn.click();
  },
  setSupercoil(sigma, time = 1.4, topoActive = false) {
    cancelTransitionVeil();
    setPlaying(false);
    state.simTime = time;
    applyChapterImmediate(0, false);
    sim.duplex.setTargetSigma(sigma);
    sim.duplex.topoTimer = topoActive ? 1.0 : 0.0;
    if (topoActive) {
      sim.duplex.sigma = sigma;
      sim.duplex.topoTimer = 1.0;
    } else {
      sim.duplex.settleInstant(time);
    }
    sigmaSlider.value = String(Math.round(sigma * 1000));
    sigmaReadout.textContent = `${sigma >= 0 ? '+' : ''}${sigma.toFixed(3)}`;
    this.snapCamera();
    renderFrame(0.016);
  },
  setMelt(tempC, presetId = null, time = 1.8) {
    cancelTransitionVeil();
    setPlaying(false);
    state.simTime = time;
    if (presetId) this.setPreset(presetId);
    applyChapterImmediate(1, false);
    sim.duplex.pcrCycling = false;
    sim.duplex.setTargetTemp(tempC);
    sim.duplex.settleInstant(time);
    tempSlider.value = String(Math.round(tempC));
    tempReadout.textContent = `${Math.round(tempC)}°C`;
    this.snapCamera();
    renderFrame(0.016);
  },
  setView(chapterIdx, progress, simTime = 1.8, xRay = true) {
    cancelTransitionVeil();
    setPlaying(false);
    state.simTime = simTime;
    state.xRay = xRay;
    state.xRayBlend = xRay ? 1.0 : 0.0;
    xRayBtn.classList.toggle('is-xray-on', xRay);
    applyChapterImmediate(chapterIdx, false);
    state.progress = progress;
    if (CHAPTERS[chapterIdx].id === 'transcribe') {
      sim.mrnaTail.reset();
      for (let s = 0; s < 32; s++) {
        renderFrame(0.02);
      }
    }
    if (CHAPTERS[chapterIdx].id === 'translate') {
      const tr = translateCodingSequence(state.codingSeq);
      let stopIdx = tr.codons.length;
      for (let c = 0; c < tr.codons.length; c++) {
        if (tr.codons[c].code === 'STOP') { stopIdx = c; break; }
      }
      const rawStep = progress * (tr.codons.length - 0.12);
      const activeStep = Math.min(rawStep, stopIdx + 0.45);
      const hitStop = rawStep >= stopIdx && stopIdx < tr.codons.length;
      const extrudedFloat = hitStop ? stopIdx : Math.max(2.0, Math.min(stopIdx, activeStep + 1.45));
      sim.folder.setSequence(state.codingSeq);
      sim.folder.settleInstant(extrudedFloat, simTime);
    }
    this.snapCamera();
    state.lastPct = -1;
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  setTourPhase(phase) {
    state.tourPhase = phase;
  },
  stepContinuityFrame(progress, dt = 0.016) {
    setPlaying(false);
    state.progress = progress;
    state.simTime += dt;
    this.snapCamera();
    renderFrame(dt);
    return this.getContinuityCheck();
  },
  getContinuityCheck() {
    return {
      mrnaPts: sim.lastMrnaPts.map((p) => [p[0], p[1], p[2]]),
      fold: {
        trnaX: sim.lastFoldSnapshot.trnaX.map((t) => ({ codon: t.codon, x: t.x, rel: t.rel })),
        resPos: sim.lastFoldSnapshot.resPos.map((p) => [p[0], p[1], p[2]]),
      },
      replicate: sim.lastReplicateSnapshot,
      crispr: sim.lastCrisprTarget,
      codingSeq: state.codingSeq,
      mutStatus: mutBadge.textContent,
    };
  },
  snapCamera() {
    const ch = CHAPTERS[state.chapterIdx];
    state.macroBypass = true;
    state.camYaw = ch.camera.yaw;
    state.camPitch = ch.camera.pitch;
    state.camDist = state.cssW < 520 ? ch.camera.dist * 1.15 : ch.camera.dist;
    state.camTargetY = ch.camera.targetY;
  },
  togglePins() {
    if (pinsBtn) {
      pinsBtn.click();
    } else {
      state.showPins = !state.showPins;
      updatePins();
    }
    return state.showPins;
  },
  toggleSound() {
    if (soundBtn) {
      soundBtn.click();
    } else {
      sound.toggle();
    }
    return sound.enabled;
  },
  toggleCinema() {
    setCinema(!state.cinema);
    return state.cinema;
  },
  getPinBoxes() {
    const out = [];
    for (let i = 0; i < pinPool.length; i++) {
      const node = pinPool[i];
      if (!node.visible || node.el.style.opacity === '0') continue;
      const r = node.el.getBoundingClientRect();
      out.push({
        text: node.pill.textContent,
        left: Math.round(r.left * 10) / 10,
        top: Math.round(r.top * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        bottom: Math.round(r.bottom * 10) / 10,
        width: Math.round(r.width * 10) / 10,
        height: Math.round(r.height * 10) / 10,
      });
    }
    return out;
  },
  // Dispatches real two-finger PointerEvents onto #dna-canvas to verify pinch-to-zoom end-to-end
  testPinch(startSpan, endSpan) {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const distBefore = state.targetDist;
    const mk = (type, id, x, y) =>
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        pointerType: 'touch',
        clientX: x,
        clientY: y,
      });
    canvas.dispatchEvent(mk('pointerdown', 101, cx - startSpan * 0.5, cy));
    canvas.dispatchEvent(mk('pointerdown', 102, cx + startSpan * 0.5, cy));
    canvas.dispatchEvent(mk('pointermove', 101, cx - endSpan * 0.5, cy));
    canvas.dispatchEvent(mk('pointermove', 102, cx + endSpan * 0.5, cy));
    const distAfter = state.targetDist;
    canvas.dispatchEvent(mk('pointerup', 101, cx - endSpan * 0.5, cy));
    canvas.dispatchEvent(mk('pointerup', 102, cx + endSpan * 0.5, cy));
    return { distBefore, distAfter };
  },
  // Computes exact signed chirality of the straight B-DNA backbone & braided plectoneme
  getChiralityCheck() {
    // 1. Straight B-DNA chirality via angular velocity around +Y: right-handed has (x*dz - z*dx) < 0 as y increases
    const dp = sim.duplex;
    let dnaSignSum = 0;
    for (let i = 4; i < 30; i++) {
      const o0 = i * 3, o1 = (i + 1) * 3;
      const x0 = dp.strandA[o0] - dp.center[o0];
      const z0 = dp.strandA[o0 + 2] - dp.center[o0 + 2];
      const dx = (dp.strandA[o1] - dp.center[o1]) - x0;
      const dz = (dp.strandA[o1 + 2] - dp.center[o1 + 2]) - z0;
      dnaSignSum += x0 * dz - z0 * dx;
    }
    // 2. Plectoneme centerline chirality on ascending arm (i = 2..15)
    let braidSignSum = 0;
    for (let i = 2; i < 15; i++) {
      const o0 = i * 3, o1 = (i + 1) * 3;
      const x0 = dp.center[o0], z0 = dp.center[o0 + 2];
      const dx = dp.center[o1] - x0, dz = dp.center[o1 + 2] - z0;
      braidSignSum += x0 * dz - z0 * dx;
    }
    return {
      dnaCrossY: dnaSignSum,        // < 0 => right-handed B-DNA!
      braidCrossY: braidSignSum,    // > 0 => left-handed (σ > 0); < 0 => right-handed (σ < 0)
      sigma: dp.sigma,
      writhe: dp.writhe,
    };
  },
  getInfo() {
    return {
      mode: renderer.mode,
      chapter: CHAPTERS[state.chapterIdx].id,
      spheres: renderer.sphereCount,
      cylinders: renderer.cylCount,
      trans: renderer.transCount,
      sdfLobes: renderer.sdfCount,
      sigma: sim.duplex.sigma,
      deltaLk: sim.duplex.deltaLk,
      deltaTw: sim.duplex.deltaTw,
      writhe: sim.duplex.writhe,
      tempC: sim.duplex.tempC,
      meltedFraction: sim.duplex.meltedFraction,
      centerOpenAvg: sim.duplex.centerOpenAvg,
      endOpenAvg: sim.duplex.endOpenAvg,
      deltaG: sim.folder.deltaG,
      rg: sim.folder.rg,
      stickyPatch: sim.folder.stickyPatch,
      targetDist: state.targetDist,
      showPins: state.showPins,
      soundOn: sound.enabled,
      cinema: state.cinema,
      visiblePinCount: state.visiblePinCount,
    };
  },
};

// Boot smoothly with gently supercoiled B-DNA
renderMutationLab();
syncTourButtons();
applyChapterImmediate(0, false);
sim.duplex.setTargetSigma(0.095);
sim.duplex.settleInstant(1.0);
sigmaSlider.value = '95';
sigmaReadout.textContent = '+0.095';
syncLoopState();
