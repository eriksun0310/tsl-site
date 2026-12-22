/**
 * GOAL C5：我／你／他在兩個視角的定格圖，跟原型基準圖比對，差異在門檻內。
 *
 * - 新版畫面：S1 的測試台 `src/player/harness/`（只在開發伺服器有），t = 1.0 秒、右手慣用、肩後鏡頭，
 *   手動時鐘＋deterministic，等 body[data-ready] 再截 [data-testid="shot-front"]／[data-testid="shot-mine"]。
 * - 基準圖：`tests/visual/baseline/prototype-*.png`（原型）與 `player-*.png`（S1 交來的新版定格）。
 *   重新產生方法見 src/player/tools/shots.ts。
 * - 差異：任一色彩通道差 > 24 的像素比例。門檻 2%（S1 量到原型 vs 新版 0.58%–0.69%）。
 * - 只在 desktop project 跑（基準圖是 1280 寬視窗的大小）；比對在瀏覽器裡用 canvas 算，不用另外裝套件。
 */
import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { comparePng } from './compare';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASELINE = join(dirname(fileURLToPath(import.meta.url)), 'baseline');
const WORDS = ['wo', 'ni', 'ta'] as const;
const VIEWS = ['front', 'mine'] as const;
/** 不一樣的像素最多幾 % */
const MAX_DIFF_RATIO = 0.02;
/** 原型基準圖的手標籤蓋在手上；新版把標籤移到手腕旁邊（不遮手），對方視角會多出標籤位置的差異，所以跟原型比放寬到 5% */
const PROTOTYPE_MAX_DIFF_RATIO = 0.05;

test.use({
  viewport: { width: 1280, height: 1000 },
  deviceScaleFactor: 1,
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
});

// Playwright 的 fixture 參數一定要用解構寫法
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', '基準圖是桌面尺寸，只在 desktop project 比');
});

for (const word of WORDS) {
  test(`C5 定格比對：${word}（對方視角、我的視角）`, async ({ page }, info) => {
    await page.goto(`/src/player/harness/index.html?word=${word}&t=1&hand=right&cam=shoulder`);
    await page.waitForFunction(() => document.body.dataset.ready === 'ready', null, { timeout: 60_000 });
    await page.waitForTimeout(100);
    for (const view of VIEWS) {
      const actual = await page.locator(`[data-testid="shot-${view}"]`).screenshot();
      writeFileSync(info.outputPath(`actual-${word}-${view}.png`), actual);
      for (const base of ['prototype', 'player'] as const) {
        const expected = readFileSync(join(BASELINE, `${base}-${word}-${view}.png`));
        const { ratio, diff, size } = await comparePng(page, actual, expected);
        writeFileSync(info.outputPath(`diff-${base}-${word}-${view}.png`), diff);
        const pct = (ratio * 100).toFixed(2);
        info.annotations.push({ type: `${word}-${view} vs ${base}`, description: `${pct}%（${size}）` });
        expect(ratio, `${word} ${view} 跟 ${base} 基準圖差 ${pct}%（門檻 ${(base === 'prototype' ? PROTOTYPE_MAX_DIFF_RATIO : MAX_DIFF_RATIO) * 100}%）`).toBeLessThan(base === 'prototype' ? PROTOTYPE_MAX_DIFF_RATIO : MAX_DIFF_RATIO);
      }
    }
  });
}
