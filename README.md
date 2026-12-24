# <img src="assets/logo.svg" width="28" height="28" align="absmiddle" alt="Inside DNA" /> Inside DNA — A Playable Molecular Documentary

> Every cell packs 2 meters of DNA into a microscopic nucleus—and defends that blueprint every second against snaps, copying slips, and age-related information loss.  
> **Watch, pluck, stretch, and edit a real human blood gene live at 60 FPS in zero-dependency WebGL2.**
>
> 🚀 **[Play the Documentary](https://magikerwin.github.io/dna-central-dogma/?v=17)** (`3m` · **[5m](https://magikerwin.github.io/dna-central-dogma/?v=17&pace=5m)** · **[7m](https://magikerwin.github.io/dna-central-dogma/?v=17&pace=7m)** · **[Autoplay](https://magikerwin.github.io/dna-central-dogma/?v=17&autoplay=1)**) · 🧪 **[Open DNA Sandbox](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17)** · 🌐 **[繁體中文版](https://magikerwin.github.io/dna-central-dogma/?v=17&lang=zh-TW)**

![Inside DNA Playable Molecular Documentary](assets/web_demo.webp)

---

## Try the Moment You Just Saw

Jump straight into any interactive beat on your phone or laptop—no install, no build step:

| Interactive Moment | Direct Link | What You Do in 3D |
| :--- | :--- | :--- |
| ⚡ **Snap & Seal DNA** | **[Open Scene 2 Hand-Off ↗](https://magikerwin.github.io/dna-central-dogma/?v=17&scene=2&hand=1)** | Pluck a supercoiled helix 3× past ~1.5 nN until both rails snap, then tap to seal with **DNA Ligase** |
| 🔥 **Melt the `TATA` Eye (73°C)** | **[Open HBB Promoter Lab ↗](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17&exp=tata)** | Heat the real human `HBB` promoter and watch weak 2-bond `A=T` pop open while 3-bond `G≡C` ends stay locked |
| ✋ **Stretch Sticky `Val7`** | **[Open Scene 6 Hand-Off ↗](https://magikerwin.github.io/dna-central-dogma/?v=17&scene=6&hand=1)** | Grab the oily Sickle-Cell `Val7` patch with live Optical Tweezers and feel the folded α-helix recoil |
| ✂ **Fire 4-Stage CRISPR** | **[Open Scene 7 Hand-Off ↗](https://magikerwin.github.io/dna-central-dogma/?v=17&scene=7&step=2)** | Verify 14/14 guide letters, fire twin `SpCas9` scissors (`RuvC` + `HNH`), and paste healthy `A` onto Base `#20` |
| 🎬 **Watch Hands-Free** | **[Open Cinema Autoplay ↗](https://magikerwin.github.io/dna-central-dogma/?v=17&autoplay=1)** | Continuous 8-scene documentary with live harmonic soundscape (consonance → dissonance → cure) |
| 📱 **Record 9:16 Clip** | **[Open Vertical Capture ↗](https://magikerwin.github.io/dna-central-dogma/?v=17&record=1&scene=7&step=3)** | Clean 9:16 vertical frame without browser chrome—ready for screen recording any scene or deep link |

---

## Visual Tour

| Mechanical Snap & DNA Ligase Hand-Off | Realistic Human `HBB` TATA Melting Eye (73°C) |
| :---: | :---: |
| ![Mechanical Snap and DNA Ligase](assets/gallery_snap.jpg) | ![HBB TATA Thermal Eye](assets/gallery_melt.jpg) |
| **3× rapid plucks** snap both covalent rails; tap **Seal (Ligase)** to weld them shut | **2-bond `A=T`** melts >6× wider in the core while **3-bond `G≡C`** flanks stay zipped |

| Sickle-Cell `Val7` Patch & Optical Tweezers | 4-Stage CRISPR Precision Surgery (`SpCas9`) |
| :---: | :---: |
| ![Sickle-Cell Val7 Fold](assets/gallery_fold.jpg) | ![CRISPR Twin Scissors Snip](assets/gallery_crispr.jpg) |
| Single-letter **`A20T`** swaps `Glu` → oily `Val7`; drag or tap to tug the live fold | **1. Scan (Gold)** → **2. Match (Violet)** → **3. Snip (Vermilion)** → **4. Paste (Emerald)** |

---

## The Story: Information Loss & The 3-Tier Defense

Aging is not just protective **telomere** end-caps wearing down—inside the helix, mechanical stress and rare copying slips damage the text itself. Inside DNA traces one real blood-gene letter (**Base `#20`** of human `HBB`) across the full hierarchy of biological defense:

| Defense Tier | Molecular / Human Mechanism | What It Protects Against |
| :--- | :--- | :--- |
| **Tier 1 · Innate Maintenance** | **Topoisomerase II**, **DNA Ligase**, proofreading polymerases | 24/7 cellular repair crew that untangles supercoils and welds thousands of daily strand breaks |
| **Tier 2 · Lifestyle Resilience** | Sleep, exercise, metabolic health | Keeps innate repair enzymes and protein-cleanup systems running at peak efficiency—but cannot rewrite a hardcoded genetic typo |
| **Tier 3 · CRISPR Precision** | **`SpCas9` + `sgRNA` + HDR template** | Surgical edit reserved for hardcoded blueprint errors (like `A20T`) that the cell's own machinery treats as original |

### 8-Scene Guided Story (`index.html` · 3m / 5m / 7m Editions)

A persistent **`DNA #20 → mRNA → Protein` Live Chain Tracker** updates beneath the 3D stage at every beat, paired with 3 optional interactive hand-offs (with a 7 s auto-continue timer for passive viewing):

| Act | Scenes | Live Chain Tracker |
| :--- | :--- | :--- |
| **Act I · Blueprint & Tier 1 Defense** | **1. Code** (`Word #7 GAG = Glu`) → **2. Pack** (✋ *Pluck & Ligase hand-off* + `Topo II`) → **3. Zipper** (73°C `A=T` eye) | `DNA #20 · A` → `mRNA · GAG` → `Protein · Glu` |
| **Act II · The 1-Letter Bug** | **4. Slip** (`A → T` copying typo) → **5. Message** (`RNA Pol II` copies `GUG` to `mRNA`) → **6. Fold** (✋ *Optical Tweezers on sticky `Val7`*) | `DNA #20 · T !` → `mRNA · GUG !` → `Protein · Val ⚠` |
| **Act III · Precision Cure** | **7. CRISPR** (`1. Scan` → `2. Match` → ✋ *Fire `SpCas9`* → `3. Snip` → `4. Paste`) → **8. Cured** (3-Tier Defense synthesis & healthy α-helix) | `DNA #20 · A ✓` → `mRNA · GAG ✓` → `Protein · Glu ✓` |

---

## Standalone Biophysical Sandbox (`lab.html`)

Explore all 6 biophysical modes freely, click any of the 36 base pairs to edit the live sequence, or launch a 1-tap experiment:

- **Modes:** `01 Twist` (`ΔLk = ΔTw + Wr`, `Topo II`, 3× pluck break & `Ligase`) · `02 Melt` (`20–98 °C`, `PCR Cycle`) · `03 Copy` (Leading vs. Okazaki Lagging fork) · `04 mRNA` (Verlet `mRNA` tail) · `05 Fold` (α-helix MD + Optical Tweezers) · `06 CRISPR` (Interactive 4-stage surgery + Cinema Mode `⛶`)
- **1-Tap Experiments:** [`⚠ Sickle-Cell Patch`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17&exp=sickle) · [`🔥 A=T Eye Bubble`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17&exp=tata) · [`✂ Early STOP Cut`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17&exp=stop) · [`🧬 Cure Typo (CRISPR)`](https://magikerwin.github.io/dna-central-dogma/lab.html?v=17&exp=crispr)

---

## Under the Hood (For Graphics & Biophysics Engineers)

Built with **zero dependencies** and **zero build step** to stay smooth at 60 FPS on phones:

- **5-Pass WebGL2 Cryo-EM Renderer:** Instanced subsurface cylinders/spheres, Fresnel halos, and a GPU ray-marched smooth-SDF (`smin`) enzyme shell with X-Ray active-site cutaway and pixel-exact `gl_FragDepth` occlusion.
- **Zero-GC `Float32Array` Solvers:** Parallel-transport Bishop frames, supercoiling, covalent backbone rupture, cooperative thermal melting, Verlet `mRNA` ribbon, and off-lattice 3D protein folding MD.
- **Procedural Sonic Storytelling:** Zero-asset Web Audio engine mapping molecular health continuously from a pure `1.500×` fifth (`healthy`/`cured`) to a subtle `1.414×` tritone (`mutated`) plus micro-cues and mobile haptics.

Read the full technical breakdown in **[`ARCHITECTURE.md`](ARCHITECTURE.md)**.

---

## License

Released under the **[MIT License](LICENSE)** © 2026 Kerwin Studio.
