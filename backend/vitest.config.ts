import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('../', import.meta.url)),
  resolve: {
    alias: {
      vitest: fileURLToPath(new URL('./node_modules/vitest/dist/index.js', import.meta.url)),
      typescript: fileURLToPath(new URL('./node_modules/typescript/lib/typescript.js', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
  },
});
