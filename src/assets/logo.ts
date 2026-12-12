import logoUrl from './logo.webp';

/** Logo de l'association, en adresse complète (utilisable aussi dans la page d'impression). */
export const LOGO_SRC = new URL(logoUrl, window.location.href).href;
