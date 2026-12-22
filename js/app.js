/**
 * app.js — Interactive controller, camera orbit physics, transport deck,
 * live mutation lab, and 60 FPS lifecycle management.
 */

import {
  BASES,
  BASE_META,
  CHAPTERS,
  SEQUENCE_PRESETS,
  analyzeMutations,
  translateCodingSequence,
} from './biology.js';
import { MolecularRenderer } from './gl-renderer.js';
import { DnaSimulation } from './dna-sim.js';

const canvas = document.getElementById('dna-canvas');
const viewportWrap = document.getElementById('viewport-wrap');
const fpsLabel = document.getElementById('fps-readout');
const modeLabel = document.getElementById('engine-readout');

// HUD elements
const hudKicker = document.getElementById('hud-kicker');
const hudTitle = document.getElementById('hud-title');
const hudDetail = document.getElementById('hud-detail');
const captionText = document.getElementById('caption-text');
const captionStep = document.getElementById('caption-step');
const bpInspector = document.getElementById('bp-inspector');

// Transport controls
const chapterBtns = Array.from(document.querySelectorAll('[data-chapter]'));
const playBtn = document.getElementById('play-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const scrubber = document.getElementById('scrubber');
const timeReadout = document.getElementById('time-readout');
const speedBtns = Array.from(document.querySelectorAll('[data-speed]'));
const autoTourBtn = document.getElementById('auto-tour-btn');
const resetCamBtn = document.getElementById('reset-cam-btn');
const zoomInBtn = document.getElementById('zoom-in-btn');
const zoomOutBtn = document.getElementById('zoom-out-btn');

// Sequence & Mutation Lab
const presetBtns = Array.from(document.querySelectorAll('[data-preset]'));
const mutatePresetBtn = document.getElementById('mutate-preset-btn');
const resetSeqBtn = document.getElementById('reset-seq-btn');
const mutBadge = document.getElementById('mut-badge');
const mutSummary = document.getElementById('mut-summary');
const geneNote = document.getElementById('gene-note');
const codonStrip = document.getElementById('codon-strip');

const renderer = new MolecularRenderer(canvas);
const sim = new DnaSimulation();

if (modeLabel) {
  modeLabel.textContent = renderer.mode === 'webgl2' ? 'WEBGL2' : '3D CANVAS';
}

// ── App State ──
const state = {
  chapterIdx: 0,
  progress: 0.12,
  playing: true,
  speed: 1.0,
  autoTour: true,
  simTime: 0,
  presetId: 'hemoglobin',
  codingSeq: SEQUENCE_PRESETS.hemoglobin.coding,
  selectedBp: -1,

  // Smooth orbital camera state
  camYaw: CHAPTERS[0].camera.yaw,
  camPitch: CHAPTERS[0].camera.pitch,
  camDist: CHAPTERS[0].camera.dist,
  camTargetY: CHAPTERS[0].camera.targetY,
  targetYaw: CHAPTERS[0].camera.yaw,
  targetPitch: CHAPTERS[0].camera.pitch,
  targetDist: CHAPTERS[0].camera.dist,
  targetY: CHAPTERS[0].camera.targetY,
  userOrbited: false,

  // Viewport visibility & sizing cache (no layout reads in tick)
  cssW: 800,
  cssH: 450,
  inView: true,
  docHidden: false,
  rafId: 0,
  lastTs: 0,

  // Cached UI strings to avoid redundant DOM writes
  lastCaption: '',
  lastDetail: '',
  lastActiveCodon: -1,
  lastPct: -1,
  fpsFrames: 0,
  fpsAccum: 0,
};

let codonCells = [];

// ── Viewport Sizing (cached outside RAF) ──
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

// Pause when scrolled offscreen or tab hidden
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

// ── Chapter & Camera Management ──
function setChapter(idx, resetProgress = true) {
  state.chapterIdx = (idx + CHAPTERS.length) % CHAPTERS.length;
  const ch = CHAPTERS[state.chapterIdx];
  if (resetProgress) {
    state.progress = 0.0;
  }
  state.selectedBp = -1;
  bpInspector.classList.remove('is-visible');

  // Smoothly glide camera to chapter framing
  state.targetYaw = ch.camera.yaw;
  state.targetPitch = ch.camera.pitch;
  state.targetDist = state.cssW < 520 ? ch.camera.dist * 1.18 : ch.camera.dist;
  state.targetY = ch.camera.targetY;
  state.userOrbited = false;

  // Update active tab buttons
  chapterBtns.forEach((btn, i) => {
    const active = i === state.chapterIdx;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  hudKicker.textContent = ch.kicker;
  hudTitle.textContent = `${ch.num} · ${ch.title}`;
  captionStep.textContent = `${ch.num} / 0${CHAPTERS.length}`;
  state.lastCaption = '';
  updateCaptionAndScrubber();
  renderOnce();
}

function updateCaptionAndScrubber() {
  const ch = CHAPTERS[state.chapterIdx];
  let activeCap = ch.captions[0].text;
  for (let i = 0; i < ch.captions.length; i++) {
    if (state.progress >= ch.captions[i].at) {
      activeCap = ch.captions[i].text;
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

// ── Sequence & Mutation Lab DOM (Built ONLY on preset/edit, never in RAF) ──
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

  // Rebuild 9-codon grid cleanly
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
        renderMutationLab();
        renderOnce();
      });
      baseRow.appendChild(keyBtn);
    }
    cell.appendChild(baseRow);

    // mRNA triplet with Sky Cyan 'U' highlight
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

    // Amino acid chip
    const aaEl = document.createElement('div');
    aaEl.className = 'aa-chip';
    aaEl.style.background = codon.hex;
    if (codon.group === 'nonpolar') {
      aaEl.style.color = '#14151a';
    }
    aaEl.textContent = codon.code;
    aaEl.title = `${codon.full} (${codon.groupLabel})`;
    cell.appendChild(aaEl);

    codonStrip.appendChild(cell);
    codonCells.push(cell);
  }
  state.lastActiveCodon = -1;
}

// ── Pointer Orbit + Tap Base-Pair Inspector ──
let dragging = false;
let dragMoved = false;
let lastX = 0;
let lastY = 0;
const projTmp = { x: 0, y: 0, depth: 0, visible: false };

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  dragMoved = false;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
  lastX = e.clientX;
  lastY = e.clientY;

  state.userOrbited = true;
  state.targetYaw -= dx * 0.0085;
  // On mouse, allow vertical pitch orbit; on touch keep vertical gentle so page scroll feels natural
  if (e.pointerType !== 'touch') {
    state.targetPitch = Math.max(-0.68, Math.min(0.75, state.targetPitch + dy * 0.0065));
  }
  if (!state.playing) renderOnce();
});

