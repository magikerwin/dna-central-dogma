# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="DNA-SIM" /> DNA-SIM v2 — Biophysical DNA & Cryo-EM 3D Engine

> A real-time, zero-dependency WebGL2 biophysical DNA instrument and Cryo-EM molecular renderer built for 60 FPS on everyday phones and laptops. Twist B-DNA into 3D plectonemic supercoils, heat-melt A=T bubbles between G≡C clamps, slice open ray-marched enzyme shells with X-Ray active-site cutaways, and pull live 3D folding proteins right in your browser!
>
> 🚀 **[Try the Live WebGL2 Demo!](https://magikerwin.github.io/dna-central-dogma/?v=2)**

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

- **Live 3D Supercoiling & Torsion (`01 · Twist`)** — Drive superhelical density `σ ∈ [−0.14, +0.16]` under Călugăreanu linking conservation (`ΔLk = ΔTw + Wr`) to buckle a 36-bp Bishop parallel-transport B-DNA helix into a 3D plectoneme, pluck transverse elastic waves along either strand, and summon **Topoisomerase II** to relax torsional stress.
- **Thermal Breathing & PCR Denaturation (`02 · Melt`)** — Neighbor-cooperative Poland-Scheraga melting oscillator (`20°C → 98°C`) where `A=T` runs (2 H-bonds, ~63°C) jitter and open into denaturation bubbles before `G≡C` clamps (3 H-bonds, ~87°C). Includes automatic **PCR Cycling** with cyan re-annealing flashes.
- **Ray-Marched Smooth-SDF Cryo-EM Enzymes with X-Ray Cutaways (`03 · Copy`, `04 · mRNA`, `05 · Fold`)** — Sphere-traced organic glass shells (`smin` smooth union, `smax` camera-biased active-site cutaway) with exact clip-space `gl_FragDepth` so interior DNA, mRNA hybrids, and tRNA atoms occlude the back inner enzyme wall pixel-accurately.
- **Live Verlet mRNA Ribbon & Off-Lattice 3D Protein Folding (`05 · Fold`)** — Twelve translated residues fold in real time under covalent peptide springs, Proline turn kinks, hydrophobic attraction, and electrostatic salt bridges. Grab any residue with **Optical Tweezers**, trigger an **Unfold Pulse**, or inject **Sickle-Cell (`A20T`)** to expose a pulsing hydrophobic sticky patch that shifts `ΔG` and `Rg`.
- **Live 36-bp Sequence & Mutation Lab** — Edit any of the 36 bases across four curated loci (`HBB · β-Globin`, `TATA · GC-Clamp`, `GFP · Chromophore`, `INS · Insulin B`) to immediately watch **Wild-Type**, **Silent**, **Missense**, or **Nonsense (Early STOP)** effects across melting stability, RNA, and 3D folding.
- **Zero-Build & Mobile-First 60 FPS** — Pure ES modules and pre-allocated `Float32Array` physics/rendering buffers with zero third-party bundles, automatic `IntersectionObserver` off-screen pausing, and single-line responsive mobile controls.

---

## 🏗️ Architecture & Biophysical Pipeline

```text
User Input (Torque σ, Temp °C / PCR, Strand Pluck, Optical Tweezers, DNA Base Edits)
  │
  ▼
js/biophysics.js — Zero-Allocation Sub-Stepped Solvers (Float32Array)
  ├─ DuplexPhysics (N = 36 bp)
  │    ├─ Torsion: ΔLk = σ · (N / 10.5)  ──►  ΔTw + Wr (buckle above |σ| > 0.035)
  │    ├─ Centerline + Bishop Parallel-Transport Frame (T_i, N_i, B_i)
  │    ├─ Elastic Wave: 4 sub-steps/frame, Laplacian pluck propagation
  │    └─ Melting: Tm_i (A=T 63°C vs G≡C 87°C) + cooperativity + torque shift
  ├─ WormChainRibbon (Verlet single-stranded mRNA tail)
  └─ ProteinFolder (M = 12 residues, 12 sub-steps/frame)
       ├─ Covalent (i, i+1) + Bend (i, i+2; Pro kink) + Steric exclusion
       ├─ Hydrophobic core attraction + Electrostatic salt bridges
       └─ Live telemetry: ΔG (kcal/mol), Rg (Å), Sickle-Cell sticky patch
  │
  ▼
js/gl-renderer.js — 5-Pass WebGL2 Cryo-EM Optics Pipeline (2D Fallback Included)
  ├─ Pass 0: Abyssal caustic backdrop (temperature-reactive tint)
  ├─ Pass 1: Instanced opaque cylinders (subsurface wrap + wet specular)
  ├─ Pass 2: Instanced opaque spheres (nucleotides, phosphates, amino acids)
  ├─ Pass 3: Depth-sorted translucent halos (bokeh, sticky patch warning)
  └─ Pass 4: Ray-marched smooth-SDF enzyme shell (smin union, smax X-Ray cut, gl_FragDepth)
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
│   └── web_demo.webp           # Animated WebGL2 showcase capture
├── css/
│   ├── tokens.css              # Ceramic studio + Cryo-EM design tokens
│   └── style.css               # Responsive layout & context-aware instrument deck
├── js/
│   ├── biology.js              # 36-bp presets, Tm, amino-acid charge & hydrophobicity
│   ├── biophysics.js           # DuplexPhysics, WormChainRibbon, ProteinFolder MD
│   ├── gl-renderer.js          # 5-pass WebGL2 Cryo-EM & smooth-SDF ray marcher
│   ├── dna-sim.js              # Procedural 3D scene wiring for all 5 modes
│   └── app.js                  # Instrument deck, direct manipulation & RAF lifecycle
├── .github/workflows/deploy.yml # Two-job GitHub Pages deployment
├── index.html                  # Zero-build static entry point
└── README.md
```

---

## 🧪 Biophysical Modes & Presets

| Mode | Focus | Signature Controls |
| :--- | :--- | :--- |
| **01 · Twist** | 3D plectonemic supercoiling & elastic pluck waves | Torque `σ` slider, `Topo II Relax`, `Pluck Wave` |
| **02 · Melt** | Cooperative `A=T` vs `G≡C` thermal denaturation | `20–98°C` slider, `PCR Cycle`, `Pluck Wave` |
| **03 · Copy** | Leading vs Okazaki lagging replication fork | `X-Ray` active-site cutaway, timeline scrubber, speed |
| **04 · mRNA** | Self-closing transcription bubble & Verlet mRNA tail | `X-Ray` cleft cutaway, live Uracil (`U`) highlight |
| **05 · Fold** | 80S Ribosome + live 3D hydrophobic/salt-bridge folding | Optical Tweezer drag, `Unfold Pulse`, `ΔG` / `Rg` |

---

## ⚙️ Physics & Graphics Details

- **No External Bundles:** Written in pure ES modules and raw GLSL ES 3.00 so GitHub Pages deploys directly with zero build step and tiny page weight.
- **Depth-Exact Translucent Glass:** Rendering back-faces of a tight enzyme AABB and writing clip-space `gl_FragDepth = clamp((clip.z / clip.w) × 0.5 + 0.5, 0, 1)` guarantees the X-Ray active-site cavity never clips or washes out interior DNA/RNA atoms.
- **Cache-Busting Static Assets:** All stylesheet and ES module links carry `?v=2` query strings for immediate mobile browser refreshes after deployment.

---

## 📄 License

MIT License — feel free to explore, fork, and adapt.
