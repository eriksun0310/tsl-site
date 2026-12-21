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
 * 沒指定 E2E_PORT 時，在 47173 起的範圍找一個沒人用的 port；找到後寫回 process.env，
 * 讓 Playwright 的 worker（會重新讀這個設定檔、繼承環境變數）用同一個 port。
 */
/** 在某個位址 listen 看看；位址本身不存在（例如沒有 IPv6）就當作沒人用 */
function canListen(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', (e: NodeJS.ErrnoException) => resolve(e.code === 'EADDRNOTAVAIL' || e.code === 'EAFNOSUPPORT'));
    srv.listen(port, host, () => srv.close(() => resolve(true)));
  });
}
/**
 * macOS 上有人只占 127.0.0.1 或 ::1 時，listen 到萬用位址仍會成功，
 * 所以 vite 會用到的兩個 localhost 位址都要試。
 */
async function isFree(port: number): Promise<boolean> {
  return (await canListen(port, '127.0.0.1')) && (await canListen(port, '::1'));
}
async function pickPort(): Promise<number> {
  if (process.env.E2E_PORT) return Number(process.env.E2E_PORT);
  // 從 47173 起的 200 個 port 裡找；起點依 pid 錯開，兩個 session 同時跑時比較不會搶同一個
  const start = process.pid % 200;
  for (let i = 0; i < 200; i++) {
    const p = 47173 + ((start + i) % 200);
    if (await isFree(p)) return p;
  }
  throw new Error('47173–47372 都被占用了，請用 E2E_PORT 指定');
}
const PORT = await pickPort();
process.env.E2E_PORT = String(PORT);

export default defineConfig({
  testDir: 'tests',
  testMatch: ['smoke/**/*.spec.ts', 'e2e/**/*.spec.ts', 'visual/**/*.spec.ts'],
  fullyParallel: true,
  // 多個 session 同時跑時機器負載很高（load 15 以上），worker 太多會讓 dev server 第一次編譯逾時
  workers: process.env.E2E_WORKERS ? Number(process.env.E2E_WORKERS) : 4,
  // 預設 30 秒在高負載下不夠（冒煙測試第一次 page.goto 就要等 dev server 編譯）
  timeout: 90_000,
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
    // --bypass-lock：Vite 預設同一個專案只准一個 dev server；測試用自己的 port，不跟開發中的 5173 衝突
    command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
