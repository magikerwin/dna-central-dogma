# Inside DNA — Technical Architecture

> Deep-dive engineering reference for **`dna-central-dogma` (`DNA-SIM` / `DNA-LAB`)**: a zero-dependency, zero-build WebGL2 molecular renderer, zero-GC biophysical simulation engine, and procedural Web Audio soundscape targeting 60 FPS on mobile and desktop browsers.

For the general overview and live demos, see [`README.md`](README.md).

---

## 1. Module Architecture (Zero-Build ES Modules)

Both the guided documentary (`index.html`, `data-page="story"`) and the standalone interactive workbench (`lab.html`, `data-page="lab"`) share the exact same ES module stack with zero bundlers, zero frameworks, and zero external runtime assets:

```text
index.html          8-Scene 3-Act Playable Documentary + Live Chain Tracker + Hand-Off Dock
lab.html            Standalone Biophysical Sandbox & 36-bp Live Mutation Editor
css/style.css       Space-Age Industrial Studio tokens, responsive 360px–1440px layout, Cinema Mode
js/biology.js       Real 36-bp Human HBB & promoter sequences, genetic code, mutation & CRISPR PAM analyzer
js/biophysics.js    Zero-GC Float32Array solvers (DuplexPhysics, WormChainRibbon, ProteinFolder)
js/dna-sim.js       Scene builders, camera framing, 4-stage CRISPR animation, Base #20 halos & 3D pins
js/gl-renderer.js   5-pass WebGL2 Cryo-EM + GPU ray-marched smooth-SDF renderer (with 2D fallback)
js/soundscape.js    Zero-asset Web Audio synthesizer (harmonic health axis, chimes & mobile haptics)
js/i18n.js          Bilingual localization engine (English default + Traditional Chinese zh-TW)
js/app.js           rAF loop, deep-link router, hand-off state machine, touch/pinch camera & SVG pins
```

---

## 2. Five-Pass WebGL2 Cryo-EM & Smooth-SDF Pipeline (`js/gl-renderer.js`)

To render molecular assemblies cleanly on mobile GPUs without importing heavyweight 3D engines or static meshes, `gl-renderer.js` uses pre-allocated `Float32Array` instance buffers and five tightly budgeted passes:

| Pass | Primitive / Shader | Purpose | Pre-Allocated Budget |
| :--- | :--- | :--- | :--- |
| **Pass 0** | Fullscreen quad | Abyssal Cryo-EM backdrop with aqueous caustic shimmer & thermal tint | 1 draw call |
| **Pass 1** | Instanced opaque cylinders (`CYL_STRIDE = 12`) | Sugar-phosphate backbones, base rungs, H-bonds, scissors & peptide bonds with subsurface wrap + wet specular | `MAX_CYLS = 3072` |
| **Pass 2** | Instanced opaque spheres (`SPHERE_STRIDE = 10`) | Nucleotides, phosphate beads, amino acid side chains, transfer orbs | `MAX_SPHERES = 3072` |
| **Pass 3** | Depth-sorted translucent Fresnel spheres | Optical bokeh, Base `#20` warning halos, pulsing sticky `Val7` patch | `MAX_TRANS = 256` |
| **Pass 4** | GPU ray-marched smooth-SDF (`smin`) envelope | Organic translucent Cryo-EM enzyme shells (`Topo II`, `Helicase`, `RNA Pol II`, `Ribosome`, `SpCas9`) | `MAX_SDF_LOBES = 24` |

### Smooth-SDF Enzyme Cutaway & Exact Depth Occlusion
- **Organic Multi-Lobe Blending:** Enzyme complexes are described by up to 24 moving spheres (`uLobes[24]`, `uLobeCols[24]`) blended in the fragment shader via polynomial smooth-minimum (`sminColor` with smoothing radius `k = 0.68`).
- **X-Ray Active-Site Cutaway:** A camera-aligned cutaway slab exposes interior reaction pockets (replication fork, transcription bubble, ribosome `A/P/E` channel, `SpCas9` cleavage cleft) without geometry seams.
- **Pixel-Exact Occlusion:** Pass 4 computes the exact world-space ray hit depth and writes `gl_FragDepth = clamp(ndcZ * 0.5 + 0.5, 0.0, 1.0)` so DNA rails, `sgRNA`, and `tRNA` pass cleanly *through* enzyme interiors with zero alpha-sorting artifacts.
- **Graceful Degradation:** If WebGL2 context creation fails on restricted hardware, the renderer automatically falls back to a depth-sorted Canvas 2D painter.

---

