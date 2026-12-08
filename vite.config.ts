/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Chemins relatifs : le build fonctionne à la racine d'un site comme sous un sous-chemin
  // (GitHub Pages ou GitLab Pages d'un projet), sans configuration propre à l'hébergeur.
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['src/test-setup.ts'],
  },
});
