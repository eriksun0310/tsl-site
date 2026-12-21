/**
 * GOAL C5（表情）＋ A6 的畫面證據（S6 合併 2）。
 *
 * - 測試台：`/src/player/harness/index.html?word=ni&t=…&expr=…&cam=eyes`，截對方視角的臉部特寫
 *   （取法跟 S1 的 `src/player/tools/expression-shots.ts` 一樣：框左上 +163、+20，200×160，3 倍解析度）。
 * - 跟基準圖 `tests/visual/baseline/expression-*.png` 比，差異 < 2%（同 C5 的定義）。
 * - 每種表情都要跟「中性」看得出差別（不一樣的像素 > 0.3%），證明表情真的有畫出來，
 *   （同一格重畫兩次差 0.00%，沒有雜訊；開心最淡，約 0.46%，其他 1%–4%）
 *   包含 S5b 用到的開心／難過／驚訝。
 * - 只在 desktop project 跑。
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { comparePng } from './compare';

const BASELINE = join(dirname(fileURLToPath(import.meta.url)), 'baseline');
/** 搖頭（否定）和點頭（強調）選在動作最大的瞬間 */
const SHOTS = [
  { expr: 'neutral', t: 1.0, label: '中性' },
  { expr: 'question-yn', t: 1.0, label: '是非問' },
  { expr: 'question-wh', t: 1.0, label: 'wh 問句' },
  { expr: 'negation', t: 1.15, label: '否定' },
  { expr: 'emphasis', t: 1.1, label: '強調' },
  { expr: 'happy', t: 1.0, label: '開心' },
  { expr: 'sad', t: 1.0, label: '難過' },
  { expr: 'surprised', t: 1.0, label: '驚訝' },
] as const;
const MAX_DIFF_RATIO = 0.02;
const MIN_VS_NEUTRAL = 0.003;

test.use({
  viewport: { width: 1280, height: 1000 },
  deviceScaleFactor: 3,
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
});

// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', '基準圖是桌面尺寸，只在 desktop project 比');
});

async function faceShot(page: Page, expr: string, t: number): Promise<Buffer> {
  await page.goto(`/src/player/harness/index.html?word=ni&t=${t}&expr=${expr}&cam=eyes`);
  await page.waitForFunction(() => document.body.dataset.ready === 'ready', null, { timeout: 60_000 });
  await page.waitForTimeout(100);
  const box = (await page.locator('[data-testid="shot-front"]').boundingBox())!;
  return page.screenshot({ clip: { x: box.x + 163, y: box.y + 20, width: 200, height: 160 } });
}

test('C5 表情定格：跟基準圖一樣，而且每種表情都跟中性不同', async ({ page }, info) => {
  test.setTimeout(180_000);
  const shots = new Map<string, Buffer>();
  for (const s of SHOTS) {
    const actual = await faceShot(page, s.expr, s.t);
    shots.set(s.expr, actual);
    writeFileSync(info.outputPath(`actual-expression-${s.expr}.png`), actual);
    const file = join(BASELINE, `expression-${s.expr}.png`);
    if (!existsSync(file)) {
      // 照樣把其他表情截完（實際圖在 test-results），最後才算失敗
      expect.soft(existsSync(file), `缺基準圖 ${file}`).toBe(true);
      continue;
    }
    const { ratio, diff } = await comparePng(page, actual, readFileSync(file));
    writeFileSync(info.outputPath(`diff-expression-${s.expr}.png`), diff);
    const pct = (ratio * 100).toFixed(2);
    info.annotations.push({ type: `${s.label} vs 基準`, description: `${pct}%` });
    expect(ratio, `${s.label}跟基準圖差 ${pct}%（門檻 ${MAX_DIFF_RATIO * 100}%）`).toBeLessThan(MAX_DIFF_RATIO);
  }
  const neutral = shots.get('neutral')!;
  for (const s of SHOTS.slice(1)) {
    const { ratio } = await comparePng(page, shots.get(s.expr)!, neutral);
    const pct = (ratio * 100).toFixed(2);
    info.annotations.push({ type: `${s.label} vs 中性`, description: `${pct}%` });
    expect(ratio, `${s.label}跟中性只差 ${pct}%，表情沒有畫出來`).toBeGreaterThan(MIN_VS_NEUTRAL);
  }
});