canvas.addEventListener('pointerup', (e) => {
  if (dragging && !dragMoved) {
    // Tap/Click base-pair picker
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
    if (best) {
      state.selectedBp = best.bpIndex;
      const pairChar = best.hBonds === 3 ? '≡' : '=';
      bpInspector.textContent = `BP #${best.bpIndex + 1} · ${best.baseA}${pairChar}${best.baseB} · ${best.hBonds} H-bonds · Codon ${best.codonIndex + 1}`;
      bpInspector.classList.add('is-visible');
      renderOnce();
    } else {
      state.selectedBp = -1;
      bpInspector.classList.remove('is-visible');
    }
  }
  dragging = false;
});

canvas.addEventListener('pointercancel', () => {
  dragging = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    state.targetDist = Math.max(9.5, Math.min(26.0, state.targetDist + e.deltaY * 0.012));
    if (!state.playing) renderOnce();
  },
  { passive: false }
);

// ── UI Button Bindings ──
chapterBtns.forEach((btn, i) => {
  btn.addEventListener('click', () => setChapter(i, true));
});

function setPlaying(val) {
  state.playing = val;
  playBtn.textContent = val ? 'Pause' : 'Play';
  playBtn.setAttribute('aria-pressed', val ? 'true' : 'false');
  syncLoopState();
}

playBtn.addEventListener('click', () => setPlaying(!state.playing));
prevBtn.addEventListener('click', () => setChapter(state.chapterIdx - 1, true));
nextBtn.addEventListener('click', () => setChapter(state.chapterIdx + 1, true));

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

autoTourBtn.addEventListener('click', () => {
  state.autoTour = !state.autoTour;
  autoTourBtn.classList.toggle('is-on', state.autoTour);
  autoTourBtn.textContent = state.autoTour ? 'Tour: On' : 'Loop: 1';
});

resetCamBtn.addEventListener('click', () => {
  const ch = CHAPTERS[state.chapterIdx];
  state.targetYaw = ch.camera.yaw;
  state.targetPitch = ch.camera.pitch;
  state.targetDist = state.cssW < 520 ? ch.camera.dist * 1.18 : ch.camera.dist;
  state.targetY = ch.camera.targetY;
  state.userOrbited = false;
  renderOnce();
});

