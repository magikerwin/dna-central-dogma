# DNA-SIM — The Central Dogma in 3D

An interactive, zero-dependency **WebGL2 3D molecular simulation** and guided explainer of the **Central Dogma of Molecular Biology**, built to run smoothly at 60 FPS on everyday laptops and mobile phones.

## Guided 3D Chapters

1. **01 · B-DNA Double Helix** — Right-handed B-DNA geometry (~10.5 bp/turn, asymmetric ~142° minor groove), distinct Purine vs. Pyrimidine silhouettes, and countable hydrogen bonds (`A=T` with 2 H-bonds, `G≡C` with 3 H-bonds).
2. **02 · Helicase & Replication Fork** — Hexameric DNA Helicase ring cleaving hydrogen bonds and splaying strands into a Y-shaped replication fork.
3. **03 · DNA Polymerase Replication** — Semiconservative copying contrasting continuous **Leading Strand** synthesis against discontinuous **Lagging Strand** Okazaki fragments (with RNA primers).
4. **04 · RNA Polymerase Transcription** — Self-closing ~10 bp transcription bubble weaving a single-stranded `5′→3′` mRNA ribbon with Sky Cyan **Uracil (U)** replacing Thymine (T).
5. **05 · Ribosome Translation & Folding** — Two-subunit 80S Ribosome decoding mRNA codons via docking A/P/E-site tRNA adapters and extruding a 3D folding polypeptide chain.

## Live Sequence & Mutation Lab

- Switch between real biological genes (**Human HBB β-Globin**, **GFP Chromophore**, **Human Insulin B-Chain**).
- Tap any of the 27 DNA bases to mutate it live and immediately see **Wild-Type**, **Silent**, **Missense**, or **Nonsense (Early STOP)** effects update the 3D helix, mRNA, and translated polypeptide fold.
- One-click presets such as **Sickle-Cell (`A20T`, Glu → Val)** and **Early STOP (`C18A`)**.

## Real-Time 60 FPS Architecture

- **Instanced WebGL2 Renderer** (`js/gl-renderer.js`): Renders 1,000+ shaded spheres, cylinders, and translucent Fresnel cryo-EM enzyme shells in 3 GPU draw calls with zero external libraries.
- **Zero-Allocation Frame Loop**: Pre-allocated `Float32Array` staging buffers, GPU-side orthonormal cylinder basis construction, `ResizeObserver` dimension caching, and `IntersectionObserver` offscreen pausing.
- **Zero-Build Static ES Modules**: Deployable directly to GitHub Pages with no bundler required.
