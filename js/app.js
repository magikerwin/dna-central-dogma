/**
 * app.js — Interactive DNA-SIM v2 controller:
 *   - 5 biophysical modes with context-aware Instrument Deck
 *   - Direct 3D manipulation: pluck DNA strands / pull protein residues via Optical Tweezers
 *   - Smooth damped orbital camera + X-Ray Cryo-EM cutaway toggle
 *   - Live 36-bp (12-codon) mutation editor & deterministic window.__DNA_APP__ QA API
 */

import {
  BASES,
  BASE_META,
  CHAPTERS,
  SEQUENCE_PRESETS,
  analyzeMutations,
  translateCodingSequence,
} from './biology.js?v=2';
import { MolecularRenderer } from './gl-renderer.js?v=2';
import { DnaSimulation } from './dna-sim.js?v=2';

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

// Tools
const xRayBtn = document.getElementById('xray-btn');
const zoomInBtn = document.getElementById('zoom-in-btn');
const zoomOutBtn = document.getElementById('zoom-out-btn');
const resetCamBtn = document.getElementById('reset-cam-btn');

// Mode selector
const chapterBtns = Array.from(document.querySelectorAll('[data-chapter]'));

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

// Timeline / Folding controls
const playBtn = document.getElementById('play-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const scrubber = document.getElementById('scrubber');
const timeReadout = document.getElementById('time-readout');
const speedBtns = Array.from(document.querySelectorAll('[data-speed]'));
const autoTourBtn = document.getElementById('auto-tour-btn');
const unfoldBtn = document.getElementById('unfold-btn');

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

if (modeLabel) {
  modeLabel.textContent = renderer.mode === 'webgl2' ? 'WEBGL2 · SDF' : '3D CANVAS';
}

const state = {
  chapterIdx: 0,
  progress: 0.54,
  playing: true,
  speed: 1.0,
  autoTour: false, // keep user in selected biophysical instrument until they switch
  xRay: true,
  simTime: 0.8,
  presetId: 'hemoglobin',
  codingSeq: SEQUENCE_PRESETS.hemoglobin.coding,
  selectedBp: -1,

  // Smooth orbital camera
  camYaw: CHAPTERS[0].camera.yaw,
  camPitch: CHAPTERS[0].camera.pitch,
  camDist: CHAPTERS[0].camera.dist,
  camTargetY: CHAPTERS[0].camera.targetY,
  targetYaw: CHAPTERS[0].camera.yaw,
  targetPitch: CHAPTERS[0].camera.pitch,
  targetDist: CHAPTERS[0].camera.dist,
  targetY: CHAPTERS[0].camera.targetY,
  userOrbited: false,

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

function syncDeckPanels() {
  const id = CHAPTERS[state.chapterIdx].id;
  deckSupercoil.classList.toggle('is-visible', id === 'supercoil');
  deckMelt.classList.toggle('is-visible', id === 'melt');
  deckTimeline.classList.toggle('is-visible', id !== 'supercoil' && id !== 'melt');
  unfoldBtn.style.display = id === 'translate' ? 'inline-flex' : 'none';
}

function setChapter(idx, resetProgress = false) {
  state.chapterIdx = (idx + CHAPTERS.length) % CHAPTERS.length;
  const ch = CHAPTERS[state.chapterIdx];

  if (resetProgress) {
    state.progress = ch.id === 'translate' ? 0.88 : (ch.id === 'replicate' || ch.id === 'transcribe' ? 0.56 : 0.0);
  }
  state.selectedBp = -1;
  sim.folder.clearGrab();
  bpInspector.classList.remove('is-visible');

  // Sensible biophysical defaults when jumping modes interactively
  if (ch.id === 'melt' && sim.duplex.targetTempC < 40 && !sim.duplex.pcrCycling) {
    sim.duplex.setTargetTemp(68);
    tempSlider.value = '68';
    tempReadout.textContent = '68°C';
  }
  if (ch.id !== 'melt') {
    sim.duplex.pcrCycling = false;
    pcrBtn.classList.remove('is-on');
    pcrBtn.setAttribute('aria-pressed', 'false');
    if (ch.id === 'replicate') {
      sim.duplex.setTargetSigma(0.0);
      sim.duplex.setTargetTemp(37.0);
    }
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
}

// ── Direct Manipulation: Pluck DNA Strands / Optical Tweezer Pull / Orbit ──
let dragMode = 'none'; // 'orbit' | 'pluck' | 'tweezer'
let dragMoved = false;
let grabIndex = -1;
let grabOrigin = [0, 0, 0];
let grabScreenStart = [0, 0];
let lastX = 0;
let lastY = 0;
const projTmp = { x: 0, y: 0, depth: 0, visible: false };

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const lx = e.clientX - rect.left;
  const ly = e.clientY - rect.top;
  lastX = e.clientX;
  lastY = e.clientY;
  grabScreenStart[0] = lx;
  grabScreenStart[1] = ly;
  dragMoved = false;

  // Hit-test nearest projected base pair or polypeptide residue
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
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (dragMode === 'none') return;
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
    if (e.pointerType !== 'touch') {
      state.targetPitch = Math.max(-0.68, Math.min(0.75, state.targetPitch + dy * 0.0065));
    }
  }
  if (!state.playing) renderOnce();
});

