export const uid = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const euroFmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const euros = (n: number): string => euroFmt.format(n);

export const formatDate = (iso: string): string =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

export const formatDateTime = (iso: string): string =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

export const today = (): string => new Date().toISOString().slice(0, 10);

export const currentYear = (): number => new Date().getFullYear();

export const initials = (first: string, last: string): string =>
  `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();

export const normalize = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Télécharge un fichier texte (export JSON / CSV). */
export const downloadFile = (filename: string, content: string, mime = 'text/plain'): void => {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // libérer le fichier un peu plus tard : le révoquer tout de suite peut annuler le téléchargement
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export const toCsv = (rows: (string | number)[][]): string =>
  '﻿' +
  rows
    .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\n');

// ---------- Montant en toutes lettres (orthographe traditionnelle) ----------
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
  'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

const below100 = (n: number): string => {
  if (n < 20) return UNITS[n];
  if (n < 70) {
    const t = Math.floor(n / 10), u = n % 10;
    return TENS[t] + (u === 0 ? '' : u === 1 ? ' et un' : `-${UNITS[u]}`);
  }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${UNITS[n - 60]}`;
  const r = n - 80;
  return r === 0 ? 'quatre-vingts' : `quatre-vingt-${UNITS[r]}`;
};

const below1000 = (n: number): string => {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return below100(r);
  const head = h === 1 ? 'cent' : `${UNITS[h]} cent${r === 0 ? 's' : ''}`;
  return r === 0 ? head : `${head} ${below100(r)}`;
};

export const numberToFrench = (n: number): string => {
  if (n === 0) return 'zéro';
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(`${below1000(millions)} million${millions > 1 ? 's' : ''}`);
  if (thousands) parts.push(thousands === 1 ? 'mille' : `${below1000(thousands).replace(/cents$/, 'cent')} mille`);
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
};

/** 30.5 → « trente euros et cinquante centimes » */
export const eurosInWords = (amount: number): string => {
  const cents = Math.round(amount * 100);
  const e = Math.floor(cents / 100), c = cents % 100;
  const euroPart = `${numberToFrench(e)} euro${e > 1 ? 's' : ''}`;
  return c ? `${euroPart} et ${numberToFrench(c)} centime${c > 1 ? 's' : ''}` : euroPart;
};

/** Années de cotisation à proposer : celles déjà payées, plus l'année en cours (ordre décroissant). */
export const cotisationYears = (subs: { year: number }[], extra: number[] = []): number[] =>
  [...new Set([currentYear(), ...extra, ...subs.map((s) => s.year)])].sort((a, b) => b - a);
