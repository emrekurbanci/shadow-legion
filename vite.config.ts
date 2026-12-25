import { defineConfig } from 'vitest/config';

// İki oyun, tek site: Gölge Lejyonu kökte, Shadowfall Arena /arena/ altında. Portal paketinde yalnızca GAME.
const GAMES: Record<string, string> = { main: 'index.html', arena: 'arena/index.html' };
const only = process.env.GAME;
// Portal paketi CrazyGames'in betiğiyle konuşur (arena/src/portal.ts)
const portal = process.env.PORTAL === '1';

export default defineConfig({
  base: '/shadow-legion/',
  define: { __PORTAL__: JSON.stringify(portal) },
  // Gizlilik sayfası ve sitenin öteki dosyaları pakete girmez
  publicDir: portal ? false : 'public',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: only ? { [only]: GAMES[only] } : GAMES,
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
