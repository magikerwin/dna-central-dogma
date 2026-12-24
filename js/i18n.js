/**
 * i18n.js — Bilingual localization (English default & Taiwanese Traditional Chinese 繁體中文)
 * for DNA-SIM v10: 3m/5m/7m Story Editions, Act interstitials, minimalist Lab sandbox,
 * 3D landmark pins, telemetry, and Deep-Dive engineering drawer.
 */

export const SUPPORTED_LANGS = ['en', 'zh-TW'];

export function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('lang') || '').trim().toLowerCase();
    if (q === 'zh-tw' || q === 'zh' || q === 'zh-hant' || q === 'tw') return 'zh-TW';
    if (q === 'en') return 'en';
  } catch (_) {}

  try {
    const saved = window.localStorage.getItem('dna_sim_lang');
    if (saved === 'en' || saved === 'zh-TW') return saved;
  } catch (_) {}

  // Default to English for a consistent cold-reader first impression;
  // users can opt into Traditional Chinese via the topbar toggle or ?lang=zh-TW.
  return 'en';
}

export function persistLang(lang) {
  try {
    window.localStorage.setItem('dna_sim_lang', lang);
  } catch (_) {}
}

export const TRANSLATIONS = {
  en: {
    docTitle: 'DNA-SIM v14 — Inside DNA: Interactive 3D Visual Story · Kerwin Studio',
    labDocTitle: 'DNA-LAB v14 — Interactive 3D DNA Sandbox · Kerwin Studio',
    langToggleLabel: '繁中',
    langToggleTitle: '切換為繁體中文',
    modeStory: 'Story',
    modeLab: 'Lab',
    navBackStory: '← Story',
    navOpenLab: 'Sandbox ↗',
    heroTitle: 'Inside DNA',
    heroSub:
      'Follow one 4-letter recipe from a 1-letter copying slip to a sticky protein—and watch CRISPR cure it live in 3D.',
    labHeroTitle: 'DNA Sandbox',
    labHeroSub:
      'Twist, heat, pluck, or mutate 36 real bases—watch 3D physics, folding, and CRISPR react live.',
    storyPace: {
      label: 'STORY',
      editions: {
        '3m': '3m',
        '5m': '5m',
        '7m': '7m',
      },
      titles: {
        '3m': 'Express visual highlights (~3 min)',
        '5m': 'Guided story with concept bridges (~5 min)',
        '7m': 'Deep intuition & biophysics edition (~7 min)',
      },
    },
    actTitles: [
      'ACT I · THE BLUEPRINT',
      'ACT II · THE 1-LETTER BUG',
      'ACT III · THE CURE',
    ],
    chain: {
      dnaHealthy: 'DNA #20 · A',
      dnaWarn: 'DNA #20 · A ⏳',
      dnaSlip: 'DNA #20 · A→T !',
      dnaBug: 'DNA #20 · T !',
      dnaFix: 'DNA #20 · T→A',
      dnaCured: 'DNA #20 · A ✓',
      mrnaHealthy: 'mRNA · GAG',
      mrnaWait: 'mRNA · …',
      mrnaBug: 'mRNA · GUG !',
      mrnaCured: 'mRNA · GAG ✓',
      protHealthy: 'Protein · Glu',
      protWait: 'Protein · …',
      protBug: 'Protein · Val ⚠',
      protCured: 'Protein · Glu ✓',
    },
    storyHeroOn: '■ Story: On',
    storyHeroOff: '▶ Story',
    storyDeckOn: 'Story: On',
    storyDeckOff: 'Story: Off',
    tabs: ['Twist', 'Melt', 'Copy', 'mRNA', 'Fold', 'CRISPR'],
    tools: {
      xray: 'X-Ray',
      pins: 'Pins',
      sound: 'Sound',
      soundMute: 'Mute sound',
      soundUnmute: 'Unmute sound',
      reset: 'Reset',
    },
    gestureHint: 'Drag to rotate · Pinch to zoom',
    crisprSteps: ['1. TAG', '2. SNIP', '3. PASTE'],
    deck: {
      play: 'Play',
      pause: 'Pause',
      prev: 'Prev',
      next: 'Next',
      tryLab: 'Sandbox ↗',
      torqueLabel: 'Torque σ',
      topoRelax: 'Topo II Relax',
      pluckWave: 'Pluck Wave',
      repairBreak: 'Repair Break',
      tempLabel: 'Temp',
      pcrCycle: 'PCR Cycle',
      unfoldPulse: 'Pull Fold',
      hdrRepair: 'HDR Repair WT',
      hdrInject: 'Inject Target Edit',
      meltedSuffix: '% melted',
    },
    foldStopCaption:
      'Early STOP codon hit! Release Factor halts the Ribosome immediately, cutting the 3D protein chain short.',
    exploreCard: {
      kicker: 'STANDALONE SANDBOX',
      title: 'Launch Interactive DNA Sandbox',
      desc: 'Open the dedicated workbench to control torque, heat, optical tweezers, and edit 36 real bases.',
    },
    labSection: {
      kicker: '02 · LIVE DNA SANDBOX',
      title: 'Edit Real Genes Live in 3D',
      note: 'Try a 1-tap experiment, or tap any A/T/G/C key below to mutate the live 3D molecule.',
      quickExpLabel: '1-TAP DEMOS',
      quickExps: {
        sickle: '⚠ Sickle-Cell Patch',
        tata: '🔥 A=T Eye Bubble',
        stop: '✂ Early STOP Cut',
        crispr: '🧬 Cure Typo (CRISPR)',
      },
      codonLegend: 'DNA (tap to edit) · mRNA · Amino Acid',
      resetWt: 'Reset',
      presetsDrawer: 'Gene Presets & Biophysics Notes',
      stripHint: 'Tap any A / T / G / C key to cycle its base live in 3D.',
      baseKeyTitle: (pos, name) => `Base #${pos} (${name}) — tap to mutate`,
      inspectorBase: (pos, b, comp, hBonds, codonIdx, aaCode, aaGroup) =>
        `bp #${pos} · ${b}${hBonds === 3 ? '≡' : '='}${comp} (${hBonds} H-bonds) · Codon #${codonIdx} ${aaCode} (${aaGroup})`,
      inspectorTweezer: (label) => `OPTICAL TWEEZER · ${label}`,
      inspectorPluck: (pos, b) => `PLUCKING · bp #${pos} (${b})`,
    },
    mutStatus: {
      'WILD-TYPE': 'WILD-TYPE',
      NONSENSE: 'NONSENSE',
      MISSENSE: 'MISSENSE',
      SILENT: 'SILENT',
    },
    mutSummary: {
      wild: () => 'Matches reference wild-type gene (0 substitutions).',
      nonsense: (first) =>
        `Early STOP at codon #${first.codonIndex} (${first.from} → STOP) — polypeptide truncated.`,
      missense: (first, count) =>
        `Codon #${first.codonIndex} changed ${first.from} → ${first.to} (${count} base edit${count > 1 ? 's' : ''}).`,
      silent: (count) =>
        `${count} wobble-base edit${count > 1 ? 's' : ''}, identical amino-acid chain.`,
    },
    presets: {
      hemoglobin: {
        btn: 'HBB · β-Globin',
        gene: 'Human HBB (NCBI Exon 1, Codons 1–12)',
        note: 'c.20A>T (p.Glu7Val / mature β-globin Glu6Val) swaps charged hydrophilic Glu (−) for hydrophobic Val, raising monomeric ΔG and exposing the sickle-cell polymerization patch in Fold.',
        mutBtn: 'Inject Sickle-Cell (A20T)',
      },
      tata: {
        btn: 'HBB · TATA Promoter',
        gene: 'Human HBB Promoter (GC-Rich Flanks · Canonical TATAAA Box)',
        note: 'Natural GC-rich HBB promoter flanks (3 H-bonds, ~82% GC) frame a centered 12-bp AT-rich TATAAA core (2 H-bonds). Heat to ~73°C or underwind in Twist/Melt to open a smooth, eye-shaped biological melting bubble.',
        mutBtn: 'GC-Lock Core (A18G)',
      },
      gfp: {
        btn: 'GFP · Chromophore',
        gene: 'Aequorea victoria GFP (N-Term + S65–Y66–G67 Chromophore Motif)',
        note: 'Pairs the N-terminal start with the autocatalytic Ser-Tyr-Gly chromophore triad. Mutating C18A converts Tyr (UAC) into an Ochre STOP (UAA), truncating translation in Fold.',
        mutBtn: 'Early STOP (C18A)',
      },
      insulin: {
        btn: 'INS · Insulin B',
        gene: 'Human INS (ATG + Mature B-Chain Residues 1–11)',
        note: 'N-terminus of the mature human insulin B-chain. C6T (UUC → UUU) tests third-base wobble redundancy—both encode Phe with an identical 3D fold.',
        mutBtn: 'Silent Wobble (C6T)',
      },
    },
    breakCaptions: {
      supercoilBreak:
        'Mechanical shear exceeded ~1.5 nN and snapped both covalent backbones! Stored torque relaxes immediately—tap Repair Break (or wait) for DNA Ligase to seal it.',
      supercoilLigase:
        'DNA Ligase bridges the 3′-OH and 5′-P termini, restoring the covalent sugar-phosphate backbone!',
      meltBreak:
        'Mechanical shear exceeded ~1.5 nN and snapped both covalent backbones! Tap Repair Break (or wait) for DNA Ligase to seal the double-strand break.',
      meltLigase:
        'DNA Ligase seals the covalent phosphodiester backbone and weak A=T / G≡C rungs re-anneal!',
    },
    equations: {
      supercoilPrefix: 'TOPOLOGY · ',
      meltPrefix: 'BONDS · ',
      meltOpen: (pct) => `${pct}% open`,
      repPrefix: '5′→3′ RULE · ',
      repLead: (bp) => `Lead ${bp} bp`,
      repPrimer: 'Primer',
      repLigase: (n) => `Ligase ${n} Okazaki`,
      transPrefix: 'HYBRID · ',
      transMrna: (nt) => `mRNA ${nt} nt (T→U)`,
      foldPrefix: 'FOLDING · ',
      foldSticky: '⚠ Hydrophobic Sticky Patch',
      foldClean: 'Hydrophilic α-Helix',
      crisprPrefix: 'SURGERY · ',
      crisprPamMismatch: 'PAM MISMATCH',
      crisprCut: (bp) => `Cut bp ${bp}`,
      crisprScan: 'Scan bp --',
      crisprHdr: 'HDR',
    },
    chapters: {
      supercoil: {
        title: 'Torsion & 3D Plectonemic Supercoiling',
        captions: [
          'Why does 2 m of DNA supercoil instead of tangling? Linking number ΔLk = ΔTw + Wr is conserved—past σ = ±0.035, twist saturates and buckles into 3D writhe.',
          'Under-winding (σ < 0) stores mechanical tension that lowers the energy barrier for A=T promoters to pop open even at 37°C.',
          'To read or copy a gene, Topoisomerase II must cut one duplex, pass the other through, and reseal excess writhe back to zero.',
        ],
      },
      melt: {
        title: 'Thermal Breathing & PCR Denaturation',
        captions: [
          'Why do genes open at exact start sites? Count hydrogen bonds: A=T pairs hold by 2 H-bonds (~63°C), while G≡C pairs lock with 3 (~87°C).',
          'In the HBB TATA promoter, 73°C pops open the centered A=T TATA box while natural GC-rich flanks stay sealed.',
          'Cooling after 94°C denaturation snaps complementary bases back together—firing cyan re-annealing flashes as H-bonds reform.',
        ],
      },
      replicate: {
        title: 'Helicase & Polymerase Replication Fork',
        captions: [
          'Why can’t both DNA branches copy smoothly upward? Parental strands are antiparallel, yet DNA Polymerase can ONLY add bases 5′ → 3′.',
          'The left Leading branch extends continuously 5′→3′, while the right Lagging branch must stitch backwards in 6-bp Okazaki loops.',
          'As each Okazaki fragment reaches the previous cyan RNA primer, DNA Pol I swaps RNA for DNA and DNA Ligase seals the backbone nick.',
        ],
      },
      transcribe: {
        title: 'RNA Polymerase & Fluid mRNA Ribbon',
        captions: [
          'RNA Polymerase II pries open a local 10-bp bubble that re-anneals automatically behind it—leaving the master DNA blueprint intact.',
          'Inside the X-Ray cleft, an 8-bp DNA–RNA hybrid pairs Sky Cyan Uracil (U) to template Adenine (A) before peeling out the exit channel.',
          'Every 3 letters along the emerging Verlet mRNA ribbon form one codon word heading out to the Ribosome.',
        ],
      },
      translate: {
        title: 'Ribosome & α-Helical 3D Folding',
        captions: [
          'Inside the 40S decoding cleft, L-shaped tRNAs test anticodon H-bonds (A → P → E) to translate 3-base codons into amino acids.',
          'Backbone i → i+4 hydrogen bonds coil the emerging polypeptide into a right-handed α-helix—drag any sidechain with Optical Tweezers to test stability.',
          'In Sickle-Cell (A20T), water-loving Glu7 (−) flips to oily Val7—water pushes exposed Val7 outward into a sticky surface patch (ΔG worsens).',
        ],
      },
      crispr: {
        title: 'CRISPR-Cas9 R-Loop & HDR Surgery',
        captions: [
          'How does SpCas9 find 1 target among billions of bases? It first checks for a 5′-NGG-3′ PAM before spending energy unzipping DNA.',
          'Once the 14-nt sgRNA R-loop matches from the PAM seed upward, twin HNH and RuvC Mg²⁺ pockets snip both strands 3 bp upstream of PAM.',
          'Supplying an emerald HDR donor template lets repair enzymes rewrite the broken locus—tap HDR Repair WT to cure the live gene!',
        ],
      },
    },
    storyScenes: [
      {
        act: 'ACT I',
        shortLabel: 'Code',
        title: '1. Meet DNA: The 4-Letter Code',
        tokens: [
          { cls: 'eq-amber', text: 'A–T' },
          { cls: 'eq-sep', text: '·' },
          { cls: 'eq-teal', text: 'G–C' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-cyan', text: '3 Letters = 1 Piece' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'THE CODE',
            text: 'DNA is a twisted ladder of 4 letters (A–T, G–C). Every 3 letters spell 1 building block of a protein.',
          },
          {
            at: 0.36,
            level: 3,
            tag: 'THIS GENE',
            text: 'Right here, letters G-A-G at spot #20 spell healthy Glu—keeping your red blood cells smooth and round.',
          },
          {
            at: 0.68,
            level: 2,
            tag: 'NEXT →',
            text: 'Every cell holds 2 meters of this ladder—so how does it fit inside a microscopic nucleus without tangling?',
          },
        ],
      },
      {
        act: 'ACT I',
        shortLabel: 'Pack',
        title: '2. Packing 2 Meters Into One Cell',
        tokens: [
          { cls: 'eq-cyan', text: 'Twist' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '3D Loops' },
          { cls: 'eq-sep', text: '·' },
          { cls: 'eq-teal', text: 'Untangle' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'PACK',
            text: 'Each cell packs 2 meters of DNA into a tiny nucleus by twisting it tightly into compact 3D coils.',
          },
          {
            at: 0.22,
            level: 3,
            tag: 'WHY IT LOOPS',
            text: 'Like over-twisting a rubber band, extra turns buckle sideways into dense coils—saving space while protecting the code.',
          },
          {
            at: 0.44,
            level: 1,
            tag: 'UNTANGLE',
            text: 'Tangled DNA can’t be read—watch Topo II clamp the coil, snip a brief gate to unwind tension, and seal it flat.',
          },
          {
            at: 0.80,
            level: 2,
            tag: 'NEXT →',
            text: 'Now that the strand lies untangled and flat, how does the cell know the exact spot to unzip a gene?',
          },
        ],
      },
      {
        act: 'ACT I',
        shortLabel: 'Zipper',
        title: '3. Opening the Zipper at the Exact Spot',
        tokens: [
          { cls: 'eq-amber', text: 'A=T · 2 bonds' },
          { cls: 'eq-sep', text: 'vs' },
          { cls: 'eq-teal', text: 'G≡C · 3 bonds' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'WEAK SPOT',
            text: 'A=T holds by 2 bonds; G≡C locks with 3—so gentle warmth pops the weaker A=T center open first.',
          },
          {
            at: 0.28,
            level: 3,
            tag: 'BUILT-IN SIGN',
            text: 'Cells place A=T-rich TATA landing strips before genes, acting like perforated tear lines for enzymes.',
          },
          {
            at: 0.58,
            level: 1,
            tag: 'SNAP SHUT',
            text: 'Cool it back down and matching letters flash cyan as their hydrogen bonds snap cleanly shut.',
          },
          {
            at: 0.84,
            level: 2,
            tag: 'NEXT →',
            text: 'Once DNA can unzip on command, cells copy the entire blueprint before dividing—until one tiny slip happens.',
          },
        ],
      },
      {
        act: 'ACT II',
        shortLabel: 'Slip',
        title: '4. Copying DNA—and a 1-Letter Slip',
        tokens: [
          { cls: 'eq-verm', text: 'Copy 3B Letters' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-amber', text: 'Slip #20 (A→T)' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'ONE-WAY COPY',
            text: 'Before dividing, cells copy both rails—smooth on the left, stitched backwards in short loops on the right.',
          },
          {
            at: 0.24,
            level: 3,
            tag: 'ANTIPARALLEL',
            text: 'Because the two rails point opposite ways and the copier only moves one way, the right side stitches in segments.',
          },
          {
            at: 0.44,
            level: 1,
            tag: 'WATCH #20',
            text: 'Watch letter #20 (glowing gold) as the copier speeds past—a single copying slip is about to happen...',
          },
          {
            at: 0.72,
            level: 1,
            tag: '1-LETTER SLIP',
            text: 'Slip! Blood-gene letter #20 flips from A to T (blazing orange)—locking a 1-letter typo into the copy!',
          },
          {
            at: 0.87,
            level: 2,
            tag: 'NEXT →',
            text: 'That single typo is now saved in DNA. Watch what happens when the cell reads this gene to make blood proteins.',
          },
        ],
      },
      {
        act: 'ACT II',
        shortLabel: 'Message',
        title: '5. The Typo Enters the Message',
        tokens: [
          { cls: 'eq-amber', text: 'DNA #20 (T)' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-cyan', text: 'mRNA (GAG→GUG)' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'MASTER VAULT',
            text: 'Master DNA never leaves the vault—a reader enzyme copies the gene onto a sky-blue mRNA messenger ribbon.',
          },
          {
            at: 0.25,
            level: 3,
            tag: 'SAFE COPY',
            text: 'RNA Pol II pries open just 10 letters at a time, zipping master DNA safely shut right behind it.',
          },
          {
            at: 0.51,
            level: 1,
            tag: 'TYPO COPIED',
            text: 'It faithfully copies typo #20 onto mRNA—turning healthy 3-letter word GAG into mutant GUG.',
          },
          {
            at: 0.80,
            level: 2,
            tag: 'NEXT →',
            text: 'That flawed mRNA message now floats out to the cell’s protein factory, where 3-letter words become 3D shape.',
          },
        ],
      },
      {
        act: 'ACT II',
        shortLabel: 'Fold',
        title: '6. One Word Warps a Protein',
        tokens: [
          { cls: 'eq-cyan', text: 'Water-loving Glu' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '⚠ Oily Sticky Val' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'THE FACTORY',
            text: 'Inside the Ribosome, carrier arms read 3 mRNA letters at a time and snap each building block into a 3D spiral.',
          },
          {
            at: 0.25,
            level: 3,
            tag: 'WATER’S PUSH',
            text: 'Cells are filled with water—water-loving blocks coat the outside while oily blocks try to hide from water.',
          },
          {
            at: 0.48,
            level: 1,
            tag: 'STICKY PATCH',
            text: 'Mutant GUG swaps water-loving Glu for oily Val—exposing the sticky patch that clumps sickle-cell red blood cells.',
          },
          {
            at: 0.80,
            level: 2,
            tag: 'NEXT →',
            text: 'Instead of chasing millions of sticky proteins, what if we fix that 1 wrong letter inside master DNA once?',
          },
        ],
      },
      {
        act: 'ACT III',
        shortLabel: 'CRISPR',
        title: '7. CRISPR Fixes the Master DNA',
        tokens: [
          { cls: 'eq-amber', text: '1. Tag' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '2. Snip' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: '3. Paste' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '1 · FIND TAG',
            text: 'Sent straight to master DNA, CRISPR locks onto address tag TGG and matches its magenta guide right onto typo #20.',
          },
          {
            at: 0.24,
            level: 3,
            tag: 'FAST SEARCH',
            text: 'Checking the 3-letter TGG tag first lets CRISPR scan billions of letters rapidly without unzipping healthy genes.',
          },
          {
            at: 0.44,
            level: 1,
            tag: '2 · SNIP',
            text: 'Twin molecular scissors cleanly cut both DNA rails right beside the mutant letter.',
          },
          {
            at: 0.72,
            level: 1,
            tag: '3 · PASTE',
            text: 'An emerald repair patch glides in—rewriting master DNA letter #20 from T back to healthy A!',
          },
          {
            at: 0.89,
            level: 2,
            tag: 'NEXT →',
            text: 'Now that master DNA is fixed, watch that 1-letter repair ripple all the way down to the protein.',
          },
        ],
      },
      {
        act: 'ACT III',
        shortLabel: 'Cured',
        title: '8. The Ripple Effect: Cured in 3D',
        tokens: [
          { cls: 'eq-teal', text: 'DNA A ✓' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: 'mRNA GAG ✓' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: 'Glu ✓' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: 'RIPPLE CURE',
            text: 'Fixed DNA spells healthy mRNA (GAG) again—the Ribosome snaps in water-loving Glu, and the sticky patch vanishes!',
          },
          {
            at: 0.42,
            level: 3,
            tag: 'ONE LETTER, FULL CHAIN',
            text: 'Fixing 1 single DNA base heals every future mRNA and protein copy—keeping red blood cells smooth and flexible.',
          },
          {
            at: 0.72,
            level: 2,
            tag: 'YOUR TURN',
            text: 'Ready to experiment? Launch the Sandbox below to twist, heat, pluck, or mutate all 36 bases live in 3D.',
          },
        ],
      },
    ],
    storyPins: {
      coilLoop: '3D Compact Loop',
      coilHelix: 'Double Helix',
      coilReady: 'Flat & Ready to Read',
      codon7: 'Word #7 · G-A-G (Glu)',
      topo: 'Topo II Untangling',
      groove: 'Twisting Strands',
      atBubble: 'Weak A=T (2H)',
      gcClamp: 'Strong G≡C (3H)',
      mechDsb: 'Backbone Snapped!',
      helicase: 'Unzipping Motor',
      leading: 'Smooth Copy',
      okazaki: 'Stitched Loops',
      slipWarn: '⏳ Watch #20 (A)…',
      slipTypo: '⚠ Slip! #20 A→T',
      hybridApproaching: '⏳ Approaching Typo #20',
      hybridTypo: '⚠ Copying Typo #20!',
      hybridCopy: 'DNA → mRNA Copy',
      mrnaTypo: '⚠ Mutant U (#20 · GUG)',
      mrna: 'mRNA Messenger',
      mrnaMutIncoming: '⏳ Mutant GUG Entering',
      sticky: '⚠ Sticky Val7 Spot',
      helix: 'Healthy Spiral',
      decode: 'Ribosome Factory',
      pam: 'Address Tag (TGG)',
      rloop: 'RNA Guide Match',
      dsb: 'Molecular Scissors',
      hdr: 'Repair Patch',
    },
    drawer: {
      kicker: 'UNDER THE HOOD',
      summaryTitle: 'How the Physics & 3D Engine Work',
      mechKicker: 'BIOPHYSICAL LAWS IN MOTION',
      mechTitle: 'Real Physics Instead of Canned Keyframes',
      mechNote: 'Four foundational mechanisms solved live in every frame of the simulation.',
      engKicker: 'REAL-TIME GPU & PHYSICS ARCHITECTURE',
      engTitle: 'Built to Stay Smooth on Everyday Phones',
      engNote: 'Zero third-party libraries, zero per-frame heap allocations, and pixel-exact WebGL2 depth.',
      cards: [
        {
          kicker: 'CĂLUGĂREANU SUPERCOILING',
          title: 'Conservation of Linking Number (ΔLk = ΔTw + Wr)',
          body: 'Over-winding right-handed B-DNA (σ > 0) buckles into a left-handed plectoneme (Wr > 0); under-winding (σ < 0) forms a right-handed plectoneme (Wr < 0) while easing duplex melting. Rapid over-plucking past ~1.5 nN snaps both backbones until DNA Ligase seals them.',
          tags: ['σ ∈ [−0.14, +0.16]', 'Topoisomerase II & Ligase'],
        },
        {
          kicker: 'POLAND-SCHERAGA MELTING',
          title: 'A=T Origin Bubbles vs. G≡C Thermal Clamps',
          body: 'Each base pair runs a coupled neighbor-cooperative melting oscillator weighted by local hydrogen-bond count (2 for A=T, 3 for G≡C) and bending strain. Cooling past 60°C triggers cyan re-annealing flashes as hydrogen bonds snap shut.',
          tags: ['A=T (2H · ~63°C)', 'G≡C (3H · ~87°C)'],
        },
        {
          kicker: 'α-HELICAL 3D FOLDING & TWEEZERS',
          title: 'Continuous Ribbon & Sickle-Cell Patch',
          body: 'Curved L-shaped tRNAs glide continuously A → P → E while a smooth Catmull-Rom polypeptide ribbon emerges into a right-handed α-helix with outward Cα–Cβ sidechains. Inject HBB p.Glu7Val to pulse the localized hydrophobic sticky residue that shifts monomeric ΔG.',
          tags: ['i..i+3 / i..i+4 H-bonds', 'Optical Tweezer pull'],
        },
        {
          kicker: 'CRISPR-CAS9 R-LOOP & HDR SURGERY',
          title: 'PAM Lock, Dual Cleavage & Live Repair',
          body: 'SpCas9 locates a canonical 5′-NGG-3′ PAM inside the live 36-bp gene, unzips a 14-nt sgRNA R-loop from the seed, ignites twin Mg²⁺ ions in HNH and RuvC to sever both DNA backbones 3 bp upstream of PAM, and bridges the break with an HDR donor template.',
          tags: ['5′-NGG-3′ PAM lock', 'One-tap HDR repair'],
        },
        {
          kicker: 'RAY-MARCHED SMOOTH-SDF',
          title: 'gl_FragDepth Cutaway Glass',
          body: 'Organic enzyme shells are sphere-traced inside a tight back-face bounding box using polynomial smooth-union (smin) and camera-biased cutaway subtraction (smax). Exact clip-space gl_FragDepth lets interior DNA/RNA atoms occlude the back shell wall.',
        },
        {
          kicker: 'ZERO-ALLOCATION SOLVERS',
          title: 'Sub-Stepped Float32Array Physics',
          body: 'Transverse elastic pluck waves, coupled Poland-Scheraga melting, Bishop frame transport, nucleotide-indexed Verlet mRNA, and α-helical polypeptide dynamics all write into pre-allocated typed arrays—keeping garbage collection pauses at zero.',
        },
        {
          kicker: 'CRYO-EM SUBSURFACE SHADING',
          title: 'Abyssal Optics in 5 Draw Calls',
          body: 'Pass 0 renders an aqueous caustic backdrop shifting warmer with temperature; Passes 1–3 batch all cylinders, spheres, and halos with wrap subsurface scattering and dual wet specular before Pass 4 ray-marches the enzyme glass.',
        },
      ],
    },
    footerHints: 'Drag to orbit · Pinch to zoom · Space to play/pause',
  },

  'zh-TW': {
    docTitle: 'DNA-SIM v14 — 走進 DNA：互動 3D 分子視覺故事 · Kerwin Studio',
    labDocTitle: 'DNA-LAB v14 — 互動 3D DNA 實驗沙盒 · Kerwin Studio',
    langToggleLabel: 'EN',
    langToggleTitle: 'Switch to English',
    modeStory: '故事',
    modeLab: '實驗室',
    navBackStory: '← 看故事',
    navOpenLab: '互動沙盒 ↗',
    heroTitle: '走進 DNA',
    heroSub: '從四字母生命食譜出發，追蹤一次單一字母複製出錯如何變形蛋白質，再看 CRISPR 現場治癒。',
    labHeroTitle: 'DNA 互動沙盒',
    labHeroSub: '親手調整扭力、溫度、撥動彈性波或改寫 36 個真實鹼基，即時觀察 3D 物理與 CRISPR 反應。',
    storyPace: {
      label: '故事版',
      editions: {
        '3m': '3分',
        '5m': '5分',
        '7m': '7分',
      },
      titles: {
        '3m': '精華視覺版（約 3 分鐘）',
        '5m': '完整串聯導覽版（約 5 分鐘）',
        '7m': '深度直覺與原理版（約 7 分鐘）',
      },
    },
    actTitles: [
      '第一幕 · 認識生命藍圖',
      '第二幕 · 單一字母錯字',
      '第三幕 · 精準修復治癒',
    ],
    chain: {
      dnaHealthy: 'DNA #20 · A',
      dnaWarn: 'DNA #20 · A ⏳',
      dnaSlip: 'DNA #20 · A→T !',
      dnaBug: 'DNA #20 · T !',
      dnaFix: 'DNA #20 · T→A',
      dnaCured: 'DNA #20 · A ✓',
      mrnaHealthy: 'mRNA · GAG',
      mrnaWait: 'mRNA · …',
      mrnaBug: 'mRNA · GUG !',
      mrnaCured: 'mRNA · GAG ✓',
      protHealthy: '蛋白 · Glu',
      protWait: '蛋白 · …',
      protBug: '蛋白 · Val ⚠',
      protCured: '蛋白 · Glu ✓',
    },
    storyHeroOn: '■ 故事: 開',
    storyHeroOff: '▶ 故事',
    storyDeckOn: '故事: 開',
    storyDeckOff: '故事: 關',
    tabs: ['扭轉', '熔解', '複製', 'mRNA', '折疊', 'CRISPR'],
    tools: {
      xray: '透視',
      pins: '標記',
      sound: '音效',
      soundMute: '關閉音效',
      soundUnmute: '開啟音效',
      reset: '重置',
    },
    gestureHint: '拖曳旋轉 · 雙指縮放',
    crisprSteps: ['1. 找標籤', '2. 剪斷', '3. 貼上'],
    deck: {
      play: '播放',
      pause: '暫停',
      prev: '上一段',
      next: '下一段',
      tryLab: '互動沙盒 ↗',
      torqueLabel: '扭力 σ',
      topoRelax: '拓撲酶釋放',
      pluckWave: '撥動彈性波',
      repairBreak: '修復斷裂',
      tempLabel: '溫度',
      pcrCycle: 'PCR 循環',
      unfoldPulse: '拉扯蛋白',
      hdrRepair: 'HDR 修復正常型',
      hdrInject: '注入目標突變',
      meltedSuffix: '% 已解鏈',
    },
    foldStopCaption: '提早遇見終止密碼子！釋放因子立刻中止轉譯，3D 蛋白鏈被截斷。',
    exploreCard: {
      kicker: '獨立互動沙盒',
      title: '前往獨立 DNA 實驗沙盒',
      desc: '開啟專屬實驗台，親手調整扭力、溫度、光鑷拉扯，還能即時突變 36 個真實鹼基。',
    },
    labSection: {
      kicker: '02 · 即時 DNA 實驗沙盒',
      title: '在 3D 中即時編輯真實基因',
      note: '點任一「一鍵實驗」立刻看效果，或直接點下方 A/T/G/C 鹼基自由改寫。',
      quickExpLabel: '一鍵實驗',
      quickExps: {
        sickle: '⚠ 鐮刀型黏性斑塊',
        tata: '🔥 A=T 眼狀氣泡',
        stop: '✂ 提早截斷蛋白',
        crispr: '🧬 修復錯字 (CRISPR)',
      },
      codonLegend: 'DNA（點擊修改） · mRNA · 胺基酸',
      resetWt: '重設',
      presetsDrawer: '基因範例與生物物理說明',
      stripHint: '點擊任一 A / T / G / C 鍵即可即時改寫 3D 分子。',
      baseKeyTitle: (pos, name) => `第 ${pos} 號鹼基 (${name}) — 點擊突變`,
      inspectorBase: (pos, b, comp, hBonds, codonIdx, aaCode, aaGroup) =>
        `第 ${pos} 對鹼基 · ${b}${hBonds === 3 ? '≡' : '='}${comp} (${hBonds} 條氫鍵) · 密碼子 #${codonIdx} ${aaCode} (${aaGroup})`,
      inspectorTweezer: (label) => `光學鑷子拉扯 · ${label}`,
      inspectorPluck: (pos, b) => `撥動骨架 · 第 ${pos} 對鹼基 (${b})`,
    },
    mutStatus: {
      'WILD-TYPE': '野生型',
      NONSENSE: '無義突變',
      MISSENSE: '錯義突變',
      SILENT: '同義突變',
    },
    mutSummary: {
      wild: () => '與參考野生型基因完全一致（0 處突變）。',
      nonsense: (first) =>
        `第 ${first.codonIndex} 組密碼子提早出現終止訊號（${first.from} → STOP）— 蛋白鏈提早截斷。`,
      missense: (first, count) =>
        `第 ${first.codonIndex} 組密碼子由 ${first.from} 變為 ${first.to}（共修改 ${count} 個鹼基）。`,
      silent: (count) => `修改了 ${count} 個搖擺位鹼基，但轉譯出的胺基酸序列完全相同。`,
    },
    presets: {
      hemoglobin: {
        btn: 'HBB · 血紅素 β',
        gene: '人類 HBB 基因（外顯子 1，第 1–12 組密碼子）',
        note: 'c.20A>T（p.Glu7Val）將帶負電的親水麩胺酸 Glu 換成油性疏水纈胺酸 Val，使單體 ΔG 惡化並在「折疊」中露出鐮刀型紅血球黏性斑塊。',
        mutBtn: '注入鐮刀型突變 (A20T)',
      },
      tata: {
        btn: 'HBB · TATA 啟動子',
        gene: '人類血紅素 HBB 啟動子（高 GC 兩側 · 標準 TATAAA 盒）',
        note: '兩側為真實人類血紅素啟動子的高 GC 區（3 條氫鍵），中央為 12 bp 的標準 TATAAA 弱鍵區（2 條氫鍵）。升溫至 73°C 或在扭轉中反捲，中央會平滑展開眼狀熔解泡。',
        mutBtn: '強化中央 GC (A18G)',
      },
      gfp: {
        btn: 'GFP · 螢光發色團',
        gene: '維多利亞多管發光水母 GFP（N 端 + S65–Y66–G67 發色三聯體）',
        note: '包含自動催化發光的 Ser-Tyr-Gly 核心。將 C18A 突變會把酪胺酸（UAC）變成終止密碼子（UAA），在「折疊」中提早截斷蛋白質。',
        mutBtn: '提早終止突變 (C18A)',
      },
      insulin: {
        btn: 'INS · 胰島素 B 鏈',
        gene: '人類 INS 基因（ATG + 成熟胰島素 B 鏈前 11 個胺基酸）',
        note: '成熟人類胰島素 B 鏈前端。C6T（UUC → UUU）可測試遺傳密碼第三位的同義冗餘——兩者皆編碼苯丙胺酸 Phe，3D 摺疊完全不變。',
        mutBtn: '同義搖擺突變 (C6T)',
      },
    },
    breakCaptions: {
      supercoilBreak:
        '機械剪力超過 ~1.5 nN，已瞬間扯斷兩股共價磷酸骨架！累積的超螺旋張力立刻釋放——點擊「修復斷裂」（或稍候）即可由 DNA 連接酶重新接回。',
      supercoilLigase:
        'DNA 連接酶橋接 3′-OH 與 5′-P 斷端，成功修復糖磷酸共價骨架！',
      meltBreak:
        '機械剪力超過 ~1.5 nN，已扯斷兩股共價骨架！點擊「修復斷裂」（或稍候）由 DNA 連接酶封合雙股斷裂。',
      meltLigase: 'DNA 連接酶封合共價骨架，A=T 與 G≡C 氫鍵隨即重新配對！',
    },
    equations: {
      supercoilPrefix: '拓撲守恆 · ',
      meltPrefix: '氫鍵強度 · ',
      meltOpen: (pct) => `${pct}% 解鏈`,
      repPrefix: '5′→3′ 規則 · ',
      repLead: (bp) => `領先股 ${bp} bp`,
      repPrimer: '引子',
      repLigase: (n) => `連接 ${n} 岡崎片段`,
      transPrefix: '轉錄雜合 · ',
      transMrna: (nt) => `mRNA ${nt} nt (T→U)`,
      foldPrefix: '蛋白折疊 · ',
      foldSticky: '⚠ 疏水黏性斑塊',
      foldClean: '親水 α-螺旋',
      crisprPrefix: '基因手術 · ',
      crisprPamMismatch: '未找到 PAM',
      crisprCut: (bp) => `剪切 bp ${bp}`,
      crisprScan: '掃描 bp --',
      crisprHdr: 'HDR 修復',
    },
    chapters: {
      supercoil: {
        title: '扭力與 3D 纏繞超螺旋',
        captions: [
          '為什麼兩公尺長的 DNA 不會打死結？連結數 ΔLk = ΔTw + Wr 守恆——超過 σ = ±0.035 後，過度扭轉會自動折成 3D 超螺旋環。',
          '反向解旋（σ < 0）會儲存機械張力，讓 A=T 啟動子區就算在 37°C 也更容易彈開。',
          '要讀取或複製基因前，拓撲異構酶 II 會暫時切開一股雙鏈、讓另一股穿過，再把多餘纏繞歸零封口。',
        ],
      },
      melt: {
        title: '熱呼吸與 PCR 變性退火',
        captions: [
          '基因怎麼知道該從哪裡拉開？數數氫鍵就知道：A=T 只有 2 條氫鍵（~63°C），G≡C 卻有 3 條（~87°C）。',
          '在人類 HBB TATA 啟動子中，73°C 會讓中央 12 bp 的 A=T 核心平滑張開成眼狀氣泡，而兩側自然高 GC 區依然緊鎖。',
          '94°C 完全變性後降溫，互補鹼基會瞬間重新配對，氫鍵扣合時迸出青色退火閃光。',
        ],
      },
      replicate: {
        title: '解旋酶與雙聚合酶複製叉',
        captions: [
          '為什麼兩股 DNA 不能一起順順地往上抄？因為兩股方向相反，但 DNA 聚合酶只能沿著 5′ → 3′ 單向延伸。',
          '左側領先股一路連續合成 5′→3′，右側延遲股則必須反向回縫成每段 6 bp 的岡崎片段。',
          '每段岡崎片段碰到前一段青色 RNA 引子後，聚合酶 I 會置換為 DNA，再由連接酶把缺口封平。',
        ],
      },
      transcribe: {
        title: 'RNA 聚合酶與流體 mRNA 傳訊帶',
        captions: [
          'RNA 聚合酶 II 會在局部撐開約 10 bp 的轉錄泡，讀過後立刻自動回扣，完整保留 DNA 總藍圖。',
          '透視切口內可見 8 bp 的 DNA–RNA 雜合區，以天藍色尿嘧啶（U）配對模板腺嘌呤（A），再由出口送出。',
          '飄出的 mRNA 傳訊帶上，每 3 個字母構成一組密碼子，準備送往核糖體工廠。',
        ],
      },
      translate: {
        title: '核糖體與 α-螺旋 3D 折疊',
        captions: [
          '在 40S 解碼槽裡，L 形 tRNA 依序通過 A → P → E 位點核對反密碼子，把 3 字母密碼子轉譯成胺基酸。',
          '主鏈 i → i+4 氫鍵將新生肽鏈捲成右手 α-螺旋——用游標或手指充當光學鑷子拉扯側鏈，測試摺疊穩定度。',
          '鐮刀型突變（A20T）把親水 Glu7 換成油性 Val7，水分子會把外露的 Val7 推成黏性斑塊（單體 ΔG 惡化）。',
        ],
      },
      crispr: {
        title: 'CRISPR-Cas9 R-環與 HDR 基因手術',
        captions: [
          'SpCas9 怎麼在數十億鹼基中鎖定唯一目標？它會先掃描 5′-NGG-3′ PAM 標籤，確認後才耗能拉開 DNA。',
          '14 nt 的 sgRNA 導引帶從種子區一路配對形成 R-環後，HNH 與 RuvC 雙 Mg²⁺ 刀口便在 PAM 上游 3 bp 處雙股剪斷。',
          '提供翠綠色 HDR 同源修復模板即可重寫斷點——點擊「HDR 修復正常型」立刻治癒即時基因！',
        ],
      },
    },
    storyScenes: [
      {
        act: '第一幕',
        shortLabel: '密碼',
        title: '1. 認識 DNA：四字母生命密碼',
        tokens: [
          { cls: 'eq-amber', text: 'A–T' },
          { cls: 'eq-sep', text: '·' },
          { cls: 'eq-teal', text: 'G–C' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-cyan', text: '3 字母 = 1 塊積木' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '生命密碼',
            text: 'DNA 是由 4 種字母（A–T、G–C）組成的螺旋梯，每 3 個字母就能拼出 1 塊蛋白質積木。',
          },
          {
            at: 0.36,
            level: 3,
            tag: '關鍵片段',
            text: '眼前第 20 號位置的 G-A-G 負責拼出健康 Glu，讓你的紅血球保持平滑柔軟。',
          },
          {
            at: 0.68,
            level: 2,
            tag: '接下來 →',
            text: '每個細胞都塞進了兩公尺長的螺旋梯——它怎麼收納才不會打成死結？',
          },
        ],
      },
      {
        act: '第一幕',
        shortLabel: '盤繞',
        title: '2. 兩公尺 DNA 如何收進細胞',
        tokens: [
          { cls: 'eq-cyan', text: '扭轉' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '3D 盤繞' },
          { cls: 'eq-sep', text: '·' },
          { cls: 'eq-teal', text: '解結' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '緊密收納',
            text: '細胞靠強力扭轉把兩公尺長 DNA 摺成緊密 3D 盤繞，才能收進微小細胞核。',
          },
          {
            at: 0.22,
            level: 3,
            tag: '深入原理',
            text: '就像扭緊橡皮筋，多餘扭力會轉成省空間的超螺旋盤繞，收納同時保護基因。',
          },
          {
            at: 0.44,
            level: 1,
            tag: '解結鬆綁',
            text: '盤繞打結的 DNA 無法讀取——看解結酵素夾住環圈、短暫開門釋放張力，再平滑接回。',
          },
          {
            at: 0.80,
            level: 2,
            tag: '接下來 →',
            text: '雙鏈鬆綁攤平後，細胞怎麼知道該從哪個精準位置拉開拉鍊、開始讀取基因？',
          },
        ],
      },
      {
        act: '第一幕',
        shortLabel: '拉鍊',
        title: '3. 為什麼總是從對的地方拉開',
        tokens: [
          { cls: 'eq-amber', text: 'A=T · 2 鍵' },
          { cls: 'eq-sep', text: 'vs' },
          { cls: 'eq-teal', text: 'G≡C · 3 鍵' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '弱點拉鍊',
            text: 'A=T 只有 2 條氫鍵、G≡C 有 3 條——微溫時較弱的 A=T 中段會率先彈開。',
          },
          {
            at: 0.28,
            level: 3,
            tag: '深入原理',
            text: '細胞在基因起點前刻意放上滿滿 A=T 的「TATA 標記」，宛如酵素專屬的易撕線。',
          },
          {
            at: 0.58,
            level: 1,
            tag: '冷卻回扣',
            text: '降溫後，互補字母會閃出青光，讓氫鍵瞬間精準重新扣合。',
          },
          {
            at: 0.84,
            level: 2,
            tag: '接下來 →',
            text: '能隨時拉開後，細胞就能在分裂前複製整份藍圖——直到一次極罕見的失手發生。',
          },
        ],
      },
      {
        act: '第二幕',
        shortLabel: '出錯',
        title: '4. 複製 DNA：十億分之一的錯字',
        tokens: [
          { cls: 'eq-verm', text: '複製 30 億字母' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-amber', text: '失手 #20 (A→T)' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '單向複製',
            text: '分裂前，細胞同步複製兩股：左側軌道一路順暢直抄，右側反向分段回縫。',
          },
          {
            at: 0.24,
            level: 3,
            tag: '深入原理',
            text: '兩股軌道方向相反，複製酵素卻只能單向前進，右側只好一小段一小段縫合。',
          },
          {
            at: 0.44,
            level: 1,
            tag: '留意第 20 位',
            text: '盯緊正在經過的第 20 號字母（金光閃爍處）——一個微小複製失誤即將發生⋯⋯',
          },
          {
            at: 0.72,
            level: 1,
            tag: '錯字誕生',
            text: '失誤發生！血紅素第 20 號字母從 A 錯成 T（熾橘爆閃處）——單一錯字正式鎖進複本！',
          },
          {
            at: 0.87,
            level: 2,
            tag: '接下來 →',
            text: '這個單一錯字從此被存進 DNA。看看細胞讀取這段基因製造蛋白時會發生什麼事。',
          },
        ],
      },
      {
        act: '第二幕',
        shortLabel: '傳訊',
        title: '5. 錯字被原封不動抄進傳訊帶',
        tokens: [
          { cls: 'eq-amber', text: 'DNA #20 (T)' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-cyan', text: 'mRNA (GAG→GUG)' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '藍圖金庫',
            text: 'DNA 總藍圖絕不離開細胞核——讀取酵素會先把基因抄成天藍色 mRNA 傳訊帶。',
          },
          {
            at: 0.25,
            level: 3,
            tag: '深入原理',
            text: 'RNA 聚合酶每次只局部撐開 10 個字母，讀過立刻拉回保護總藍圖。',
          },
          {
            at: 0.51,
            level: 1,
            tag: '抄入錯字',
            text: '酵素把第 20 號錯字原封不動抄上 mRNA——把正常詞 GAG 變成了突變詞 GUG。',
          },
          {
            at: 0.80,
            level: 2,
            tag: '接下來 →',
            text: '這條帶著錯字的傳訊帶接著飄往蛋白工廠，把每 3 個字母變成真實 3D 結構。',
          },
        ],
      },
      {
        act: '第二幕',
        shortLabel: '變形',
        title: '6. 一個錯詞讓蛋白質變形',
        tokens: [
          { cls: 'eq-cyan', text: '親水 Glu' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '⚠ 油性黏性 Val' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '蛋白工廠',
            text: '在核糖體裡，搬運臂每讀 3 個 mRNA 字母，就接上積木摺出 3D 螺旋蛋白。',
          },
          {
            at: 0.25,
            level: 3,
            tag: '深入原理',
            text: '細胞裡充滿水——親水積木喜歡朝外貼近水，油性積木卻會閃水、彼此黏成一團。',
          },
          {
            at: 0.48,
            level: 1,
            tag: '黏性斑塊',
            text: '突變詞 GUG 把親水 Glu 換成油性 Val，外露成黏性斑塊，讓鐮刀型血紅素結塊。',
          },
          {
            at: 0.80,
            level: 2,
            tag: '接下來 →',
            text: '與其追著數百萬顆壞掉的蛋白修補，不如直接回到 DNA 源頭一次改回那個字母？',
          },
        ],
      },
      {
        act: '第三幕',
        shortLabel: 'CRISPR',
        title: '7. CRISPR 回到源頭改寫錯字',
        tokens: [
          { cls: 'eq-amber', text: '1. 找標籤' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-verm', text: '2. 剪斷' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: '3. 貼上' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '1 · 找標籤',
            text: '直達 DNA 源頭：CRISPR 先鎖定地址標籤 TGG，再用洋紅導引帶精準對準第 20 號錯字。',
          },
          {
            at: 0.24,
            level: 3,
            tag: '深入原理',
            text: '先比對 3 字母 TGG 短標籤，讓 CRISPR 能在數十億字母中高速掃描、不干擾健康基因。',
          },
          {
            at: 0.44,
            level: 1,
            tag: '2 · 剪斷',
            text: '雙重分子剪刀在錯字旁俐落剪斷兩股 DNA 骨架。',
          },
          {
            at: 0.72,
            level: 1,
            tag: '3 · 貼上',
            text: '翠綠修復模板滑入缺口——把總藍圖 DNA 第 20 號字母從 T 改回健康的 A！',
          },
          {
            at: 0.89,
            level: 2,
            tag: '接下來 →',
            text: '現在總藍圖 DNA 已修好，看看這個單一字母的修正如何一路連鎖治癒蛋白質。',
          },
        ],
      },
      {
        act: '第三幕',
        shortLabel: '治癒',
        title: '8. 連鎖治癒：蛋白質重獲健康',
        tokens: [
          { cls: 'eq-teal', text: 'DNA A ✓' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: 'mRNA GAG ✓' },
          { cls: 'eq-sep', text: '→' },
          { cls: 'eq-teal', text: 'Glu ✓' },
        ],
        beats: [
          {
            at: 0.0,
            level: 1,
            tag: '連鎖治癒',
            text: '修好的 DNA 重新拼出健康 mRNA（GAG），核糖體接回親水 Glu，黏性斑塊徹底消失！',
          },
          {
            at: 0.42,
            level: 3,
            tag: '深入原理',
            text: '只要修正 DNA 裡的 1 個字母，未來每條 mRNA 與每顆蛋白質都會跟著復原健康。',
          },
          {
            at: 0.72,
            level: 2,
            tag: '換你動手',
            text: '想親手試試看嗎？點下方開啟獨立沙盒，自由扭轉、加熱、撥動或改寫 36 個鹼基。',
          },
        ],
      },
    ],
    storyPins: {
      coilLoop: '3D 緊密盤繞',
      coilHelix: '雙股螺旋',
      coilReady: '已鬆綁待讀取',
      codon7: '第 7 組密碼 · G-A-G',
      topo: '解結酵素鬆綁中',
      groove: '雙股螺旋槽',
      atBubble: '弱鍵 A=T (2鍵)',
      gcClamp: '強鎖 G≡C (3鍵)',
      mechDsb: '骨架斷裂！',
      helicase: '解旋拉鍊馬達',
      leading: '左股順向直抄',
      okazaki: '右股分段縫合',
      slipWarn: '⏳ 鎖定 #20 (A)…',
      slipTypo: '⚠ 錯字誕生！#20 A→T',
      hybridApproaching: '⏳ 即將複製錯字 #20',
      hybridTypo: '⚠ 正複製錯字 #20！',
      hybridCopy: 'DNA → mRNA 轉錄',
      mrnaTypo: '⚠ 突變 U (#20 · GUG)',
      mrna: 'mRNA 傳訊帶',
      mrnaMutIncoming: '⏳ 突變詞 GUG 進入',
      sticky: '⚠ 黏性 Val7 斑塊',
      helix: '健康 α-螺旋',
      decode: '核糖體工廠',
      pam: '定位標籤 (TGG)',
      rloop: 'RNA 導引比對',
      dsb: '分子剪刀剪切',
      hdr: '健康修復模板',
    },
    labPins: {
      coilLeft: '左手超螺旋',
      coilRight: '右手超螺旋',
      coilB: '右手 B-DNA',
      topo: '拓撲異構酶 II 閘門',
      groove: '大溝 / 小溝',
      atBubble: 'A=T 熔解泡 (2 氫鍵)',
      gcClamp: 'G≡C 熱穩夾 (3 氫鍵)',
      mechDsb: (bp) => `⚠ 機械剪斷 (bp ${bp})`,
      helicase: '六聚體解旋酶',
      leading: '領先股 5′→3′',
      okazaki: '延遲股岡崎片段',
      hybrid: 'DNA–RNA 雜合區 (U=A)',
      mrna: '5′ 自由擺動 mRNA',
      sticky: (code) => `⚠ ${code} 疏水黏性斑塊`,
      helix: '右手 α-螺旋',
      decode: '40S 解碼槽 (A→P→E)',
      pam: (seq) => `PAM 5′-${seq}-3′`,
      pamMissing: '未找到 PAM',
      rloop: '14-nt sgRNA R-環',
      dsb: 'HNH + RuvC 雙股剪斷',
      hdr: 'HDR 同源修復模板',
    },
    baseNames: {
      A: '腺嘌呤',
      T: '胸腺嘧啶',
      G: '鳥嘌呤',
      C: '胞嘧啶',
      U: '尿嘧啶',
    },
    aaGroups: {
      start: '起始',
      stop: '終止',
      nonpolar: '疏水性',
      polar: '極性親水',
      positive: '鹼性 (+)',
      negative: '酸性 (−)',
    },
    drawer: {
      kicker: '底層物理與引擎原理',
      summaryTitle: '物理模型與 3D 引擎如何運作',
      mechKicker: '即時運作的生物物理定律',
      mechTitle: '用真實物理取代預錄動畫',
      mechNote: '每一幀畫面皆即時求解四大分子生物物理機制。',
      engKicker: '即時 GPU 與物理運算架構',
      engTitle: '專為一般手機打造的流暢體驗',
      engNote: '零第三方函式庫、每幀零記憶體配置，並具像素精準的 WebGL2 深度緩衝。',
      cards: [
        {
          kicker: 'CĂLUGĂREANU 超螺旋拓撲',
          title: '連結數守恆定律 (ΔLk = ΔTw + Wr)',
          body: '過度順捲右手 B-DNA（σ > 0）會屈曲成左手纏繞超螺旋（Wr > 0）；反向解旋（σ < 0）則形成右手超螺旋（Wr < 0）並降低解鏈能障。連續強力撥動超過 ~1.5 nN 會扯斷雙股共價骨架，直到 DNA 連接酶封合。',
          tags: ['σ ∈ [−0.14, +0.16]', '拓撲異構酶 II 與連接酶'],
        },
        {
          kicker: 'POLAND-SCHERAGA 熱力學熔解',
          title: 'A=T 起始氣泡 vs. G≡C 熱穩夾',
          body: '每個鹼基對皆以鄰近協同熔解振盪器求解，依氫鍵數（A=T 為 2 條、G≡C 為 3 條）與彎曲應變加權。降溫低於 60°C 時，氫鍵瞬間回扣並觸發青色退火閃光。',
          tags: ['A=T (2 氫鍵 · ~63°C)', 'G≡C (3 氫鍵 · ~87°C)'],
        },
        {
          kicker: 'α-螺旋 3D 折疊與光學鑷子',
          title: '連續蛋白彩帶與鐮刀型黏性斑塊',
          body: '彎曲的 L 形 tRNA 依序平順滑過 A → P → E 位點，同時平滑的 Catmull-Rom 肽鏈彩帶捲曲為右手 α-螺旋並伸出 Cα–Cβ 側鏈。注入 HBB p.Glu7Val 即可觀察局部疏水黏性斑塊與單體 ΔG 變化。',
          tags: ['i..i+3 / i..i+4 氫鍵', '光學鑷子拉扯'],
        },
        {
          kicker: 'CRISPR-CAS9 R-環與 HDR 基因手術',
          title: 'PAM 鎖定、雙重剪切與即時修復',
          body: 'SpCas9 在即時 36 bp 基因中搜尋經典 5′-NGG-3′ PAM，從種子區展開 14-nt sgRNA R-環，啟動 HNH 與 RuvC 雙 Mg²⁺ 離子在 PAM 上游 3 bp 處雙股剪斷，再以 HDR 同源模板橋接修復。',
          tags: ['5′-NGG-3′ PAM 鎖定', '一鍵 HDR 修復'],
        },
        {
          kicker: '光線步進平滑 SDF',
          title: 'gl_FragDepth 透視切面玻璃',
          body: '有機酵素外殼在緊密背面包圍盒內以多項式平滑聯集（smin）與視角切面（smax）球體追蹤渲染，搭配精確裁剪空間 gl_FragDepth，讓內部 DNA/RNA 原子自然遮擋背面殼壁。',
        },
        {
          kicker: '零記憶體配置求解器',
          title: '子步長 Float32Array 物理引擎',
          body: '橫向彈性撥動波、耦合 Poland-Scheraga 熔解、Bishop 平行移動標架、鹼基索引 Verlet mRNA 與 α-螺旋分子動力學全數寫入預先配置的型別陣列，徹底消除 GC 停頓。',
        },
        {
          kicker: '冷凍電鏡次表面著色',
          title: '5 次繪製呼叫完成深海光學',
          body: 'Pass 0 繪製隨溫度變暖的水相焦散背景；Passes 1–3 批次繪製全部圓柱、球體與光暈（含包覆次表面散射與雙重濕潤高光），最後由 Pass 4 光線步進繪製酵素玻璃。',
        },
      ],
    },
    footerHints: '拖曳旋轉視角 · 雙指縮放 · 空白鍵播放/暫停',
  },
};

export function getLangDict(lang) {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
