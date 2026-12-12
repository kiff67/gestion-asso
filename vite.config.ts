import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Chemins absolus par défaut : indispensable pour recharger une adresse comme /membres/123.
// Chemins relatifs seulement pour la variante à routage par # (VITE_HASH_ROUTER=1),
// qui peut être servie depuis n'importe quel sous-dossier.
export default defineConfig({
  base: process.env.VITE_HASH_ROUTER ? './' : '/',
  plugins: [react()],
});
