import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/leoeatle-particle-chamber/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        reference: resolve(import.meta.dirname, 'reference.html'),
      },
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
