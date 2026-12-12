/**
 * Thème clair / sombre.
 * « system » suit le réglage de l'appareil ; le choix est mémorisé sur cet appareil.
 * Le mode sombre d'Ionic (palette dark.class.css) s'active par la classe ion-palette-dark sur <html>.
 */
export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'gestion-asso-theme';
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const listeners = new Set<(c: ThemeChoice) => void>();

export const getTheme = (): ThemeChoice => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    /* stockage indisponible : on suit l'appareil */
  }
  return 'system';
};

export const isDark = (choice: ThemeChoice = getTheme()): boolean =>
  choice === 'dark' || (choice === 'system' && !!media?.matches);

const apply = () => {
  const dark = isDark();
  document.documentElement.classList.toggle('ion-palette-dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f1f18' : '#2d6a4f');
};

export const setTheme = (choice: ThemeChoice): void => {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* ignoré */
  }
  apply();
  listeners.forEach((l) => l(choice));
};

/** Bascule rapide clair ⇄ sombre (quitte le mode automatique). */
export const toggleTheme = (): void => setTheme(isDark() ? 'light' : 'dark');

export const onThemeChange = (l: (c: ThemeChoice) => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** À appeler une fois au démarrage, avant le premier rendu. */
export const initTheme = (): void => {
  apply();
  media?.addEventListener('change', () => {
    if (getTheme() === 'system') {
      apply();
      listeners.forEach((l) => l('system'));
    }
  });
};
