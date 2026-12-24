import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 150_000,
  retries: 0,
  // Yazılımla çizim işlemciyi doldurur: testler yan yana koşarsa birbirini yavaşlatır
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}/shadow-legion/`,
    viewport: { width: 540, height: 960 },
    launchOptions: {
      // Headless ortamda WebGL için yazılım (SwiftShader) kullanılır.
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    },
  },
  webServer: {
    command: `npm run preview`,
    url: `http://localhost:${PORT}/shadow-legion/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