zoomInBtn.addEventListener('click', () => {
  state.targetDist = Math.max(9.5, state.targetDist - 2.2);
  renderOnce();
});

zoomOutBtn.addEventListener('click', () => {
  state.targetDist = Math.min(26.0, state.targetDist + 2.2);
  renderOnce();
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.presetId = btn.dataset.preset;
    state.codingSeq = SEQUENCE_PRESETS[state.presetId].coding;
    state.selectedBp = -1;
    renderMutationLab();
    renderOnce();
  });
});

mutatePresetBtn.addEventListener('click', () => {
  const preset = SEQUENCE_PRESETS[state.presetId];
  const mp = preset.mutationPreset;
  state.codingSeq =
    preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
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

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!state.playing);
  } else if (e.key >= '1' && e.key <= '5') {
    setChapter(Number(e.key) - 1, true);
  } else if (e.code === 'ArrowRight') {
    state.progress = Math.min(1, state.progress + 0.05);
    updateCaptionAndScrubber();
    renderOnce();
  } else if (e.code === 'ArrowLeft') {
    state.progress = Math.max(0, state.progress - 0.05);
    updateCaptionAndScrubber();
    renderOnce();
  }
});

// ── Core Render & 60 FPS Loop ──
const eyeVec = [0, 0, 16];
const targetVec = [0, 0, 0];

function renderFrame(dt) {
  const ch = CHAPTERS[state.chapterIdx];

  // Delta-time normalized exponential camera damping
  const damp = 1 - Math.exp(-8.0 * Math.max(dt, 0.016));
  const autoDrift = state.userOrbited ? 0 : Math.sin(state.simTime * 0.35) * 0.14;
  state.camYaw += (state.targetYaw + autoDrift - state.camYaw) * damp;
  state.camPitch += (state.targetPitch - state.camPitch) * damp;
  state.camDist += (state.targetDist - state.camDist) * damp;
  state.camTargetY += (state.targetY - state.camTargetY) * damp;

  const cp = Math.cos(state.camPitch);
  eyeVec[0] = Math.sin(state.camYaw) * cp * state.camDist;
  eyeVec[1] = state.camTargetY + Math.sin(state.camPitch) * state.camDist;
  eyeVec[2] = Math.cos(state.camYaw) * cp * state.camDist;
  targetVec[0] = 0;
  targetVec[1] = state.camTargetY;
  targetVec[2] = 0;

  renderer.beginFrame(eyeVec, targetVec);
  const tel = sim.buildScene(
    renderer,
    ch.id,
    state.progress,
    state.simTime,
    state.codingSeq,
    state.selectedBp
  );
  renderer.endFrame();

  // Lightweight text-only DOM updates (zero innerHTML, zero layout reads)
  const detailLine = `${tel.enzyme} · ${tel.detail}`;
  if (detailLine !== state.lastDetail) {
    hudDetail.textContent = detailLine;
    state.lastDetail = detailLine;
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
    state.progress += (dt * state.speed) / ch.durationSec;

    if (state.progress >= 1.0) {
      if (state.autoTour) {
        setChapter(state.chapterIdx + 1, true);
      } else {
        state.progress = 0.0;
      }
    }
    updateCaptionAndScrubber();
  }

  renderFrame(dt);

  // Rolling FPS counter every 0.45s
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

// Deterministic QA hook for headless visual verification
window.__DNA_APP__ = {
  setView(chapterIdx, progress, simTime = 1.6) {
    setPlaying(false);
    state.simTime = simTime;
    setChapter(chapterIdx, false);
    state.progress = progress;
    // Snap camera immediately for crisp deterministic captures
    const ch = CHAPTERS[state.chapterIdx];
    state.camYaw = ch.camera.yaw;
    state.camPitch = ch.camera.pitch;
    state.camDist = state.cssW < 520 ? ch.camera.dist * 1.18 : ch.camera.dist;
    state.camTargetY = ch.camera.targetY;
    state.lastPct = -1;
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  applyPresetMutation() {
    mutatePresetBtn.click();
  },
  getInfo() {
    return {
      mode: renderer.mode,
      chapter: CHAPTERS[state.chapterIdx].id,
      spheres: renderer.sphereCount,
      cylinders: renderer.cylCount,
      trans: renderer.transCount,
    };
  },
};

// Boot
renderMutationLab();
setChapter(0, false);
state.progress = 0.14;
updateCaptionAndScrubber();
syncLoopState();
