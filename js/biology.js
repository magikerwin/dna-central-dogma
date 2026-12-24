/**
 * biology.js — 36-bp genetic code, base thermodynamics, amino-acid
 * hydrophobicity & charge, complementary pairing, curated biological presets,
 * mutation classification, and biophysical instrument chapter metadata.
 */

export const BASES = ['A', 'T', 'G', 'C'];

export const BASE_META = {
  A: {
    name: 'Adenine',
    type: 'Purine',
    dnaPair: 'T',
    rnaPair: 'U',
    hBonds: 2,
    tmBase: 63,
    hex: '#eab308',
    rgb: [0.918, 0.702, 0.031],
    lengthScale: 1.14,
  },
  T: {
    name: 'Thymine',
    type: 'Pyrimidine',
    dnaPair: 'A',
    rnaPair: 'A',
    hBonds: 2,
    tmBase: 63,
    hex: '#f14d24',
    rgb: [0.945, 0.302, 0.141],
    lengthScale: 0.86,
  },
  G: {
    name: 'Guanine',
    type: 'Purine',
    dnaPair: 'C',
    rnaPair: 'C',
    hBonds: 3,
    tmBase: 87,
    hex: '#14b8a6',
    rgb: [0.078, 0.722, 0.651],
    lengthScale: 1.14,
  },
  C: {
    name: 'Cytosine',
    type: 'Pyrimidine',
    dnaPair: 'G',
    rnaPair: 'G',
    hBonds: 3,
    tmBase: 87,
    hex: '#3b82f6',
    rgb: [0.231, 0.510, 0.965],
    lengthScale: 0.86,
  },
  U: {
    name: 'Uracil',
    type: 'Pyrimidine (RNA)',
    dnaPair: 'A',
    rnaPair: 'A',
    hBonds: 2,
    tmBase: 63,
    hex: '#38bdf8',
    rgb: [0.220, 0.741, 0.973],
    lengthScale: 0.86,
  },
};

const AA_GROUPS = {
  start:    { label: 'Start',       hex: '#f14d24', rgb: [0.95, 0.30, 0.14] },
  stop:     { label: 'Stop',        hex: '#ef4444', rgb: [0.94, 0.27, 0.27] },
  nonpolar: { label: 'Hydrophobic', hex: '#eab308', rgb: [0.92, 0.70, 0.03] },
  polar:    { label: 'Polar',       hex: '#14b8a6', rgb: [0.08, 0.72, 0.65] },
  positive: { label: 'Basic (+)',   hex: '#3b82f6', rgb: [0.23, 0.51, 0.96] },
  negative: { label: 'Acidic (−)',  hex: '#f97316', rgb: [0.98, 0.45, 0.09] },
};

// Kyte-Doolittle hydrophobicity scaled [-1..+1] and net physiological charge
const AA_DEF = {
  Met:  { full: 'Methionine',    letter: 'M', group: 'start',    charge:  0, hydrophobicity:  0.42 },
  Phe:  { full: 'Phenylalanine', letter: 'F', group: 'nonpolar', charge:  0, hydrophobicity:  0.62 },
  Leu:  { full: 'Leucine',       letter: 'L', group: 'nonpolar', charge:  0, hydrophobicity:  0.84 },
  Ile:  { full: 'Isoleucine',    letter: 'I', group: 'nonpolar', charge:  0, hydrophobicity:  1.00 },
  Val:  { full: 'Valine',        letter: 'V', group: 'nonpolar', charge:  0, hydrophobicity:  0.93 },
  Pro:  { full: 'Proline',       letter: 'P', group: 'nonpolar', charge:  0, hydrophobicity: -0.35 },
  Ala:  { full: 'Alanine',       letter: 'A', group: 'nonpolar', charge:  0, hydrophobicity:  0.40 },
  Trp:  { full: 'Tryptophan',    letter: 'W', group: 'nonpolar', charge:  0, hydrophobicity: -0.20 },
  Gly:  { full: 'Glycine',       letter: 'G', group: 'nonpolar', charge:  0, hydrophobicity: -0.09 },
  Ser:  { full: 'Serine',        letter: 'S', group: 'polar',    charge:  0, hydrophobicity: -0.18 },
  Thr:  { full: 'Threonine',     letter: 'T', group: 'polar',    charge:  0, hydrophobicity: -0.16 },
  Tyr:  { full: 'Tyrosine',      letter: 'Y', group: 'polar',    charge:  0, hydrophobicity: -0.29 },
  Gln:  { full: 'Glutamine',     letter: 'Q', group: 'polar',    charge:  0, hydrophobicity: -0.78 },
  Asn:  { full: 'Asparagine',    letter: 'N', group: 'polar',    charge:  0, hydrophobicity: -0.78 },
  Cys:  { full: 'Cysteine',      letter: 'C', group: 'polar',    charge:  0, hydrophobicity:  0.55 },
  His:  { full: 'Histidine',     letter: 'H', group: 'positive', charge:  1, hydrophobicity: -0.71 },
  Lys:  { full: 'Lysine',        letter: 'K', group: 'positive', charge:  1, hydrophobicity: -0.87 },
  Arg:  { full: 'Arginine',      letter: 'R', group: 'positive', charge:  1, hydrophobicity: -1.00 },
  Asp:  { full: 'Aspartate',     letter: 'D', group: 'negative', charge: -1, hydrophobicity: -0.78 },
  Glu:  { full: 'Glutamate',     letter: 'E', group: 'negative', charge: -1, hydrophobicity: -0.78 },
  STOP: { full: 'Stop Signal',   letter: '*', group: 'stop',     charge:  0, hydrophobicity:  0.00 },
};

