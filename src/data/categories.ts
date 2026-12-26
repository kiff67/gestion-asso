import { AppData, Category, CategoryUse, CustomCategory, TransactionType } from './types';
import { normalize } from './utils';

/**
 * Catégories réservées, non modifiables : « Cotisations » et « Dons » sont posées automatiquement
 * par les reçus, « Autre » reçoit les opérations d'une catégorie supprimée.
 */
export const SYSTEM_CATEGORIES: CustomCategory[] = [
  { name: 'Cotisations', type: 'recette' },
  { name: 'Dons', type: 'recette' },
  { name: 'Autre', type: 'les deux' },
];

/** Catégories proposées au départ ; l'association peut les renommer, les supprimer ou changer leur usage. */
export const DEFAULT_CATEGORIES: CustomCategory[] = [
  { name: 'Subventions', type: 'recette' },
  { name: 'Événements', type: 'les deux' },
  { name: 'Matériel', type: 'dépense' },
  { name: 'Location', type: 'dépense' },
  { name: 'Assurance', type: 'dépense' },
  { name: 'Frais bancaires', type: 'dépense' },
  { name: 'Communication', type: 'dépense' },
];

/** Version du modèle de catégories (2 = catégories de départ modifiables, stockées avec les données). */
export const CATEGORIES_VERSION = 2;

export const isSystemCategory = (name: string) => SYSTEM_CATEGORIES.some((c) => c.name === name);

/** La catégorie est-elle proposée pour ce type d'opération ? */
export const usableFor = (use: CategoryUse, type: TransactionType) => use === 'les deux' || use === type;

/** Ajoute (une seule fois) les catégories de départ aux données d'avant la version 2. */
export const migrateCategories = (d: Pick<AppData, 'categories' | 'categoriesVersion'>): CustomCategory[] => {
  const existing = Array.isArray(d.categories) ? d.categories : [];
  if (d.categoriesVersion === CATEGORIES_VERSION) return existing;
  const taken = new Set(existing.map((c) => normalize(c.name)));
  return [...DEFAULT_CATEGORIES.filter((c) => !taken.has(normalize(c.name))), ...existing];
};

/**
 * Catégories proposées pour un type d'opération (sans type : toutes), « Autre » en dernier.
 * `keep` est ajoutée si elle manque (opération dont la catégorie a été supprimée ou ne sert plus pour ce type).
 */
export const categoriesFor = (custom: CustomCategory[] | undefined, type?: TransactionType, keep?: string): Category[] => {
  const fits = (c: CustomCategory) => !type || usableFor(c.type, type);
  const list = [...SYSTEM_CATEGORIES.filter((c) => c.name !== 'Autre' && fits(c)), ...(custom ?? []).filter(fits)].map((c) => c.name);
  if (keep && !list.includes(keep) && keep !== 'Autre') list.push(keep);
  return [...list, 'Autre'];
};

/** Usage d'une catégorie (réservée ou de l'association). */
export const categoryUse = (custom: CustomCategory[] | undefined, name: string): CategoryUse =>
  [...SYSTEM_CATEGORIES, ...(custom ?? [])].find((c) => c.name === name)?.type ?? 'les deux';

/** Nom déjà pris, sans tenir compte des majuscules ni des accents. */
export const categoryExists = (d: Pick<AppData, 'categories'>, name: string, except?: string) => {
  const n = normalize(name.trim());
  return [...SYSTEM_CATEGORIES, ...(d.categories ?? [])].some((c) => c.name !== except && normalize(c.name) === n);
};