## 3. Zero-GC Biophysical Solvers (`js/biophysics.js`)

Every per-frame solver operates strictly on pre-allocated `Float32Array` and `Uint8Array` buffers—zero object allocations inside the simulation step:

### `DuplexPhysics` (36 Base Pairs, `DUPLEX_N = 36`)
- **Călugăreanu Supercoiling (`ΔLk = ΔTw + Wr`):** Links superhelical density `σ` to helical twist (`ΔTw`) and plectonemic writhe (`Wr`), buckling straight B-DNA into braided 3D loops above the torque threshold and relaxing smoothly when `Topoisomerase II` gates the crossing.
- **Parallel-Transport Bishop Frames:** Propagates twist-free `(tangent, normal, binormal)` frames along the centerline and integrates cumulative helical angle `θ[i]` smoothly (`C¹`-continuous) so melting bubbles and bends never twist-flip.
- **Transverse Elastic Pluck Waves & Mechanical Breakage:** Solves a damped transverse wave along the 36-bp backbone (`uWave`, `vWave`). Rapid repeated plucking accumulates `shearLoad` past the covalent rupture threshold (`~1.5 nN`), snapping both phosphodiester rails into a physical gap (`breakGap`) until `DNA Ligase` sweeps across and reseals the break.
- **Cooperative Thermal Melting (`20–98 °C`):** Models local melting temperatures (`tmLocal[i]`) from 2-bond `A=T` vs. 3-bond `G≡C` H-bond counts plus neighbor cooperativity. On the realistic 36-bp Human `HBB` proximal promoter (`GCCAGGGCTGGCTATAAAATAATTGCAGGGCAGCCC`), the central `TATA` core melts open (`> 6×` wider than the GC-rich flanks) at `73 °C` while both ends stay zipped.

### `WormChainRibbon` & `ProteinFolder` (`PROTEIN_MAX = 12`)
- **Verlet `mRNA` Ribbon:** Distance-constrained Verlet integration produces a supple, continuously streaming single-stranded `mRNA` tail exiting `RNA Pol II` without jitter.
- **Off-Lattice 3D Protein Folding MD:** Models 12 translated residues with bond springs, right-handed α-helix backbone bias, steric repulsion, electrostatic attraction/repulsion, and hydrophobic collapse. Swapping `Glu7` (hydrophilic, negatively charged) to `Val7` (hydrophobic) exposes a surface-accessible nonpolar patch that drives intermolecular stickiness; users can grab and stretch the live fold with **Optical Tweezers** (`spring pull + release recoil`).

---

## 4. Biology & 4-Stage CRISPR Surgery (`js/biology.js`, `js/dna-sim.js`)

- **Real Sequence Basis:** The narrative tracks the first 12 codons (36 bp) of Human Hemoglobin Beta (`HBB`, `ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTT`). The Sickle-Cell point mutation (`A20T`) flips Base `#20` (`GAG → GUG`), turning codon 7 from `Glu` into oily `Val`.
- **Exact `SpCas9` Targeting Geometry:** On mutated `HBB`, `findCrisprTarget()` locates the `5'-TGG-3'` PAM at `pamStart = 19` (where Base `#20` is the `'T'` of `TGG`), aligns the 14-bp `sgRNA` protospacer across `bp 5..18`, positions twin nuclease cleavage at `cutBp = 16` (3 bp upstream of PAM), and spans the emerald HDR donor template across `bp 13..20` so it bridges both the double-strand break and Base `#20`.
- **Four-Stage Choreography:**
  1. **Scan (`0.00–0.28`):** 3-tool kit (`SpCas9`, pre-loaded `sgRNA`, floating emerald HDR patch) slides along DNA until locking onto the golden `5'-TGG-3'` PAM beacon.
  2. **Match (`0.28–0.52`):** Violet `sgRNA` zips base-by-base with verification sparks (`14/14` matched); Story mode pauses here for the viewer hand-off (`Fire SpCas9`).
  3. **Snip (`0.52–0.74`):** Converging twin amber-vermilion (`RuvC`) and emerald-cyan (`HNH`) V-blades cleave both DNA strands, opening a `1.33`-unit double-strand gap.
  4. **Paste (`0.74–1.00`):** Emerald donor template slides into the gap, streams replacement base `A` onto `#20` (`T → A`), and a sweeping emerald `DNA Ligase` ring welds the backbone shut (`gap → 0.000`).

---

## 5. Procedural Sonic Storytelling (`js/soundscape.js`)

Zero `.mp3` or `.wav` files are shipped. `MolecularSoundscape` synthesizes all sound in real time with the Web Audio API (default ON, seamlessly unlocked on first pointer/key gesture, one-tap mute toggle):

