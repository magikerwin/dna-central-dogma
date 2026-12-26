/**
 * app.js — Interactive DNA-SIM / DNA-LAB v21 controller:
 *   - Shared zero-duplication engine powering both Pure Visual Story (index.html)
 *     and Standalone Minimalist DNA Sandbox (lab.html)
 *   - English default + Traditional Chinese toggle, 3m / 5m / 7m Story Editions
 *   - 8-scene 3-Act guided visual story with Persistent 3-Node Live Chain Tracker
 *     (DNA #20 -> mRNA -> Protein), phase-locked Topo II & smooth SVG elbow pointers
 *   - Procedural Web Audio soundscape (default ON) + haptics, depth parallax & macro follow
 *   - Projected collision-free 3D landmark pins & Fullscreen Cinema Mode
 *   - Native 2-finger pinch-to-zoom + Optical Tweezers + live CRISPR HDR Repair
 */

import {
  BASES,
  BASE_META,
  CHAPTERS,
  SEQUENCE_PRESETS,
  STORY_EDITIONS,
  STORY_SCENES,
  analyzeMutations,
  translateCodingSequence,
} from './biology.js?v=29';
import { MolecularRenderer } from './gl-renderer.js?v=29';
import { DnaSimulation } from './dna-sim.js?v=29';
import { MolecularSoundscape } from './soundscape.js?v=29';
import { detectInitialLang, getLangDict, persistLang } from './i18n.js?v=29';

const PAGE_ROLE = document.body.dataset.page === 'lab' ? 'lab' : 'story';
const MIN_CAM_DIST = 7.2;
const MAX_CAM_DIST = 32.0;

const canvas = document.getElementById('dna-canvas');
const stageModule = document.getElementById('stage-module');
const viewportWrap = document.getElementById('viewport-wrap');
const stageVeil = document.getElementById('stage-veil');
const veilKicker = document.getElementById('veil-kicker');
const veilTitle = document.getElementById('veil-title');
const veilBridge = document.getElementById('veil-bridge');
const pinLayer = document.getElementById('pin-layer');
const crisprStageBanner = document.getElementById('crispr-stage-banner');
const crisprBannerStep = document.getElementById('crispr-banner-step');
const crisprBannerDesc = document.getElementById('crispr-banner-desc');
const compareFlip = document.getElementById('compare-flip');
const compareBeforeBtn = document.getElementById('compare-before-btn');
const compareAfterBtn = document.getElementById('compare-after-btn');
const crisprPhaseBar = document.getElementById('crispr-phase-bar');
const crisprStepBtns = Array.from(document.querySelectorAll('[data-crispr-step]'));
const storyHandoff = document.getElementById('story-handoff');
const handoffGuessBox = document.getElementById('handoff-guess-box');
const handoffQuestion = document.getElementById('handoff-question');
const handoffGuessBar = document.getElementById('handoff-guess-bar');
const handoffOptA = document.getElementById('handoff-opt-a');
const handoffOptB = document.getElementById('handoff-opt-b');
const handoffCta = document.getElementById('handoff-cta');
const handoffProgress = document.getElementById('handoff-progress');
const handoffLabel = document.getElementById('handoff-label');
const handoffSkip = document.getElementById('handoff-skip');
const gestureHint = document.getElementById('gesture-hint');
const fpsLabel = document.getElementById('fps-readout');
const modeLabel = document.getElementById('engine-readout');

// Language & Story Edition controls
const langToggleBtn = document.getElementById('lang-toggle-btn');
const paceBtns = Array.from(document.querySelectorAll('[data-story-edition]'));

// HUD elements + Persistent 3-Node Live Chain Tracker (Story mode)
const hudKicker = document.getElementById('hud-kicker');
const hudTitle = document.getElementById('hud-title');
const hudDetail = document.getElementById('hud-detail');
const chainTracker = document.getElementById('chain-tracker');
const chainDna = document.getElementById('chain-dna');
const chainMrna = document.getElementById('chain-mrna');
const chainProt = document.getElementById('chain-prot');
const captionLine = document.getElementById('caption-line');
const captionTag = document.getElementById('caption-tag');
const captionText = document.getElementById('caption-text');
const captionStep = document.getElementById('caption-step');
const bpInspector = document.getElementById('bp-inspector');

// Tools
const xRayBtn = document.getElementById('xray-btn');
const pinsBtn = document.getElementById('pins-btn');
const shareBtn = document.getElementById('share-btn');
const soundBtn = document.getElementById('sound-btn');
const zoomInBtn = document.getElementById('zoom-in-btn');
const zoomOutBtn = document.getElementById('zoom-out-btn');
const resetCamBtn = document.getElementById('reset-cam-btn');
const cinemaBtn = document.getElementById('cinema-btn');

// Mode selector & Story Mode
const chapterBtns = Array.from(document.querySelectorAll('[data-chapter]'));
const storyRail = document.getElementById('story-rail');
const storyRailFill = document.getElementById('story-rail-fill');
const storyPrevBtn = document.getElementById('story-prev-btn');
const storyPlayBtn = document.getElementById('story-play-btn');
const storyNextBtn = document.getElementById('story-next-btn');
const storyAutoBtn = document.getElementById('story-auto-btn');
const stepDots = Array.from(document.querySelectorAll('.step-dot'));
const stepDotFills = stepDots.map((d) => d.querySelector('.step-dot-fill'));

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

// Mutation Lab & 1-Tap Quick Experiments
const quickExpBtns = Array.from(document.querySelectorAll('[data-quick-exp]'));
const presetBtns = Array.from(document.querySelectorAll('[data-preset]'));
const focusTryBtn = document.getElementById('focus-try-btn');
const resetSeqBtn = document.getElementById('reset-seq-btn');
const mutBadge = document.getElementById('mut-badge');
const mutSummary = document.getElementById('mut-summary');
const geneNote = document.getElementById('gene-note');
const codonStrip = document.getElementById('codon-strip');
const focusCodonTitle = document.getElementById('focus-codon-title');
const focusBaseRow = document.getElementById('focus-base-row');
const focusRnaChip = document.getElementById('focus-rna-chip');
const focusAaPill = document.getElementById('focus-aa-pill');
const focusAaCode = document.getElementById('focus-aa-code');
const focusAaProp = document.getElementById('focus-aa-prop');

const renderer = new MolecularRenderer(canvas);
const sim = new DnaSimulation();
const sound = new MolecularSoundscape();

if (modeLabel) {
  modeLabel.textContent = renderer.mode === 'webgl2' ? 'WEBGL2 · SDF' : '3D CANVAS';
}

// Pre-allocated SVG elbow leader-line + pixel-locked anchor dot + pill pool (zero allocations inside rAF)
const SVG_NS = 'http://www.w3.org/2000/svg';
const pinPool = [];
if (pinLayer) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'pin-svg');
  svg.setAttribute('aria-hidden', 'true');
  pinLayer.appendChild(svg);

  for (let i = 0; i < 3; i++) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'pin-svg-group');
    g.dataset.tone = 'cyan';

    const elbowBg = document.createElementNS(SVG_NS, 'polyline');
    elbowBg.setAttribute('class', 'pin-elbow-bg');
    const elbow = document.createElementNS(SVG_NS, 'polyline');
    elbow.setAttribute('class', 'pin-elbow');
    const ring = document.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('class', 'pin-anchor-ring');
    ring.setAttribute('r', '5.5');
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('class', 'pin-anchor-dot');
    dot.setAttribute('r', '2.8');

    g.appendChild(elbowBg);
    g.appendChild(elbow);
    g.appendChild(ring);
    g.appendChild(dot);
    svg.appendChild(g);

    const el = document.createElement('div');
    el.className = 'pin-callout';
    el.dataset.tone = 'cyan';
    const pill = document.createElement('span');
    pill.className = 'pin-pill';
    el.appendChild(pill);
    pinLayer.appendChild(el);

    pinPool.push({
      el,
      pill,
      g,
      elbowBg,
      elbow,
      ring,
      dot,
      lastText: '',
      measuredW: 96,
      lastTone: 'cyan',
      visible: false,
      id: '',
      side: 'right',
      anchorX: 0,
      anchorY: 0,
      attachX: 0,
      labelY: 0,
    });
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function detectInitialEdition() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('pace') || params.get('edition') || '').trim().toLowerCase();
    if (q === '3m' || q === '3') return '3m';
    if (q === '5m' || q === '5') return '5m';
    if (q === '7m' || q === '7') return '7m';
  } catch (_) {}
  try {
    const saved = window.localStorage.getItem('dna_sim_edition');
    if (saved && STORY_EDITIONS[saved]) return saved;
  } catch (_) {}
  return '3m';
}

const state = {
  lang: detectInitialLang(),
  storyEdition: detectInitialEdition(), // '3m' | '5m' | '7m'
  uiMode: 'story', // 'story' (calm guided default) | 'lab' (full biophysical cockpit)
  handoffsEnabled: true,
  autoPlayOnly: false,
  recordMode: false,
  handoffId: '',
  handoffStage: 0,
  handoffTimer: 0,
  handoffPlucks: 0,
  handoffGuessChoice: -1,
  handoffPostTimer: 0,
  handoffDone: new Set(),
  crisprBannerTimer: 0,
  crisprStageDwell: 0,
  morphBannerActive: false,
  lastTransitionWasMorph: false,
  compareBefore: false,
  beatPauseMode: true,
  beatWaiting: false,
  beatHoldIdx: -1,
  lastPausePhase: -1,
  chapterIdx: 0,
  progress: 0.54,
  tourPhase: 0.0,
  tourTopoFired: false,
  storySceneIdx: 0,
  storySlipFired: false,
  storyRepairFired: false,
  playing: true,
  speed: 1.0,
  autoTour: true,
  xRay: true,
  xRayBlend: 1.0,
  showPins: true,
  cinema: false,
  simTime: 0.8,
  presetId: 'hemoglobin',
  codingSeq: SEQUENCE_PRESETS.hemoglobin.coding,
  selectedBp: -1,
  focusCodon: Math.floor((SEQUENCE_PRESETS.hemoglobin.mutationPreset?.index ?? 19) / 3),
  transitionTimer: 0,
  pendingChapterIdx: -1,
  pendingStoryCallback: null,
  suppressCaptionSwap: false,

  // Selective 3D focus spotlight state
  spotStart: 13,
  spotEnd: 22,
  spotStrength: 0.72,
  spotBranch: 'none',
  spotWarnBp: -1,
  spotHighlightBp: -1,
  lastSpotCodonKey: '',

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
  reducedMotion: false,
  gyroBaseBeta: null,
  gyroBaseGamma: null,
  userOrbited: false,
  macroBypass: false,
  lastFocusY: 0.0,
  gestureHintHidden: false,

  cssW: 800,
  cssH: 450,
  inView: true,
  docHidden: false,
  rafId: 0,
  lastTs: 0,

  lastCaptionTag: null,
  lastCaption: '',
  lastStepLabel: '',
  lastChainKey: '',
  lastDetail: '',
  lastActiveCodon: -1,
  lastPct: -1,
  lastSoundBp: -1,
  lastSoundCodon: -1,
  lastCrisprPhase: '',
  lastCrisprStepIdx: -1,
  lastGuideCount: 0,
  lastCrisprSealFired: false,
  visiblePinCount: 0,
  fpsFrames: 0,
  fpsAccum: 0,
};

function t() {
  return getLangDict(state.lang);
}

function getActiveStoryBeats(sceneIdx) {
  const scLoc = t().storyScenes[sceneIdx];
  const scBase = STORY_SCENES[sceneIdx];
  const rawBeats = (scLoc && scLoc.beats) || (scBase && scBase.beats) || [];
  const ed = STORY_EDITIONS[state.storyEdition] || STORY_EDITIONS['3m'];
  const filtered = rawBeats.filter((b) => (b.level || 1) <= ed.maxLevel);
  return filtered.length ? filtered : rawBeats;
}

function syncPaceButtons() {
  const sp = t().storyPace;
  if (sp) setTextById('pace-label', sp.label);
  paceBtns.forEach((btn) => {
    const id = btn.dataset.storyEdition;
    const active = id === state.storyEdition;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (sp && sp.editions[id]) btn.textContent = sp.editions[id];
    if (sp && sp.titles && sp.titles[id]) btn.title = sp.titles[id];
  });
}

function setStoryEdition(edId, { persist = true } = {}) {
  const next = STORY_EDITIONS[edId] ? edId : '3m';
  state.storyEdition = next;
  if (persist) {
    try {
      window.localStorage.setItem('dna_sim_edition', next);
    } catch (_) {}
  }
  syncPaceButtons();
  state.lastCaptionTag = null;
  state.lastCaption = '';
  updateCaptionAndScrubber();
  return state.storyEdition;
}

let eqCache = { chapterId: '', v1: null, v2: null, v3: null, stateEl: null, lastKey: '' };

let codonCells = [];

function setTextById(id, text) {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function setSigmaUI(s) {
  if (sigmaSlider) sigmaSlider.value = String(Math.round(s * 1000));
  if (sigmaReadout) sigmaReadout.textContent = `${s >= 0 ? '+' : ''}${s.toFixed(3)}`;
}

function setTempUI(tempC) {
  const rT = Math.round(tempC);
  if (tempSlider) tempSlider.value = String(rT);
  if (tempReadout) tempReadout.textContent = `${rT}°C`;
}

function setPcrUI(on) {
  if (!pcrBtn) return;
  pcrBtn.classList.toggle('is-on', on);
  pcrBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function syncCrossPageLinks() {
  const d = t();
  const langQ = state.lang === 'zh-TW' ? '&lang=zh-TW' : '';
  document.querySelectorAll('[data-nav-target]').forEach((el) => {
    const target = el.dataset.navTarget;
    if (target === 'lab') {
      el.setAttribute('href', `lab.html?v=29${langQ}`);
      if (el.dataset.navLabel === 'short' && d.navOpenLab) el.textContent = d.navOpenLab;
    } else if (target === 'story') {
      el.setAttribute('href', `index.html?v=29${langQ}`);
      if (el.dataset.navLabel === 'short' && d.navBackStory) el.textContent = d.navBackStory;
    }
  });
}

function updateChainTracker() {
  if (!chainDna || !chainMrna || !chainProt) return;
  const c = t().chain;
  if (!c) return;
  const idx = state.storySceneIdx;
  const ph = state.tourPhase;

  let dnaText = c.dnaHealthy;
  let dnaState = 'ok';
  let mrnaText = c.mrnaHealthy;
  let mrnaState = 'ok';
  let protText = c.protHealthy;
  let protState = 'ok';

  if (idx === 0) {
    // Scene 1: Meet DNA — spotlight on DNA #20 healthy letter A
    dnaState = 'active';
  } else if (idx === 1 || idx === 2) {
    // Scenes 2–3: Pack & Zipper — healthy DNA
    dnaState = 'ok';
  } else if (idx === 3) {
    // Scene 4: Copy & 1-Letter Slip — golden early warning at warnAt (0.44), live bug at slipAt (0.72)
    const sc = STORY_SCENES[3];
    const slipped = state.storySlipFired || (typeof sc?.slipAt === 'number' && ph >= sc.slipAt);
    const warning = !slipped && typeof sc?.warnAt === 'number' && ph >= sc.warnAt;
    if (slipped) {
      dnaText = c.dnaSlip;
      dnaState = 'bug';
      mrnaText = c.mrnaWait;
      mrnaState = 'dim';
      protText = c.protWait;
      protState = 'dim';
    } else if (warning) {
      dnaText = c.dnaWarn || c.dnaHealthy;
      dnaState = 'warn';
    }
  } else if (idx === 4) {
    // Scene 5: The Typo Enters the Message (synced to polBp crossing Base #20 at 0.51)
    dnaText = c.dnaBug;
    dnaState = 'bug';
    if (ph >= 0.51) {
      mrnaText = c.mrnaBug;
      mrnaState = 'bug';
    } else {
      mrnaText = c.mrnaWait;
      mrnaState = 'active';
    }
    protText = c.protWait;
    protState = 'dim';
  } else if (idx === 5) {
    // Scene 6: One Word Warps a Protein
    dnaText = c.dnaBug;
    dnaState = 'bug';
    mrnaText = c.mrnaBug;
    mrnaState = 'bug';
    if (ph >= 0.48) {
      protText = c.protBug;
      protState = 'bug';
    } else {
      protText = c.protWait;
      protState = 'active';
    }
  } else if (idx === 6) {
    // Scene 7: CRISPR Fixes the Master DNA — flips to cured at repairAt (0.78)
    const sc = STORY_SCENES[6];
    const repaired = state.storyRepairFired || (typeof sc?.repairAt === 'number' && ph >= sc.repairAt);
    if (repaired) {
      dnaText = c.dnaCured;
      dnaState = 'cured';
      mrnaText = c.mrnaWait;
      mrnaState = 'dim';
      protText = c.protWait;
      protState = 'dim';
    } else {
      dnaText = c.dnaFix;
      dnaState = 'bug';
      mrnaText = c.mrnaBug;
      mrnaState = 'bug';
      protText = c.protBug;
      protState = 'bug';
    }
  } else if (idx >= 7) {
    // Scene 8: The Ripple Effect: Cured in 3D — or flipped to Before · Val7 comparison
    if (state.compareBefore) {
      dnaText = c.dnaBug;
      dnaState = 'bug';
      mrnaText = c.mrnaBug;
      mrnaState = 'bug';
      protText = c.protBug;
      protState = 'bug';
    } else {
      dnaText = c.dnaCured;
      dnaState = 'cured';
      mrnaText = c.mrnaCured;
      mrnaState = 'cured';
      protText = c.protCured;
      protState = 'cured';
    }
  }

  const stage = idx <= 3 ? 1 : idx === 4 ? 2 : 3;
  const key = `${stage}|${dnaText}|${dnaState}|${mrnaText}|${mrnaState}|${protText}|${protState}`;
  if (key === state.lastChainKey) return;
  const prevStage = chainTracker ? Number(chainTracker.dataset.stage || 1) : 1;
  state.lastChainKey = key;

  if (chainTracker) {
    chainTracker.dataset.stage = String(stage);
  }
  chainDna.textContent = dnaText;
  chainDna.dataset.state = dnaState;
  chainMrna.textContent = mrnaText;
  chainMrna.dataset.state = mrnaState;
  chainProt.textContent = protText;
  chainProt.dataset.state = protState;

  if (!state.reducedMotion && stage > prevStage) {
    const unlockedEl = stage === 2 ? chainMrna : stage === 3 ? chainProt : null;
    if (unlockedEl) {
      unlockedEl.classList.remove('is-unlock');
      void unlockedEl.offsetWidth;
      unlockedEl.classList.add('is-unlock');
    }
  }
}

const HANDOFF_DURATION = 7.0;
let shareResetTimer = 0;

function buildMomentUrl() {
  const url = new URL(window.location.href);
  const currentV = url.searchParams.get('v') || '29';
  const next = new URL(`${url.origin}${url.pathname}`);
  next.searchParams.set('v', currentV);

  if (PAGE_ROLE === 'lab') {
    const ch = CHAPTERS[state.chapterIdx];
    if (ch) next.searchParams.set('mode', ch.id);
  } else {
    const sceneNum = state.storySceneIdx + 1;
    next.searchParams.set('scene', String(sceneNum));
    if (sceneNum === 7) {
      const p = state.progress;
      const stepNum = p < 0.28 ? 1 : p < 0.52 ? 2 : p < 0.74 ? 3 : 4;
      next.searchParams.set('step', String(stepNum));
    } else if (
      (sceneNum === 2 && state.handoffId === 'pack-pluck') ||
      (sceneNum === 6 && state.handoffId === 'fold-drag')
    ) {
      next.searchParams.set('hand', '1');
    }
    if (state.storyEdition && state.storyEdition !== '3m') {
      next.searchParams.set('pace', state.storyEdition);
    }
  }
  if (state.lang === 'zh-TW') {
    next.searchParams.set('lang', 'zh-TW');
  }
  return next.toString();
}

function syncShareButton(copied = false) {
  if (!shareBtn) return;
  const d = t();
  const label = copied ? d.tools.shareCopied : d.tools.share;
  shareBtn.classList.toggle('is-copied', copied);
  shareBtn.title = label;
  shareBtn.setAttribute('aria-label', label);
}

function copyMomentLink() {
  const url = buildMomentUrl();
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(url).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
    }
  } catch (_) {}

  sound.playAnnealFlash();
  syncShareButton(true);
  if (shareResetTimer) clearTimeout(shareResetTimer);
  shareResetTimer = setTimeout(() => {
    shareResetTimer = 0;
    syncShareButton(false);
  }, 1800);
  return url;
}

