/**
 * 表情定格截圖（GOAL A6）：疑問（是非／wh）、否定、強調 + 中性對照，對方視角（看得到臉）。
 * 輸出 expression-<表情>.png，每張是臉部特寫（3 倍解析度）。
 *
 *   npx vite --port 5191 --strictPort &
 *   npx tsx src/player/tools/expression-shots.ts [輸出資料夾，預設 tests/visual/baseline] [網址]
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.argv[2] ?? 'tests/visual/baseline');
const BASE = process.argv[3] ?? 'http://localhost:5191';
// 時間點：搖頭（否定）和點頭（強調）要選在動作最大的瞬間
const SHOTS = [
  { expr: 'neutral', t: 1.0 },
  { expr: 'question-yn', t: 1.0 },
  { expr: 'question-wh', t: 1.0 },
  { expr: 'negation', t: 1.15 },
  { expr: 'emphasis', t: 1.1 },
] as const;

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 3 })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const s of SHOTS) {
    await page.goto(`${BASE}/src/player/harness/index.html?word=ni&t=${s.t}&expr=${s.expr}&cam=eyes`);
    await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60_000 });
    await page.waitForTimeout(100);
    // 臉部特寫：取畫面中央上方 200 × 200（角色頭在這裡），3 倍解析度
    const box = (await page.locator('[data-testid="shot-front"]').boundingBox())!;
    await page.screenshot({ path: join(OUT, `expression-${s.expr}.png`), clip: { x: box.x + 163, y: box.y + 20, width: 200, height: 160 } });
  }
  await browser.close();
  if (errors.length) console.log('頁面錯誤：', errors);
  console.log(`截圖寫到 ${OUT}`);
}

void main();
