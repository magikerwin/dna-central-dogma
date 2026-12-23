# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="DNA-SIM" /> DNA-SIM — Inside DNA in Real-Time 3D

> Zero-dependency WebGL2 visual story & biophysical DNA sandbox running at 60 FPS on phones and laptops.  
> **3m / 5m / 7m Story Editions** · **English default & 繁體中文** · **Minimalist 1-Tap Lab** · **Zero build step**
>
> 🚀 **[Open Live 3D Demo](https://magikerwin.github.io/dna-central-dogma/?v=10)** · **[5m Guided](https://magikerwin.github.io/dna-central-dogma/?v=10&pace=5m)** · **[7m Deep](https://magikerwin.github.io/dna-central-dogma/?v=10&pace=7m)** · **[繁體中文版](https://magikerwin.github.io/dna-central-dogma/?v=10&lang=zh-TW)**

![DNA-SIM Guided 3D Visual Story](assets/web_demo.webp)

---

## Visual Tour

| Over-Pluck Mechanical Break & DNA Ligase | Cooperative A=T Zipper Bubble (73°C) |
| :---: | :---: |
| ![Mechanical Break](assets/gallery_snap.jpg) | ![TATA Thermal Bubble](assets/gallery_melt.jpg) |
| **3× rapid plucks** snap both covalent backbones past ~1.5 nN; tap **Repair Break** for DNA Ligase | **2-bond A=T** opens first at 73°C while **3-bond G≡C** edges stay locked |

| Sickle-Cell 1-Letter Protein Fold | CRISPR 3-Step Visual Surgery |
| :---: | :---: |
| ![Sickle-Cell Fold](assets/gallery_fold.jpg) | ![CRISPR Dual Snip](assets/gallery_crispr.jpg) |
| **A20T** swaps water-loving `Glu` for oily `Val`, exposing a pulsing sticky patch | **1. Tag (Gold)** → **2. Wide Dual Snip (Vermilion)** → **3. Emerald Repair Patch** |

---

## 3-Act Guided Story (3m / 5m / 7m Editions)

Pick your pace right above the 3D stage — **`3m`** for brisk visual highlights, **`5m`** for explicit concept bridges between scenes, or **`7m`** for deeper physical intuition:

| Act | Scene | What Happens in 3D |
| :--- | :--- | :--- |
| **Act I · Rules** | **1. Pack** | Over-twisting B-DNA buckles into compact 3D loops; Topo II unwinds tension |
| | **2. Zipper** | Weak 2-bond `A=T` center unzips before 3-bond `G≡C` locks; cooling flashes cyan |
| | **3. Copy** | Leading strand copies non-stop while Lagging strand stitches Okazaki loops |
| **Act II · Bug** | **4. Typo** | One `A → T` typo at Base #20 copies onto sky-blue `mRNA` (`GAG → GUG`) |
| | **5. Fold** | Ribosome translates `GUG` into oily `Val7`, exposing the sickle-cell sticky patch |
| **Act III · Cure** | **6. Fix** | SpCas9 locks golden PAM `TGG`, snips both rails cleanly, and pastes emerald repair |
| | **7. Cured** | Back at the Ribosome: sticky patch vanishes and the α-helix folds cleanly |

---

## Minimalist Interactive Lab & 1-Tap Demos

Switch **Story → Lab** anytime for direct physics controls and live 36-bp DNA editing, with dense gene presets & notes tucked neatly into a collapsible drawer:

| Mode | Key Visual & Physics Controls |
| :--- | :--- |
| **01 · Twist** | Torque `σ` (`ΔLk = ΔTw + Wr`), `Topo II Relax`, `Pluck Wave` (3× snaps backbone → `Repair Break`) |
| **02 · Melt** | `20–98°C` slider, `PCR Cycle`, `Pluck Wave` (pops weak `A=T` H-bonds first) |
| **03 · Copy** | Smooth Leading vs. Okazaki Lagging fork, `X-Ray` cutaway, live `Pol I` & `Ligase` |
| **04 · mRNA** | Self-closing transcription bubble, continuous Verlet `mRNA` tail, Base #20 highlight |
| **05 · Fold** | L-shaped `tRNA`s (`A → P → E`), right-handed α-helix MD, `Pull Fold` & Optical Tweezers |
| **06 · CRISPR** | Clickable **`1. TAG` → `2. SNIP` → `3. PASTE`** bar, `HDR Repair WT`, Fullscreen Cinema (`⛶`) |

**1-Tap Lab Demos:** `⚠ Sickle-Cell Patch` · `🔥 A=T Eye Bubble` · `✂ Early STOP Cut` · `🧬 Cure Typo (CRISPR)`

---

## Engine At a Glance

```text
js/biophysics.js   Float32Array zero-GC solvers (Supercoil, Bending Break, Melting, Verlet mRNA, α-Helix MD)
js/dna-sim.js      Procedural 3D scene builders, selective spotlighting & stable margin-docked pins
js/gl-renderer.js  5-pass WebGL2 Cryo-EM optics + gl_FragDepth ray-marched smooth-SDF cutaway glass
js/soundscape.js   Zero-asset Web Audio molecular chimes, pluck resonance & mobile haptics
js/i18n.js         Bilingual English & Traditional Chinese (zh-TW) localization
```

---

## License

MIT © Kerwin Studio