const GUESS_SPECS = {
  'zipper-guess': { dictKey: 'zipperGuess', correctIdx: 0 },
  'fold-guess': { dictKey: 'foldGuess', correctIdx: 1 },
};

function isGuessHandoff(id) {
  return Boolean(id && Object.prototype.hasOwnProperty.call(GUESS_SPECS, id));
}

function syncHandoffUI() {
  if (!storyHandoff || !handoffCta || !handoffLabel || !handoffProgress) return;
  const active = Boolean(state.handoffId && state.uiMode === 'story');
  const isGuess = active && isGuessHandoff(state.handoffId);
  const answered = isGuess && state.handoffStage === 2;
  storyHandoff.classList.toggle('is-visible', active);
  storyHandoff.classList.toggle('is-above-crispr', active && state.handoffId === 'crispr-fire');
  storyHandoff.classList.toggle('is-guess', isGuess);
  storyHandoff.classList.toggle('is-answered', answered);
  const h = t().handoff;
  if (handoffSkip && h) handoffSkip.textContent = h.skip;
  if (!active || !h) return;

  const pctStr = clamp(state.handoffTimer / HANDOFF_DURATION, 0, 1).toFixed(3);
  if (isGuess) {
    const spec = GUESS_SPECS[state.handoffId];
    const g = h[spec.dictKey];
    if (g && handoffGuessBox && handoffQuestion) {
      if (answered) {
        const isRight = state.handoffGuessChoice === spec.correctIdx;
        handoffGuessBox.dataset.result = isRight ? 'right' : 'reveal';
        handoffQuestion.textContent = isRight ? g.right : g.reveal;
      } else {
        delete handoffGuessBox.dataset.result;
        handoffQuestion.textContent = g.q;
        if (handoffOptA) handoffOptA.textContent = g.optA;
        if (handoffOptB) handoffOptB.textContent = g.optB;
      }
    }
    if (handoffGuessBar) {
      handoffGuessBar.style.setProperty('--p', answered ? '1' : pctStr);
    }
    return;
  }

  let tone = 'gold';
  let text = '';
  if (state.handoffId === 'pack-pluck') {
    if (state.handoffStage === 2) {
      tone = 'teal';
      text = h.ligaseDone;
    } else if (state.handoffStage === 1) {
      tone = 'teal';
      text = h.ligasePrompt;
    } else {
      tone = 'gold';
      text = h.pluckPrompt(state.handoffPlucks);
    }
  } else if (state.handoffId === 'fold-drag') {
    tone = state.handoffStage === 2 ? 'teal' : 'alert';
    text = state.handoffStage === 2 ? h.foldDone : h.foldPrompt;
  } else if (state.handoffId === 'crispr-fire') {
    tone = 'alert';
    text = h.crisprPrompt;
  } else if (state.handoffId === 'cured-share') {
    tone = 'teal';
    text = state.handoffStage === 2 ? h.shareDone : h.sharePrompt;
  }
  handoffCta.dataset.tone = tone;
  handoffLabel.textContent = text;
  handoffProgress.style.setProperty('--p', pctStr);
}

function clearHandoff({ repairIfBroken = true, markDone = false } = {}) {
  if (state.handoffId) {
    state.lastPausePhase = state.tourPhase;
  }
  if (markDone && state.handoffId) {
    state.handoffDone.add(state.handoffId);
  }
  if (state.handoffId === 'fold-drag' && sim.folder.grabbedResidue >= 0) {
    sim.folder.clearGrab();
  }
  state.handoffId = '';
  state.handoffStage = 0;
  state.handoffTimer = 0;
  state.handoffPlucks = 0;
  state.handoffGuessChoice = -1;
  state.handoffPostTimer = 0;
  if (repairIfBroken && sim.duplex.breakBp >= 0) {
    sim.duplex.repairBreak();
  }
  syncHandoffUI();
}

function activateHandoff(id) {
  state.handoffId = id;
  state.handoffStage = 0;
  state.handoffTimer = 0;
  state.handoffPlucks = 0;
  state.handoffGuessChoice = -1;
  state.handoffPostTimer = 0;
  syncHandoffUI();
}

function answerHandoffGuess(choiceIdx) {
  if (!isGuessHandoff(state.handoffId) || state.handoffStage === 2) return;
  const spec = GUESS_SPECS[state.handoffId];
  state.handoffGuessChoice = choiceIdx;
  state.handoffStage = 2;
  state.handoffPostTimer = 1.15;
  if (choiceIdx === spec.correctIdx) {
    sound.playAnnealFlash();
  } else {
    sound.playBase('A', false);
  }
  syncHandoffUI();
  if (!state.playing) renderOnce();
}

function triggerHandoffAction() {
  if (!state.handoffId || state.handoffStage === 2) return;
  if (state.handoffId === 'pack-pluck') {
    if (sim.duplex.breakBp < 0) {
      state.handoffPlucks += 1;
      state.handoffTimer = 0;
      sim.duplex.pluckImpulse(17, 1.85);
      if (sim.duplex.justSnapped || sim.duplex.breakBp >= 0) {
        sim.duplex.justSnapped = false;
        state.handoffStage = 1;
        sound.playCrisprCut();
      } else {
        sound.playPluck(sim.duplex.sigma);
      }
      syncHandoffUI();
      if (!state.playing) renderOnce();
    } else {
      sim.duplex.repairBreak();
      sound.playLigaseWeld();
      state.handoffStage = 2;
      state.handoffPostTimer = 0.85;
      syncHandoffUI();
      if (!state.playing) renderOnce();
    }
  } else if (state.handoffId === 'fold-drag') {
    const n = sim.folder.activeCount;
    const idx = n > 6 ? 6 : Math.max(0, n - 1);
    const o = idx * 3;
    const px = sim.folder.pos[o] || 0;
    const py = sim.folder.pos[o + 1] || 0;
    const pz = sim.folder.pos[o + 2] || 0;
    sim.folder.setGrab(idx, px + 1.15, py + 0.35, pz);
    sound.playTweezerGrab();
    state.handoffStage = 2;
    state.handoffPostTimer = 0.65;
    syncHandoffUI();
    if (!state.playing) renderOnce();
  } else if (state.handoffId === 'crispr-fire') {
    state.handoffDone.add('crispr-fire');
    clearHandoff({ repairIfBroken: false });
    state.tourPhase = 0.52;
    state.progress = 0.52;
    sound.playCrisprCut();
    updateChainTracker();
    updateCaptionAndScrubber();
    if (!state.playing) renderOnce();
  } else if (state.handoffId === 'cured-share') {
    copyMomentLink();
    state.handoffStage = 2;
    state.handoffPostTimer = 1.1;
    syncHandoffUI();
    if (!state.playing) renderOnce();
  }
}

function syncCompareFlipUI() {
  if (!compareFlip || !compareBeforeBtn || !compareAfterBtn) return;
  const visible = state.uiMode === 'story' && state.storySceneIdx === 7;
  compareFlip.classList.toggle('is-visible', visible);
  compareFlip.dataset.mode = state.compareBefore ? 'before' : 'after';
  const cmp = t().compare;
  if (cmp) {
    compareFlip.setAttribute('aria-label', cmp.label);
    compareBeforeBtn.textContent = cmp.before;
    compareAfterBtn.textContent = cmp.after;
  }
  compareBeforeBtn.classList.toggle('is-active', state.compareBefore);
  compareBeforeBtn.setAttribute('aria-pressed', state.compareBefore ? 'true' : 'false');
  compareAfterBtn.classList.toggle('is-active', !state.compareBefore);
  compareAfterBtn.setAttribute('aria-pressed', !state.compareBefore ? 'true' : 'false');
}

// Mirrors _buildTranslate in dna-sim.js so an instant settle matches the next live frame.
function getTranslateExtrusion(progress, coding) {
  const tr = translateCodingSequence(coding);
  const numCodons = tr.codons.length;
  let stopIdx = numCodons;
  for (let c = 0; c < numCodons; c++) {
    if (tr.codons[c].code === 'STOP') { stopIdx = c; break; }
  }
  const rawStep = progress * (numCodons - 0.12);
  const activeStep = Math.min(rawStep, stopIdx + 0.45);
  const hitStop = rawStep >= stopIdx && stopIdx < numCodons;
  return hitStop ? stopIdx : Math.max(2.0, Math.min(stopIdx, activeStep + 1.45));
}

function setScene8Compare(isBefore, { playAudio = true } = {}) {
  if (state.uiMode !== 'story' || state.storySceneIdx !== 7) return;
  const next = Boolean(isBefore);
  if (next === state.compareBefore) return;
  const sc = STORY_SCENES[7];
  const preset = SEQUENCE_PRESETS[sc.preset];
  if (!preset) return;
  state.compareBefore = next;
  if (next && preset.mutationPreset) {
    const mp = preset.mutationPreset;
    state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
  } else {
    state.codingSeq = preset.coding;
  }
  sim.folder.setSequence(state.codingSeq);
  sim.folder.settleInstant(getTranslateExtrusion(state.progress, state.codingSeq), state.simTime);
  if (canvas) {
    canvas.classList.remove('is-compare-swap');
    void canvas.offsetWidth;
    canvas.classList.add('is-compare-swap');
  }
  if (playAudio) {
    if (next) {
      sound.playBase('T', true);
    } else {
      sound.playAnnealFlash();
    }
  }
  updateChainTracker();
  syncCompareFlipUI();
  updateCaptionAndScrubber();
  if (!state.playing) renderOnce();
}

function showCrisprBanner(stepIdx, { dwell = false, duration = 2.6 } = {}) {
  if (!crisprStageBanner || !crisprBannerStep || !crisprBannerDesc) return;
  const list = t().crisprBanners;
  const b = list && list[stepIdx];
  if (!b) return;
  state.morphBannerActive = false;
  crisprStageBanner.dataset.tone = b.tone || 'gold';
  crisprBannerStep.textContent = b.step;
  crisprBannerDesc.textContent = b.desc;
  crisprStageBanner.classList.add('is-visible');
  state.crisprBannerTimer = duration;
  if (dwell) {
    state.crisprStageDwell = 0.9;
  }
}

function showMorphBanner(stepText, descText, duration = 2.6) {
  if (!crisprStageBanner || !crisprBannerStep || !crisprBannerDesc) return;
  state.morphBannerActive = true;
  crisprStageBanner.dataset.tone = 'sky';
  crisprBannerStep.textContent = stepText;
  crisprBannerDesc.textContent = descText;
  crisprStageBanner.classList.add('is-visible');
  state.crisprBannerTimer = duration;
}

function hideCrisprBanner() {
  state.crisprBannerTimer = 0;
  state.crisprStageDwell = 0;
  state.morphBannerActive = false;
  if (crisprStageBanner) {
    crisprStageBanner.classList.remove('is-visible');
  }
}

function applyLanguage(nextLang, { persist = true } = {}) {
  state.lang = nextLang === 'zh-TW' ? 'zh-TW' : 'en';
  if (persist) persistLang(state.lang);
  document.documentElement.lang = state.lang;
  const d = t();
  document.title = PAGE_ROLE === 'lab' ? (d.labDocTitle || d.docTitle) : d.docTitle;

  if (langToggleBtn) {
    langToggleBtn.textContent = d.langToggleLabel;
    langToggleBtn.title = d.langToggleTitle;
  }
  setTextById('hero-heading', PAGE_ROLE === 'lab' ? (d.labHeroTitle || d.heroTitle) : d.heroTitle);
  setTextById('hero-sub', PAGE_ROLE === 'lab' ? (d.labHeroSub || d.heroSub) : d.heroSub);
  syncCrossPageLinks();
  syncPaceButtons();

  chapterBtns.forEach((btn, i) => {
    const lbl = btn.querySelector('.tab-label');
    if (lbl && d.tabs[i]) lbl.textContent = d.tabs[i];
  });

  if (xRayBtn) xRayBtn.textContent = d.tools.xray;
  if (pinsBtn) pinsBtn.textContent = d.tools.pins;
  syncShareButton(false);
  syncSoundButton();
  if (resetCamBtn) resetCamBtn.textContent = d.tools.reset;
  if (gestureHint) gestureHint.textContent = d.gestureHint;
  syncHandoffUI();
  syncCompareFlipUI();
  if (d.crisprSteps) {
    crisprStepBtns.forEach((btn, i) => {
      if (d.crisprSteps[i]) btn.textContent = d.crisprSteps[i];
    });
  }
  if (crisprStageBanner && crisprStageBanner.classList.contains('is-visible') && state.lastCrisprStepIdx >= 0) {
    showCrisprBanner(state.lastCrisprStepIdx, { dwell: false, duration: Math.max(1.2, state.crisprBannerTimer) });
  }

  // Story stepper dot tooltips
  stepDots.forEach((dot, i) => {
    const sc = d.storyScenes[i];
    if (sc) {
      dot.title = `${i + 1}. ${sc.shortLabel}`;
      dot.setAttribute('aria-label', `${i + 1}. ${sc.shortLabel}`);
    }
  });

  // Deck controls
  if (playBtn) playBtn.textContent = state.playing ? d.deck.pause : d.deck.play;
  if (storyPlayBtn) storyPlayBtn.textContent = state.playing ? d.deck.pause : d.deck.play;
  syncBeatDeckUI();
  if (prevBtn) prevBtn.textContent = d.deck.prev;
  if (nextBtn) nextBtn.textContent = d.deck.next;
  setTextById('torque-slider-label', d.deck.torqueLabel);
  if (topoBtn) topoBtn.textContent = d.deck.topoRelax;
  setTextById('temp-slider-label', d.deck.tempLabel);
  if (pcrBtn) pcrBtn.textContent = d.deck.pcrCycle;
  if (unfoldBtn) unfoldBtn.textContent = d.deck.unfoldPulse;

  // Mutation Lab static chrome + 1-tap Quick Experiments
  setTextById('quick-exp-label', d.labSection.quickExpLabel);
  quickExpBtns.forEach((btn) => {
    const k = btn.dataset.quickExp;
    if (k && d.labSection.quickExps[k]) btn.textContent = d.labSection.quickExps[k];
  });
  presetBtns.forEach((btn) => {
    const pid = btn.dataset.preset;
    if (pid && d.presets[pid]) btn.textContent = d.presets[pid].btn;
  });
  setTextById('focus-dna-label', d.labSection.focusDnaLabel);
  setTextById('focus-aa-label', d.labSection.focusAaLabel);
  if (resetSeqBtn) resetSeqBtn.textContent = d.labSection.resetWt;
  setTextById('presets-drawer-label', d.labSection.presetsDrawer);
  setTextById('footer-hints', d.footerHints);

  // Refresh dynamic state UI
  syncTourButtons();
  syncPluckButtons();
  syncCrisprButton();
  renderMutationLab();

  const ch = CHAPTERS[state.chapterIdx];
  if (state.uiMode === 'story' && state.autoTour) {
    renderStoryHeader(state.storySceneIdx);
  } else {
    buildEquationKicker(ch.id);
    if (hudTitle) hudTitle.textContent = d.chapters[ch.id].title;
  }

  state.lastCaptionTag = null;
  state.lastCaption = '';
  state.lastStepLabel = '';
  state.lastChainKey = '';
  updateChainTracker();
  updateCaptionAndScrubber();
  resetPinSmoothing();
  renderOnce();
}

