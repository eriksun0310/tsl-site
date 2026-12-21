import { defineConfig, devices } from '@playwright/test';
import { createServer } from 'node:net';

/**
 * Playwright 設定。
 * - tests/smoke：S0 的冒煙測試
 * - tests/e2e、tests/visual：S6 擁有（C4、C5、C6）
 * 用 `vite preview` 之前要先 build 太慢，所以測試直接起 dev server。
 */
/**
 * 測試用獨立 port，而且不重用既有伺服器：避免多個 worktree 同時跑 verify 時
 * 測到別人的 dev server（5173 留給開發用）。
 * 沒指定 E2E_PORT 時，從 47173 往上找第一個沒人用的 port；找到後寫回 process.env，
 * 讓 Playwright 的 worker（會重新讀這個設定檔、繼承環境變數）用同一個 port。
 */
async function isFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    // 不指定 host：跟 vite 一樣同時檢查 IPv4／IPv6
    srv.listen(port, () => srv.close(() => resolve(true)));
  });
}
async function pickPort(): Promise<number> {
  if (process.env.E2E_PORT) return Number(process.env.E2E_PORT);
  for (let p = 47173; p < 47273; p++) if (await isFree(p)) return p;
  throw new Error('47173–47272 都被占用了，請用 E2E_PORT 指定');
}
const PORT = await pickPort();
process.env.E2E_PORT = String(PORT);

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