export const CODON_TABLE = {
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile', AUG: 'Met',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  UAU: 'Tyr', UAC: 'Tyr', UAA: 'STOP', UAG: 'STOP',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  UGU: 'Cys', UGC: 'Cys', UGA: 'STOP', UGG: 'Trp',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

/**
 * Curated 36-bp (12-codon) biological coding sequences (5' -> 3').
 */
export const SEQUENCE_PRESETS = {
  hemoglobin: {
    id: 'hemoglobin',
    label: 'HBB · β-Globin',
    gene: 'Human HBB (NCBI Exon 1, Codons 1–12)',
    note: 'c.20A>T (p.Glu7Val / mature β-globin Glu6Val) swaps charged hydrophilic Glu (−) for hydrophobic Val, raising monomeric ΔG and exposing the sickle-cell polymerization patch in Fold.',
    coding: 'ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTT',
    mutationPreset: {
      label: 'Inject Sickle-Cell (A20T)',
      index: 19,
      base: 'T',
    },
  },
  tata: {
    id: 'tata',
    label: 'HBB · TATA Promoter',
    gene: 'Human HBB Promoter (GC-Rich Flanks · Canonical TATAAA Box)',
    note: 'Natural GC-rich HBB promoter flanks (3 H-bonds, ~82% GC) frame a centered 12-bp AT-rich TATAAA core (2 H-bonds). Heat to ~73°C or underwind in Twist/Melt to open a smooth, eye-shaped biological melting bubble.',
    coding: 'GCCAGGGCTGGCTATAAAATAATTGCAGGGCAGCCC',
    mutationPreset: {
      label: 'GC-Lock Core (A18G)',
      index: 17,
      base: 'G',
    },
  },
  gfp: {
    id: 'gfp',
    label: 'GFP · Chromophore',
    gene: 'Aequorea victoria GFP (N-Term + S65–Y66–G67 Chromophore Motif)',
    note: 'Pairs the N-terminal start with the autocatalytic Ser-Tyr-Gly chromophore triad. Mutating C18A converts Tyr (UAC) into an Ochre STOP (UAA), truncating translation in Fold.',
    coding: 'ATGAGCAAGGGCTCTTACGGCGTGCAGTGCTTCAGC',
    mutationPreset: {
      label: 'Early STOP (C18A)',
      index: 17,
      base: 'A',
    },
  },
  insulin: {
    id: 'insulin',
    label: 'INS · Insulin B',
    gene: 'Human INS (ATG + Mature B-Chain Residues 1–11)',
    note: 'N-terminus of the mature human insulin B-chain. C6T (UUC → UUU) tests third-base wobble redundancy—both encode Phe with an identical 3D fold.',
    coding: 'ATGTTCGTGAACCAGCACCTGTGCGGCTCACACCTG',
    mutationPreset: {
      label: 'Silent Wobble (C6T)',
      index: 5,
      base: 'T',
    },
  },
};

export function dnaComplement(base) {
  return BASE_META[base]?.dnaPair || 'A';
}

export function codingToTemplate(codingSeq) {
  let out = '';
  for (let i = 0; i < codingSeq.length; i++) {
    out += dnaComplement(codingSeq[i]);
  }
  return out;
}

export function codingToMrna(codingSeq) {
  return codingSeq.replace(/T/g, 'U');
}

export function mRnaToAnticodon(codon) {
  let anti = '';
  for (let i = 0; i < codon.length; i++) {
    anti += BASE_META[codon[i]]?.rnaPair || 'A';
  }
  return anti;
}

export function lookupAminoAcid(codon) {
  const code = CODON_TABLE[codon] || 'Gly';
  const def = AA_DEF[code];
  const grp = AA_GROUPS[def.group];
  return {
    codon,
    anticodon: mRnaToAnticodon(codon),
    code,
    full: def.full,
    letter: def.letter,
    group: def.group,
    groupLabel: grp.label,
    charge: def.charge,
    hydrophobicity: def.hydrophobicity,
    hex: grp.hex,
    rgb: grp.rgb,
  };
}

export function translateCodingSequence(codingSeq) {
  const mRNA = codingToMrna(codingSeq);
  const template = codingToTemplate(codingSeq);
  const codons = [];
  let stopped = false;

  for (let i = 0; i + 2 < mRNA.length; i += 3) {
    const triplet = mRNA.slice(i, i + 3);
    const aa = lookupAminoAcid(triplet);
    const index = i / 3;
    codons.push({
      ...aa,
      index,
      startBase: i,
      translated: !stopped,
    });
    if (aa.code === 'STOP') {
      stopped = true;
    }
  }

  return { coding: codingSeq, template, mRNA, codons };
}

export function computeGcPercent(codingSeq) {
  let gc = 0;
  for (let i = 0; i < codingSeq.length; i++) {
    if (codingSeq[i] === 'G' || codingSeq[i] === 'C') gc++;
  }
  return Math.round((gc / Math.max(1, codingSeq.length)) * 100);
}

export function analyzeMutations(wildCoding, currentCoding) {
  const wild = translateCodingSequence(wildCoding);
  const curr = translateCodingSequence(currentCoding);

  const baseDiffs = [];
  for (let i = 0; i < wildCoding.length; i++) {
    if (wildCoding[i] !== currentCoding[i]) {
      baseDiffs.push({ pos: i + 1, from: wildCoding[i], to: currentCoding[i] });
    }
  }

  if (baseDiffs.length === 0) {
    return {
      status: 'WILD-TYPE',
      badgeTone: 'teal',
      summary: 'Matches reference wild-type gene (0 substitutions).',
      baseDiffs,
      aaDiffs: [],
    };
  }

  const aaDiffs = [];
  let hasNonsense = false;
  let hasMissense = false;
  for (let i = 0; i < wild.codons.length; i++) {
    const w = wild.codons[i];
    const c = curr.codons[i];
    if (w.code !== c.code) {
      aaDiffs.push({ codonIndex: i + 1, from: w.code, to: c.code });
      if (c.code === 'STOP') hasNonsense = true;
      else hasMissense = true;
    }
  }

  if (hasNonsense) {
    const first = aaDiffs.find((d) => d.to === 'STOP');
    return {
      status: 'NONSENSE',
      badgeTone: 'orange',
      summary: `Early STOP at codon #${first.codonIndex} (${first.from} → STOP) — polypeptide truncated.`,
      baseDiffs,
      aaDiffs,
    };
  }

  if (hasMissense) {
    const first = aaDiffs[0];
    return {
      status: 'MISSENSE',
      badgeTone: 'amber',
      summary: `Codon #${first.codonIndex} changed ${first.from} → ${first.to} (${baseDiffs.length} base edit${baseDiffs.length > 1 ? 's' : ''}).`,
      baseDiffs,
      aaDiffs,
    };
  }

  return {
    status: 'SILENT',
    badgeTone: 'cobalt',
    summary: `${baseDiffs.length} wobble-base edit${baseDiffs.length > 1 ? 's' : ''}, identical amino-acid chain.`,
    baseDiffs,
    aaDiffs,
  };
}

/**
 * Finds a canonical SpCas9 5'-NGG-3' PAM target inside the 36-bp duplex.
 * Prefers the coding strand PAM right downstream of classic disease/feature loci
 * (e.g., HBB index 19 'AGG' / Sickle-Cell 'TGG' -> cut at bp 16, Codon 6–7 junction!).
 * Falls back to a template-strand 5'-NGG-3' ('CCN' on coding strand).
 */
export function findCrisprTarget(codingSeq) {
  const N = codingSeq.length;
  const preferredCoding = [22, 17, 23, 21, 20, 19, 18];
  const codingPams = [];
  for (let i = 14; i <= N - 3; i++) {
    if (codingSeq[i + 1] === 'G' && codingSeq[i + 2] === 'G') {
      codingPams.push(i);
    }
  }
  let chosen = -1;
  if (codingPams.length > 0) {
    chosen = preferredCoding.find((p) => codingPams.includes(p));
    if (chosen === undefined) chosen = codingPams[0];
  }
  if (chosen >= 0) {
    const pamStart = chosen;
    const pamSeq = codingSeq.slice(pamStart, pamStart + 3);
    const protospacerEnd = pamStart - 1;
    const protospacerStart = Math.max(3, pamStart - 14);
    const cutBp = pamStart - 3;
    const guideRna = codingToMrna(codingSeq.slice(protospacerStart, protospacerEnd + 1));
    return {
      pamFound: true,
      strand: 'coding',
      pamStart,
      pamSeq,
      protospacerStart,
      protospacerEnd,
      cutBp,
      guideRna,
    };
  }

  // Fallback: template strand 5'-NGG-3' appears as 5'-CCN-3' on the coding strand
  const preferredTemplate = [9, 10, 8, 11, 7, 12];
  const tplPams = [];
  for (let i = 0; i <= N - 17; i++) {
    if (codingSeq[i] === 'C' && codingSeq[i + 1] === 'C') {
      tplPams.push(i);
    }
  }
  if (tplPams.length > 0) {
    let tplChosen = preferredTemplate.find((p) => tplPams.includes(p));
    if (tplChosen === undefined) tplChosen = tplPams[0];
    const pamStart = tplChosen;
    const tplSeq = codingToTemplate(codingSeq);
    // Template strand 5'->3' PAM reads backwards from pamStart+2..pamStart
    const pamSeq = tplSeq[pamStart + 2] + tplSeq[pamStart + 1] + tplSeq[pamStart];
    const protospacerStart = pamStart + 3;
    const protospacerEnd = Math.min(N - 3, pamStart + 16);
    const cutBp = Math.min(N - 4, pamStart + 6);
    let guideRna = '';
    for (let i = protospacerEnd; i >= protospacerStart; i--) {
      guideRna += tplSeq[i] === 'T' ? 'U' : tplSeq[i];
    }
    return {
      pamFound: true,
      strand: 'template',
      pamStart,
      pamSeq,
      protospacerStart,
      protospacerEnd,
      cutBp,
      guideRna,
    };
  }

  // No canonical NGG PAM remaining (e.g. user mutated all GG/CC sites)
  return {
    pamFound: false,
    strand: 'coding',
    pamStart: 22,
    pamSeq: codingSeq.slice(22, 25),
    protospacerStart: 2,
    protospacerEnd: 21,
    cutBp: 19,
    guideRna: codingToMrna(codingSeq.slice(2, 22)),
  };
}

/**
 * Six interactive biophysical instrument modes.
 */
export const CHAPTERS = [
  {
    id: 'supercoil',
    num: '01',
    short: 'Twist',
    title: 'Torsion & 3D Plectonemic Supercoiling',
    kicker: 'TOPOLOGY · ΔLk = ΔTw + Wr',
    durationSec: 16,
    camera: { yaw: 0.34, pitch: 0.14, dist: 21.8, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'Why does 2 m of DNA supercoil instead of tangling? Linking number ΔLk = ΔTw + Wr is conserved—past σ = ±0.035, twist saturates and buckles into 3D writhe.' },
      { at: 0.38, text: 'Under-winding (σ < 0) stores mechanical tension that lowers the energy barrier for A=T promoters to pop open even at 37°C.' },
      { at: 0.72, text: 'To read or copy a gene, Topoisomerase II must cut one duplex, pass the other through, and reseal excess writhe back to zero.' },
    ],
  },
  {
    id: 'melt',
    num: '02',
    short: 'Melt',
    title: 'Thermal Breathing & PCR Denaturation',
    kicker: 'THERMODYNAMICS · A=T VS G≡C STABILITY',
    durationSec: 14,
    camera: { yaw: 0.28, pitch: 0.12, dist: 22.0, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'Why do genes open at exact start sites? Count hydrogen bonds: A=T pairs hold by 2 H-bonds (~63°C), while G≡C pairs lock with 3 (~87°C).' },
      { at: 0.38, text: 'In TATA · GC-Clamp, 73°C pops open a centered 14-bp A=T eye bubble while flanking 3-bond G≡C locks stay sealed.' },
      { at: 0.72, text: 'Cooling after 94°C denaturation snaps complementary bases back together—firing cyan re-annealing flashes as H-bonds reform.' },
    ],
  },
  {
    id: 'replicate',
    num: '03',
    short: 'Copy',
    title: 'Helicase & Polymerase Replication Fork',
    kicker: 'SYNTHESIS · CRYO-EM X-RAY REPLISOME',
    durationSec: 14,
    camera: { yaw: 0.26, pitch: 0.15, dist: 22.6, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'Why can’t both DNA branches copy smoothly upward? Parental strands are antiparallel, yet DNA Polymerase can ONLY add bases 5′ → 3′.' },
      { at: 0.36, text: 'The left Leading branch extends continuously 5′→3′, while the right Lagging branch must stitch backwards in 6-bp Okazaki loops.' },
      { at: 0.72, text: 'As each Okazaki fragment reaches the previous cyan RNA primer, DNA Pol I swaps RNA for DNA and DNA Ligase seals the backbone nick.' },
    ],
  },
  {
    id: 'transcribe',
    num: '04',
    short: 'mRNA',
    title: 'RNA Polymerase & Fluid mRNA Ribbon',
    kicker: 'TRANSCRIPTION · CATALYTIC HYBRID CLEFT',
    durationSec: 14,
    camera: { yaw: -0.24, pitch: 0.12, dist: 22.4, targetY: -0.15 },
    captions: [
      { at: 0.0, text: 'RNA Polymerase II pries open a local 10-bp bubble that re-anneals automatically behind it—leaving the master DNA blueprint intact.' },
      { at: 0.36, text: 'Inside the X-Ray cleft, an 8-bp DNA–RNA hybrid pairs Sky Cyan Uracil (U) to template Adenine (A) before peeling out the exit channel.' },
      { at: 0.72, text: 'Every 3 letters along the emerging Verlet mRNA ribbon form one codon word heading out to the Ribosome.' },
    ],
  },
  {
    id: 'translate',
    num: '05',
    short: 'Fold',
    title: 'Ribosome & α-Helical 3D Folding',
    kicker: 'FOLDING · α-HELIX & OPTICAL TWEEZERS',
    durationSec: 16,
    camera: { yaw: 0.16, pitch: 0.13, dist: 20.6, targetY: 1.35 },
    captions: [
      { at: 0.0, text: 'Inside the 40S decoding cleft, L-shaped tRNAs test anticodon H-bonds (A → P → E) to translate 3-base codons into amino acids.' },
      { at: 0.38, text: 'Backbone i → i+4 hydrogen bonds coil the emerging polypeptide into a right-handed α-helix—drag any sidechain with Optical Tweezers to test stability.' },
      { at: 0.70, text: 'In Sickle-Cell (A20T), water-loving Glu7 (−) flips to oily Val7—water pushes exposed Val7 outward into a sticky surface patch (ΔG worsens).' },
    ],
  },
  {
    id: 'crispr',
    num: '06',
    short: 'CRISPR',
    title: 'CRISPR-Cas9 R-Loop & HDR Surgery',
    kicker: 'GENE EDITING · PAM LOCK & R-LOOP CLEAVAGE',
    durationSec: 16,
    camera: { yaw: -0.18, pitch: 0.12, dist: 21.6, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'How does SpCas9 find 1 target among billions of bases? It first checks for a 5′-NGG-3′ PAM before spending energy unzipping DNA.' },
      { at: 0.34, text: 'Once the 14-nt sgRNA R-loop matches from the PAM seed upward, twin HNH and RuvC Mg²⁺ pockets snip both strands 3 bp upstream of PAM.' },
      { at: 0.72, text: 'Supplying an emerald HDR donor template lets repair enzymes rewrite the broken locus—tap HDR Repair WT to cure the live gene!' },
    ],
  },
];