const pinMotion = new Map();

function resetPinSmoothing() {
  pinMotion.clear();
}

function measureViewport(rerenderIfPaused = false) {
  const rect = viewportWrap.getBoundingClientRect();
  const nextW = Math.max(1, rect.width);
  const nextH = Math.max(1, rect.height);
  const changed = Math.abs(nextW - state.cssW) > 0.5 || Math.abs(nextH - state.cssH) > 0.5;
  state.cssW = nextW;
  state.cssH = nextH;
  renderer.resize(state.cssW, state.cssH);
  if (changed) {
    resetPinSmoothing();
    if (rerenderIfPaused && !state.playing) renderOnce();
  }
}

const ro = new ResizeObserver(() => measureViewport(true));
ro.observe(viewportWrap);
window.addEventListener('resize', () => measureViewport(true), { passive: true });
measureViewport(false);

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

function syncSoundButton() {
  if (!soundBtn) return;
  const on = Boolean(sound.enabled);
  const d = t().tools;
  const label = on ? d.soundMute : d.soundUnmute;
  soundBtn.classList.toggle('is-sound-on', on);
  soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundBtn.setAttribute('aria-label', label);
  soundBtn.title = label;
}

function hasEarlyStopCodon() {
  const tr = translateCodingSequence(state.codingSeq);
  return tr.codons.some((c) => c.code === 'STOP');
}

function syncCrisprButton() {
  if (!crisprRepairBtn) return;
  const preset = SEQUENCE_PRESETS[state.presetId];
  const isMutated = state.codingSeq !== preset.coding;
  const d = t().deck;
  crisprRepairBtn.textContent = isMutated ? d.hdrRepair : d.hdrInject;
}

function syncDeckPanels() {
  const id = CHAPTERS[state.chapterIdx].id;
  if (deckSupercoil) deckSupercoil.classList.toggle('is-visible', id === 'supercoil');
  if (deckMelt) deckMelt.classList.toggle('is-visible', id === 'melt');
  if (deckTimeline) deckTimeline.classList.toggle('is-visible', id !== 'supercoil' && id !== 'melt');
  const showPullFold = id === 'translate' && state.uiMode === 'lab' && !hasEarlyStopCodon();
  if (unfoldBtn) unfoldBtn.style.display = showPullFold ? 'inline-flex' : 'none';
  if (crisprRepairBtn) {
    crisprRepairBtn.style.display = id === 'crispr' ? 'inline-flex' : 'none';
    syncCrisprButton();
  }
}

function syncTourButtons() {
  if (storyRail) {
    storyRail.classList.toggle('is-active', state.autoTour);
  }
  if (!state.autoTour && storyRailFill) {
    storyRailFill.style.width = '0%';
  }
}

function hideGestureHint() {
  if (state.gestureHintHidden || !gestureHint) return;
  state.gestureHintHidden = true;
  gestureHint.classList.add('is-hidden');
}

function syncStoryStepper() {
  if (!stepDots.length) return;
  const pct = Math.round(clamp(state.tourPhase, 0, 1) * 100);
  for (let i = 0; i < stepDots.length; i++) {
    const dot = stepDots[i];
    const fill = stepDotFills[i];
    const isDone = i < state.storySceneIdx;
    const isActive = i === state.storySceneIdx;
    dot.classList.toggle('is-done', isDone);
    dot.classList.toggle('is-active', isActive);
    dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (fill) {
      fill.style.width = isDone ? '100%' : isActive ? `${pct}%` : '0%';
    }
  }
}

function makeEqTok(cls, text) {
  const s = document.createElement('span');
  s.className = cls === 'eq-sep' ? 'eq-sep' : `eq-tok ${cls}`;
  s.textContent = text;
  return s;
}

function renderStoryHeader(sceneIdx) {
  const idx = typeof sceneIdx === 'number' ? sceneIdx : state.storySceneIdx;
  const scLoc = t().storyScenes[idx];
  if (!scLoc) return;
  if (hudTitle) hudTitle.textContent = scLoc.title;
  if (hudKicker && Array.isArray(scLoc.tokens)) {
    hudKicker.textContent = '';
    for (let i = 0; i < scLoc.tokens.length; i++) {
      const tk = scLoc.tokens[i];
      hudKicker.appendChild(makeEqTok(tk.cls, tk.text));
    }
  }
  eqCache.chapterId = '';
  eqCache.lastKey = '';
}

function setUiMode(mode, { keepScene = false, autoPlay = false } = {}) {
  clearHandoff({ repairIfBroken: true });
  state.compareBefore = false;
  const next = mode === 'lab' ? 'lab' : 'story';
  state.uiMode = next;
  syncCompareFlipUI();
  document.body.classList.toggle('is-story-view', next === 'story');
  document.body.classList.toggle('is-lab-view', next === 'lab');

  if (next === 'story') {
    state.autoTour = true;
    syncTourButtons();
    enterStoryScene(keepScene ? state.storySceneIdx : 0, true);
    if (autoPlay && !state.playing) setPlaying(true);
  } else {
    state.autoTour = false;
    state.spotStrength = 0.0;
    syncTourButtons();
    const ch = CHAPTERS[state.chapterIdx];
    buildEquationKicker(ch.id);
    if (hudTitle) hudTitle.textContent = t().chapters[ch.id].title;
    syncDeckPanels();
    state.lastCaptionTag = null;
    state.lastCaption = '';
    state.lastStepLabel = '';
    updateCaptionAndScrubber();
  }
  resetPinSmoothing();
  window.setTimeout(() => measureViewport(), 20);
  renderOnce();
}

function buildEquationKicker(chapterId) {
  if (!hudKicker) return;
  hudKicker.textContent = '';
  const eq = t().equations;

  let v1 = null;
  let v2 = null;
  let v3 = null;
  let stateEl = null;

  if (chapterId === 'supercoil') {
    v1 = makeEqTok('eq-ivory', 'ΔLk +0.00');
    v2 = makeEqTok('eq-cyan', 'ΔTw +0.00');
    v3 = makeEqTok('eq-verm', 'Wr +0.00');
    hudKicker.append(document.createTextNode(eq.supercoilPrefix), v1, document.createTextNode(' = '), v2, document.createTextNode(' + '), v3);
  } else if (chapterId === 'melt') {
    v1 = makeEqTok('eq-verm', eq.meltOpen(0));
    hudKicker.append(document.createTextNode(eq.meltPrefix), makeEqTok('eq-amber', 'A=T 2H'), document.createTextNode(' vs '), makeEqTok('eq-teal', 'G≡C 3H'), document.createTextNode(' · '), v1);
  } else if (chapterId === 'replicate') {
    v1 = makeEqTok('eq-verm', eq.repLead(0));
    v2 = makeEqTok('eq-teal', eq.repLigase(0));
    hudKicker.append(document.createTextNode(eq.repPrefix), v1, document.createTextNode(' vs '), makeEqTok('eq-cyan', eq.repPrimer), document.createTextNode('+'), v2);
  } else if (chapterId === 'transcribe') {
    v1 = makeEqTok('eq-cyan', eq.transMrna(0));
    hudKicker.append(document.createTextNode(eq.transPrefix), makeEqTok('eq-ivory', 'DNA 3′→5′'), document.createTextNode(' → '), v1);
  } else if (chapterId === 'translate') {
    v1 = makeEqTok('eq-cyan', 'ΔG 0.0 kcal/mol');
    stateEl = makeEqTok('eq-teal', eq.foldClean);
    hudKicker.append(document.createTextNode(eq.foldPrefix), v1, document.createTextNode(' · '), stateEl);
  } else if (chapterId === 'crispr') {
    v1 = makeEqTok('eq-amber', 'PAM 5′-AGG-3′');
    v2 = makeEqTok('eq-verm', eq.crisprCut(17));
    hudKicker.append(document.createTextNode(eq.crisprPrefix), v1, document.createTextNode(' → '), v2, document.createTextNode(' → '), makeEqTok('eq-teal', eq.crisprHdr));
  }

  eqCache = { chapterId, v1, v2, v3, stateEl, lastKey: '' };
}

