/**
 * 用真的 SignPlayerView 檢查：手機 390×844 能載入、能播、兩視角上下排；句子連播的幾格畫面。
 *
 * 執行（先開開發伺服器）：
 *   npx vite --port 5191 --strictPort &
 *   npx tsx src/player/tools/check-view.ts [輸出資料夾] [網址]
 */
import { chromium, devices } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.argv[2] ?? 'test-results/player-check');
const BASE = process.argv[3] ?? 'http://localhost:5191';

type W = { __player: { getState(): { status: string; time: number; playing: boolean; wordIndex: number; duration: number }; pause(): void; seek(t: number): void } };
const state = (page: Page) => page.evaluate(() => (window as unknown as W).__player.getState());

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const errors: string[] = [];

  // 手機
  const phone = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await phone.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const progress: string[] = [];
  page.on('console', (m) => progress.push(m.text()));
  const t0 = Date.now();
  await page.goto(`${BASE}/src/player/harness/index.html?mode=view&word=ta`);
  await page.waitForSelector('[data-testid="sign-player"][data-status="ready"]', { timeout: 60_000 });
  const loadMs = Date.now() - t0;
  const a = await state(page);
  await page.waitForTimeout(1500);
  const b = await state(page);
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll('[data-view]')].map((f) => {
      const r = f.getBoundingClientRect();
      return { view: (f as HTMLElement).dataset.view, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    }),
  );
  // 量 3 秒內的影格數
  // 字串形式：tsx 會替具名函式加 __name()，瀏覽器裡沒有
  const fps = (await page.evaluate(
    `new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 3000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - s)); }; requestAnimationFrame(f); })`,
  )) as number;
  await page.screenshot({ path: join(OUT, 'mobile-390.png'), fullPage: true });
  await page.getByRole('button', { name: '眼睛' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, 'mobile-390-eyes.png'), fullPage: true });
  console.log('手機：載入', loadMs, 'ms；時間', a.time.toFixed(2), '→', b.time.toFixed(2), '；播放中', b.playing, '；fps', fps.toFixed(1));
  console.log('手機版面：', JSON.stringify(boxes));

  // 句子連播（桌機）
  const desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await desk.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(`${BASE}/src/player/harness/index.html?mode=view&sentence=ta,wo,ni&speed=normal`);
  await p2.waitForSelector('[data-testid="sign-player"][data-status="ready"]', { timeout: 60_000 });
  await p2.evaluate(() => (window as unknown as W).__player.pause());
  const dur = (await state(p2)).duration;
  for (const t of [1.0, 1.65, 2.2, 2.85, 3.4, dur - 1.2]) {
    await p2.evaluate((tt) => (window as unknown as W).__player.seek(tt), t);
    await p2.waitForTimeout(120);
    await p2.locator('[data-testid="sign-player"]').screenshot({ path: join(OUT, `sentence-${t.toFixed(2)}.png`) });
  }
  console.log('句子長度', dur.toFixed(2), '秒');
  await browser.close();
  if (errors.length) console.log('頁面錯誤：', errors);
  console.log(`寫到 ${OUT}`);
}

void main();
