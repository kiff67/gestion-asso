import { AppData, CATEGORIES, Category, CustomCategory, TransactionType } from './types';
import { normalize } from './utils';

/** Catégories de base plutôt utilisées pour les recettes (les autres sont proposées pour les dépenses). */
const INCOME_BASE: Category[] = ['Cotisations', 'Dons', 'Subventions', 'Événements', 'Autre'];
const EXPENSE_BASE: Category[] = CATEGORIES.filter((c) => !['Cotisations', 'Dons', 'Subventions'].includes(c));

export const isBaseCategory = (name: string) => (CATEGORIES as readonly string[]).includes(name);

const byName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

/**
 * Catégories proposées pour un type d'opération : celles de base, puis celles ajoutées, « Autre » en dernier.
 * Sans type : toutes. `keep` est ajoutée si elle manque (opération ancienne dont la catégorie a été supprimée).
 */
export const categoriesFor = (custom: CustomCategory[] | undefined, type?: TransactionType, keep?: string): Category[] => {
  const base = type === 'recette' ? INCOME_BASE : type === 'dépense' ? EXPENSE_BASE : [...CATEGORIES];
  const extra = (custom ?? []).filter((c) => !type || c.type === type).map((c) => c.name).sort(byName);
  const list = [...base.filter((c) => c !== 'Autre'), ...extra.filter((c) => !base.includes(c))];
  if (keep && !list.includes(keep) && keep !== 'Autre') list.push(keep);
  return [...list, 'Autre'];
};

/** Nom déjà pris (catégorie de base ou ajoutée), sans tenir compte des majuscules ni des accents. */
export const categoryExists = (d: Pick<AppData, 'categories'>, name: string, except?: string) => {
  const n = normalize(name.trim());
  return [...CATEGORIES, ...(d.categories ?? []).map((c) => c.name)].some((c) => c !== except && normalize(c) === n);
};
