/**
 * 編輯器截圖與自我檢查（Playwright，不進 verify）：
 *   npx vite --port 5192 --strictPort &
 *   npx tsx tools/pose-editor/shots.ts [輸出資料夾，預設 tools/pose-editor/shots] [網址，預設 http://localhost:5192]
 * 流程：讀入「我」→ 停在到位格 → 截圖 → 拉位置、手指、手形拉桿 → 再截圖，
 * 並比對「對方視角」「我的視角」兩個畫布的像素，拉桿動了兩邊都要變，否則結束碼 1。
 */
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.argv[2] ?? 'tools/pose-editor/shots');
const BASE = process.argv[3] ?? 'http://localhost:5192';
mkdirSync(OUT, { recursive: true });

const canvas = (page: Page, v: 'front' | 'mine') => page.locator(`[data-testid="player-canvas-${v}"]`);
const grab = async (page: Page, v: 'front' | 'mine') => (await canvas(page, v).screenshot()).toString('base64');
const setRange = async (page: Page, id: string, value: number) => {
  await page.locator(`[data-testid="${id}"]`).fill(String(value));
  await page.waitForTimeout(350);
};

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/tools/pose-editor/index.html`);
await page.waitForFunction(() => document.querySelectorAll('[data-testid="pick-sign"] option').length > 3, null, { timeout: 30_000 });
await page.selectOption('[data-testid="pick-sign"]', 'wo');
await page.waitForFunction(() => document.querySelector('[data-testid="sign-player"]')?.getAttribute('data-status') === 'ready', null, { timeout: 60_000 });
await page.click('[data-testid="r-key-4"]'); // 停住的那一格
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, 'editor-wo-before.png') });
const before = { front: await grab(page, 'front'), mine: await grab(page, 'mine') };

let failed = false;
const check = async (what: string, id: string, value: number) => {
  const prev = { front: await grab(page, 'front'), mine: await grab(page, 'mine') };
  await setRange(page, id, value);
  const now = { front: await grab(page, 'front'), mine: await grab(page, 'mine') };
  const f = prev.front !== now.front;
  const m = prev.mine !== now.mine;
  console.log(`${f && m ? 'OK  ' : 'FAIL'} ${what}：對方視角${f ? '變了' : '沒變'}、我的視角${m ? '變了' : '沒變'}`);
  if (!(f && m)) failed = true;
};
await check('手往左右移', 'r-pos-0', 0.1);
await check('手往上移', 'r-pos-1', 0.05);
await check('手指方向轉向', 'r-az', 40);
await check('手掌翻轉', 'r-roll', 120);
await check('食指指根彎曲（分節）', 'r-index-0', 0.2);
await page.screenshot({ path: join(OUT, 'editor-wo-after.png') });
await canvas(page, 'front').screenshot({ path: join(OUT, 'wo-after-front.png') });
await canvas(page, 'mine').screenshot({ path: join(OUT, 'wo-after-mine.png') });
const after = { front: await grab(page, 'front'), mine: await grab(page, 'mine') };
console.log(before.front !== after.front && before.mine !== after.mine ? 'OK   整體前後兩視角都不同' : 'FAIL 整體沒變');

// 輔助手（左手）：切到左手 tab，調一下位置
await page.click('[data-testid="tab-left"]');
await page.click('[data-testid="l-key-3"]');
await check('左手位置', 'l-pos-0', 0.2);
await page.screenshot({ path: join(OUT, 'editor-left-hand.png') });

console.log(await page.locator('[data-testid="valid"], [data-testid="issues"]').first().innerText());
if (errors.length) console.log('頁面錯誤：', errors);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
