import { IonIcon } from '@ionic/react';
import { moon, sunny } from 'ionicons/icons';
import { useTheme } from '../theme/useTheme';

/** Bouton clair / sombre affiché dans le menu du haut, sur toutes les pages. */
const ThemeToggle: React.FC = () => {
  const { dark, toggleTheme } = useTheme();
  const label = dark ? 'Passer en mode clair' : 'Passer en mode sombre';
  return (
    <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={label} title={label}>
      <IonIcon icon={dark ? sunny : moon} aria-hidden="true" />
      <span>{dark ? 'Clair' : 'Sombre'}</span>
    </button>
  );
};

export default ThemeToggle;