function updateEquationKicker(tel) {
  if (state.uiMode === 'story' && state.autoTour) return;
  const id = eqCache.chapterId;
  if (!id) return;
  const eq = t().equations;

  if (id === 'supercoil' && eqCache.v1 && eqCache.v2 && eqCache.v3) {
    const lk = `${sim.duplex.deltaLk >= 0 ? '+' : ''}${sim.duplex.deltaLk.toFixed(2)}`;
    const tw = `${sim.duplex.deltaTw >= 0 ? '+' : ''}${sim.duplex.deltaTw.toFixed(2)}`;
    const wr = `${sim.duplex.writhe >= 0 ? '+' : ''}${sim.duplex.writhe.toFixed(2)}`;
    const key = `${lk}|${tw}|${wr}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = `ΔLk ${lk}`;
    eqCache.v2.textContent = `ΔTw ${tw}`;
    eqCache.v3.textContent = `Wr ${wr}`;
  } else if (id === 'melt' && eqCache.v1) {
    const pct = Math.round(sim.duplex.meltedFraction * 100);
    const key = `${state.lang}|${pct}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = eq.meltOpen(pct);
  } else if (id === 'replicate' && eqCache.v1 && eqCache.v2) {
    const leadBp = Math.max(0, Math.round(tel.activeBp || 0));
    const okCount = sim.lastReplicateSnapshot?.okCount ?? 0;
    const key = `${state.lang}|${leadBp}|${okCount}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = eq.repLead(leadBp);
    eqCache.v2.textContent = eq.repLigase(okCount);
  } else if (id === 'transcribe' && eqCache.v1) {
    const nt = Math.max(0, Math.round(tel.activeBp || 0));
    const key = `${state.lang}|${nt}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = eq.transMrna(nt);
  } else if (id === 'translate' && eqCache.v1 && eqCache.stateEl) {
    const dg = (tel.deltaG || 0).toFixed(1);
    const sticky = Boolean(tel.stickyPatch);
    const key = `${state.lang}|${dg}|${sticky ? 1 : 0}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = `ΔG ${dg} kcal/mol`;
    eqCache.stateEl.textContent = sticky ? eq.foldSticky : eq.foldClean;
    eqCache.stateEl.className = sticky ? 'eq-tok eq-verm' : 'eq-tok eq-teal';
  } else if (id === 'crispr' && eqCache.v1 && eqCache.v2) {
    const tgt = sim.lastCrisprTarget;
    const pam = tgt && tgt.pamFound ? `PAM 5′-${tgt.pamSeq}-3′` : eq.crisprPamMismatch;
    const cut = tgt && tgt.pamFound ? eq.crisprCut(tgt.cutBp + 1) : eq.crisprScan;
    const key = `${state.lang}|${pam}|${cut}`;
    if (key === eqCache.lastKey) return;
    eqCache.lastKey = key;
    eqCache.v1.textContent = pam;
    eqCache.v2.textContent = cut;
  }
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
  measureViewport();
  resetPinSmoothing();
  if (!state.playing) renderOnce();
  window.setTimeout(() => {
    measureViewport();
    if (!state.playing) renderOnce();
  }, 40);
}

const pinProj = { x: 0, y: 0, depth: 0, visible: false };
const pinUsedSlots = [];

function resolvePinLabel(lm) {
  const d = t();
  if (state.uiMode === 'story') {
    const sp = d.storyPins;
    switch (lm.id) {
      case 'codon7':
        return sp.codon7;
      case 'coil-form':
        if (state.storySceneIdx === 1 && state.tourPhase >= 0.84 && Math.abs(sim.duplex.writhe) < 0.06) {
          return sp.coilReady || sp.coilHelix;
        }
        return Math.abs(sim.duplex.writhe) > 0.12 ? sp.coilLoop : sp.coilHelix;
      case 'topo':
        return sp.topo;
      case 'groove':
        return sp.groove;
      case 'at-bubble':
        return sp.atBubble;
      case 'gc-clamp':
        return sp.gcClamp;
      case 'mech-dsb':
        return sp.mechDsb;
      case 'helicase':
        return sp.helicase;
      case 'leading':
        return sp.leading;
      case 'okazaki':
        return sp.okazaki;
      case 'slip-warn':
        return sp.slipWarn;
      case 'slip-typo':
        return sp.slipTypo;
      case 'hybrid':
        if (state.storySceneIdx === 4) {
          const st = lm.meta?.typoStage;
          if (st === 'approaching') return sp.hybridApproaching || sp.hybridCopy;
          if (st === 'copying') return sp.hybridTypo;
        }
        return sp.hybridCopy;
      case 'mrna-typo':
        return sp.mrnaTypo;
      case 'mrna':
      case 'mrna-tail':
        return sp.mrna;
      case 'mrna-mut-incoming':
        return sp.mrnaMutIncoming;
      case 'sticky':
        return sp.sticky;
      case 'helix':
        return sp.helix;
      case 'decode':
        return sp.decode;
      case 'pam-scan':
        return sp.pamScan || lm.label;
      case 'hdr-standby':
        return sp.hdrStandby || lm.label;
      case 'pam':
        return sp.pam;
      case 'rloop':
        return lm.meta?.verified ? (sp.rloopLocked || sp.rloop) : sp.rloop;
      case 'dsb':
        return sp.dsb;
      case 'crispr-typo':
        return sp.crisprTypo || lm.label;
      case 'hdr':
        return lm.meta?.sealed ? (sp.hdrSealed || sp.hdr) : sp.hdr;
      case 'crispr-healed':
        return sp.crisprHealed || lm.label;
      default:
        return lm.label;
    }
  }

  // Lab mode: native English labels or crisp Traditional Chinese scientific terms
  if (state.lang !== 'zh-TW' || !d.labPins) return lm.label;
  const lp = d.labPins;
  switch (lm.id) {
    case 'coil-form':
      return Math.abs(sim.duplex.writhe) > 0.12
        ? (sim.duplex.sigma > 0 ? lp.coilLeft : lp.coilRight)
        : lp.coilB;
    case 'topo':
      return lp.topo;
    case 'groove':
      return lp.groove;
    case 'at-bubble':
      return lp.atBubble;
    case 'gc-clamp':
      return lp.gcClamp;
    case 'mech-dsb':
      return lp.mechDsb(lm.meta?.bp ?? 18);
    case 'helicase':
      return lp.helicase;
    case 'leading':
      return lp.leading;
    case 'okazaki':
      return lp.okazaki;
    case 'hybrid':
      return lp.hybrid;
    case 'mrna':
    case 'mrna-tail':
      return lp.mrna;
    case 'mrna-typo':
      return d.storyPins?.mrnaTypo || lm.label;
    case 'sticky':
      return lp.sticky(lm.meta?.code || 'Val');
    case 'helix':
      return lp.helix;
    case 'decode':
      return lp.decode;
    case 'pam-scan':
      return lp.pamScan || lm.label;
    case 'hdr-standby':
      return lp.hdrStandby || lm.label;
    case 'pam':
      return lm.meta?.pamFound ? lp.pam(lm.meta.pamSeq) : lp.pamMissing;
    case 'rloop':
      return lp.rloop;
    case 'dsb':
      return lp.dsb;
    case 'crispr-typo':
      return lp.crisprTypo || lm.label;
    case 'hdr':
      return lp.hdr;
    case 'crispr-healed':
      return lp.crisprHealed || lm.label;
    default:
      return lm.label;
  }
}

function smooth01(e0, e1, x) {
  const span = e1 - e0;
  if (Math.abs(span) < 1e-6) return x >= e1 ? 1 : 0;
  const t = clamp((x - e0) / span, 0, 1);
  return t * t * (3 - 2 * t);
}

function updatePins(dt = 0.016) {
  if (!pinPool.length) return;
  if (!state.showPins) {
    for (let i = 0; i < pinPool.length; i++) {
      if (pinPool[i].visible) {
        pinPool[i].el.style.opacity = '0';
        pinPool[i].g.style.opacity = '0';
        pinPool[i].visible = false;
      }
    }
    state.visiblePinCount = 0;
    return;
  }

  const maxPins = state.cssW < 480 ? 2 : 3;
  const lms = sim.landmarks;
  pinUsedSlots.length = 0;
  let slot = 0;
  const pillAlpha = 1 - Math.exp(-6.5 * Math.max(dt, 0.016));
  const halfW = state.cssW * 0.5;
  const edgePad = 8;
  const minLead = state.cssW < 480 ? 20 : 34;
  const centerClear = state.cssW < 480 ? state.cssW * 0.13 : state.cssW * 0.11;
  const maxY = Math.max(44, state.cssH - 42);

  for (let i = 0; i < lms.length && slot < maxPins && slot < pinPool.length; i++) {
    const lm = lms[i];
    if (lm.id === 'sticky' && state.uiMode === 'story' && getNarrativeHealthState() === 'cured') continue;
    renderer.project(lm.x, lm.y, lm.z, pinProj);
    if (
      !pinProj.visible ||
      pinProj.x < 6 ||
      pinProj.x > state.cssW - 6 ||
      pinProj.y < 10 ||
      pinProj.y > state.cssH - 10
    ) {
      continue;
    }

    // 1. EXACT pixel-locked 3D anchor dot — ZERO lag, ZERO clamping, ZERO collision drift!
    const ax = pinProj.x;
    const ay = pinProj.y;

    const node = pinPool[slot];
    const displayLabel = resolvePinLabel(lm);
    if (node.lastText !== displayLabel) {
      node.pill.textContent = displayLabel;
      node.lastText = displayLabel;
      // Measure once on text change only (zero DOM reads during normal rAF!)
      const estW = Math.min(176, Math.max(72, displayLabel.length * (state.lang === 'zh-TW' ? 11.0 : 6.4) + 18));
      node.measuredW = node.pill.offsetWidth || estW;
    }
    if (node.lastTone !== lm.tone) {
      node.el.dataset.tone = lm.tone;
      node.g.dataset.tone = lm.tone;
      node.lastTone = lm.tone;
    }

    const pillW = node.measuredW;
    const roomLeft = ax - edgePad;
    const roomRight = state.cssW - ax - edgePad;

    // 2. Smart side selection: keep outer-rim anchors on their outer side (never flip inward across molecule!)
    let pm = pinMotion.get(lm.id);
    let desiredSide = lm.side || (ax >= halfW ? 'right' : 'left');
    const nearLeftWall = ax < edgePad + 54;
    const nearRightWall = state.cssW - ax < edgePad + 54;
    if (desiredSide === 'left' && nearLeftWall && roomRight > roomLeft + 24) {
      desiredSide = 'right';
    } else if (desiredSide === 'right' && nearRightWall && roomLeft > roomRight + 24) {
      desiredSide = 'left';
    }

    let side = desiredSide;
    if (pm) {
      side = pm.side;
      if (side === 'left' && nearLeftWall && roomRight > roomLeft + 32) {
        side = 'right';
      } else if (side === 'right' && nearRightWall && roomLeft > roomRight + 32) {
        side = 'left';
      } else if (lm.side && side !== lm.side) {
        if ((lm.side === 'left' && !nearLeftWall) || (lm.side === 'right' && !nearRightWall)) {
          side = lm.side;
        }
      }
    }

    const placeLeft = side === 'left';

    // 3. Target pill box outside the 3D molecule silhouette with continuous smoothstep tight-margin ramp
    const maxPillLeft = Math.max(edgePad, state.cssW - pillW - edgePad);
    let targetLeft;
    let tightness;
    if (placeLeft) {
      let targetRight = ax - minLead;
      if (ax <= halfW + 26) {
        targetRight = Math.min(targetRight, halfW - centerClear);
      }
      targetLeft = clamp(targetRight - pillW, edgePad, Math.max(edgePad, Math.min(ax - 10 - pillW, maxPillLeft)));
      tightness = smooth01(pillW + 24, pillW + 4, ax - edgePad);
    } else {
      let targetL = ax + minLead;
      if (ax >= halfW - 26) {
        targetL = Math.max(targetL, halfW + centerClear);
      }
      targetLeft = clamp(targetL, Math.min(maxPillLeft, Math.max(edgePad, ax + 10)), maxPillLeft);
      tightness = smooth01(pillW + 24, pillW + 4, state.cssW - ax - edgePad);
    }

    // Sticky vertical escape direction with wide hysteresis (0.40..0.60) prevents sign flip-flopping!
    const yNorm = ay / Math.max(1, state.cssH);
    let tightDir = pm ? pm.tightDir : (yNorm > 0.5 ? -1 : 1);
    if (yNorm > 0.60) tightDir = -1;
    else if (yNorm < 0.40) tightDir = 1;

    const targetLy = clamp(ay + tightDir * 30 * tightness, 20, maxY);

    if (!pm) {
      pm = { lx: targetLeft, ly: targetLy, side, tightDir };
      pinMotion.set(lm.id, pm);
    } else {
      pm.side = side;
      pm.tightDir = tightDir;
      pm.lx += (targetLeft - pm.lx) * pillAlpha;
      pm.ly += (targetLy - pm.ly) * pillAlpha;
    }

    const pillLeft = clamp(pm.lx, edgePad, maxPillLeft);
    const pillRight = pillLeft + pillW;
    const attachX = placeLeft ? pillRight : pillLeft;

    // 4. Smooth vertical collision avoidance ONLY on the pill (NEVER detaches the anchor dot!)
    let ly = clamp(pm.ly, 20, maxY);
    for (let u = 0; u < pinUsedSlots.length; u++) {
      const prev = pinUsedSlots[u];
      const xOverlap = !(pillRight + 8 < prev.left || pillLeft - 8 > prev.right);
      if (xOverlap && Math.abs(ly - prev.y) < 30) {
        ly = clamp(prev.y + (ly >= prev.y ? 32 : -32), 20, maxY);
      }
    }
    pinUsedSlots.push({ left: pillLeft, right: pillRight, y: ly });

    // 5. Crisp CAD angled SVG elbow polyline: exact 3D dot (ax, ay) -> elbow -> pill border (attachX, ly)
    const dx = Math.abs(attachX - ax);
    const dy = Math.abs(ly - ay);
    const dir = attachX >= ax ? 1 : -1;
    let pts;
    if (dx < 4) {
      pts = `${ax.toFixed(1)},${ay.toFixed(1)} ${attachX.toFixed(1)},${ly.toFixed(1)}`;
    } else {
      const diagRun = Math.min(dx * 0.62, Math.max(dy * 0.9, 8));
      const elbowX = ax + dir * diagRun;
      pts = `${ax.toFixed(1)},${ay.toFixed(1)} ${elbowX.toFixed(1)},${ly.toFixed(1)} ${attachX.toFixed(1)},${ly.toFixed(1)}`;
    }

    const axStr = ax.toFixed(1);
    const ayStr = ay.toFixed(1);
    node.dot.setAttribute('cx', axStr);
    node.dot.setAttribute('cy', ayStr);
    node.ring.setAttribute('cx', axStr);
    node.ring.setAttribute('cy', ayStr);
    node.elbowBg.setAttribute('points', pts);
    node.elbow.setAttribute('points', pts);
    node.g.style.opacity = '1';

    node.el.style.transform = `translate3d(${pillLeft.toFixed(1)}px, calc(${ly.toFixed(1)}px - 50%), 0)`;
    node.el.style.opacity = '1';
    node.visible = true;
    node.id = lm.id;
    node.side = pm.side;
    node.anchorX = ax;
    node.anchorY = ay;
    node.attachX = attachX;
    node.labelY = ly;
    slot++;
  }

  for (let i = slot; i < pinPool.length; i++) {
    if (pinPool[i].visible) {
      pinPool[i].el.style.opacity = '0';
      pinPool[i].g.style.opacity = '0';
      pinPool[i].visible = false;
    }
  }
  state.visiblePinCount = slot;
}

/**
 * Smoothly transitions between modes:
 *  - Lab Twist (0) <-> Melt (1): shares live DuplexPhysics molecule -> zero veil, continuous morph!
 *  - Story transitions: sleek Cryo-EM Act & Scene interstitial card + establishing camera zoom-in glide.
 *  - Other Lab transitions: smooth 240ms Cryo-EM optical veil crossfade + camera glide.
 */
function cancelTransitionVeil() {
  if (state.transitionTimer) {
    clearTimeout(state.transitionTimer);
    state.transitionTimer = 0;
  }
  state.pendingChapterIdx = -1;
  state.pendingStoryCallback = null;
  if (stageVeil) stageVeil.classList.remove('is-fading', 'has-title');
  if (veilKicker) veilKicker.textContent = '';
  if (veilTitle) veilTitle.textContent = '';
  if (veilBridge) veilBridge.textContent = '';
}

function transitionToChapter(nextIdx, resetProgress = true, instant = false, onApplied = null, veilMeta = null) {
  const targetIdx = (nextIdx + CHAPTERS.length) % CHAPTERS.length;
  const prevIdx = state.chapterIdx;
  const isPhysicsMorph =
    (prevIdx === 0 && targetIdx === 1) || (prevIdx === 1 && targetIdx === 0);

  // Never cancel and restart an in-flight crossfade to the exact same destination
  if (!instant && !onApplied && state.transitionTimer && state.pendingChapterIdx === targetIdx) {
    return;
  }

  cancelTransitionVeil();

  if (instant || (state.reducedMotion && !veilMeta) || (!veilMeta && isPhysicsMorph) || !stageVeil || (!veilMeta && prevIdx === targetIdx)) {
    applyChapterImmediate(targetIdx, resetProgress);
    if (onApplied) onApplied();
    return;
  }

  // Smooth Cryo-EM optical crossfade (with Act/Scene title & causal bridge card during Story transitions)
  state.pendingChapterIdx = targetIdx;
  state.pendingStoryCallback = onApplied;
  if (veilMeta && veilKicker && veilTitle) {
    veilKicker.textContent = veilMeta.kicker || '';
    veilTitle.textContent = veilMeta.title || '';
    if (veilBridge) veilBridge.textContent = veilMeta.bridge || '';
    stageVeil.classList.add('has-title');
  } else {
    if (veilKicker) veilKicker.textContent = '';
    if (veilTitle) veilTitle.textContent = '';
    if (veilBridge) veilBridge.textContent = '';
    stageVeil.classList.remove('has-title');
  }
  stageVeil.classList.add('is-fading');
  const fadeInMs = state.reducedMotion ? 40 : (veilMeta ? 380 : 190);
  const holdMs = state.reducedMotion ? (veilMeta ? 420 : 0) : (veilMeta ? (veilMeta.holdMs ?? 720) : 35);

  state.transitionTimer = window.setTimeout(() => {
    const cb = state.pendingStoryCallback;
    state.pendingStoryCallback = null;
    state.suppressCaptionSwap = true;
    applyChapterImmediate(targetIdx, resetProgress);
    if (cb) cb();
    state.suppressCaptionSwap = false;
    // Gentle establishing camera zoom-in glide as the veil lifts (disabled under reduced motion)
    if (!state.reducedMotion) {
      state.camDist = Math.min(MAX_CAM_DIST, state.targetDist * 1.13);
    }
    state.transitionTimer = window.setTimeout(() => {
      if (stageVeil) stageVeil.classList.remove('is-fading', 'has-title');
      state.transitionTimer = 0;
      state.pendingChapterIdx = -1;
    }, holdMs);
  }, fadeInMs);
}

function getNarrativeHealthState() {
  if (state.uiMode === 'story') {
    if (state.storySceneIdx === 7 && state.compareBefore) {
      return 'mutated';
    }
    const s6Repair = STORY_SCENES[6]?.repairAt ?? 0.84;
    if (
      state.storySceneIdx === 7 ||
      (state.storySceneIdx === 6 && (state.storyRepairFired || state.tourPhase >= s6Repair))
    ) {
      return 'cured';
    }
    const s3Warn = STORY_SCENES[3]?.warnAt ?? 0.44;
    const s3Slip = STORY_SCENES[3]?.slipAt ?? 0.72;
    if (
      state.storySceneIdx === 3 &&
      !state.storySlipFired &&
      state.tourPhase >= s3Warn &&
      state.tourPhase < s3Slip
    ) {
      return 'warn';
    }
  }
  const preset = SEQUENCE_PRESETS[state.presetId];
  if (preset && state.codingSeq !== preset.coding) return 'mutated';
  return 'healthy';
}

function applyChapterImmediate(idx, resetProgress = true) {
  state.chapterIdx = (idx + CHAPTERS.length) % CHAPTERS.length;
  const ch = CHAPTERS[state.chapterIdx];
  state.lastSoundBp = -1;
  state.lastSoundCodon = -1;
  state.lastCrisprPhase = '';
  state.lastGuideCount = 0;
  state.lastCrisprSealFired = false;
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
  sim.duplex.topoStoryStage = 0.0;
  state.selectedBp = -1;
  sim.folder.clearGrab();
  if (bpInspector) bpInspector.classList.remove('is-visible');

  // Smooth biophysical handoffs between Twist <-> Melt -> Machinery
  if (ch.id === 'melt') {
    // Unwind any supercoiling smoothly when entering Melt so TATA bubbles open cleanly
    sim.duplex.setTargetSigma(0.0);
    setSigmaUI(0.0);
    if (!state.autoTour && sim.duplex.targetTempC < 42 && !sim.duplex.pcrCycling) {
      sim.duplex.setTargetTemp(72);
      setTempUI(72);
    }
  } else if (ch.id === 'supercoil') {
    sim.duplex.pcrCycling = false;
    setPcrUI(false);
    sim.duplex.setTargetTemp(37.0);
    setTempUI(37);
  } else {
    sim.duplex.pcrCycling = false;
    setPcrUI(false);
    sim.duplex.setTargetSigma(0.0);
    sim.duplex.setTargetTemp(37.0);
    sim.duplex.breakBp = -1;
    sim.duplex.breakGap = 0.0;
    sim.duplex.shearLoad = 0.0;
    sim.duplex.ligaseFlash = 0.0;
    sim.duplex.justSnapped = false;
    sim.duplex.justRepaired = false;
  }
  syncPluckButtons();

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

  if (state.uiMode === 'story' && state.autoTour) {
    renderStoryHeader(state.storySceneIdx);
  } else {
    buildEquationKicker(ch.id);
    if (hudTitle) hudTitle.textContent = t().chapters[ch.id].title;
  }
  state.lastStepLabel = '';
  syncDeckPanels();
  state.lastCaptionTag = null;
  state.lastCaption = '';
  resetPinSmoothing();
  updateCaptionAndScrubber();
  renderOnce();
}

function applyStorySceneSetup(targetIdx, { preserveDuplex = false } = {}) {
  const sc = STORY_SCENES[targetIdx];
  const preset = SEQUENCE_PRESETS[sc.preset];
  const ch = CHAPTERS[sc.chapterIdx];

  state.storySceneIdx = targetIdx;
  state.storySlipFired = false;
  state.storyRepairFired = false;
  state.compareBefore = false;
  state.beatWaiting = false;
  state.beatHoldIdx = -1;
  state.lastPausePhase = -1;
  syncCompareFlipUI();
  syncBeatDeckUI();
  state.tourPhase = 0.0;
  state.tourTopoFired = false;
  sim.duplex.topoStoryStage = 0.0;
  state.presetId = sc.preset;
  sim.duplex.breakBp = -1;
  sim.duplex.breakGap = 0.0;
  sim.duplex.shearLoad = 0.0;
  sim.duplex.ligaseFlash = 0.0;
  sim.duplex.justSnapped = false;
  sim.duplex.justRepaired = false;
  syncPluckButtons();
  if (sc.mutated && preset.mutationPreset) {
    const mp = preset.mutationPreset;
    state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
  } else {
    state.codingSeq = preset.coding;
  }
  renderMutationLab();

  if (typeof sc.startP === 'number') {
    state.progress = sc.startP;
  } else {
    state.progress = 0.0;
  }

  if (ch.id === 'transcribe') {
    sim.mrnaTail.reset();
    for (let s = 0; s < 24; s++) {
      renderFrame(0.02);
    }
  } else if (ch.id === 'translate') {
    sim.folder.setSequence(state.codingSeq);
    if (!sc.mutated) {
      sim.folder.settleInstant(8.0, state.simTime);
    } else {
      sim.folder._prevActiveCount = 0;
    }
  } else if (ch.id === 'melt') {
    sim.duplex.pcrCycling = false;
    setPcrUI(false);
    sim.duplex.setTargetTemp(37.0);
    setTempUI(37);
  } else if (ch.id === 'supercoil') {
    sim.duplex.setTargetSigma(0.0);
    if (sc.straightIntro && !preserveDuplex) {
      sim.duplex.settleInstant(state.simTime);
    }
    setSigmaUI(0.0);
  }

  if (state.uiMode === 'story') {
    renderStoryHeader(targetIdx);
  } else {
    buildEquationKicker(ch.id);
    if (hudTitle) hudTitle.textContent = t().chapters[ch.id].title;
  }

  state.lastPct = -1;
  state.lastCaptionTag = null;
  state.lastCaption = '';
  state.lastStepLabel = '';
  state.lastChainKey = '';
  resetPinSmoothing();
  if (storyRailFill) {
    storyRailFill.style.width = `${((targetIdx / STORY_SCENES.length) * 100).toFixed(1)}%`;
  }
  syncStoryStepper();
  updateChainTracker();
  updateCaptionAndScrubber();
  renderOnce();
}

function enterStoryScene(nextSceneIdx, instant = false, { autoAdvance = false } = {}) {
  clearHandoff({ repairIfBroken: true });
  hideCrisprBanner();
  state.lastCrisprStepIdx = -1;
  state.handoffDone.clear();
  const prevSceneIdx = state.storySceneIdx;
  const targetIdx = (nextSceneIdx + STORY_SCENES.length) % STORY_SCENES.length;
  const sc = STORY_SCENES[targetIdx];
  const d = t();
  const scLoc = d.storyScenes[targetIdx];
  state.autoTour = true;
  syncTourButtons();

  // Continuous zero-cut 3D morph across Scenes 1-3 (all share the exact same 36-bp DuplexPhysics helix)
  const isDuplexMorph =
    !instant &&
    state.uiMode === 'story' &&
    prevSceneIdx >= 0 &&
    prevSceneIdx <= 2 &&
    targetIdx >= 0 &&
    targetIdx <= 2 &&
    prevSceneIdx !== targetIdx;

  state.lastTransitionWasMorph = isDuplexMorph;

  if (isDuplexMorph) {
    transitionToChapter(sc.chapterIdx, false, true, () => {
      applyStorySceneSetup(targetIdx, { preserveDuplex: true });
    });
    if (scLoc) {
      const stepTxt = `${scLoc.act} · ${targetIdx + 1}/${STORY_SCENES.length}`;
      showMorphBanner(stepTxt, scLoc.title, autoAdvance ? 2.8 : 2.2);
    }
    return;
  }

  const autoHoldMs = state.storyEdition === '7m' ? 1850 : state.storyEdition === '5m' ? 1650 : 1450;
  const veilMeta = !instant && scLoc
    ? {
        kicker: (d.actTitles && d.actTitles[sc.actIdx]) || scLoc.act,
        title: scLoc.title,
        bridge: scLoc.bridge || '',
        holdMs: autoAdvance ? autoHoldMs : 1150,
      }
    : null;
  transitionToChapter(sc.chapterIdx, false, instant, () => applyStorySceneSetup(targetIdx), veilMeta);
}

function syncPluckButtons() {
  const broken = sim.duplex.breakBp >= 0;
  const dk = t().deck;
  const label = broken ? dk.repairBreak : dk.pluckWave;
  if (pluckCoilBtn) {
    if (pluckCoilBtn.textContent !== label) pluckCoilBtn.textContent = label;
    pluckCoilBtn.classList.toggle('is-teal', broken);
  }
  if (pluckMeltBtn) {
    if (pluckMeltBtn.textContent !== label) pluckMeltBtn.textContent = label;
    pluckMeltBtn.classList.toggle('is-teal', broken);
  }
}

function updateCaptionAndScrubber() {
  const ch = CHAPTERS[state.chapterIdx];
  const d = t();
  const chCaps = d.chapters[ch.id].captions;
  let activeTag = '';
  let activeCap = chCaps[0];
  let stepLabel = `${ch.num} / 0${CHAPTERS.length}`;

  if (state.autoTour) {
    const scLoc = d.storyScenes[state.storySceneIdx];
    const beats = getActiveStoryBeats(state.storySceneIdx);
    activeTag = (beats[0] && beats[0].tag) || '';
    activeCap = (beats[0] && beats[0].text) || chCaps[0];
    for (let i = 0; i < beats.length; i++) {
      if (state.tourPhase >= (beats[i].at || 0)) {
        activeTag = beats[i].tag || '';
        activeCap = beats[i].text;
      }
    }
    stepLabel = `${scLoc.act} · ${state.storySceneIdx + 1}/${STORY_SCENES.length}`;
    syncStoryStepper();
  } else if (ch.id === 'supercoil') {
    if (sim.duplex.breakBp >= 0) {
      activeCap = d.breakCaptions.supercoilBreak;
    } else if (sim.duplex.ligaseFlash > 0.1) {
      activeCap = d.breakCaptions.supercoilLigase;
    } else if (sim.duplex.topoTimer > 0.05) {
      activeCap = chCaps[2];
    } else if (sim.duplex.sigma < -0.04) {
      activeCap = chCaps[1];
    } else {
      activeCap = chCaps[0];
    }
  } else if (ch.id === 'melt') {
    if (sim.duplex.breakBp >= 0) {
      activeCap = d.breakCaptions.meltBreak;
    } else if (sim.duplex.ligaseFlash > 0.1) {
      activeCap = d.breakCaptions.meltLigase;
    } else if (sim.duplex.pcrCycling) {
      activeCap = chCaps[2];
    } else if (state.presetId === 'tata') {
      activeCap = chCaps[1];
    } else {
      activeCap = chCaps[0];
    }
  } else if (ch.id === 'translate') {
    if (hasEarlyStopCodon() && state.progress >= 0.42) {
      activeCap = d.foldStopCaption;
    } else if (sim.folder.stickyPatch && state.progress >= 0.65) {
      activeCap = chCaps[2];
    } else if (state.progress >= ch.captions[1].at) {
      activeCap = chCaps[1];
    } else {
      activeCap = chCaps[0];
    }
  } else {
    for (let i = 0; i < ch.captions.length; i++) {
      if (state.progress >= ch.captions[i].at) activeCap = chCaps[i];
    }
  }

  const changedCap = activeCap !== state.lastCaption;
  const shouldPulse = changedCap && state.lastCaption !== '' && !state.suppressCaptionSwap && Boolean(captionLine);
  if (captionTag && activeTag !== state.lastCaptionTag) {
    captionTag.textContent = activeTag;
    state.lastCaptionTag = activeTag;
  }
  if (changedCap) {
    captionText.textContent = activeCap;
    state.lastCaption = activeCap;
    if (shouldPulse) {
      captionLine.classList.add('is-swap');
      requestAnimationFrame(() => {
        if (captionLine) captionLine.classList.remove('is-swap');
      });
    }
  }
  if (stepLabel !== state.lastStepLabel) {
    if (captionStep) captionStep.textContent = stepLabel;
    state.lastStepLabel = stepLabel;
  }

  const pct = Math.round(state.progress * 100);
  if (pct !== state.lastPct) {
    if (scrubber) scrubber.value = String(Math.round(state.progress * 1000));
    if (timeReadout) timeReadout.textContent = `${pct}%`;
    state.lastPct = pct;
  }
}

// ── Live 36-bp Sequence & Focus Codon Editor ──
function getDefaultFocusCodon(presetId) {
  const mp = SEQUENCE_PRESETS[presetId]?.mutationPreset;
  return mp ? Math.floor(mp.index / 3) : 0;
}

function renderMutationLab() {
  const preset = SEQUENCE_PRESETS[state.presetId];
  const d = t();
  const pLoc = d.presets[state.presetId];
  const data = translateCodingSequence(state.codingSeq);
  const analysis = analyzeMutations(preset.coding, state.codingSeq);
  const mp = preset.mutationPreset;
  const hotspotCodon = mp ? Math.floor(mp.index / 3) : -1;

  state.mutStatusText = d.mutStatus[analysis.status] || analysis.status;

  sim.duplex.setSequence(state.codingSeq);
  sim.folder.setSequence(state.codingSeq);

  if (state.selectedBp >= 0) {
    state.focusCodon = clamp(Math.floor(state.selectedBp / 3), 0, data.codons.length - 1);
  } else if (state.focusCodon < 0 || state.focusCodon >= data.codons.length) {
    state.focusCodon = getDefaultFocusCodon(state.presetId);
  }

  const isMutatedSeq = state.codingSeq !== preset.coding;
  const hintPos = mp ? mp.index + 1 : 20;
  const hintBase = mp ? preset.coding[mp.index] : 'A';

  if (mutBadge) {
    mutBadge.textContent = state.mutStatusText;
    mutBadge.setAttribute('data-tone', analysis.badgeTone);
  }

  if (mutSummary) {
    if (analysis.status === 'WILD-TYPE') {
      mutSummary.textContent = d.mutSummary.wild(hintPos, hintBase);
    } else if (analysis.status === 'NONSENSE') {
      const first = analysis.aaDiffs.find((diff) => diff.to === 'STOP') || analysis.aaDiffs[0];
      mutSummary.textContent = d.mutSummary.nonsense(first);
    } else if (analysis.status === 'MISSENSE') {
      mutSummary.textContent = d.mutSummary.missense(analysis.aaDiffs[0], analysis.baseDiffs.length);
    } else {
      mutSummary.textContent = d.mutSummary.silent(analysis.baseDiffs.length);
    }
  }

  if (focusTryBtn) {
    focusTryBtn.textContent = pLoc.tryShort;
    focusTryBtn.hidden = isMutatedSeq;
  }
  if (resetSeqBtn) {
    resetSeqBtn.hidden = !isMutatedSeq;
  }

  if (geneNote) geneNote.textContent = `${pLoc.gene}: ${pLoc.note}`;

  presetBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.preset === state.presetId);
  });

  if (!codonStrip) {
    syncCrisprButton();
    syncDeckPanels();
    return;
  }

  // Layer 2: Compact single-row 12-codon ribbon
  codonStrip.textContent = '';
  codonCells = [];

  for (let c = 0; c < data.codons.length; c++) {
    const codon = data.codons[c];
    const startBp = c * 3;
    let codonMutated = false;
    for (let k = 0; k < 3; k++) {
      if (state.codingSeq[startBp + k] !== preset.coding[startBp + k]) {
        codonMutated = true;
        break;
      }
    }
    const isFocused = c === state.focusCodon;
    const isHotspot = c === hotspotCodon && !codonMutated;

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.role = 'option';
    pill.setAttribute('aria-selected', isFocused ? 'true' : 'false');
    pill.className =
      'codon-pill' +
      (isFocused ? ' is-focused' : '') +
      (codonMutated ? ' is-mutated' : '') +
      (isHotspot ? ' is-hotspot' : '') +
      (codon.translated ? '' : ' is-stopped');

    const numEl = document.createElement('span');
    numEl.className = 'codon-pill-num';
    numEl.textContent = `C${c + 1}`;
    pill.appendChild(numEl);

    const dotEl = document.createElement('span');
    dotEl.className = 'codon-pill-dot';
    dotEl.style.background = codon.hex;
    pill.appendChild(dotEl);

    const aaEl = document.createElement('span');
    aaEl.className = 'codon-pill-aa';
    aaEl.textContent = codon.code;
    pill.appendChild(aaEl);

    pill.addEventListener('click', () => {
      state.focusCodon = c;
      state.selectedBp = c * 3 + 1;
      sound.playBase(state.codingSeq[c * 3 + 1], false);
      renderMutationLab();
      renderOnce();
    });

    codonStrip.appendChild(pill);
    codonCells.push(pill);
  }

  // Keep focused pill horizontally centered inside the ribbon (never scrolling the page vertically)
  const focusedPill = codonCells[state.focusCodon];
  if (focusedPill && codonStrip.scrollWidth > codonStrip.clientWidth) {
    const targetLeft = focusedPill.offsetLeft - (codonStrip.clientWidth - focusedPill.offsetWidth) * 0.5;
    codonStrip.scrollLeft = Math.max(0, targetLeft);
  }

  // Layer 3: Tactile Focus Codon Live Card (DNA -> mRNA -> Protein)
  const fc = data.codons[state.focusCodon];
  const fcStart = state.focusCodon * 3;
  if (focusCodonTitle) {
    focusCodonTitle.textContent = d.labSection.focusCodonTitle(state.focusCodon + 1, fcStart + 1, fcStart + 3);
  }

  if (focusBaseRow) {
    focusBaseRow.textContent = '';
    for (let k = 0; k < 3; k++) {
      const basePos = fcStart + k;
      const ch = state.codingSeq[basePos];
      const wildCh = preset.coding[basePos];
      const isBaseMut = ch !== wildCh;
      const isHint = !isMutatedSeq && mp && basePos === mp.index;

      const slot = document.createElement('div');
      slot.className = 'focus-base-slot';

      const keyBtn = document.createElement('button');
      keyBtn.type = 'button';
      keyBtn.className =
        'focus-base-btn' +
        (isBaseMut ? ' is-mutated' : '') +
        (isHint ? ' is-hint' : '');
      keyBtn.dataset.base = ch;
      keyBtn.dataset.bpIndex = String(basePos);
      const bName = d.baseNames ? d.baseNames[ch] : BASE_META[ch].name;
      keyBtn.title = d.labSection.baseKeyTitle(basePos + 1, bName);
      keyBtn.textContent = ch;
      keyBtn.addEventListener('click', () => {
        const nextBase = BASES[(BASES.indexOf(ch) + 1) % BASES.length];
        state.codingSeq =
          state.codingSeq.slice(0, basePos) + nextBase + state.codingSeq.slice(basePos + 1);
        state.selectedBp = basePos;
        quickExpBtns.forEach((b) => b.classList.remove('is-active'));
        sound.playBase(nextBase, true);
        renderMutationLab();
        renderOnce();
      });

      const posEl = document.createElement('span');
      posEl.className = 'focus-base-pos' + (isBaseMut ? ' is-mutated' : '');
      posEl.textContent = isBaseMut ? `${wildCh}→${ch}` : `#${basePos + 1}`;

      slot.appendChild(keyBtn);
      slot.appendChild(posEl);
      focusBaseRow.appendChild(slot);
    }
  }

  if (focusRnaChip) {
    focusRnaChip.textContent = '';
    for (let k = 0; k < 3; k++) {
      const rch = fc.codon[k];
      if (rch === 'U') {
        const span = document.createElement('span');
        span.className = 'u-char';
        span.textContent = 'U';
        focusRnaChip.appendChild(span);
      } else {
        focusRnaChip.appendChild(document.createTextNode(rch));
      }
    }
  }

  if (focusAaPill) {
    focusAaPill.style.background = fc.hex;
    focusAaPill.style.color = '#14151a';
  }
  if (focusAaCode) focusAaCode.textContent = fc.code;
  if (focusAaProp) {
    const shortMap = d.labSection.aaShort;
    focusAaProp.textContent = (shortMap && shortMap[fc.group]) || fc.groupLabel;
  }

  state.lastActiveCodon = -1;
  state.lastSpotCodonKey = '';
  syncCrisprButton();
  syncDeckPanels();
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

  const isLab = state.uiMode === 'lab';
  const chIdDown = CHAPTERS[state.chapterIdx].id;
  if ((isLab || state.handoffId === 'fold-drag') && best && best.kind === 'residue') {
    dragMode = 'tweezer';
    grabIndex = best.resIndex;
    grabOrigin = [best.x, best.y, best.z];
    sim.folder.setGrab(grabIndex, best.x, best.y, best.z);
    sound.playTweezerGrab();
    if (bpInspector) {
      bpInspector.textContent = `OPTICAL TWEEZER · ${best.label}`;
      bpInspector.classList.add('is-visible');
    }
  } else if (isLab && best && best.kind === 'bp' && e.pointerType !== 'touch' && (chIdDown === 'supercoil' || chIdDown === 'melt')) {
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
    hideGestureHint();
    const currentSpan = getPinchSpan();
    const ratio = pinchStartSpan / currentSpan;
    state.targetDist = clamp(pinchStartDist * ratio, MIN_CAM_DIST, MAX_CAM_DIST);
    if (!state.playing) renderOnce();
    return;
  }

  if (dragMode === 'none' || activePointers.size !== 1) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
    dragMoved = true;
    hideGestureHint();
  }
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
    const chIdTap = CHAPTERS[state.chapterIdx].id;
    const allowPluck = state.uiMode === 'lab' && (chIdTap === 'supercoil' || chIdTap === 'melt');
    if (best && best.kind === 'bp') {
      state.selectedBp = best.bpIndex;
      if (state.uiMode === 'lab' && codonStrip) {
        state.focusCodon = best.codonIndex;
        renderMutationLab();
      }
      const pairChar = best.hBonds === 3 ? '≡' : '=';
      const openTxt = best.open > 0.45 ? ' · MELTED' : '';
      if (bpInspector) {
        bpInspector.textContent = `BP #${best.bpIndex + 1} · ${best.baseA}${pairChar}${best.baseB} (${best.hBonds}H) · C${best.codonIndex + 1}${openTxt}`;
        bpInspector.classList.add('is-visible');
      }
      sound.playBase(best.baseA, true);
      if (state.handoffId === 'pack-pluck') {
        triggerHandoffAction();
      } else if (allowPluck) {
        sim.duplex.pluckImpulse(best.bpIndex, 1.15);
        sound.playPluck(sim.duplex.sigma);
      }
    } else if (best && best.kind === 'residue') {
      if (bpInspector) {
        bpInspector.textContent = `RESIDUE ${best.label}`;
        bpInspector.classList.add('is-visible');
      }
    } else {
      state.selectedBp = -1;
      if (bpInspector) bpInspector.classList.remove('is-visible');
    }
  }

  if (dragMode === 'tweezer') {
    sim.folder.clearGrab();
    sound.playTweezerRelease();
    if (state.handoffId === 'fold-drag' && state.handoffStage < 2) {
      state.handoffStage = 2;
      state.handoffPostTimer = 0.55;
      syncHandoffUI();
    }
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
  btn.addEventListener('click', () => {
    if (state.autoTour) {
      enterStoryScene([0, 1, 2, 3, 4, 5][i], false);
    } else {
      transitionToChapter(i, true, false);
    }
  });
});

