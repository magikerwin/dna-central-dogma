# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="DNA-SIM" /> DNA-SIM v7 — Inside DNA: Interactive 3D Visual Story & Biophysical Engine

> A real-time, zero-dependency WebGL2 visual story and biophysical DNA engine built for 60 FPS on everyday phones and laptops. Opens into a calm, uncluttered **7-scene Guided Story** (*Packing 2 Meters of DNA → Unzipping the TATA Zipper → One-Way Copying → One Wrong Letter → Sickle-Cell Folding → CRISPR Molecular Scissors → Healed Protein*) with a one-tap **Story | Lab** toggle revealing the full 6-mode biophysical instrument and live 36-bp Mutation Lab.
>
> 🚀 **[Try the Live WebGL2 Demo!](https://magikerwin.github.io/dna-central-dogma/?v=7)**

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

- **Calm Story-First Onboarding & Progressive Disclosure (`Story | Lab`)** — Cold readers land directly on an uncluttered, full-viewport 3D DNA canvas (`166px` from top on `390×844` mobile) with only 2 calm stage buttons (`Sound` and `⛶`), plain-English 3D callouts, concise beat tags (`THE PUZZLE`, `WHY HERE?`, `1-LETTER BUG`, `LIVE REWRITE`, `THE PAYOFF`), and an interactive 7-beat Act stepper (`Act I · Act II · Act III`). Tap **`Lab`** anytime to unlock all 6 biophysical modes, 7 optics tools, live math equations, sliders, and the 36-bp Mutation Lab—while engineering deep-dives stay neatly tucked inside a collapsible drawer.
- **3-Act Guided Visual Story (7 Scenes)** — Follows one cohesive causal thread from *Act I* (how DNA supercoils, unzips at weak `A=T` promoters, and copies both antiparallel branches) to *Act II* (how a single `A → T` typo at Base #20 copies onto mRNA and exposes a sticky `Val7` patch) to *Act III* (SpCas9 locking the `5′-TGG-3′` PAM, cutting cleanly at bp 17, auto-rewriting Base #20 via HDR, and returning to the Ribosome with the healed α-helix).
- **Selective 3D Focus Spotlighting** — Smoothly dims peripheral base pairs while illuminating the active concept—the centered `A=T` TATA bubble, Leading vs Okazaki Lagging fork branches, mutated Base #20 (`GAG → GUG` pulsing halo), exposed `Val7` sticky patch, and `5′-TGG-3′` PAM locus—while syncing `.is-spotlight` highlights onto the 12-codon Mutation Lab strip.
- **Color-Locked Concept Chips & Live Equation Bezel** — Shows clear color-matched plain-English concept chips in `Story` mode (`A=T · 2 bonds vs G≡C · 3 bonds`, `DNA Typo #20 (A→T) → mRNA (GAG → GUG)`) and live color-locked biophysical equations in `Lab` mode (`ΔLk = ΔTw + Wr`, `Lead bp vs Primer+Ligase Okazaki`, `ΔG kcal/mol`, `PAM → Cut → HDR`) using pre-allocated DOM spans with zero `innerHTML` inside `requestAnimationFrame`.
- **Unobstructed Obsidian Bezel & Fullscreen Cinema Mode (`⛶`)** — All controls live cleanly above and below the 3D window—zero floating HUD cards over DNA, mRNA, proteins, or Cas9. Both the 6 mode tabs and all 7 Lab optics controls (`X-Ray · Pins · Sound · + · − · Reset · ⛶`) fit on single crisp rows down to `360px` width.
- **Procedural Molecular Soundscape & Haptics (`Sound`)** — Zero-asset Web Audio synthesis (`js/soundscape.js`) with a subtle `55 / 82.5 Hz` Cryo-EM harmonic drone modulated by torque and heat, pentatonic nucleotide chimes (`A/T/G/C/U`), elastic pluck resonances, Topoisomerase II relaxation sweeps, annealing flashes, optical tweezer tones, twin `HNH + RuvC` cleavage snips, HDR repair chords, and gentle mobile `navigator.vibrate` haptics.
- **Verified Right-Handed B-DNA, Thermal Melting & Continuous Replisome (`01 · Twist`, `02 · Melt`, `03 · Copy`)** — True right-handed B-DNA with Călugăreanu linking conservation (`ΔLk = ΔTw + Wr`), symmetric `11–14–11` `TATA · GC-Clamp` cooperative melting (`A=T` ~63°C vs `G≡C` ~87°C) + PCR cycling, and continuous 60 FPS dual-branch replication with closed Okazaki backbone junctions, live **DNA Pol I** primer replacement, and **DNA Ligase** nick sealing.
- **Seamless Verlet mRNA, α-Helical Folding & Live CRISPR-Cas9 HDR (`04 · mRNA`, `05 · Fold`, `06 · CRISPR`)** — Sapphire-and-teal RNA Pol II shell with a continuous nucleotide-indexed Verlet mRNA ribbon, curved L-shaped tRNAs gliding `A → P → E`, right-handed α-helix folding with optical tweezer pulling, and canonical SpCas9 `5′-NGG-3′` PAM recognition + 14-nt sgRNA R-loop + dual `HNH + RuvC` cleavage + live HDR donor repair.

---

## 🏗️ Architecture & Biophysical Pipeline

```text
User Input (Story | Lab, 7-Beat Stepper, Torque σ, Temp °C / PCR, Pluck, Tweezers, DNA Edits, HDR)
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
│   └── web_demo.webp           # Animated 7-scene Guided Story WebGL2 capture
├── css/
│   ├── tokens.css              # Ceramic studio + Cryo-EM design tokens
│   └── style.css               # Story|Lab progressive disclosure, stepper, pins & single-row bars
├── js/
│   ├── biology.js              # 36-bp presets, plain-English STORY_SCENES, findCrisprTarget()
│   ├── biophysics.js           # DuplexPhysics, nucleotide Verlet mRNA, α-helix MD
│   ├── gl-renderer.js          # 5-pass WebGL2 Cryo-EM, volumetric shafts & SDF ray marcher
│   ├── dna-sim.js              # Procedural 3D scene, selective spotlighting & landmark pins
│   ├── soundscape.js           # Procedural Web Audio drone, chimes & mobile haptics
│   └── app.js                  # Story|Lab controller, 7-beat stepper, live equations & RAF
├── .github/workflows/deploy.yml # Two-job GitHub Pages deployment
├── index.html                  # Zero-build static entry point (?v=7)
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
- **Cache-Busting Static Assets:** All stylesheet and ES module links carry `?v=7` query strings for immediate mobile browser refreshes after deployment.

---

## 📄 License

MIT © Kerwin Studio
