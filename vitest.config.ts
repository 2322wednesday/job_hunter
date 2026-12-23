import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // the generators of the games are tested over thousands of plays, on slow build machines too
    testTimeout: 30_000,
  },
});