if (xRayBtn) {
  xRayBtn.addEventListener('click', () => {
    state.xRay = !state.xRay;
    xRayBtn.classList.toggle('is-xray-on', state.xRay);
    xRayBtn.setAttribute('aria-pressed', state.xRay ? 'true' : 'false');
    renderOnce();
  });
}

if (pinsBtn) {
  pinsBtn.addEventListener('click', () => {
    state.showPins = !state.showPins;
    pinsBtn.classList.toggle('is-pins-on', state.showPins);
    pinsBtn.setAttribute('aria-pressed', state.showPins ? 'true' : 'false');
    updatePins();
  });
}

// Seamless browser autoplay unlock on first user interaction (respects mute button)
function unlockAudioOnFirstGesture(e) {
  if (soundBtn && e.target && soundBtn.contains(e.target)) return;
  sound.unlock();
  window.removeEventListener('pointerdown', unlockAudioOnFirstGesture, true);
  window.removeEventListener('keydown', unlockAudioOnFirstGesture, true);
}
window.addEventListener('pointerdown', unlockAudioOnFirstGesture, { capture: true, passive: true });
window.addEventListener('keydown', unlockAudioOnFirstGesture, { capture: true, passive: true });

if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    sound.toggle();
    syncSoundButton();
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
  } else {
    measureViewport(true);
    resetPinSmoothing();
    if (!state.playing) renderOnce();
  }
});

