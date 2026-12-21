import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright 設定。
 * - tests/smoke：S0 的冒煙測試
 * - tests/e2e、tests/visual：S6 擁有（C4、C5、C6）
 * 用 `vite preview` 之前要先 build 太慢，所以測試直接起 dev server。
 */
/**
 * 測試用獨立 port，而且不重用既有伺服器：避免多個 worktree 同時跑 verify 時
 * 測到別人的 dev server（5173 留給開發用）。可用 E2E_PORT 改。
 */
const PORT = Number(process.env.E2E_PORT ?? 47173);

export default defineConfig({
  testDir: 'tests',
  testMatch: ['smoke/**/*.spec.ts', 'e2e/**/*.spec.ts', 'visual/**/*.spec.ts'],
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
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
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
