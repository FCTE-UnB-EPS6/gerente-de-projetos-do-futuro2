/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `base` relativo funciona tanto em `/` quanto em subcaminhos como o GitHub Pages
// (https://<usuario>.github.io/<repo>/). Sobrescreva com VITE_BASE se precisar.
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react()],
  server: {
    port: 5173,
    // Em dev, `/api/*` vai para a API FastAPI local (make run).
    proxy: { '/api': { target: 'http://localhost:8000', rewrite: (p) => p.replace(/^\/api/, '') } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
