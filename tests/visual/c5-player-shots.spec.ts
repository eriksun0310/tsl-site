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
import type { Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASELINE = join(dirname(fileURLToPath(import.meta.url)), 'baseline');
const WORDS = ['wo', 'ni', 'ta'] as const;
const VIEWS = ['front', 'mine'] as const;
/** 差多少算「不一樣的像素」（單通道 0–255） */
const CHANNEL_TOLERANCE = 24;
/** 不一樣的像素最多幾 % */
const MAX_DIFF_RATIO = 0.02;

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

/** 在瀏覽器裡比兩張 PNG：回傳不一樣像素的比例，並畫一張差異圖（紅色＝不一樣） */
async function comparePng(page: Page, actual: Buffer, expected: Buffer): Promise<{ ratio: number; diff: Buffer; size: string }> {
  const r = await page.evaluate(
    async ({ a, b, tol }) => {
      const load = async (b64: string) => {
        const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
        return createImageBitmap(blob);
      };
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = Math.min(ia.width, ib.width);
      const h = Math.min(ia.height, ib.height);
      const px = (img: ImageBitmap) => {
        const c = new OffscreenCanvas(w, h);
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, w, h).data;
      };
      const da = px(ia);
      const db = px(ib);
      const out = new OffscreenCanvas(w, h);
      const og = out.getContext('2d')!;
      const od = og.createImageData(w, h);
      let bad = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(Math.abs(da[i]! - db[i]!), Math.abs(da[i + 1]! - db[i + 1]!), Math.abs(da[i + 2]! - db[i + 2]!));
        const isBad = d > tol;
        if (isBad) bad++;
        const gray = (db[i]! + db[i + 1]! + db[i + 2]!) / 3;
        od.data[i] = isBad ? 255 : gray * 0.4 + 150;
        od.data[i + 1] = isBad ? 0 : gray * 0.4 + 150;
        od.data[i + 2] = isBad ? 0 : gray * 0.4 + 150;
        od.data[i + 3] = 255;
      }
      og.putImageData(od, 0, 0);
      const png = await out.convertToBlob({ type: 'image/png' });
      const bytes = new Uint8Array(await png.arrayBuffer());
      let s = '';
      for (const x of bytes) s += String.fromCharCode(x);
      const sizeNote = ia.width === ib.width && ia.height === ib.height ? `${w}×${h}` : `實際 ${ia.width}×${ia.height}／基準 ${ib.width}×${ib.height}`;
      return { ratio: bad / (w * h), diff: btoa(s), size: sizeNote, sameSize: ia.width === ib.width && ia.height === ib.height };
    },
    { a: actual.toString('base64'), b: expected.toString('base64'), tol: CHANNEL_TOLERANCE },
  );
  expect(r.sameSize, `圖片大小不同：${r.size}`).toBe(true);
  return { ratio: r.ratio, diff: Buffer.from(r.diff, 'base64'), size: r.size };
}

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
        expect(ratio, `${word} ${view} 跟 ${base} 基準圖差 ${pct}%（門檻 ${MAX_DIFF_RATIO * 100}%）`).toBeLessThan(MAX_DIFF_RATIO);
      }
    }
  });
}
