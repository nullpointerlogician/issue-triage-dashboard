import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: '/issue-triage-dashboard/',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    open: true,
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  plugins: [],
});
