/**
 * biology.js — Genetic code, complementary base pairing, transcription,
 * translation, preset biological sequences, and mutation classification.
 */

export const BASES = ['A', 'T', 'G', 'C'];

export const BASE_META = {
  A: {
    name: 'Adenine',
    type: 'Purine',
    dnaPair: 'T',
    rnaPair: 'U',
    hBonds: 2,
    hex: '#e0a510',
    rgb: [0.878, 0.647, 0.063],
    lengthScale: 1.14,
  },
  T: {
    name: 'Thymine',
    type: 'Pyrimidine',
    dnaPair: 'A',
    rnaPair: 'A',
    hBonds: 2,
    hex: '#e8431f',
    rgb: [0.910, 0.263, 0.122],
    lengthScale: 0.86,
  },
  G: {
    name: 'Guanine',
    type: 'Purine',
    dnaPair: 'C',
    rnaPair: 'C',
    hBonds: 3,
    hex: '#109991',
    rgb: [0.063, 0.600, 0.569],
    lengthScale: 1.14,
  },
  C: {
    name: 'Cytosine',
    type: 'Pyrimidine',
    dnaPair: 'G',
    rnaPair: 'G',
    hBonds: 3,
    hex: '#2b66f5',
    rgb: [0.169, 0.400, 0.961],
    lengthScale: 0.86,
  },
  U: {
    name: 'Uracil',
    type: 'Pyrimidine (RNA)',
    dnaPair: 'A',
    rnaPair: 'A',
    hBonds: 2,
    hex: '#38bdf8',
    rgb: [0.220, 0.741, 0.973],
    lengthScale: 0.86,
  },
};

/**
 * Standard RNA codon table -> { code, name, group, rgb, hex }
 * Groups:
 *  - start: Signal Orange (#e8431f)
 *  - stop:  Crimson Dark (#991b1b)
 *  - nonpolar: Warm Amber (#d99b00)
 *  - polar: Ocean Teal (#0ea5a0)
 *  - positive: Cobalt (#3b82f6)
 *  - negative: Coral Red (#f43f5e)
 */
const AA_GROUPS = {
  start:    { label: 'Start',       hex: '#e8431f', rgb: [0.91, 0.26, 0.12] },
  stop:     { label: 'Stop',        hex: '#ef4444', rgb: [0.94, 0.27, 0.27] },
  nonpolar: { label: 'Hydrophobic', hex: '#d99b00', rgb: [0.85, 0.61, 0.00] },
  polar:    { label: 'Polar',       hex: '#14b8a6', rgb: [0.08, 0.72, 0.65] },
  positive: { label: 'Basic (+)',   hex: '#3b82f6', rgb: [0.23, 0.51, 0.96] },
  negative: { label: 'Acidic (−)',  hex: '#f97316', rgb: [0.98, 0.45, 0.09] },
};