- **Harmonic Health Axis:** A low-passed Cryo-EM ambient fifth drone (`55 Hz` base modulated by torsional stress `σ` and heat) tracks molecular integrity continuously:
  - `healthy` / `cured`: pure `1.500×` perfect fifth (`55 Hz` + `82.5 Hz`).
  - `warn` (approaching typo): subtly detuned `1.460×` drift.
  - `mutated`: `1.414×` tritone dissonance + `2.2 Hz` low-pass filter throb when the `Val7` sticky patch pulses.
- **Narrative Micro-Cues:**
  - `playSlipGlitch()`: downward two-voice detune chirp + haptic pulse when Base `#20` flips `A → T`.
  - `playGuideTick(idx)`: ascending 14-step pitch ladder (`620 → 1096 Hz`) as `sgRNA` verifies each protospacer letter.
  - `playLigaseWeld()`: ascending harmonic octave sweep (`330 → 660 Hz`, `495 → 990 Hz`) when `DNA Ligase` seals a covalent break.
  - Nucleotide pentatonic chimes (`A/T/G/C/U`), elastic pluck resonance, `Topo II` downward glide, cyan annealing chime, and `SpCas9` lock/cut/heal cues.

---

## 6. 60 FPS Mobile Engineering & Pixel-Locked 3D Pins (`js/app.js`)

1. **Zero Layout Thrashing in `rAF`:** All viewport measurements (`width`, `height`, safe margin bounds) are cached inside `measureViewport(rerenderIfPaused)` triggered only by `resize`, `visualViewport`, `ResizeObserver`, and `fullscreenchange`—never inside the animation loop.
2. **Delta-Time Clamping & Touch Hygiene:** Frame `dt` is clamped to `<= 0.05 s` so tab switches or mobile throttling never explode physics springs. Canvas uses clean drag-orbit + two-finger pinch-zoom without blocking vertical page scroll outside the viewport.
3. **Zero Compositor Blur Tax:** No `backdrop-filter: blur(...)` is placed over the continuously animating WebGL2 `<canvas>`.
4. **Margin-Docked Stabilized 3D Leader Lines:** World-space 3D anchor points project through the active `ViewProj` matrix onto the SVG overlay, keeping the leader tip locked within sub-pixel precision (`< 0.1 px`) of the 3D structure while exponentially smoothing the outer label box along clean left/right safe rails (`< 0.6 px/frame`) so labels never jitter or cover the molecule.

---

## 7. Deep-Link Parameters & Automated QA

### Supported URL Parameters
- **Story (`index.html`):**
  - `?scene=1..8` — jump directly into any scene (e.g., `?scene=2&hand=1`, `?scene=6&hand=1`, `?scene=7&step=2`).
  - `?step=1..4` — jump directly to a CRISPR stage (`1` Scan, `2` Match, `3` Snip, `4` Paste) on Scene 7.
  - `?hand=1` — start just ahead of a scene's interactive hand-off pause (`hand=0` disables pauses).
  - `?autoplay=1` — continuous hands-free cinema playback without hand-off pauses (ideal for screen capture).
  - `?record=1` — distraction-free vertical 9:16 capture frame for mobile short-video clips (defaults to autoplay unless `hand=1` is passed).
  - `?pace=3m|5m|7m` — select documentary pacing edition.
  - `?lang=en|zh-TW` — switch English / Traditional Chinese.
- **Sandbox (`lab.html`):**
  - `?mode=supercoil|melt|replicate|transcribe|fold|crispr` — open directly in a biophysical mode.
  - `?exp=sickle|tata|stop|crispr` — launch a 1-tap curated experiment immediately.
  - `?lang=en|zh-TW` — persist language seamlessly across `index.html ↔ lab.html`.

### Automated Verification
Every release is verified in headless Chromium (Playwright + SwiftShader WebGL2) across mobile portrait (`390×844`, `360×800`) and desktop (`1440×900`) viewports in both `en` and `zh-TW`:
- `0` console errors, `0` uncaught page errors, `0 px` horizontal overflow.
- Physical invariants verified directly from `sim.telemetry` (HBB `TATA` melting eye contrast `> 5×`, `SpCas9` twin-blade `cutGap > 1.0` at `3. SNIP` and `0.000` after `4. PASTE`, 3× rapid pluck break + `DNA Ligase` seal, 7 s hand-off auto-continue, and `?autoplay=1` bypass).
- Visual screenshot inspection of every updated scene and UI state before push.
