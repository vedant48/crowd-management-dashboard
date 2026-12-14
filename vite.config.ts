import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from a GitHub Pages project path, so assets resolve relative to it.
export default defineConfig({
  base: './',
  plugins: [react()],
});
