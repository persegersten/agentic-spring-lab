import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.mjs',
  // These scenarios require the test-only fixture controller and separate local servers.
  testIgnore: ['**/status.spec.mjs', '**/sequential-flags.spec.mjs', '**/flag-recovery.spec.mjs', '**/final-flag.spec.mjs', '**/match-limit.spec.mjs', '**/laser-theft.spec.mjs'],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? 'line' : [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:5173',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: '../scripts/local-dev/start-backend.sh in-memory deterministic-e2e',
      url: 'http://127.0.0.1:8080/games/running',
      env: { WRECKAGE_GAMES_MAX_CONCURRENT: '200' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
