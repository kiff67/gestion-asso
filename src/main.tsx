import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initTheme } from './theme/theme';

// thème appliqué avant le premier affichage (pas de flash clair au chargement)
initTheme();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
