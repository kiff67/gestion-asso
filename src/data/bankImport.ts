/**
 * Lecture des relevés bancaires : CSV (export « tableur » des banques), OFX/QFX et QIF.
 * Tout se fait dans le navigateur : le fichier n'est envoyé nulle part.
 */
import { Category, Member, Transaction } from './types';
import { normalize } from './utils';
import { isCompany, personName, representativesOf } from './member';

/** Une ligne de relevé, lue et normalisée. */
export interface BankLine {
  date: string; // AAAA-MM-JJ
  label: string;
  amount: number; // positif = crédit (recette), négatif = débit (dépense)
  ref: string; // identifiant stable (FITID de l'OFX, sinon empreinte date|montant|libellé)
}

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface CsvMapping {
  date: number;
  label: number;
  /** colonne de complément ajoutée au libellé (Société Générale : « Détail de l'écriture ») ; -1 = aucune */
  detail: number;
  /** soit une colonne « montant » signée… */
  amount: number;
  /** …soit deux colonnes débit / crédit (-1 = absente) */
  debit: number;
  credit: number;
}

export type ParsedFile =
  | { format: 'csv'; table: CsvTable; mapping: CsvMapping }
  | { format: 'ofx' | 'qif'; lines: BankLine[] };

// ---------------------------------------------------------------------------
// Lecture du fichier (UTF-8 ou Windows-1252, fréquent dans les exports bancaires)
// ---------------------------------------------------------------------------
export const decodeFile = async (file: File): Promise<string> => {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buf);
  }
};

// ---------------------------------------------------------------------------
// Conversions
// ---------------------------------------------------------------------------
/** « 1 234,56 », « -12,00 € », « 1.234,56 », « 1,234.56 », « +45 » → nombre ; NaN si illisible. */
export const parseAmount = (raw: string): number => {
  let s = (raw ?? '').replace(/[\s\u00a0\u202f€]|EUR/gi, '').trim();
  if (!s) return NaN;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1); } else if (s.startsWith('+')) s = s.slice(1);
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // le dernier séparateur est le séparateur décimal
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = s.replace(/,/g, (m, i) => (i === lastComma ? '.' : ''));
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  const n = Math.round(Number(s) * 100) / 100;
  return negative ? -n : n;
};

