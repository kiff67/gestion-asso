import { Member, Representative } from './types';
import { normalize } from './utils';

/** Fonctions utilitaires communes aux membres particuliers et entreprises. */

export const isCompany = (m: Pick<Member, 'kind'>): boolean => m.kind === 'entreprise';

export const personName = (p: Pick<Representative, 'firstName' | 'lastName'>): string =>
  `${p.firstName} ${p.lastName}`.trim();

/** Nom affiché : raison sociale pour une entreprise, « Prénom Nom » pour un particulier. */
export const memberDisplayName = (m: Member): string =>
  isCompany(m) ? (m.companyName ?? '').trim() || 'Entreprise sans nom' : personName(m);

/** Clé de tri alphabétique : raison sociale, ou « Nom Prénom ». */
export const memberSortKey = (m: Member): string =>
  isCompany(m) ? (m.companyName ?? '') : `${m.lastName} ${m.firstName}`;

export const compareMembers = (a: Member, b: Member): number =>
  memberSortKey(a).localeCompare(memberSortKey(b), 'fr', { sensitivity: 'base' });

export const memberInitials = (m: Member): string => {
  if (!isCompany(m)) return `${m.firstName.charAt(0)}${m.lastName.charAt(0)}`.toUpperCase();
  const words = (m.companyName ?? '').replace(/\b(SARL|SAS|SASU|SA|EURL|SCI|SNC|SCOP)\b/gi, '').trim().split(/\s+/);
  return words.slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?';
};

/** Représentants d'une entreprise (liste vide pour un particulier). */
export const representativesOf = (m: Member): Representative[] => (isCompany(m) ? m.representatives ?? [] : []);

/** « représentée par Anne Klein (gérante), Marc Roth » */
export const representedBy = (m: Member): string => {
  const reps = representativesOf(m);
  if (reps.length === 0) return '';
  return 'représentée par ' + reps.map((r) => personName(r) + (r.position ? ` (${r.position})` : '')).join(', ');
};

/** Adresse e-mail à utiliser pour écrire au membre (entreprise : celle de l'entreprise, sinon du 1er représentant). */
export const memberContactEmail = (m: Member): string =>
  m.email || representativesOf(m).find((r) => r.email)?.email || '';

/** Texte sur lequel porte la recherche. */
export const memberSearchText = (m: Member): string =>
  normalize(
    [
      memberDisplayName(m),
      m.email,
      m.role,
      m.siret ?? '',
      ...representativesOf(m).flatMap((r) => [personName(r), r.email, r.position]),
    ].join(' '),
  );
