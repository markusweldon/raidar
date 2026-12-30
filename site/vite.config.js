import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  base: process.env.BASE ?? '/',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
});