canvas.addEventListener('pointerup', (e) => {
  if (!dragMoved) {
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
    } else if (best && best.kind === 'residue') {
      bpInspector.textContent = `RESIDUE ${best.label}`;
      bpInspector.classList.add('is-visible');
    } else {
      state.selectedBp = -1;
      bpInspector.classList.remove('is-visible');
    }
  }
  if (dragMode === 'tweezer') sim.folder.clearGrab();
  dragMode = 'none';
  grabIndex = -1;
});

canvas.addEventListener('pointercancel', () => {
  sim.folder.clearGrab();
  dragMode = 'none';
  grabIndex = -1;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    state.targetDist = Math.max(10.5, Math.min(30.0, state.targetDist + e.deltaY * 0.014));
    if (!state.playing) renderOnce();
  },
  { passive: false }
);

// ── UI Button Bindings ──
chapterBtns.forEach((btn, i) => {
  btn.addEventListener('click', () => setChapter(i, true));
});

xRayBtn.addEventListener('click', () => {
  state.xRay = !state.xRay;
  xRayBtn.classList.toggle('is-xray-on', state.xRay);
  xRayBtn.setAttribute('aria-pressed', state.xRay ? 'true' : 'false');
  renderOnce();
});

zoomInBtn.addEventListener('click', () => {
  state.targetDist = Math.max(10.5, state.targetDist - 2.4);
  renderOnce();
});

zoomOutBtn.addEventListener('click', () => {
  state.targetDist = Math.min(30.0, state.targetDist + 2.4);
  renderOnce();
});

resetCamBtn.addEventListener('click', () => {
  const ch = CHAPTERS[state.chapterIdx];
  state.targetYaw = ch.camera.yaw;
  state.targetPitch = ch.camera.pitch;
  state.targetDist = state.cssW < 520 ? ch.camera.dist * 1.15 : ch.camera.dist;
  state.targetY = ch.camera.targetY;
  state.userOrbited = false;
  renderOnce();
});

// Supercoil deck
sigmaSlider.addEventListener('input', () => {
  const s = Number(sigmaSlider.value) / 1000;
  sim.duplex.setTargetSigma(s);
  sigmaReadout.textContent = `${s >= 0 ? '+' : ''}${s.toFixed(3)}`;
  updateCaptionAndScrubber();
});

topoBtn.addEventListener('click', () => {
  sim.duplex.triggerTopoisomerase();
  sigmaSlider.value = '0';
  sigmaReadout.textContent = '+0.000';
  updateCaptionAndScrubber();
});

