# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="DNA-SIM" /> Inside DNA — Interactive 3D Story & Biophysical Sandbox

> Zero-dependency WebGL2 visual story & standalone biophysical DNA sandbox running at 60 FPS on phones and laptops.  
> **8-Scene 3-Act Story** · **Live `DNA #20 → mRNA → Protein` Chain Tracker** · **3m / 5m / 7m Editions** · **English default & 繁體中文**
>
> 🚀 **[Watch Visual Story](https://magikerwin.github.io/dna-central-dogma/?v=15)** (`3m` · **[5m](https://magikerwin.github.io/dna-central-dogma/?v=15&pace=5m)** · **[7m](https://magikerwin.github.io/dna-central-dogma/?v=15&pace=7m)**) · 🧪 **[Open DNA Sandbox](https://magikerwin.github.io/dna-central-dogma/lab.html?v=15)** · **[繁體中文版](https://magikerwin.github.io/dna-central-dogma/?v=15&lang=zh-TW)**

![Inside DNA Guided 3D Visual Story](assets/web_demo.webp)

---

## Visual Tour

| Over-Pluck Mechanical Break & DNA Ligase | Cooperative A=T Zipper Bubble (73°C) |
| :---: | :---: |
| ![Mechanical Break](assets/gallery_snap.jpg) | ![TATA Thermal Bubble](assets/gallery_melt.jpg) |
| **3× rapid plucks** snap both covalent backbones past ~1.5 nN; tap **Repair Break** for DNA Ligase | **2-bond A=T** opens first at 73°C while **3-bond G≡C** edges stay locked |

| Sickle-Cell 1-Letter Protein Fold | CRISPR 4-Stage Visual Surgery |
| :---: | :---: |
| ![Sickle-Cell Fold](assets/gallery_fold.jpg) | ![CRISPR Dual Snip](assets/gallery_crispr.jpg) |
| **A20T** swaps water-loving `Glu` for oily `Val`, exposing a pulsing sticky patch | **1. Scan (Gold)** → **2. Match (Violet)** → **3. Snip (Vermilion)** → **4. Paste (Emerald)** |

---

## 8-Scene 3-Act Guided Story (`index.html` · 3m / 5m / 7m Editions)

Follow one single blood-gene letter (**Base #20**) from healthy code to copying slip, sticky protein, CRISPR surgery, and full 3D cure—with a persistent **`DNA #20 → mRNA → Protein` Live Chain Tracker** updating in real time below the canvas:

| Act | Scene | What Happens in 3D | Live Chain Tracker |
| :--- | :--- | :--- | :--- |
| **Act I · Blueprint** | **1. Code** | Calm straight B-DNA introduces 4 letters (`A–T`, `G–C`) and spotlights **Word #7 (`G-A-G` = Glu)** | `DNA #20 · A` → `mRNA · GAG` → `Protein · Glu` |
| | **2. Pack** | Over-twisting B-DNA buckles into compact 3D loops; Topo II unwinds tension | Healthy |
| | **3. Zipper** | Weak 2-bond `A=T` core unzips at 73°C before 3-bond `G≡C` locks; cooling flashes cyan | Healthy |
| **Act II · 1-Letter Bug** | **4. Slip** | Replication fork copies both strands—until a rare copying slip flips **#20 `A → T`** live! | `DNA #20 · A→T !` → `mRNA · …` → `Protein · …` |
| | **5. Message** | RNA Pol II copies typo `#20` onto sky-blue `mRNA` (`GAG → GUG`) | `DNA #20 · T !` → `mRNA · GUG !` → `Protein · …` |
| | **6. Fold** | Ribosome translates `GUG` into oily `Val7`, exposing the sickle-cell sticky patch | `DNA #20 · T !` → `mRNA · GUG !` → `Protein · Val ⚠` |
| **Act III · The Cure** | **7. CRISPR** | 3-tool kit scans `TGG`, verifies 14/14 guide bases, snaps both rails, and streams emerald `A` repair (`T → A`) | `DNA #20 · A ✓` → `mRNA · …` → `Protein · …` |
| | **8. Cured** | Ripple cure back at the Ribosome: sticky patch vanishes and the α-helix folds cleanly | `DNA #20 · A ✓` → `mRNA · GAG ✓` → `Protein · Glu ✓` |

---

## Standalone Interactive Sandbox (`lab.html`)

Dedicated biophysical workbench sharing the exact same zero-dependency WebGL2 engine—supports direct deep links like [`lab.html?exp=sickle`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=15&exp=sickle) or [`lab.html?mode=crispr`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=15&mode=crispr):

| Mode | Key Visual & Physics Controls |
| :--- | :--- |
| **01 · Twist** | Torque `σ` (`ΔLk = ΔTw + Wr`), `Topo II Relax`, `Pluck Wave` (3× snaps backbone → `Repair Break`) |
| **02 · Melt** | `20–98°C` slider, `PCR Cycle`, `Pluck Wave` (pops weak `A=T` H-bonds first) |
| **03 · Copy** | Smooth Leading vs. Okazaki Lagging fork, `X-Ray` cutaway, live `Pol I` & `Ligase` |
| **04 · mRNA** | Self-closing transcription bubble, continuous Verlet `mRNA` tail, Base #20 highlight |
| **05 · Fold** | L-shaped `tRNA`s (`A → P → E`), right-handed α-helix MD, `Pull Fold` & Optical Tweezers |
| **06 · CRISPR** | Clickable **`1. SCAN` → `2. MATCH` → `3. SNIP` → `4. PASTE`** bar, `HDR Repair WT`, Fullscreen Cinema (`⛶`) |

**1-Tap Sandbox Demos:** `⚠ Sickle-Cell Patch` · `🔥 A=T Eye Bubble` · `✂ Early STOP Cut` · `🧬 Cure Typo (CRISPR)`

---

## Engine At a Glance

```text
index.html         Pure, distraction-free 8-Scene Visual Story + Live Chain Tracker (3m / 5m / 7m)
lab.html           Standalone minimalist biophysical DNA Sandbox & 36-bp Mutation Editor
js/biophysics.js   Float32Array zero-GC solvers (Supercoil, Bending Break, Melting, Verlet mRNA, α-Helix MD)
js/dna-sim.js      Procedural 3D scene builders, storytelling Base #20 halos & stable margin-docked pins
js/gl-renderer.js  5-pass WebGL2 Cryo-EM optics + gl_FragDepth ray-marched smooth-SDF cutaway glass
js/soundscape.js   Zero-asset Web Audio molecular chimes, pluck resonance & mobile haptics
js/i18n.js         Bilingual English (default) & Traditional Chinese (zh-TW) localization
```

---

## License

MIT © Kerwin Studio
