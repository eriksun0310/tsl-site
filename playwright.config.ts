import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright 設定。
 * - tests/smoke：S0 的冒煙測試
 * - tests/e2e、tests/visual：S6 擁有（C4、C5、C6）
 * 用 `vite preview` 之前要先 build 太慢，所以測試直接起 dev server。
 */
export default defineConfig({
  testDir: 'tests',
  testMatch: ['smoke/**/*.spec.ts', 'e2e/**/*.spec.ts', 'visual/**/*.spec.ts'],
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // C6：手機尺寸 390×844。S6 在 e2e 加測試時自動兩種尺寸都跑
    {
      name: 'mobile',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