// Subtle pointer-hover & device-orientation micro-parallax for Cryo-EM depth optics
viewportWrap.addEventListener('pointermove', (e) => {
  if (state.reducedMotion || dragMode !== 'none' || e.pointerType !== 'mouse') return;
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
    if (state.reducedMotion || e.beta === null || e.gamma === null) return;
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

if (zoomInBtn) {
  zoomInBtn.addEventListener('click', () => {
    state.targetDist = clamp(state.targetDist - 2.6, MIN_CAM_DIST, MAX_CAM_DIST);
    renderOnce();
  });
}

if (zoomOutBtn) {
  zoomOutBtn.addEventListener('click', () => {
    state.targetDist = clamp(state.targetDist + 2.6, MIN_CAM_DIST, MAX_CAM_DIST);
    renderOnce();
  });
}

if (resetCamBtn) {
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
}

if (sigmaSlider) {
  sigmaSlider.addEventListener('input', () => {
    state.autoTour = false;
    syncTourButtons();
    const s = Number(sigmaSlider.value) / 1000;
    sim.duplex.setTargetSigma(s);
    setSigmaUI(s);
    updateCaptionAndScrubber();
  });
}

if (topoBtn) {
  topoBtn.addEventListener('click', () => {
    sim.duplex.triggerTopoisomerase();
    sound.playTopoRelax();
    setSigmaUI(0.0);
    updateCaptionAndScrubber();
  });
}

function handlePluckOrRepair(strength) {
  if (sim.duplex.breakBp >= 0) {
    sim.duplex.repairBreak();
    sound.playLigaseWeld();
    syncPluckButtons();
    updateCaptionAndScrubber();
    renderOnce();
    return;
  }
  sim.duplex.pluckImpulse(17, strength);
  if (sim.duplex.justSnapped) {
    sim.duplex.justSnapped = false;
    sound.playCrisprCut();
    setSigmaUI(0.0);
    syncPluckButtons();
    updateCaptionAndScrubber();
  } else {
    sound.playPluck(sim.duplex.sigma);
  }
}

if (pluckCoilBtn) {
  pluckCoilBtn.addEventListener('click', () => {
    handlePluckOrRepair(1.8);
  });
}
if (pluckMeltBtn) {
  pluckMeltBtn.addEventListener('click', () => {
    handlePluckOrRepair(1.65);
  });
}

if (tempSlider) {
  tempSlider.addEventListener('input', () => {
    state.autoTour = false;
    syncTourButtons();
    const tempVal = Number(tempSlider.value);
    sim.duplex.pcrCycling = false;
    setPcrUI(false);
    sim.duplex.setTargetTemp(tempVal);
    setTempUI(tempVal);
  });
}

if (pcrBtn) {
  pcrBtn.addEventListener('click', () => {
    sim.duplex.pcrCycling = !sim.duplex.pcrCycling;
    setPcrUI(sim.duplex.pcrCycling);
    updateCaptionAndScrubber();
  });
}

function getCurrentBeatIndex(sceneIdx, phase) {
  const beats = getActiveStoryBeats(sceneIdx);
  let idx = 0;
  for (let i = 0; i < beats.length; i++) {
    if (phase + 0.004 >= (beats[i].at || 0)) idx = i;
  }
  return { beats, idx };
}

function syncBeatDeckUI() {
  const dk = t().deck;
  if (storyPlayBtn && dk) {
    const waiting = state.uiMode === 'story' && state.beatWaiting;
    storyPlayBtn.classList.toggle('is-beat-ready', waiting);
    if (waiting) {
      storyPlayBtn.textContent = dk.nextBeat || 'Next →';
      storyPlayBtn.setAttribute('aria-pressed', 'false');
    } else {
      storyPlayBtn.textContent = state.playing ? dk.pause : dk.play;
      storyPlayBtn.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
    }
  }
  if (storyNextBtn && dk && dk.skipScene) {
    storyNextBtn.setAttribute('aria-label', dk.skipScene);
    storyNextBtn.title = dk.skipScene;
  }
  if (storyAutoBtn && dk) {
    const autoOn = !state.beatPauseMode;
    storyAutoBtn.textContent = dk.auto || 'Auto-Play';
    storyAutoBtn.title = dk.autoTitle || 'Toggle hands-free auto-play';
    storyAutoBtn.classList.toggle('is-on', autoOn);
    storyAutoBtn.setAttribute('aria-pressed', autoOn ? 'true' : 'false');
  }
}

function setBeatPauseMode(flag) {
  state.beatPauseMode = Boolean(flag);
  if (!state.beatPauseMode && state.beatWaiting) {
    advanceBeatOrScene();
    return;
  }
  syncBeatDeckUI();
}

function advanceBeatOrScene() {
  if (state.uiMode !== 'story') return;
  if (state.handoffId) {
    clearHandoff({ repairIfBroken: true, markDone: true });
  }
  const { beats, idx } = getCurrentBeatIndex(state.storySceneIdx, state.tourPhase);
  state.beatWaiting = false;
  if (idx + 1 < beats.length) {
    const nextAt = (beats[idx + 1].at || 0) + 0.002;
    state.tourPhase = Math.max(state.tourPhase, nextAt);
    state.beatHoldIdx = idx;
    setPlaying(true);
    updateChainTracker();
    updateCaptionAndScrubber();
    syncBeatDeckUI();
    renderOnce();
  } else {
    enterStoryScene((state.storySceneIdx + 1) % STORY_SCENES.length, false, { autoAdvance: true });
  }
}

function stepBackBeatOrScene() {
  if (state.uiMode !== 'story') return;
  if (state.beatPauseMode) {
    const { beats, idx } = getCurrentBeatIndex(state.storySceneIdx, state.tourPhase);
    if (idx > 0) {
      clearHandoff({ repairIfBroken: true });
      state.beatWaiting = false;
      state.beatHoldIdx = idx - 2;
      state.lastPausePhase = -1;
      state.tourPhase = Math.max(0.0, beats[idx - 1].at || 0);
      setPlaying(true);
      updateChainTracker();
      updateCaptionAndScrubber();
      syncBeatDeckUI();
      renderOnce();
      return;
    }
  }
  enterStoryScene(state.storySceneIdx - 1, false);
}

function setPlaying(val) {
  state.playing = val;
  const dk = t().deck;
  if (playBtn) {
    playBtn.textContent = val ? dk.pause : dk.play;
    playBtn.setAttribute('aria-pressed', val ? 'true' : 'false');
  }
  syncBeatDeckUI();
  syncLoopState();
}

if (langToggleBtn) {
  langToggleBtn.addEventListener('click', () => {
    applyLanguage(state.lang === 'zh-TW' ? 'en' : 'zh-TW', { persist: true });
  });
}

function runQuickExp(key, scroll = true) {
  quickExpBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.quickExp === key));
  if (state.uiMode !== 'lab') {
    setUiMode('lab');
  }
  state.autoTour = false;
  syncTourButtons();

  if (key === 'sickle') {
    const preset = SEQUENCE_PRESETS.hemoglobin;
    const mp = preset.mutationPreset;
    state.presetId = 'hemoglobin';
    state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
    state.selectedBp = mp.index;
    renderMutationLab();
    transitionToChapter(4, false, true);
    state.progress = 0.88;
    sim.folder.setSequence(state.codingSeq);
    sim.folder.settleInstant(10.5, state.simTime);
    setPlaying(true);
  } else if (key === 'tata') {
    const preset = SEQUENCE_PRESETS.tata;
    state.presetId = 'tata';
    state.codingSeq = preset.coding;
    state.selectedBp = -1;
    state.focusCodon = getDefaultFocusCodon('tata');
    renderMutationLab();
    transitionToChapter(1, false, true);
    sim.duplex.pcrCycling = false;
    setPcrUI(false);
    sim.duplex.setTargetTemp(73);
    sim.duplex.settleInstant(state.simTime);
    setTempUI(73);
    setPlaying(true);
  } else if (key === 'stop') {
    const preset = SEQUENCE_PRESETS.gfp;
    const mp = preset.mutationPreset;
    state.presetId = 'gfp';
    state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
    state.selectedBp = mp.index;
    renderMutationLab();
    transitionToChapter(4, false, true);
    state.progress = 0.88;
    sim.folder.setSequence(state.codingSeq);
    sim.folder.settleInstant(5.0, state.simTime);
    setPlaying(true);
  } else if (key === 'crispr') {
    const preset = SEQUENCE_PRESETS.hemoglobin;
    const mp = preset.mutationPreset;
    state.presetId = 'hemoglobin';
    state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
    state.selectedBp = mp.index;
    renderMutationLab();
    transitionToChapter(5, false, true);
    state.progress = 0.56;
    setPlaying(true);
  }

  state.lastPct = -1;
  state.lastCaptionTag = null;
  state.lastCaption = '';
  updateCaptionAndScrubber();
  renderOnce();
  if (scroll && stageModule && stageModule.scrollIntoView && stageModule.getBoundingClientRect().top < -24) {
    stageModule.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

quickExpBtns.forEach((btn) => {
  btn.addEventListener('click', () => runQuickExp(btn.dataset.quickExp, true));
});

const CRISPR_STEP_PROGRESS = [0.12, 0.38, 0.59, 0.78];
crisprStepBtns.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    clearHandoff({ repairIfBroken: false });
    state.beatWaiting = false;
    state.beatHoldIdx = -1;
    state.lastPausePhase = -1;
    syncBeatDeckUI();
    const pTarget = CRISPR_STEP_PROGRESS[idx] ?? 0.12;
    if (state.autoTour && state.storySceneIdx === 6) {
      const sc = STORY_SCENES[6];
      state.tourPhase = clamp((pTarget - sc.startP) / Math.max(0.01, sc.endP - sc.startP), 0, 1);
      state.progress = pTarget;
      const repairedNow = pTarget >= (sc.repairAt ?? 0.86);
      if (repairedNow) {
        state.storyRepairFired = true;
        state.codingSeq = SEQUENCE_PRESETS[sc.preset].coding;
        renderMutationLab();
      } else {
        const preset = SEQUENCE_PRESETS[sc.preset];
        const mp = preset.mutationPreset;
        state.storyRepairFired = false;
        state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
        renderMutationLab();
      }
      syncStoryStepper();
      updateChainTracker();
    } else {
      state.progress = pTarget;
    }
    state.lastPct = -1;
    state.lastCaptionTag = null;
    state.lastCaption = '';
    updateCaptionAndScrubber();
    renderOnce();
  });
});

if (shareBtn) {
  shareBtn.addEventListener('click', () => {
    sound.unlock();
    copyMomentLink();
  });
}

if (handoffCta) {
  handoffCta.addEventListener('click', () => {
    sound.unlock();
    triggerHandoffAction();
  });
}
if (handoffOptA) {
  handoffOptA.addEventListener('click', () => {
    sound.unlock();
    answerHandoffGuess(0);
  });
}
if (handoffOptB) {
  handoffOptB.addEventListener('click', () => {
    sound.unlock();
    answerHandoffGuess(1);
  });
}
if (handoffSkip) {
  handoffSkip.addEventListener('click', () => {
    clearHandoff({ repairIfBroken: true, markDone: true });
    if (!state.playing) renderOnce();
  });
}
if (compareBeforeBtn) {
  compareBeforeBtn.addEventListener('click', () => {
    sound.unlock();
    setScene8Compare(true, { playAudio: true });
  });
}
if (compareAfterBtn) {
  compareAfterBtn.addEventListener('click', () => {
    sound.unlock();
    setScene8Compare(false, { playAudio: true });
  });
}

if (storyPrevBtn) {
  storyPrevBtn.addEventListener('click', () => {
    stepBackBeatOrScene();
  });
}
if (storyNextBtn) {
  storyNextBtn.addEventListener('click', () => {
    enterStoryScene(state.storySceneIdx + 1, false);
  });
}
if (storyPlayBtn) {
  storyPlayBtn.addEventListener('click', () => {
    if (state.uiMode === 'story' && state.beatWaiting) {
      advanceBeatOrScene();
      return;
    }
    setPlaying(!state.playing);
  });
}
if (storyAutoBtn) {
  storyAutoBtn.addEventListener('click', () => {
    setBeatPauseMode(!state.beatPauseMode);
  });
}
stepDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    const idx = Number(dot.dataset.storyScene || 0);
    enterStoryScene(idx, false);
  });
});

if (playBtn) playBtn.addEventListener('click', () => setPlaying(!state.playing));
if (prevBtn) {
  prevBtn.addEventListener('click', () => {
    if (state.autoTour) enterStoryScene(state.storySceneIdx - 1, false);
    else transitionToChapter(state.chapterIdx - 1, true, false);
  });
}
if (nextBtn) {
  nextBtn.addEventListener('click', () => {
    if (state.autoTour) enterStoryScene(state.storySceneIdx + 1, false);
    else transitionToChapter(state.chapterIdx + 1, true, false);
  });
}

if (scrubber) {
  scrubber.addEventListener('input', () => {
    if (state.autoTour) {
      state.autoTour = false;
      state.lastStepLabel = '';
      syncTourButtons();
    }
    state.progress = Number(scrubber.value) / 1000;
    state.lastPct = -1;
    updateCaptionAndScrubber();
    renderOnce();
  });
}

speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = Number(btn.dataset.speed);
    speedBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

if (unfoldBtn) {
  unfoldBtn.addEventListener('click', () => {
    sim.folder.unfoldPulse();
    sound.playTweezerGrab();
  });
}

function injectPresetMutation() {
  const preset = SEQUENCE_PRESETS[state.presetId];
  const mp = preset.mutationPreset;
  state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
  state.selectedBp = mp.index;
  state.focusCodon = Math.floor(mp.index / 3);
  sound.playBase(mp.base, true);
  renderMutationLab();
  renderOnce();
}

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
      injectPresetMutation();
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
    state.focusCodon = getDefaultFocusCodon(state.presetId);
    renderMutationLab();
    if (CHAPTERS[state.chapterIdx].id === 'melt') updateCaptionAndScrubber();
    renderOnce();
  });
});

if (focusTryBtn) {
  focusTryBtn.addEventListener('click', injectPresetMutation);
}

paceBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    setStoryEdition(btn.dataset.storyEdition, { persist: true });
  });
});

if (resetSeqBtn) {
  resetSeqBtn.addEventListener('click', () => {
    state.codingSeq = SEQUENCE_PRESETS[state.presetId].coding;
    state.selectedBp = -1;
    quickExpBtns.forEach((b) => b.classList.remove('is-active'));
    renderMutationLab();
    renderOnce();
  });
}

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'Escape' && state.cinema) {
    setCinema(false);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (PAGE_ROLE === 'story' && state.beatWaiting) {
      advanceBeatOrScene();
    } else {
      setPlaying(!state.playing);
    }
  } else if (PAGE_ROLE === 'story' && e.key === 'ArrowRight') {
    e.preventDefault();
    advanceBeatOrScene();
  } else if (PAGE_ROLE === 'story' && e.key === 'ArrowLeft') {
    e.preventDefault();
    stepBackBeatOrScene();
  } else if (PAGE_ROLE === 'story' && e.key >= '1' && e.key <= '8') {
    enterStoryScene(Number(e.key) - 1, false);
  } else if (PAGE_ROLE !== 'story' && e.key >= '1' && e.key <= '6') {
    transitionToChapter(Number(e.key) - 1, true, false);
  }
});

// ── Phase-locked Story Choreography Helpers (shared identically by stepStoryMode & startStory) ──
function evalScene2(ph) {
  let sigma = 0.0;
  let topoStage = 0.0;
  if (ph < 0.44) {
    sigma = 0.155 * smooth01(0.0, 0.32, ph);
    topoStage = 0.0;
  } else if (ph < 0.56) {
    sigma = 0.155 - 0.020 * ((ph - 0.44) / 0.12);
    topoStage = 0.01 + 0.39 * ((ph - 0.44) / 0.12);
  } else if (ph < 0.80) {
    sigma = 0.135 * (1.0 - smooth01(0.56, 0.80, ph));
    topoStage = 0.40 + 0.45 * ((ph - 0.56) / 0.24);
  } else if (ph < 0.90) {
    sigma = 0.0;
    topoStage = 0.85 + 0.15 * ((ph - 0.80) / 0.10);
  } else {
    sigma = 0.0;
    topoStage = 0.0;
  }
  return { sigma, topoStage };
}

function evalScene3Temp(ph) {
  if (ph < 0.22) {
    return 37 + (73 - 37) * (ph / 0.22);
  } else if (ph < 0.58) {
    return 73;
  } else if (ph < 0.84) {
    return 73 - (73 - 48) * ((ph - 0.58) / 0.26);
  }
  return 48;
}

