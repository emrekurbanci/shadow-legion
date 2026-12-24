import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/shadow-legion/',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      // İki oyun, tek site: Gölge Lejyonu kökte, Shadowfall Arena /arena/ altında
      input: { main: 'index.html', arena: 'arena/index.html' },
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          return undefined;
        },
      },
    },
  },
  server: { host: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