const AA_DEF = {
  Met: { full: 'Methionine',    letter: 'M', group: 'start' },
  Phe: { full: 'Phenylalanine', letter: 'F', group: 'nonpolar' },
  Leu: { full: 'Leucine',       letter: 'L', group: 'nonpolar' },
  Ile: { full: 'Isoleucine',    letter: 'I', group: 'nonpolar' },
  Val: { full: 'Valine',        letter: 'V', group: 'nonpolar' },
  Pro: { full: 'Proline',       letter: 'P', group: 'nonpolar' },
  Ala: { full: 'Alanine',       letter: 'A', group: 'nonpolar' },
  Trp: { full: 'Tryptophan',    letter: 'W', group: 'nonpolar' },
  Gly: { full: 'Glycine',       letter: 'G', group: 'nonpolar' },
  Ser: { full: 'Serine',        letter: 'S', group: 'polar' },
  Thr: { full: 'Threonine',     letter: 'T', group: 'polar' },
  Tyr: { full: 'Tyrosine',      letter: 'Y', group: 'polar' },
  Gln: { full: 'Glutamine',     letter: 'Q', group: 'polar' },
  Asn: { full: 'Asparagine',    letter: 'N', group: 'polar' },
  Cys: { full: 'Cysteine',      letter: 'C', group: 'polar' },
  His: { full: 'Histidine',     letter: 'H', group: 'positive' },
  Lys: { full: 'Lysine',        letter: 'K', group: 'positive' },
  Arg: { full: 'Arginine',      letter: 'R', group: 'positive' },
  Asp: { full: 'Aspartate',     letter: 'D', group: 'negative' },
  Glu: { full: 'Glutamate',     letter: 'E', group: 'negative' },
  STOP: { full: 'Stop Signal',  letter: '*', group: 'stop' },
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
 * Curated real-world 27-bp (9-codon) biological coding sequences (5' -> 3').
 */
export const SEQUENCE_PRESETS = {
  hemoglobin: {
    id: 'hemoglobin',
    label: 'HBB · β-Globin',
    gene: 'Human HBB (Exon 1, Codons 1–9)',
    note: 'Classic textbook locus: mutating base #20 (A -> T) turns hydrophilic Glu into hydrophobic Val, causing sickle-cell hemoglobin polymerization.',
    coding: 'ATGGTGCATCTGACTCCTGAGGAGAAG',
    mutationPreset: {
      label: 'Inject Sickle-Cell (A20T)',
      index: 19,
      base: 'T',
    },
  },
  gfp: {
    id: 'gfp',
    label: 'GFP · Chromophore',
    gene: 'Aequorea victoria GFP (Core Motif)',
    note: 'Contains the Ser-Tyr-Gly tripeptide autocatalytic chromophore that gives jellyfish Green Fluorescent Protein its glow.',
    coding: 'ATGAGCAAGGGCTCTTACGGCGTGCAG',
    mutationPreset: {
      label: 'Early STOP (C18A)',
      index: 17,
      base: 'A',
    },
  },
  insulin: {
    id: 'insulin',
    label: 'INS · Insulin B',
    gene: 'Human INS (B-Chain N-Terminus)',
    note: 'Starts the mature hormone chain that regulates cellular glucose uptake across the bloodstream.',
    coding: 'ATGTTCGTGAACCAGCACCTGTGCGGC',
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

/**
 * Compares current coding sequence against reference wild-type sequence
 * and returns human-readable mutation telemetry.
 */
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
 * Chapter definitions for the guided 3D explainer.
 */
export const CHAPTERS = [
  {
    id: 'helix',
    num: '01',
    short: 'Helix',
    title: 'B-DNA Double Helix',
    kicker: 'STRUCTURE · ANTIPARALLEL BASE PAIRING',
    durationSec: 12,
    camera: { yaw: 0.35, pitch: 0.14, dist: 18.2, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'Two antiparallel sugar-phosphate backbones twist into a right-handed B-DNA helix (~10.5 base pairs per turn).' },
      { at: 0.36, text: 'Strict Watson-Crick pairing locks Purines (A, G) to Pyrimidines (T, C), keeping helix diameter uniform at 2.0 nm.' },
      { at: 0.70, text: 'A=T forms 2 hydrogen bonds while G≡C forms 3—giving GC-rich regions higher thermal stability.' },
    ],
  },
  {
    id: 'unzip',
    num: '02',
    short: 'Unzip',
    title: 'Helicase & Replication Fork',
    kicker: 'INITIATION · HYDROGEN BOND CLEAVAGE',
    durationSec: 11,
    camera: { yaw: -0.35, pitch: 0.14, dist: 18.6, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'Before DNA can be copied, a ring-shaped enzyme called DNA Helicase loads onto the double helix.' },
      { at: 0.33, text: 'Powered by ATP hydrolysis, Helicase slides upward—breaking the weak hydrogen bonds between A=T and G≡C.' },
      { at: 0.68, text: 'The separated strands splay open into a Y-shaped Replication Fork, exposing templates for synthesis.' },
    ],
  },
  {
    id: 'replicate',
    num: '03',
    short: 'Copy',
    title: 'DNA Polymerase Replication',
    kicker: 'SYNTHESIS · LEADING & LAGGING STRANDS',
    durationSec: 13,
    camera: { yaw: 0.25, pitch: 0.16, dist: 19.6, targetY: 0.1 },
    captions: [
      { at: 0.0, text: 'Two DNA Polymerase clamps trail the Helicase fork, pulling free nucleotides from the surrounding nucleoplasm.' },
      { at: 0.35, text: 'Polymerase only builds 5′→3′: the Leading Strand synthesizes continuously, while the Lagging Strand stitches Okazaki fragments.' },
      { at: 0.72, text: 'Result: semiconservative copying—each daughter duplex keeps one original silver strand and one newly built amber strand.' },
    ],
  },
  {
    id: 'transcribe',
    num: '04',
    short: 'mRNA',
    title: 'RNA Polymerase Transcription',
    kicker: 'TRANSCRIPTION · DNA TO MESSENGER RNA',
    durationSec: 13,
    camera: { yaw: -0.52, pitch: 0.14, dist: 18.8, targetY: 0.0 },
    captions: [
      { at: 0.0, text: 'RNA Polymerase clamps onto the gene and opens a compact ~12-bp transcription bubble—no separate helicase needed.' },
      { at: 0.35, text: 'Reading the 3′→5′ template strand, it weaves a single-stranded mRNA ribbon—substituting Sky Cyan Uracil (U) for Thymine (T).' },
      { at: 0.70, text: 'As RNA Polymerase moves forward, the DNA duplex zips right back shut behind it while the fresh mRNA exits.' },
    ],
  },
  {
    id: 'translate',
    num: '05',
    short: 'Protein',
    title: 'Ribosome Translation & Folding',
    kicker: 'TRANSLATION · CODONS TO 3D POLYPEPTIDE',
    durationSec: 15,
    camera: { yaw: 0.16, pitch: 0.16, dist: 17.6, targetY: 1.05 },
    captions: [
      { at: 0.0, text: 'The mRNA ribbon threads between the small (40S) and large (60S) Ribosome subunits, locking onto the AUG start codon.' },
      { at: 0.34, text: 'Matching tRNA adapters dock into the A-site and P-site, reading 3 bases per codon and linking specific amino acids.' },
      { at: 0.68, text: 'The nascent polypeptide emerges from the ribosomal tunnel and begins folding into its functional 3D conformation.' },
    ],
  },
];