pluckCoilBtn.addEventListener('click', () => sim.duplex.pluckImpulse(17, 1.8));
pluckMeltBtn.addEventListener('click', () => sim.duplex.pluckImpulse(17, 1.6));

// Melt deck
tempSlider.addEventListener('input', () => {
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

// Timeline deck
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
  autoTourBtn.textContent = state.autoTour ? 'Tour: On' : 'Tour: Off';
});

unfoldBtn.addEventListener('click', () => {
  sim.folder.unfoldPulse();
});

// Sequence presets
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
  if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!state.playing);
  } else if (e.key >= '1' && e.key <= '5') {
    setChapter(Number(e.key) - 1, true);
  }
});

// ── Render Loop ──
const eyeVec = [0, 0, 21];
const targetVec = [0, 0, 0];

function renderFrame(dt) {
  const ch = CHAPTERS[state.chapterIdx];
  const damp = 1 - Math.exp(-8.0 * Math.max(dt, 0.016));
  const autoDrift = state.userOrbited ? 0 : Math.sin(state.simTime * 0.34) * 0.14;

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
    dt,
    state.codingSeq,
    state.selectedBp,
    state.xRay
  );
  renderer.endFrame();

  // Lightweight text-only DOM updates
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
    if (ch.id !== 'supercoil' && ch.id !== 'melt') {
      state.progress += (dt * state.speed) / ch.durationSec;
      if (state.progress >= 1.0) {
        if (state.autoTour) setChapter(state.chapterIdx + 1, true);
        else state.progress = ch.id === 'translate' ? 0.88 : 0.0;
      }
      updateCaptionAndScrubber();
    } else if (sim.duplex.pcrCycling || sim.duplex.topoTimer > 0) {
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

// Deterministic QA & physics verification handle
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
    setPlaying(false);
    state.simTime = time;
    setChapter(0, false);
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
    setPlaying(false);
    state.simTime = time;
    if (presetId) this.setPreset(presetId);
    setChapter(1, false);
    sim.duplex.pcrCycling = false;
    sim.duplex.setTargetTemp(tempC);
    sim.duplex.settleInstant(time);
    tempSlider.value = String(Math.round(tempC));
    tempReadout.textContent = `${Math.round(tempC)}°C`;
    this.snapCamera();
    renderFrame(0.016);
  },
  setView(chapterIdx, progress, simTime = 1.8, xRay = true) {
    setPlaying(false);
    state.simTime = simTime;
    state.xRay = xRay;
    xRayBtn.classList.toggle('is-xray-on', xRay);
    setChapter(chapterIdx, false);
    state.progress = progress;
    if (CHAPTERS[chapterIdx].id === 'transcribe') {
      sim.mrnaTail.initialized = false;
      for (let s = 0; s < 35; s++) {
        sim.mrnaTail.update(18, 1.92, -1.0, 0.85, 0.025, simTime + s * 0.025);
      }
    }
    if (CHAPTERS[chapterIdx].id === 'translate') {
      sim.folder.setSequence(state.codingSeq);
      sim.folder.settleInstant(11, simTime);
    }
    this.snapCamera();
    state.lastPct = -1;
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  snapCamera() {
    const ch = CHAPTERS[state.chapterIdx];
    state.camYaw = ch.camera.yaw;
    state.camPitch = ch.camera.pitch;
    state.camDist = state.cssW < 520 ? ch.camera.dist * 1.15 : ch.camera.dist;
    state.camTargetY = ch.camera.targetY;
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
    };
  },
};

// Boot directly with an iconic slightly-supercoiled double helix
renderMutationLab();
autoTourBtn.textContent = 'Tour: Off';
autoTourBtn.classList.remove('is-on');
setChapter(0, false);
sim.duplex.setTargetSigma(0.095);
sim.duplex.settleInstant(1.0);
sigmaSlider.value = '95';
sigmaReadout.textContent = '+0.095';
syncLoopState();
