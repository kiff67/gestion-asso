import { useEffect, useState } from 'react';
import { getTheme, isDark, onThemeChange, setTheme, ThemeChoice, toggleTheme } from './theme';

/** Accès au thème depuis un composant, mis à jour à chaque changement. */
export const useTheme = () => {
  const [choice, setChoice] = useState<ThemeChoice>(getTheme);
  const [, force] = useState(0);
  useEffect(
    () =>
      onThemeChange((c) => {
        setChoice(c);
        force((n) => n + 1); // en mode automatique, le choix ne change pas mais l'apparence suit l'appareil
      }),
    [],
  );
  return { choice, dark: isDark(choice), setTheme, toggleTheme };
};
