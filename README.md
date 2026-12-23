# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="DNA-SIM" /> DNA-SIM v6 — 3b1b Visual Story & Biophysical DNA 3D Engine

> A real-time, zero-dependency WebGL2 biophysical DNA instrument and Cryo-EM molecular renderer built for 60 FPS on everyday phones and laptops. Hit **3b1b Story** for a 7-scene, 3-Act visual narrative (*Physical Laws → Sickle-Cell A20T Bug → SpCas9 HDR Cure & Healed α-Helix*) powered by Manim-style 3D spotlighting, color-locked live equations, procedural molecular audio & haptics, and Fullscreen Cinema Mode.
>
> 🚀 **[Try the Live WebGL2 Demo!](https://magikerwin.github.io/dna-central-dogma/?v=6)**

![WebGL2 Biophysical DNA Demo](assets/web_demo.webp)

---

## 📑 Table of Contents

- [Features](#-features)
- [Architecture & Biophysical Pipeline](#️-architecture--biophysical-pipeline)
- [Project Structure](#-project-structure)
- [Biophysical Modes & Presets](#-biophysical-modes--presets)
- [Physics & Graphics Details](#-physics--graphics-details)
- [License](#-license)

---

## ✨ Features

- **3-Act 3Blue1Brown Story Mode (`▶ 3b1b Story`)** — A curated 7-scene causal narrative (*Act I: Twist → TATA Melt → Replication Fork*; *Act II: Sickle-Cell A20T in mRNA → Val7 Sticky Patch in Fold*; *Act III: SpCas9 Cleavage with Auto-HDR Repair → Healed WT α-Helix Finale*). Uses an integrated progress rail along the bottom caption bar (`ACT I · 1/7` → `ACT III · 7/7`), why-first puzzle captions, and smooth optical veil crossfades.
- **Manim-Style 3D Spotlighting** — Selective 3D luminance and emissive contrast smoothly isolates the active concept—the centered `A=T` TATA bubble, Leading vs Okazaki Lagging fork branches, mutated Base #20 (`GAG → GUG` pulsing halo), exposed `Val7` sticky patch, and `5′-TGG-3′` PAM locus—while syncing `.is-spotlight` highlights onto the 12-codon Mutation Lab strip below.
- **Color-Locked Live Equation Bezel & Why-First Intuition** — Live bezel equations (`ΔLk = ΔTw + Wr`, `A=T 2H vs G≡C 3H`, `5′→3′ Lead vs Primer+Ligase`, `DNA 3′→5′ → mRNA`, `ΔG` folding state, `PAM → Cut → HDR`) color-match directly to the 3D molecular geometry using pre-allocated DOM spans (zero `innerHTML` inside `requestAnimationFrame`).
- **Unobstructed Obsidian Bezel & Fullscreen Cinema Mode (`⛶`)** — Telemetry, live equation kicker, and all 7 compact optics controls (`X-Ray · Pins · Sound · + · − · Reset · ⛶`) sit cleanly above the 3D window while captions sit below—zero floating UI boxes clutter DNA, mRNA, proteins, or Cas9 on mobile or desktop. Both the 6 mode tabs and the 7 tool controls fit on single crisp rows down to `360px` width. Toggle `⛶` (or press `Escape`) for edge-to-edge Fullscreen Cinema Mode.
- **Procedural Molecular Soundscape & Haptics (`Sound`)** — Zero-asset Web Audio synthesis (`js/soundscape.js`) with a subtle `55 / 82.5 Hz` Cryo-EM harmonic drone modulated by torque and heat, pentatonic nucleotide chimes (`A/T/G/C/U`), elastic pluck resonances, Topoisomerase II relaxation sweeps, annealing flashes, optical tweezer tones, twin `HNH + RuvC` cleavage snips, HDR repair chords, and gentle mobile `navigator.vibrate` haptics.
- **Depth-Parallax Cryo-EM Optics & Active-Site Macro Follow** — Diagonal volumetric Cryo-EM light shafts, thermal convection shimmer at high temperature, 34 near/far ambient depth bokeh orbs, spiralling substrate/ion influx motes entering catalytic pockets, subtle mouse-hover & gyroscope micro-parallax, and gentle active-site macro camera tracking while playing.
- **Collision-Free 3D Landmark Callout Pins (`Pins`)** — Pre-allocated DOM pool projecting up to 2–3 high-signal callouts per mode (`Left-Handed Plectoneme`, `A=T Bubble`, `Hexameric Helicase`, `DNA–RNA Hybrid`, `⚠ Val7 Sticky Patch`, `PAM 5′-TGG-3′`, `HNH + RuvC Cut`) with leader lines placed cleanly into negative space and zero `backdrop-filter` overhead for steady mobile 60 FPS.
- **Verified Right-Handed B-DNA & Supercoiling (`01 · Twist`)** — True right-handed B-DNA across all 6 modes with Călugăreanu linking conservation (`ΔLk = ΔTw + Wr`) and physically exact plectoneme chirality (`σ > 0` overwinding → left-handed plectoneme `Wr > 0`; `σ < 0` underwinding → right-handed plectoneme `Wr < 0`). Drive torque `σ ∈ [−0.14, +0.16]`, pluck transverse elastic waves, and summon **Topoisomerase II** to relax stress.
- **Thermal Breathing & PCR Denaturation (`02 · Melt`)** — Neighbor-cooperative Poland-Scheraga melting oscillator (`20°C → 98°C`) where the symmetric `11–14–11` `TATA · GC-Clamp` pops open a centered `A=T` bubble (2 H-bonds, ~63°C) while twin `G≡C` clamps (3 H-bonds, ~87°C) stay locked shut. Includes automatic **PCR Cycling** with cyan re-annealing flashes.
- **Continuous Dual-Branch Fork & Seamless mRNA Ribbon (`03 · Copy`, `04 · mRNA`)** — `03 · Copy` drives continuous fractional 60 FPS leading synthesis alongside smooth Okazaki fragment synthesis, closed backbone junctions, live **DNA Pol I** primer replacement, and **DNA Ligase** nick sealing. `04 · mRNA` uses a sapphire-and-teal RNA Pol II shell and one continuous nucleotide-indexed Verlet mRNA ribbon sweeping cleanly rightward with orthogonal ribonucleotide bases and DNA–RNA hybrid H-bond pearls.
- **Continuous L-tRNA Translocation & α-Helical 3D Folding (`05 · Fold`)** — Curved 3D L-shaped tRNAs glide smoothly `A → P → E` along a gentle mRNA arc while a Catmull-Rom polypeptide ribbon emerges from the 60S tunnel into a right-handed α-helix (`i..i+3` / `i..i+4` H-bonds + chiral dihedral preference) with outward `Cα–Cβ` sidechains. Inject **Sickle-Cell (`A20T`)** to highlight the exposed hydrophobic residue (`Val7`) with a tight pulsing vermilion crown.
- **Live CRISPR-Cas9 R-Loop & One-Tap HDR Repair (`06 · CRISPR`)** — Canonical SpCas9 `5′-NGG-3′` PAM recognition (`5′-AGG-3′` / Sickle-Cell `5′-TGG-3′` in Human HBB Exon 1, bp 20–22), directional 14-nt sgRNA R-loop unzipping with `3′` tracrRNA stem-loop handle, dual `HNH + RuvC` `Mg²⁺` cleavage severing both DNA backbones 3 bp upstream of PAM (bp 17 / Codon 6–7 junction), and an emerald HDR donor repair strand. Tap **`HDR Repair WT`** (or watch Act III Scene 6 auto-heal) to cure the Sickle-Cell sticky patch in `05 · Fold`.
- **Native Pinch-to-Zoom & Direct Manipulation** — Use native **2-finger pinch-in / pinch-out** on mobile (`7.2 → 32.0` camera distance) with seamless handoff back to 1-finger orbit, tap any 3D base pair to spotlight its codon and inspect H-bonds, or pull residues with virtual optical tweezers.

---

## 🏗️ Architecture & Biophysical Pipeline

```text
User Input (3b1b Story, Torque σ, Temp °C / PCR, Pluck, Tweezers, DNA Edits, HDR, Sound, Pins, Cinema)
  │
  ▼
js/biophysics.js — Zero-Allocation Sub-Stepped Solvers (Float32Array)
  ├─ DuplexPhysics (N = 36 bp)
  │    ├─ Torsion: ΔLk = σ × (N / 10.5)  ──►  ΔTw + Wr (buckle above |σ| > 0.035)
  │    ├─ Centerline + Bishop Parallel-Transport Frame (T_i, N_i, B_i)
  │    ├─ Elastic Wave: 4 sub-steps/frame, Laplacian pluck propagation
  │    └─ Melting: Tm_i (A=T 63°C vs G≡C 87°C) + cooperativity + torque shift
  ├─ WormChainRibbon (nucleotide-indexed continuous Verlet mRNA ribbon)
  └─ ProteinFolder (M = 12 residues, 12 sub-steps/frame, fractional extrusion)
       ├─ Covalent (i, i+1) + Bend (i, i+2; Pro kink) + Steric exclusion (r < 0.98)
       ├─ Right-handed α-helix H-bonds (i..i+3 / i..i+4) + chiral dihedral term
       ├─ Hydrophobic core attraction + Electrostatic salt bridges
       └─ Live telemetry: ΔG (kcal/mol), Rg (Å), localized stickyResidues[]
  │
  ▼
js/gl-renderer.js — 5-Pass WebGL2 Cryo-EM Optics Pipeline (2D Fallback Included)
  ├─ Pass 0: Parallax-shifted caustic backdrop + volumetric light shafts + thermal shimmer
  ├─ Pass 1: Instanced opaque cylinders (subsurface wrap + wet specular)
  ├─ Pass 2: Instanced opaque spheres (nucleotides, phosphates, sidechains, substrate motes)
  ├─ Pass 3: Depth-sorted translucent halos (34 near/far bokeh orbs, warm Fresnel sticky crown)
  └─ Pass 4: Ray-marched smooth-SDF enzyme shell (smin union, smax X-Ray cut, gl_FragDepth)
  │
  ▼
js/soundscape.js — Zero-Asset Web Audio Synthesis & Mobile Haptics
  └─ Harmonic Cryo-EM drone + rate-limited pentatonic chimes + cleavage/HDR chords
```

### Core Equations

```text
Linking Conservation:   ΔLk = ΔTw + Wr
Superhelical Density:   ΔLk = σ × (N / 10.5)
Smooth Union (SDF):     smin(a, b, k) = min(a, b) − k · max(k − |a − b|, 0)² / (4k²)
Smooth Cutaway (X-Ray): smax(d, dCut, k) = max(d, dCut) + k · max(k − |d − dCut|, 0)² / (4k²)
```

---

## 📁 Project Structure

```text
dna-central-dogma/
├── assets/
│   ├── logo.svg                # Space-Age Studio DNA emblem
│   └── web_demo.webp           # Animated 3-Act 3b1b Story WebGL2 showcase capture
├── css/
│   ├── tokens.css              # Ceramic studio + Cryo-EM design tokens
│   └── style.css               # Unobstructed bezel, story rail, eq tokens, pins & single-row bars
├── js/
│   ├── biology.js              # 36-bp presets, why-first captions, STORY_SCENES, findCrisprTarget()
│   ├── biophysics.js           # DuplexPhysics, nucleotide Verlet mRNA, α-helix MD
│   ├── gl-renderer.js          # 5-pass WebGL2 Cryo-EM, volumetric shafts & SDF ray marcher
│   ├── dna-sim.js              # Procedural 3D scene, Manim spotlighting & landmark pins
│   ├── soundscape.js           # Procedural Web Audio drone, chimes & mobile haptics
│   └── app.js                  # 3-Act Story engine, live equation bezel, parallax, pins & RAF
├── .github/workflows/deploy.yml # Two-job GitHub Pages deployment
├── index.html                  # Zero-build static entry point (?v=6)
└── README.md
```

---

## 🧪 Biophysical Modes & Presets

| Mode | Focus | Live Equation & Signature Controls |
| :--- | :--- | :--- |
| **01 · Twist** | 3D plectonemic supercoiling & elastic pluck waves | `ΔLk = ΔTw + Wr` · Torque `σ` slider, `Topo II Relax`, `Pluck Wave` |
| **02 · Melt** | Cooperative `A=T` vs `G≡C` thermal denaturation | `A=T 2H vs G≡C 3H` · `20–98°C` slider, `PCR Cycle`, `Pluck Wave` |
| **03 · Copy** | Leading vs Okazaki lagging replication fork | `Lead bp vs Primer+Ligase Okazaki` · `X-Ray`, `Pins`, scrubber |
| **04 · mRNA** | Self-closing bubble & continuous Verlet mRNA ribbon | `DNA 3′→5′ → mRNA nt (T→U)` · `X-Ray` cleft, `Sound`, Base #20 glow |
| **05 · Fold** | 80S Ribosome, L-tRNAs & α-helical 3D folding | `ΔG kcal/mol · Helix / Sticky Patch` · Tweezers, `Unfold Pulse` |
| **06 · CRISPR** | SpCas9 `5′-NGG-3′` PAM, R-loop, cleavage & HDR | `PAM → Cut bp → HDR` · `HDR Repair WT`, `⛶` Cinema |

---

## ⚙️ Physics & Graphics Details

- **No External Bundles:** Written in pure ES modules, Web Audio API, and raw GLSL ES 3.00 so GitHub Pages deploys directly with zero build step and tiny page weight.
- **Zero-Blur Mobile 60 FPS Callouts & Equations:** Projected 3D landmark pills and color-locked live equation tokens update pre-allocated DOM spans with GPU `translate3d` transforms—never `backdrop-filter: blur(...)` or `innerHTML` inside `requestAnimationFrame`.
- **Harmonized Cryo-EM Fresnel Optics:** Warm translucent halos and SDF shells blend toward neutral ice-white rather than cyan, preventing warm orange/vermilion highlights from desaturating into muddy grey.
- **Depth-Exact Translucent Glass:** Rendering back-faces of a tight enzyme AABB and writing clip-space `gl_FragDepth = clamp((clip.z / clip.w) × 0.5 + 0.5, 0, 1)` keeps interior DNA, mRNA, tRNA, and sgRNA atoms razor-sharp.
- **Cache-Busting Static Assets:** All stylesheet and ES module links carry `?v=6` query strings for immediate mobile browser refreshes after deployment.

---

## 📄 License

MIT License — feel free to explore, fork, and adapt.