/**
 * Three paced Story Editions:
 *   3m — Express (~3 min): brisk visual highlights (2–3 crisp beats per scene)
 *   5m — Guided  (~5 min): adds causal narrative bridges linking each concept to the next
 *   7m — Deep    (~7 min): adds intuitive "why it works" physics & biology insights
 */
export const STORY_EDITIONS = {
  '3m': { id: '3m', minutes: 3, durationScale: 1.79, maxLevel: 1 },
  '5m': { id: '5m', minutes: 5, durationScale: 3.03, maxLevel: 2 },
  '7m': { id: '7m', minutes: 7, durationScale: 4.26, maxLevel: 3 },
};

/**
 * 8-scene, 3-Act guided visual story arc (strictly 1 clear idea per scene):
 *   Act I   — The Blueprint (1. Code → 2. Pack → 3. Zipper)
 *   Act II  — The 1-Letter Bug (4. Copy + Slip! → 5. Message → 6. Fold)
 *   Act III — The Cure (7. CRISPR Surgery → 8. Ripple Cure)
 */
export const STORY_SCENES = [
  {
    act: 'ACT I',
    actIdx: 0,
    shortLabel: 'Code',
    title: '1. Meet DNA: The 4-Letter Code',
    storyTokens: [
      { cls: 'eq-amber', text: 'A–T' },
      { cls: 'eq-sep', text: '·' },
      { cls: 'eq-teal', text: 'G–C' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-cyan', text: '3 Letters = 1 Piece' },
    ],
    chapterIdx: 0,
    preset: 'hemoglobin',
    mutated: false,
    straightIntro: true,
    durationSec: 10.0,
    spot: { startBp: 18, endBp: 20, strength: 0.78 },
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
        tag: 'NOT JUST END-CAPS',
        text: 'Most people picture aging as fraying end-caps (telomeres). Equally vital is the text inside: stress and slips threaten the code itself.',
      },
    ],
  },
  {
    act: 'ACT I',
    actIdx: 0,
    shortLabel: 'Pack',
    title: '2. Packing 2 Meters Into One Cell',
    storyTokens: [
      { cls: 'eq-cyan', text: 'Twist' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-verm', text: '3D Loops' },
      { cls: 'eq-sep', text: '·' },
      { cls: 'eq-teal', text: 'Untangle' },
    ],
    chapterIdx: 0,
    preset: 'hemoglobin',
    mutated: false,
    durationSec: 11.5,
    spot: { startBp: 13, endBp: 22, strength: 0.72 },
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
        tag: 'TIER 1 · INNATE REPAIR',
        text: 'Your body is already a 24/7 repair crew—DNA Ligase seals snapped rails, while Topo II clamps knots, snips a gate, and unwinds stress flat.',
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
    actIdx: 0,
    shortLabel: 'Zipper',
    title: '3. Opening the Zipper at the Exact Spot',
    storyTokens: [
      { cls: 'eq-amber', text: 'A=T · 2 bonds' },
      { cls: 'eq-sep', text: 'vs' },
      { cls: 'eq-teal', text: 'G≡C · 3 bonds' },
    ],
    chapterIdx: 1,
    preset: 'tata',
    mutated: false,
    durationSec: 11.5,
    spot: { startBp: 11, endBp: 24, strength: 0.85 },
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
    actIdx: 1,
    shortLabel: 'Slip',
    title: '4. Copying DNA—and a 1-Letter Slip',
    storyTokens: [
      { cls: 'eq-verm', text: 'Copy 3B Letters' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-amber', text: 'Slip #20 (A→T)' },
    ],
    chapterIdx: 2,
    preset: 'hemoglobin',
    mutated: false,
    warnAt: 0.44,
    slipAt: 0.72,
    durationSec: 14.0,
    startP: 0.12,
    endP: 0.94,
    spotMode: 'copy',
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
    actIdx: 1,
    shortLabel: 'Message',
    title: '5. The Typo Enters the Message',
    storyTokens: [
      { cls: 'eq-amber', text: 'DNA #20 (T)' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-cyan', text: 'mRNA (GAG→GUG)' },
    ],
    chapterIdx: 3,
    preset: 'hemoglobin',
    mutated: true,
    durationSec: 12.5,
    startP: 0.14,
    endP: 0.90,
    spot: { startBp: 18, endBp: 20, strength: 0.94 },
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
    actIdx: 1,
    shortLabel: 'Fold',
    title: '6. One Word Warps a Protein',
    storyTokens: [
      { cls: 'eq-cyan', text: 'Water-loving Glu' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-verm', text: '⚠ Oily Sticky Val' },
    ],
    chapterIdx: 4,
    preset: 'hemoglobin',
    mutated: true,
    durationSec: 12.5,
    startP: 0.24,
    endP: 0.94,
    spot: { startBp: 18, endBp: 20, strength: 0.90 },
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
        tag: 'TIER 2 · RESILIENCE',
        text: 'Sleep, exercise, and metabolic health power cleanup crews against everyday wear—but can’t erase a hardcoded DNA typo. That needs Tier 3 precision.',
      },
    ],
  },
  {
    act: 'ACT III',
    actIdx: 2,
    shortLabel: 'CRISPR',
    title: '7. CRISPR Fixes the Master DNA',
    storyTokens: [
      { cls: 'eq-amber', text: '1. Scan' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-violet', text: '2. Match' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-verm', text: '3. Snip' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-teal', text: '4. Paste' },
    ],
    chapterIdx: 5,
    preset: 'hemoglobin',
    mutated: true,
    repairAt: 0.84,
    durationSec: 19.0,
    startP: 0.0,
    endP: 0.99,
    spot: { startBp: 10, endBp: 22, strength: 0.82 },
    beats: [
      {
        at: 0.0,
        level: 1,
        tag: '1 · KIT & SCAN',
        text: 'CRISPR brings 3 tools: Cas9 scissors, an RNA guide, and a healthy A patch—first scanning DNA to lock onto tag TGG beside typo #20.',
      },
      {
        at: 0.16,
        level: 2,
        tag: 'TIER 3 · PRECISION',
        text: 'Because your own cells mistake a hardcoded typo like #20 for the original text, CRISPR brings 3 tools: a guide to find it, scissors to open it, and a healthy A patch.',
      },
      {
        at: 0.27,
        level: 1,
        tag: '2 · MATCH',
        text: 'Tag locked! The magenta RNA guide zips up base-by-base—each spark double-checks we’re locked onto typo #20.',
      },
      {
        at: 0.41,
        level: 3,
        tag: 'SAFETY LOCK',
        text: 'Two-factor DNA safety: Cas9 won’t unlock its twin blades until both the 3-letter TGG tag and all 14 guide bases match.',
      },
      {
        at: 0.51,
        level: 1,
        tag: '3 · SNIP',
        text: '100% verified—twin HNH & RuvC scissor blades converge to snip both DNA rails open right beside typo #20.',
      },
      {
        at: 0.74,
        level: 1,
        tag: '4 · PASTE',
        text: 'The waiting emerald patch glides in, streams healthy A across to replace T, and welds both rails seamlessly shut!',
      },
      {
        at: 0.91,
        level: 2,
        tag: 'NEXT →',
        text: 'DNA #20 is permanently restored to A—now watch that 1-letter cure ripple all the way down to the protein!',
      },
    ],
  },
  {
    act: 'ACT III',
    actIdx: 2,
    shortLabel: 'Cured',
    title: '8. The Ripple Effect: Cured in 3D',
    storyTokens: [
      { cls: 'eq-teal', text: 'DNA A ✓' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-teal', text: 'mRNA GAG ✓' },
      { cls: 'eq-sep', text: '→' },
      { cls: 'eq-teal', text: 'Glu ✓' },
    ],
    chapterIdx: 4,
    preset: 'hemoglobin',
    mutated: false,
    durationSec: 10.5,
    startP: 0.68,
    endP: 0.96,
    spot: { startBp: 18, endBp: 20, strength: 0.82 },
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
        tag: '3-TIER DEFENSE',
        text: 'Everyday maintenance (Tier 1) + healthy habits (Tier 2) protect intact code; precision editing (Tier 3) fixes hardcoded typos—healing every future protein.',
      },
      {
        at: 0.72,
        level: 2,
        tag: 'YOUR TURN',
        text: 'Ready to experiment? Launch the Sandbox below to twist, heat, pluck, or mutate all 36 bases live in 3D.',
      },
    ],
  },
];
