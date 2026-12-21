import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Runs the frontend's real API layer against a live backend. See tests/contract/README.md.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { environment: 'jsdom', globals: true, include: ['tests/contract/**/*.test.js'], testTimeout: 30000, hookTimeout: 60000 },
});