/** « 05/03/2026 », « 05/03/26 », « 05-03-2026 », « 05.03.2026 », « 2026-03-05 », « 20260305 » → « 2026-03-05 » ; '' si illisible. */
export const parseDate = (raw: string): string => {
  const s = (raw ?? '').trim();
  let y: number, m: number, d: number;
  let r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = s.match(/^(\d{4})(\d{2})(\d{2})/))) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) {
    [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
    if (y < 100) y += 2000;
  } else return '';
  if (m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const cleanLabel = (s: string): string => (s ?? '').replace(/\s+/g, ' ').trim();

/** Empreinte stable d'une ligne sans identifiant bancaire. */
const fingerprint = (date: string, amount: number, label: string): string => {
  const src = `${date}|${amount.toFixed(2)}|${normalize(label).replace(/[^a-z0-9]/g, '')}`;
  let h = 5381;
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  return `h${h.toString(36)}-${date}-${amount.toFixed(2)}`;
};

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
const splitCsv = (text: string, sep: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"' && cell.trim() === '') { quoted = true; cell = ''; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim()); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
};

const detectSeparator = (text: string): string => {
  const sample = text.split(/\r?\n/).slice(0, 30).join('\n');
  const score = (sep: string) => splitCsv(sample, sep).filter((r) => r.length >= 3).length;
  return [';', '\t', ','].sort((a, b) => score(b) - score(a))[0];
};

const H = {
  date: /^date( (d.)?op(e|é)ration| comptable)?$|^date$|date op|^jour$|booking date/,
  dateValeur: /valeur/,
  label: [/libell/, /description|intitul|wording|nature/, /motif|memo|op(e|é)ration$/],
  detail: /d(e|é)tail|compl(e|é)ment|motif|information|memo|r(e|é)f(e|é)rence/,
  amount: /^montant|amount|^somme|^valeur$/,
  debit: /d(e|é)bit|sortie|retrait/,
  credit: /cr(e|é)dit|entr(e|é)e|versement/,
};

/** Devine les colonnes date / libellé / montant d'après les en-têtes, puis d'après le contenu. */
export const guessMapping = (table: CsvTable): CsvMapping => {
  const h = table.headers.map((x) => normalize(x));
  const find = (re: RegExp, exclude: RegExp | null = null) => h.findIndex((x) => re.test(x) && !(exclude && exclude.test(x)));
  const mapping: CsvMapping = {
    date: find(H.date, H.dateValeur),
    label: -1,
    detail: -1,
    amount: find(H.amount, /d(e|é)bit|cr(e|é)dit/),
    debit: find(H.debit, /date/),
    credit: find(H.credit, /date/),
  };
  if (mapping.date < 0) mapping.date = find(/date/);
  // libellé : « Libellé… » d'abord, sinon description, sinon motif (jamais « catégorie », « date » ou un montant)
  const notLabel = /date|montant|d(e|é)bit|cr(e|é)dit|cat(e|é)gorie|solde|devise|type/;
  for (const re of H.label) {
    const i = find(re, notLabel);
    if (i >= 0) { mapping.label = i; break; }
  }
  // complément : une autre colonne de texte descriptive
  mapping.detail = h.findIndex((x, i) => i !== mapping.label && H.detail.test(x) && !notLabel.test(x));
  // repli sur le contenu des cellules
  const sample = table.rows.slice(0, 20);
  const colShare = (i: number, test: (v: string) => boolean) =>
    sample.filter((r) => r[i] && test(r[i])).length / Math.max(1, sample.length);
  const cols = table.headers.map((_, i) => i);
  if (mapping.date < 0) mapping.date = cols.find((i) => colShare(i, (v) => !!parseDate(v)) > 0.8) ?? -1;
  if (mapping.amount < 0 && (mapping.debit < 0 || mapping.credit < 0)) {
    mapping.amount = cols.find((i) => i !== mapping.date && colShare(i, (v) => !Number.isNaN(parseAmount(v))) > 0.8) ?? -1;
  }
  if (mapping.label < 0) {
    // la colonne texte la plus longue
    let best = -1, bestLen = 0;
    cols.forEach((i) => {
      if ([mapping.date, mapping.amount, mapping.debit, mapping.credit].includes(i)) return;
      const len = sample.reduce((s, r) => s + (r[i]?.length ?? 0), 0);
      if (len > bestLen) { best = i; bestLen = len; }
    });
    mapping.label = best;
  }
  // une colonne montant signée prime sur débit/crédit si les deux existent
  if (mapping.amount >= 0) { mapping.debit = -1; mapping.credit = -1; }
  return mapping;
};

export const parseCsvTable = (text: string): CsvTable => {
  const rows = splitCsv(text, detectSeparator(text));
  // ligne d'en-tête : la première qui contient « date » et au moins 3 colonnes
  // (les banques ajoutent souvent quelques lignes d'information avant)
  let headerIdx = rows.findIndex((r) => r.length >= 3 && r.some((c) => /date/.test(normalize(c))));
  if (headerIdx < 0) {
    // pas d'en-tête : colonnes numérotées, à partir de la première ligne contenant une date
    const first = rows.findIndex((r) => r.some((c) => !!parseDate(c)));
    const width = Math.max(...rows.map((r) => r.length));
    return {
      headers: Array.from({ length: width }, (_, i) => `Colonne ${i + 1}`),
      rows: rows.slice(Math.max(0, first)),
    };
  }
  const headers = rows[headerIdx].map((c, i) => c || `Colonne ${i + 1}`);
  return { headers, rows: rows.slice(headerIdx + 1).filter((r) => r.length >= 2) };
};

export const csvToLines = (table: CsvTable, m: CsvMapping): { lines: BankLine[]; skipped: number } => {
  const lines: BankLine[] = [];
  let skipped = 0;
  table.rows.forEach((r) => {
    const date = parseDate(r[m.date] ?? '');
    let amount: number;
    if (m.amount >= 0) amount = parseAmount(r[m.amount] ?? '');
    else {
      const debit = m.debit >= 0 ? parseAmount(r[m.debit] ?? '') : NaN;
      const credit = m.credit >= 0 ? parseAmount(r[m.credit] ?? '') : NaN;
      if (!Number.isNaN(credit) && credit !== 0) amount = Math.abs(credit);
      else if (!Number.isNaN(debit) && debit !== 0) amount = -Math.abs(debit);
      else amount = NaN;
    }
    const main = cleanLabel(r[m.label] ?? '');
    const extra = m.detail >= 0 ? cleanLabel(r[m.detail] ?? '') : '';
    const label = extra && !main.includes(extra) ? cleanLabel(`${main} ${extra}`) : main;
    if (!date || Number.isNaN(amount) || amount === 0) { skipped++; return; }
    lines.push({ date, amount, label: label || '(sans libellé)', ref: fingerprint(date, amount, label) });
  });
  return { lines: uniquifyRefs(lines), skipped };
};

// ---------------------------------------------------------------------------
// OFX / QFX (SGML ou XML)
// ---------------------------------------------------------------------------
const ofxTag = (block: string, tag: string): string => {
  const r = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i'));
  return r ? r[1].trim() : '';
};

const decodeEntities = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

export const parseOfx = (text: string): BankLine[] => {
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  return blocks
    .map((b) => {
      const date = parseDate(ofxTag(b, 'DTPOSTED'));
      const amount = parseAmount(ofxTag(b, 'TRNAMT').replace(',', '.'));
      const name = decodeEntities(ofxTag(b, 'NAME'));
      const memo = decodeEntities(ofxTag(b, 'MEMO'));
      const label = cleanLabel(memo && !name.includes(memo) ? `${name} ${memo}` : name || memo);
      const fitid = ofxTag(b, 'FITID');
      return { date, amount, label: label || '(sans libellé)', ref: fitid ? `ofx:${fitid}` : fingerprint(date, amount, label) };
    })
    .filter((l) => l.date && !Number.isNaN(l.amount) && l.amount !== 0);
};

// ---------------------------------------------------------------------------
// QIF
// ---------------------------------------------------------------------------
export const parseQif = (text: string): BankLine[] => {
  const lines: BankLine[] = [];
  let cur: { date?: string; amount?: number; payee?: string; memo?: string } = {};
  text.split(/\r?\n/).forEach((raw) => {
    const code = raw.charAt(0);
    const v = raw.slice(1).trim();
    if (code === 'D') cur.date = parseDate(v.replace("'", '/'));
    else if (code === 'T' || code === 'U') cur.amount = parseAmount(v);
    else if (code === 'P') cur.payee = v;
    else if (code === 'M') cur.memo = v;
    else if (code === '^') {
      const label = cleanLabel([cur.payee, cur.memo].filter(Boolean).join(' '));
      if (cur.date && cur.amount !== undefined && !Number.isNaN(cur.amount) && cur.amount !== 0) {
        lines.push({ date: cur.date, amount: cur.amount, label: label || '(sans libellé)', ref: fingerprint(cur.date, cur.amount, label) });
      }
      cur = {};
    }
  });
  return lines;
};

/**
 * Deux lignes identiques dans un même relevé (même jour, même montant, même libellé) sont possibles :
 * on numérote les répétitions pour qu'elles aient chacune leur identifiant, toujours le même d'un import à l'autre.
 */
export const uniquifyRefs = (lines: BankLine[]): BankLine[] => {
  const seen = new Map<string, number>();
  return lines.map((l) => {
    const n = (seen.get(l.ref) ?? 0) + 1;
    seen.set(l.ref, n);
    return n === 1 ? l : { ...l, ref: `${l.ref}#${n}` };
  });
};

export const parseBankText = (text: string): ParsedFile => {
  if (/<OFX>|OFXHEADER/i.test(text) && /<STMTTRN>/i.test(text)) return { format: 'ofx', lines: uniquifyRefs(parseOfx(text)) };
  if (/^\s*!Type:/im.test(text)) return { format: 'qif', lines: uniquifyRefs(parseQif(text)) };
  const table = parseCsvTable(text);
  return { format: 'csv', table, mapping: guessMapping(table) };
};

// ---------------------------------------------------------------------------
// Aide au classement
// ---------------------------------------------------------------------------
const RULES: [RegExp, Category][] = [
  // frais avant « cotisation » : « cotisation carte », « cotis. offre » sont des frais bancaires
  [/frais|commission|agios|tenue de compte|cotis\w* (carte|offre|forfait|pack|jazz|esprit|formule)|abonnement (banc|internet|service)|interets debiteurs/, 'Frais bancaires'],
  [/cotis|adhesion|adherent|helloasso/, 'Cotisations'],
  [/\bdon\b|\bdons\b|mecenat|parrainage/, 'Dons'],
  [/subvention|mairie|commune|ville de|conseil (departemental|regional)|departement|region|\bcaf\b|prefecture|fdva|ministere|ans |anct/, 'Subventions'],
  [/assurance|maif|macif|matmut|\baxa\b|groupama|mma|allianz|smacl|\bmaaf\b/, 'Assurance'],
  [/loyer|location|salle /, 'Location'],
  [/imprim|flyer|affiche|vistaprint|ovh|o2switch|ionos|gandi|wix|canva|mailchimp|publicite|\bsite\b/, 'Communication'],
  [/leroy|castorama|bricorama|brico|amazon|decathlon|ikea|\bboulanger\b|darty|fnac|materiel|mobilier/, 'Matériel'],
  [/billet|buvette|tombola|repas|traiteur|sortie|festival|spectacle/, 'Événements'],
];

export const guessCategory = (line: BankLine, history: Transaction[], available?: string[]): Category => {
  const c = guessAnyCategory(line, history);
  // catégorie renommée ou supprimée entre-temps : « Autre »
  return !available || available.includes(c) ? c : 'Autre';
};

const guessAnyCategory = (line: BankLine, history: Transaction[]): Category => {
  const n = normalize(line.label);
  // 1) une opération déjà classée avec un libellé qui commence pareil
  const key = n.replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 2).slice(0, 3).join(' ');
  if (key) {
    const same = history.find((t) => normalize(t.label).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').includes(key) && t.category !== 'Autre');
    if (same) return same.category;
  }
  // 2) mots-clés
  for (const [re, cat] of RULES) if (re.test(n)) return cat;
  return 'Autre';
};

/** Membre dont le nom (ou celui d'un représentant) figure dans le libellé d'un crédit. */
export const guessMember = (line: BankLine, members: Member[]): Member | undefined => {
  if (line.amount <= 0) return undefined;
  const n = ` ${normalize(line.label).replace(/[^a-z0-9]+/g, ' ')} `;
  const has = (word: string) => {
    const w = normalize(word).replace(/[^a-z0-9]+/g, ' ').trim();
    return w.length >= 3 && n.includes(` ${w} `);
  };
  const matches = members.filter((m) => {
    if (isCompany(m)) {
      const name = normalize(m.companyName ?? '').replace(/\b(sarl|sas|sasu|sa|eurl|sci|snc|scop)\b/g, '').trim();
      if (name && has(name)) return true;
      return representativesOf(m).some((r) => has(r.lastName) && has(r.firstName));
    }
    return has(m.lastName) && (has(m.firstName) || has(personName(m)));
  });
  return matches.length === 1 ? matches[0] : undefined;
};
