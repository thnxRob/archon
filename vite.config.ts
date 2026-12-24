import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the same build works at / and at a GitHub Pages subpath such as /archon/.
  base: './',
  server: { host: '0.0.0.0', port: 5173 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