// ── 3-Act Guided Visual Story Choreography (8 Scenes · 3m / 5m / 7m Editions) ──
function stepStoryMode(dt) {
  if (state.transitionTimer) return;
  if (state.beatWaiting) return;

  if (state.handoffId) {
    if (state.handoffStage === 2) {
      state.handoffPostTimer -= dt;
      if (state.handoffPostTimer <= 0) {
        if (state.handoffId === 'fold-drag' && sim.folder.grabbedResidue >= 0) {
          sim.folder.clearGrab();
          sound.playTweezerRelease();
        }
        clearHandoff({ repairIfBroken: false, markDone: true });
      }
      return;
    }
    if (dragMode !== 'tweezer') {
      state.handoffTimer += dt;
      const pctStr = clamp(state.handoffTimer / HANDOFF_DURATION, 0, 1).toFixed(3);
      if (handoffProgress) {
        handoffProgress.style.setProperty('--p', pctStr);
      }
      if (handoffGuessBar) {
        handoffGuessBar.style.setProperty('--p', pctStr);
      }
      if (state.handoffTimer >= HANDOFF_DURATION) {
        clearHandoff({ repairIfBroken: true, markDone: true });
      }
    }
    return;
  }

  if (state.crisprStageDwell > 0) {
    state.crisprStageDwell = Math.max(0, state.crisprStageDwell - dt);
    return;
  }

  const sc = STORY_SCENES[state.storySceneIdx];
  const ch = CHAPTERS[sc.chapterIdx];
  const ed = STORY_EDITIONS[state.storyEdition] || STORY_EDITIONS['3m'];
  const prevPhase = state.tourPhase;
  state.tourPhase += (dt * state.speed) / (sc.durationSec * ed.durationScale);

  if (state.uiMode === 'story' && state.handoffsEnabled && !state.autoPlayOnly) {
    if (state.storySceneIdx === 1 && state.tourPhase >= 0.34 && !state.handoffDone.has('pack-pluck')) {
      state.tourPhase = 0.34;
      activateHandoff('pack-pluck');
      return;
    }
    if (state.storySceneIdx === 2 && state.tourPhase >= 0.08 && !state.handoffDone.has('zipper-guess')) {
      state.tourPhase = 0.08;
      activateHandoff('zipper-guess');
      return;
    }
    if (state.storySceneIdx === 5 && state.tourPhase >= 0.14 && !state.handoffDone.has('fold-guess')) {
      state.tourPhase = 0.14;
      activateHandoff('fold-guess');
      return;
    }
    if (state.storySceneIdx === 5 && state.tourPhase >= 0.60 && !state.handoffDone.has('fold-drag')) {
      state.tourPhase = 0.60;
      activateHandoff('fold-drag');
      return;
    }
    if (state.storySceneIdx === 6 && state.tourPhase >= 0.49 && !state.handoffDone.has('crispr-fire')) {
      state.tourPhase = 0.49;
      activateHandoff('crispr-fire');
      return;
    }
    if (state.storySceneIdx === 7 && state.tourPhase >= 0.48 && !state.handoffDone.has('cured-share')) {
      state.tourPhase = 0.48;
      activateHandoff('cured-share');
      return;
    }
  }

  let enteredBeatHold = false;
  if (state.uiMode === 'story' && state.beatPauseMode && !state.autoPlayOnly) {
    const { beats, idx } = getCurrentBeatIndex(state.storySceneIdx, prevPhase);
    const holdPhase = idx + 1 < beats.length
      ? Math.max((beats[idx].at || 0) + 0.04, (beats[idx + 1].at || 1) - 0.012)
      : 0.985;
    if (state.tourPhase >= holdPhase && state.beatHoldIdx !== idx) {
      state.beatHoldIdx = idx;
      if (state.lastPausePhase >= 0 && holdPhase - state.lastPausePhase < 0.12) {
        // Just came out of an interactive handoff/guess on this beat; flow smoothly to the reveal beat
      } else {
        state.tourPhase = holdPhase;
        state.beatWaiting = true;
        state.lastPausePhase = holdPhase;
        enteredBeatHold = true;
      }
    }
  }

  if (storyRailFill) {
    const overall = (state.storySceneIdx + Math.min(1, state.tourPhase)) / STORY_SCENES.length;
    storyRailFill.style.width = `${(overall * 100).toFixed(1)}%`;
  }

  if (state.storySceneIdx === 0 && sc.straightIntro && ch.id === 'supercoil') {
    // Scene 1 (Meet DNA): keep calm straight B-DNA while highlighting Word #7 (G-A-G)
    sim.duplex.topoStoryStage = 0.0;
    sim.duplex.setTargetSigma(0.0);
    setSigmaUI(0.0);
  } else if (state.storySceneIdx === 1 && ch.id === 'supercoil') {
    // Scene 2 (Pack): wind tight -> hold -> Topo II clamps & opens gate -> smooth unwind -> emerald reseal
    const { sigma, topoStage } = evalScene2(state.tourPhase);
    sim.duplex.setTargetSigma(sigma);
    sim.duplex.topoStoryStage = topoStage;
    setSigmaUI(sigma);
    if (state.tourPhase >= 0.44 && !state.tourTopoFired) {
      state.tourTopoFired = true;
      sound.playTopoRelax();
    }
  } else if (state.storySceneIdx === 2 && ch.id === 'melt') {
    // Scene 3 (Zipper): warm -> hold HBB TATA eye bubble -> cool at SNAP SHUT (0.58) for cyan flashes
    if (sim.duplex.pcrCycling) {
      sim.duplex.pcrCycling = false;
      setPcrUI(false);
    }
    const targetT = evalScene3Temp(state.tourPhase);
    sim.duplex.setTargetTemp(targetT);
    setTempUI(sim.duplex.tempC);
  } else if (typeof sc.startP === 'number' && typeof sc.endP === 'number') {
    const t = Math.min(1, Math.max(0, state.tourPhase));
    state.progress = sc.startP + (sc.endP - sc.startP) * t;

    // Scene 4 (Act II Slip): live 1-letter copying typo A20T fires at slipAt!
    if (typeof sc.slipAt === 'number' && state.tourPhase >= sc.slipAt && !state.storySlipFired) {
      state.storySlipFired = true;
      const preset = SEQUENCE_PRESETS[sc.preset];
      const mp = preset && preset.mutationPreset;
      if (preset && mp) {
        state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
        sound.playSlipGlitch();
        renderMutationLab();
      }
    }

    // Scene 7 (Act III CRISPR): fire live HDR repair automatically at repairAt
    if (typeof sc.repairAt === 'number' && state.tourPhase >= sc.repairAt && !state.storyRepairFired) {
      state.storyRepairFired = true;
      const preset = SEQUENCE_PRESETS[sc.preset];
      if (preset && state.codingSeq !== preset.coding) {
        state.codingSeq = preset.coding;
        sound.playHdrRepair();
        renderMutationLab();
      }
    }
  }

  if (state.tourPhase >= 1.0) {
    state.tourPhase = 1.0;
    enterStoryScene((state.storySceneIdx + 1) % STORY_SCENES.length, false, { autoAdvance: true });
    return;
  }
  updateChainTracker();
  updateCaptionAndScrubber();
  if (enteredBeatHold) syncBeatDeckUI();
}

// ── Render Loop ──
const eyeVec = [0, 0, 21];
const targetVec = [0, 0, 0];

