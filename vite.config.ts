/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Relative asset paths so the same build works in the browser and inside the Android (Capacitor) wrapper.
  base: './',
  resolve: {
    alias: {
      // The sample orchid collection exists only in the test-website build (`--mode demo`).
      // Every other build gets an empty stand-in, so none of its code or photos ship.
      '@sample': here(mode === 'demo' ? './src/sample/entry.ts' : './src/sample/entry.disabled.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // Screen tests type into many fields; with ~20 test files running in parallel the
    // default 5 s per test was occasionally too tight (timeouts, never wrong results).
    testTimeout: 15_000,
  },
}));
