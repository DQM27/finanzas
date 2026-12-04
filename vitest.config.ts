import { defineConfig } from 'vitest/config';

/** Tests del núcleo (dominio, aplicación, adaptadores y formato). Sin Angular. */
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
