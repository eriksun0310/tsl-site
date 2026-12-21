/**
 * 手機效能與載入進度檢查（GOAL A15），會自己判斷成敗，失敗時結束碼 1。
 *
 *   npx vite --port 5191 --strictPort &
 *   npx tsx src/player/tools/check-mobile.ts [網址，預設 http://localhost:5191]
 *
 * 環境：Pixel 7 390×844、CPU 降速 4 倍、網路模擬慢速 4G（預設 1.6 Mbps，MBPS 可改；開發伺服器不打包，模組很多，量 build 結果請用 vite preview），軟體繪圖（無頭瀏覽器沒有 GPU，
 * 比真手機的 GPU 慢很多，所以門檻訂得保守（預設 12））。
 * 檢查：
 *   1. 載入中畫面上看得到「角色載入中… N%」，而且至少出現過兩種不同的百分比（有在動）
 *   2. 載入完成後文字消失、狀態 ready、時間在走
 *   3. 兩視角上下排、都在 390 寬以內（不橫向捲動）
 *   4. 播放 3 秒的影格率 ≥ MIN_FPS
 */
import { chromium, devices } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:5191';
const MIN_FPS = Number(process.env.MIN_FPS ?? 12);
const fails: string[] = [];
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? '通過' : '失敗'}：${msg}`);
  if (!ok) fails.push(msg);
};

async function main() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (Number(process.env.MBPS ?? 1.6) * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const t0 = Date.now();
  await page.goto(`${BASE}/src/player/harness/index.html?mode=view&word=ta`, { waitUntil: 'commit' });
  // 每 100ms 取一次畫面上的載入文字
  const seen = new Set<string>();
  let loadMs = 0;
  for (let i = 0; i < 2400; i++) {
    const r = (await page.evaluate(
      `(() => { const t = document.body.innerText.match(/角色載入中… ?\\d+%/); const s = document.querySelector('[data-testid="sign-player"]'); return { text: t ? t[0] : '', status: s ? s.dataset.status : '' }; })()`,
    )) as { text: string; status: string };
    if (r.text) seen.add(r.text);
    if (r.status === 'ready') {
      loadMs = Date.now() - t0;
      break;
    }
    await page.waitForTimeout(100);
  }
  console.log('看到的載入文字：', [...seen].join(' → ') || '（無）', `；載入 ${loadMs} ms`);
  check(loadMs > 0, '角色在 4 分鐘內載入完成');
  const percents = new Set([...seen].map((s) => s.match(/\d+/)![0]));
  check(percents.size >= 2, '載入中畫面看得到百分比，且至少有兩種不同的值');

  const text = await page.evaluate(`document.body.innerText`) as string;
  check(!/角色載入中/.test(text), '載入完成後載入文字消失');
  const a = (await page.evaluate(`window.__player.getState().time`)) as number;
  await page.waitForTimeout(2000);
  const b = (await page.evaluate(`window.__player.getState().time`)) as number;
  check(b !== a, `載入後時間在走（${a.toFixed(2)} → ${b.toFixed(2)}）`);

  const boxes = (await page.evaluate(
    `[...document.querySelectorAll('[data-view]')].map((f) => { const r = f.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, right: r.right }; })`,
  )) as { x: number; y: number; w: number; right: number }[];
  check(boxes.length === 2 && boxes[1]!.y > boxes[0]!.y && Math.abs(boxes[1]!.x - boxes[0]!.x) < 2, '兩視角上下排');
  check(boxes.every((x) => x.right <= 390.5), '兩視角都在 390 寬以內');

  const fps = (await page.evaluate(
    `new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 3000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - s)); }; requestAnimationFrame(f); })`,
  )) as number;
  console.log('fps', fps.toFixed(1));
  check(fps >= MIN_FPS, `播放 fps ${fps.toFixed(1)} ≥ ${MIN_FPS}（CPU 降速 4 倍、軟體繪圖）`);
  check(errors.length === 0, `沒有頁面錯誤${errors.length ? '：' + errors.join('；') : ''}`);
  await browser.close();
  if (fails.length) {
    console.log(`\n${fails.length} 項失敗`);
    process.exit(1);
  }
  console.log('\n全部通過');
}

void main();