function renderFrame(dt) {
  const ch = CHAPTERS[state.chapterIdx];
  const damp = 1 - Math.exp(-8.5 * Math.max(dt, 0.016));
  const autoDrift = state.userOrbited
    ? 0
    : state.autoTour
      ? Math.sin(state.simTime * 0.26) * 0.11
      : Math.sin(state.simTime * 0.34) * 0.14;

  const macroActive =
    !state.userOrbited &&
    !state.macroBypass &&
    (ch.id === 'replicate' || ch.id === 'transcribe' || ch.id === 'crispr');
  const focusGoalY = macroActive
    ? ch.camera.targetY + (state.lastFocusY - ch.camera.targetY) * 0.3
    : state.targetY;
  const macroZoomFactor =
    state.playing && !state.userOrbited && !state.macroBypass
      ? (ch.id === 'crispr' && state.progress >= 0.50 && state.progress <= 0.90) ||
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

  // Selective 3D focus spotlighting (Story Mode scene focus or manual tapped codon)
  let tgtStart = state.spotStart;
  let tgtEnd = state.spotEnd;
  let tgtStrength = 0.0;
  let tgtBranch = 'none';
  let tgtWarnBp = -1;
  let tgtHighlightBp = -1;

  if (state.autoTour) {
    const sc = STORY_SCENES[state.storySceneIdx];
    if (sc && sc.spotMode === 'copy') {
      tgtStart = 0;
      tgtEnd = 35;
      tgtStrength = 0.88;
      if (typeof sc.slipAt === 'number' && state.tourPhase >= sc.slipAt) {
        tgtBranch = 'none';
        tgtHighlightBp = SEQUENCE_PRESETS[sc.preset]?.mutationPreset?.index ?? 19;
      } else if (typeof sc.warnAt === 'number' && state.tourPhase >= sc.warnAt) {
        tgtBranch = 'none';
        tgtWarnBp = SEQUENCE_PRESETS[sc.preset]?.mutationPreset?.index ?? 19;
      } else {
        tgtBranch = state.tourPhase < 0.24 ? 'lead' : 'lag';
      }
    } else if (sc && sc.spot) {
      tgtStart = sc.spot.startBp;
      tgtEnd = sc.spot.endBp;
      tgtStrength = sc.spot.strength;
      tgtBranch = 'none';
      if (
        sc.straightIntro ||
        ch.id === 'crispr' ||
        ((ch.id === 'transcribe' || ch.id === 'translate') && sc.mutated)
      ) {
        tgtHighlightBp = SEQUENCE_PRESETS[sc.preset]?.mutationPreset?.index ?? 19;
      }
    }
  } else if (state.selectedBp >= 0) {
    const cStart = Math.floor(state.selectedBp / 3) * 3;
    tgtStart = cStart;
    tgtEnd = cStart + 2;
    tgtStrength = 0.72;
    tgtBranch = 'none';
    tgtHighlightBp = (ch.id === 'transcribe' || ch.id === 'translate') ? state.selectedBp : -1;
  }

  state.spotStart = tgtStart;
  state.spotEnd = tgtEnd;
  state.spotBranch = tgtBranch;
  state.spotWarnBp = tgtWarnBp;
  state.spotHighlightBp = tgtHighlightBp;
  state.spotStrength += (tgtStrength - state.spotStrength) * (1 - Math.exp(-7.5 * Math.max(dt, 0.016)));

  const spotlightObj = state.spotStrength > 0.01
    ? {
        startBp: state.spotStart,
        endBp: state.spotEnd,
        strength: state.spotStrength,
        branch: state.spotBranch,
        warnBp: state.spotWarnBp,
        highlightBp: state.spotHighlightBp,
      }
    : null;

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
    effPitch - ch.camera.pitch,
    spotlightObj
  );
  renderer.endFrame();

  if (typeof tel.focusY === 'number') {
    state.lastFocusY += (tel.focusY - state.lastFocusY) * damp;
  }

  updatePins(dt);
  updateEquationKicker(tel);

  if (crisprPhaseBar) {
    const isCrispr = ch.id === 'crispr';
    if (crisprPhaseBar.classList.contains('is-visible') !== isCrispr) {
      crisprPhaseBar.classList.toggle('is-visible', isCrispr);
    }
    if (isCrispr) {
      const stepIdx = tel.crisprPhase === 'hdr' ? 3 : tel.crisprPhase === 'cut' ? 2 : tel.crisprPhase === 'zip' ? 1 : 0;
      if (stepIdx !== state.lastCrisprStepIdx) {
        const prevStep = state.lastCrisprStepIdx;
        state.lastCrisprStepIdx = stepIdx;
        for (let i = 0; i < crisprStepBtns.length; i++) {
          crisprStepBtns[i].classList.toggle('is-active', i === stepIdx);
          crisprStepBtns[i].classList.toggle('is-done', i < stepIdx);
        }
        const shouldDwell =
          state.autoTour &&
          state.storySceneIdx === 6 &&
          prevStep >= 0 &&
          stepIdx > prevStep &&
          state.playing &&
          !state.suppressCaptionSwap;
        showCrisprBanner(stepIdx, { dwell: shouldDwell });
      }
      if (state.crisprBannerTimer > 0) {
        state.crisprBannerTimer = Math.max(0, state.crisprBannerTimer - dt);
        if (state.crisprBannerTimer <= 0 && crisprStageBanner) {
          crisprStageBanner.classList.remove('is-visible');
          state.morphBannerActive = false;
        }
      }
    } else if (state.morphBannerActive && state.crisprBannerTimer > 0) {
      state.crisprBannerTimer = Math.max(0, state.crisprBannerTimer - dt);
      if (state.crisprBannerTimer <= 0) {
        hideCrisprBanner();
      }
    } else if (state.lastCrisprStepIdx !== -1 || state.crisprBannerTimer > 0) {
      state.lastCrisprStepIdx = -1;
      hideCrisprBanner();
    }
  }

  sound.updateContinuous({
    playing: state.playing,
    sigma: sim.duplex.sigma,
    tempNorm: clamp((sim.duplex.tempC - 20) / 78, 0, 1),
    mode: ch.id,
    healthState: getNarrativeHealthState(),
    stickyPatch: Boolean(sim.folder.stickyPatch),
  });

  if (sim.duplex.justSnapped) {
    sim.duplex.justSnapped = false;
    sound.playCrisprCut();
    setSigmaUI(0.0);
    syncPluckButtons();
    updateCaptionAndScrubber();
  }
  if (sim.duplex.justRepaired) {
    sim.duplex.justRepaired = false;
    sound.playLigaseWeld();
    syncPluckButtons();
    updateCaptionAndScrubber();
  }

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
    } else if (ch.id === 'crispr') {
      if (tel.crisprPhase === 'zip' && tel.crisprMatchedCount > state.lastGuideCount) {
        sound.playGuideTick(tel.crisprMatchedCount);
        state.lastGuideCount = tel.crisprMatchedCount;
      }
      if (tel.crisprSealing && !state.lastCrisprSealFired) {
        state.lastCrisprSealFired = true;
        sound.playLigaseWeld();
      }
      if (tel.crisprPhase && tel.crisprPhase !== state.lastCrisprPhase) {
        if (state.lastCrisprPhase !== '') {
          if (tel.crisprPhase === 'lock') sound.playCrisprLock();
          else if (tel.crisprPhase === 'cut') sound.playCrisprCut();
          else if (tel.crisprPhase === 'hdr') sound.playHdrRepair();
        }
        state.lastCrisprPhase = tel.crisprPhase;
      }
    }
  }

  const detailLine = `${tel.enzyme} · ${tel.detail}`;
  if (detailLine !== state.lastDetail) {
    if (hudDetail) hudDetail.textContent = detailLine;
    state.lastDetail = detailLine;
  }

  if (ch.id === 'supercoil') {
    if (topoTelemetry) topoTelemetry.textContent = `ΔTw ${sim.duplex.deltaTw.toFixed(2)} · Wr ${sim.duplex.writhe.toFixed(2)}`;
  } else if (ch.id === 'melt') {
    if (meltTelemetry) meltTelemetry.textContent = `${Math.round(sim.duplex.meltedFraction * 100)}${t().deck.meltedSuffix}`;
    if (sim.duplex.pcrCycling) {
      setTempUI(sim.duplex.tempC);
    }
  }

  if (tel.activeCodon !== state.lastActiveCodon) {
    for (let i = 0; i < codonCells.length; i++) {
      codonCells[i].classList.toggle('is-active', i === tel.activeCodon);
    }
    state.lastActiveCodon = tel.activeCodon;
  }

  const showCodonSpot = state.spotStrength > 0.25 && state.spotBranch === 'none';
  const cLo = showCodonSpot ? Math.floor(state.spotStart / 3) : -1;
  const cHi = showCodonSpot ? Math.floor(state.spotEnd / 3) : -1;
  const spotKey = `${cLo}:${cHi}`;
  if (spotKey !== state.lastSpotCodonKey) {
    for (let i = 0; i < codonCells.length; i++) {
      codonCells[i].classList.toggle('is-spotlight', i >= cLo && i <= cHi);
    }
    state.lastSpotCodonKey = spotKey;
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
    if (state.autoTour) {
      stepStoryMode(dt);
    } else if (ch.id === 'supercoil' || ch.id === 'melt') {
      if (
        sim.duplex.pcrCycling ||
        sim.duplex.topoTimer > 0 ||
        sim.duplex.breakBp >= 0 ||
        sim.duplex.ligaseFlash > 0
      ) {
        updateCaptionAndScrubber();
      }
    } else {
      state.progress += (dt * state.speed) / ch.durationSec;
      if (state.progress >= 1.0) {
        if (!state.transitionTimer) {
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
  setLang(lang) {
    applyLanguage(lang, { persist: false });
    return state.lang;
  },
  setStoryEdition(edId) {
    return setStoryEdition(edId, { persist: false });
  },
  triggerStoryTransition(sceneIdx, autoAdvance = false) {
    enterStoryScene(sceneIdx, false, { autoAdvance });
    return this.getInfo();
  },
  runQuickExp(key) {
    runQuickExp(key, false);
    return this.getInfo();
  },
  stepFrames(count = 1, dt = 0.016) {
    for (let i = 0; i < count; i++) {
      state.simTime += dt;
      renderFrame(dt);
    }
    return this.getPinBoxes();
  },
  setUiMode(mode) {
    setUiMode(mode, { keepScene: true, autoPlay: false });
  },
  setPreset(presetId) {
    state.presetId = presetId;
    state.codingSeq = SEQUENCE_PRESETS[presetId].coding;
    state.selectedBp = -1;
    renderMutationLab();
  },
  applyPresetMutation() {
    injectPresetMutation();
  },
  setSupercoil(sigma, time = 1.4, topoActive = false) {
    cancelTransitionVeil();
    setPlaying(false);
    setUiMode('lab');
    state.selectedBp = -1;
    state.spotStrength = 0.0;
    state.simTime = time;
    applyChapterImmediate(0, false);
    sim.duplex.topoStoryStage = 0.0;
    sim.duplex.setTargetSigma(sigma);
    sim.duplex.topoTimer = topoActive ? 1.0 : 0.0;
    if (topoActive) {
      sim.duplex.sigma = sigma;
      sim.duplex.topoTimer = 1.0;
    } else {
      sim.duplex.settleInstant(time);
    }
    setSigmaUI(sigma);
    this.snapCamera();
    state.lastCaptionTag = null;
    state.lastCaption = '';
    state.lastStepLabel = '';
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  setMelt(tempC, presetId = null, time = 1.8) {
    cancelTransitionVeil();
    setPlaying(false);
    setUiMode('lab');
    state.selectedBp = -1;
    state.spotStrength = 0.0;
    state.simTime = time;
    if (presetId) this.setPreset(presetId);
    applyChapterImmediate(1, false);
    sim.duplex.topoStoryStage = 0.0;
    sim.duplex.pcrCycling = false;
    sim.duplex.setTargetTemp(tempC);
    sim.duplex.settleInstant(time);
    setTempUI(tempC);
    this.snapCamera();
    state.lastCaptionTag = null;
    state.lastCaption = '';
    state.lastStepLabel = '';
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  setView(chapterIdx, progress, simTime = 1.8, xRay = true) {
    cancelTransitionVeil();
    setPlaying(false);
    setUiMode('lab');
    state.selectedBp = -1;
    state.spotStrength = 0.0;
    state.simTime = simTime;
    state.xRay = xRay;
    state.xRayBlend = xRay ? 1.0 : 0.0;
    if (xRayBtn) xRayBtn.classList.toggle('is-xray-on', xRay);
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
    state.lastCaptionTag = null;
    state.lastCaption = '';
    state.lastStepLabel = '';
    updateCaptionAndScrubber();
    renderFrame(0.016);
  },
  startStory(sceneIdx = 0, phase = 0.0) {
    cancelTransitionVeil();
    setPlaying(false);
    state.uiMode = 'story';
    document.body.classList.add('is-story-view');
    document.body.classList.remove('is-lab-view');
    const idx = (sceneIdx + STORY_SCENES.length) % STORY_SCENES.length;
    const sc = STORY_SCENES[idx];
    const ch = CHAPTERS[sc.chapterIdx];
    const ph = clamp(phase, 0.0, 1.0);
    state.xRay = true;
    state.xRayBlend = 1.0;
    if (xRayBtn) xRayBtn.classList.toggle('is-xray-on', true);
    enterStoryScene(idx, true);
    state.tourPhase = ph;

    if (idx === 0 && sc.straightIntro && ch.id === 'supercoil') {
      sim.duplex.setTargetSigma(0.0);
      sim.duplex.settleInstant(state.simTime);
      setSigmaUI(0.0);
    } else if (idx === 1 && ch.id === 'supercoil') {
      const { sigma, topoStage } = evalScene2(ph);
      state.tourTopoFired = ph >= 0.44;
      sim.duplex.setTargetSigma(sigma);
      sim.duplex.settleInstant(state.simTime);
      sim.duplex.topoStoryStage = topoStage;
      setSigmaUI(sigma);
    } else if (idx === 2 && ch.id === 'melt') {
      const targetT = evalScene3Temp(ph);
      sim.duplex.pcrCycling = false;
      sim.duplex.setTargetTemp(targetT);
      sim.duplex.settleInstant(state.simTime);
      setTempUI(targetT);
    } else if (typeof sc.startP === 'number' && typeof sc.endP === 'number') {
      state.progress = sc.startP + (sc.endP - sc.startP) * ph;
      if (typeof sc.slipAt === 'number' && ph >= sc.slipAt) {
        state.storySlipFired = true;
        const preset = SEQUENCE_PRESETS[sc.preset];
        const mp = preset && preset.mutationPreset;
        if (preset && mp) {
          state.codingSeq = preset.coding.slice(0, mp.index) + mp.base + preset.coding.slice(mp.index + 1);
          renderMutationLab();
        }
      }
      if (typeof sc.repairAt === 'number' && ph >= sc.repairAt) {
        state.storyRepairFired = true;
        state.codingSeq = SEQUENCE_PRESETS[sc.preset].coding;
        renderMutationLab();
      }
      if (ch.id === 'transcribe') {
        sim.mrnaTail.reset();
        for (let s = 0; s < 32; s++) {
          renderFrame(0.02);
        }
      }
      if (ch.id === 'translate') {
        const tr = translateCodingSequence(state.codingSeq);
        let stopIdx = tr.codons.length;
        for (let c = 0; c < tr.codons.length; c++) {
          if (tr.codons[c].code === 'STOP') { stopIdx = c; break; }
        }
        const rawStep = state.progress * (tr.codons.length - 0.12);
        const activeStep = Math.min(rawStep, stopIdx + 0.45);
        const hitStop = rawStep >= stopIdx && stopIdx < tr.codons.length;
        const extrudedFloat = hitStop ? stopIdx : Math.max(sc.mutated ? 2.0 : 8.0, Math.min(stopIdx, activeStep + 1.45));
        sim.folder.setSequence(state.codingSeq);
        sim.folder.settleInstant(extrudedFloat, state.simTime);
      }
    }

    if (storyRailFill) {
      storyRailFill.style.width = `${(((idx + ph) / STORY_SCENES.length) * 100).toFixed(1)}%`;
    }
    state.spotStrength = sc.spotMode === 'copy' ? 0.88 : (sc.spot?.strength ?? 0.0);
    if (sc.spotMode === 'copy') {
      state.spotBranch = typeof sc.slipAt === 'number' && ph >= sc.slipAt ? 'none' : ph < 0.44 ? 'lead' : 'lag';
    } else {
      state.spotBranch = 'none';
    }
    if (sc.spot) {
      state.spotStart = sc.spot.startBp;
      state.spotEnd = sc.spot.endBp;
    }
    this.snapCamera();
    state.lastPct = -1;
    state.lastCaptionTag = null;
    state.lastCaption = '';
    state.lastStepLabel = '';
    state.lastChainKey = '';
    resetPinSmoothing();
    updateChainTracker();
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
      mutStatus: (mutBadge ? mutBadge.textContent : state.mutStatusText) || 'WILD-TYPE',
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
  orbitCamera(yawDelta = 0.6, pitchDelta = 0.12) {
    state.userOrbited = true;
    state.macroBypass = true;
    state.targetYaw += yawDelta;
    state.targetPitch = clamp(state.targetPitch + pitchDelta, -0.72, 0.78);
    state.camYaw = state.targetYaw;
    state.camPitch = state.targetPitch;
    renderFrame(0.016);
    return this.getPinBoxes();
  },
  getPinBoxes() {
    const out = [];
    const vpRect = viewportWrap.getBoundingClientRect();
    const tmpP = { x: 0, y: 0, depth: 0, visible: false };
    for (let i = 0; i < pinPool.length; i++) {
      const node = pinPool[i];
      if (!node.visible || node.el.style.opacity === '0') continue;
      const r = node.el.getBoundingClientRect();
      const lm = sim.landmarks.find((m) => m.id === node.id);
      let projErrPx = 0;
      if (lm) {
        renderer.project(lm.x, lm.y, lm.z, tmpP);
        const dotCx = Number(node.dot.getAttribute('cx'));
        const dotCy = Number(node.dot.getAttribute('cy'));
        projErrPx = Math.round(Math.hypot(dotCx - tmpP.x, dotCy - tmpP.y) * 100) / 100;
      }
      out.push({
        id: node.id || '',
        side: node.side || 'right',
        text: node.pill.textContent,
        anchorX: Math.round(node.anchorX * 10) / 10,
        anchorY: Math.round(node.anchorY * 10) / 10,
        projErrPx,
        left: Math.round((r.left - vpRect.left) * 10) / 10,
        top: Math.round((r.top - vpRect.top) * 10) / 10,
        right: Math.round((r.right - vpRect.left) * 10) / 10,
        bottom: Math.round((r.bottom - vpRect.top) * 10) / 10,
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
  pluck(count = 1, bpIndex = 17, strength = 1.8, stepsAfter = 18) {
    for (let k = 0; k < count; k++) {
      sim.duplex.pluckImpulse(bpIndex, strength);
      for (let s = 0; s < 3; s++) {
        state.simTime += 0.016;
        renderFrame(0.016);
      }
    }
    for (let s = 0; s < stepsAfter; s++) {
      state.simTime += 0.016;
      renderFrame(0.016);
    }
    syncPluckButtons();
    updateCaptionAndScrubber();
    renderFrame(0.016);
    return this.getInfo();
  },
  repairBreak(stepsAfter = 10) {
    sim.duplex.repairBreak();
    for (let s = 0; s < stepsAfter; s++) {
      state.simTime += 0.016;
      renderFrame(0.016);
    }
    syncPluckButtons();
    updateCaptionAndScrubber();
    renderFrame(0.016);
    return this.getInfo();
  },
  getInfo() {
    return {
      pageRole: PAGE_ROLE,
      lang: state.lang,
      storyEdition: state.storyEdition,
      sceneCount: STORY_SCENES.length,
      activeBeatCount: getActiveStoryBeats(state.storySceneIdx).length,
      veilVisible: Boolean(stageVeil && stageVeil.classList.contains('is-fading')),
      veilKicker: veilKicker ? veilKicker.textContent : '',
      veilTitle: veilTitle ? veilTitle.textContent : '',
      veilBridge: veilBridge ? veilBridge.textContent : '',
      chainStage: chainTracker ? Number(chainTracker.dataset.stage || 1) : 1,
      chainState: chainDna && chainMrna && chainProt
        ? {
            dna: { text: chainDna.textContent, state: chainDna.dataset.state || '' },
            mrna: { text: chainMrna.textContent, state: chainMrna.dataset.state || '' },
            prot: { text: chainProt.textContent, state: chainProt.dataset.state || '' },
          }
        : null,
      mode: renderer.mode,
      uiMode: state.uiMode,
      chapter: CHAPTERS[state.chapterIdx].id,
      autoTour: state.autoTour,
      storySceneIdx: state.storySceneIdx,
      spotStrength: state.spotStrength,
      mutStatus: (mutBadge ? mutBadge.textContent : state.mutStatusText) || 'WILD-TYPE',
      spheres: renderer.sphereCount,
      cylinders: renderer.cylCount,
      trans: renderer.transCount,
      sdfLobes: renderer.sdfCount,
      topoStoryStage: sim.duplex.topoStoryStage,
      codingSeq: state.codingSeq,
      sigma: sim.duplex.sigma,
      deltaLk: sim.duplex.deltaLk,
      deltaTw: sim.duplex.deltaTw,
      writhe: sim.duplex.writhe,
      tempC: sim.duplex.tempC,
      meltedFraction: sim.duplex.meltedFraction,
      centerOpenAvg: sim.duplex.centerOpenAvg,
      endOpenAvg: sim.duplex.endOpenAvg,
      intactHBonds: sim.duplex.intactHBonds,
      shearLoad: sim.duplex.shearLoad,
      breakBp: sim.duplex.breakBp,
      breakGap: sim.duplex.breakGap,
      ligaseFlash: sim.duplex.ligaseFlash,
      crisprPhase: sim.telemetry?.crisprPhase || '',
      crisprCutGap: sim.telemetry?.crisprCutGap ?? 0,
      crisprStageIdx: state.lastCrisprStepIdx,
      crisprBannerVisible: Boolean(crisprStageBanner && crisprStageBanner.classList.contains('is-visible')),
      morphBannerActive: state.morphBannerActive,
      lastTransitionWasMorph: state.lastTransitionWasMorph,
      compareBefore: state.compareBefore,
      beatPauseMode: state.beatPauseMode,
      beatWaiting: state.beatWaiting,
      deltaG: sim.folder.deltaG,
      rg: sim.folder.rg,
      stickyPatch: sim.folder.stickyPatch,
      targetDist: state.targetDist,
      showPins: state.showPins,
      soundOn: sound.enabled,
      healthState: sound.lastHealthState,
      handoffsEnabled: state.handoffsEnabled,
      autoPlayOnly: state.autoPlayOnly,
      recordMode: state.recordMode,
      handoffId: state.handoffId,
      handoffStage: state.handoffStage,
      handoffPlucks: state.handoffPlucks,
      cinema: state.cinema,
      reducedMotion: state.reducedMotion,
      visiblePinCount: state.visiblePinCount,
    };
  },
  triggerHandoffAction() {
    triggerHandoffAction();
    return this.getInfo();
  },
  answerGuess(choiceIdx) {
    answerHandoffGuess(choiceIdx);
    return this.getInfo();
  },
  setCompareBefore(flag) {
    setScene8Compare(Boolean(flag), { playAudio: false });
    return this.getInfo();
  },
  advanceBeat() {
    advanceBeatOrScene();
    return this.getInfo();
  },
  setBeatPauseMode(flag) {
    setBeatPauseMode(flag);
    return this.getInfo();
  },
  skipHandoff() {
    clearHandoff({ repairIfBroken: true, markDone: true });
    if (!state.playing) renderOnce();
    return this.getInfo();
  },
  buildMomentUrl() {
    return buildMomentUrl();
  },
  copyMomentLink() {
    return copyMomentLink();
  },
};

function syncReducedMotion(forced) {
  const mq = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  state.reducedMotion = Boolean(forced || (mq && mq.matches));
  document.body.classList.toggle('is-reduced-motion', state.reducedMotion);
  if (state.reducedMotion) {
    state.parallaxYaw = 0.0;
    state.parallaxPitch = 0.0;
  }
}

try {
  const rmParams = new URLSearchParams(window.location.search);
  const rmQuery = (rmParams.get('reducedMotion') || '').trim().toLowerCase();
  const rmForced = rmQuery === '1' || rmQuery === 'true';
  syncReducedMotion(rmForced);
  if (!rmForced && typeof window.matchMedia === 'function') {
    const rmMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (typeof rmMq.addEventListener === 'function') {
      rmMq.addEventListener('change', () => syncReducedMotion(false));
    }
  }
} catch (_) {}

// Boot according to dedicated page role: Pure Visual Story (index.html) vs Standalone Sandbox (lab.html)
applyLanguage(state.lang, { persist: false });
if (PAGE_ROLE === 'lab') {
  setUiMode('lab');
  let bootedFromQuery = false;
  try {
    const params = new URLSearchParams(window.location.search);
    const exp = (params.get('exp') || '').trim().toLowerCase();
    const mode = (params.get('mode') || '').trim().toLowerCase();
    const modeMap = { twist: 0, supercoil: 0, melt: 1, copy: 2, replicate: 2, mrna: 3, transcribe: 3, fold: 4, translate: 4, crispr: 5 };
    if (exp === 'sickle' || exp === 'tata' || exp === 'stop' || exp === 'crispr') {
      runQuickExp(exp, false);
      bootedFromQuery = true;
    } else if (Object.prototype.hasOwnProperty.call(modeMap, mode)) {
      applyChapterImmediate(modeMap[mode], true);
      bootedFromQuery = true;
    }
  } catch (_) {}

  if (!bootedFromQuery) {
    applyChapterImmediate(0, true);
    sim.duplex.setTargetSigma(0.085);
    sim.duplex.settleInstant(1.0);
    setSigmaUI(0.085);
    updateCaptionAndScrubber();
  }
  resetPinSmoothing();
  renderOnce();
  syncLoopState();
} else {
  let deepScene = -1;
  let deepStep = -1;
  let handParam = '';
  try {
    const params = new URLSearchParams(window.location.search);
    handParam = (params.get('hand') || '').trim();
    const recParam = (params.get('record') || '').trim().toLowerCase();
    if (recParam === '1' || recParam === 'true') {
      state.recordMode = true;
      document.body.classList.add('is-record-mode');
      measureViewport(false);
    }
    if (params.get('autoplay') === '1' || handParam === '0' || (state.recordMode && handParam !== '1')) {
      state.handoffsEnabled = false;
      state.autoPlayOnly = true;
      state.beatPauseMode = false;
    } else if (handParam === '1') {
      state.handoffsEnabled = true;
      state.autoPlayOnly = false;
    }
    syncBeatDeckUI();
    const scNum = Number(params.get('scene'));
    if (Number.isFinite(scNum) && scNum >= 1 && scNum <= STORY_SCENES.length) {
      deepScene = Math.floor(scNum) - 1;
    }
    const stNum = Number(params.get('step'));
    if (Number.isFinite(stNum) && stNum >= 1 && stNum <= CRISPR_STEP_PROGRESS.length) {
      deepStep = Math.floor(stNum);
    }
  } catch (_) {}

  if (deepScene >= 0) {
    let targetPhase = 0.04;
    if (deepScene === 6 && deepStep >= 1) {
      const pStep = CRISPR_STEP_PROGRESS[deepStep - 1];
      const sc6 = STORY_SCENES[6];
      targetPhase = clamp((pStep - sc6.startP) / Math.max(0.01, sc6.endP - sc6.startP), 0, 1);
    } else if (deepScene === 1 && handParam === '1') {
      targetPhase = 0.30;
    } else if (deepScene === 2 && handParam === '1') {
      targetPhase = 0.06;
    } else if (deepScene === 5 && handParam === '1') {
      targetPhase = 0.54;
    } else if (deepScene === 7 && handParam === '1') {
      targetPhase = 0.44;
    }
    window.__DNA_APP__.startStory(deepScene, targetPhase);
    setPlaying(true);
  } else {
    setUiMode('story', { keepScene: false, autoPlay: true });
    sim.duplex.setTargetSigma(0.0);
    sim.duplex.settleInstant(1.0);
    setSigmaUI(0.0);
    state.tourPhase = 0.08;
    syncStoryStepper();
    updateChainTracker();
    updateCaptionAndScrubber();
    resetPinSmoothing();
    renderOnce();
    syncLoopState();
  }
}
