import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // Rules tests need the Firestore emulator: run them via `npm run test:rules`.
    exclude: process.env.FIRESTORE_EMULATOR_HOST ? [] : ['tests/rules/**'],
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
