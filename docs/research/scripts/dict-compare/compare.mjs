// 逐格對照：台灣手語線上辭典影片 vs 我們的 3D。左＝辭典（只截圖存暫存資料夾，不進 repo），右＝我們的對方視角。
// 用法：node compare.mjs <輸出資料夾> <單元檔名 例如 unit-01.json> <詞 id> [格數=10]
// 前提：開發伺服器 5173 在跑。辭典影片只拿來對照，不下載、不轉成動作資料（見 CLAUDE.md）。
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const [out, file, id, nArg] = process.argv.slice(2);
const N = +(nArg ?? 10);
mkdirSync(out, { recursive: true });
const sign = JSON.parse(readFileSync(`${repo}/src/content/signs/${file}`, 'utf8')).find((s) => s.id === id);
const dictId = /word\/(\d+)/.exec(sign.source ?? '')?.[1];
if (!dictId) throw new Error(`${id} 沒有辭典連結：${sign.source}`);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
// 1. 辭典：影片逐格
const dp = await ctx.newPage();
await dp.goto(`https://twtsl.ccu.edu.tw/word/${dictId}/x`, { waitUntil: 'domcontentloaded' });
await dp.waitForSelector('video', { timeout: 30000 });
await dp.waitForFunction(() => document.querySelector('video').readyState >= 2, null, { timeout: 30000 });
const dur = await dp.evaluate(() => { const v = document.querySelector('video'); v.pause(); v.muted = true; return v.duration; });
const video = dp.locator('video');
for (let k = 0; k < N; k++) {
  const t = dur * (0.12 + (0.76 * k) / (N - 1));
  await dp.evaluate((t) => new Promise((r) => { const v = document.querySelector('video'); v.onseeked = () => r(); v.currentTime = t; }), t);
  await dp.waitForTimeout(150);
  await video.screenshot({ path: `${out}/${id}-dict${k}.png` });
}
// 2. 我們的 3D
const page = await ctx.newPage();
await page.goto(`http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=top`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const tm = sign.motion.timing;
for (let k = 0; k < N; k++) {
  const t = tm.duration * (0.12 + (0.76 * k) / (N - 1));
  await page.evaluate(async ([s, t]) => { const p = window.__player; if (!window.__loaded) { p.load({ kind: 'sign', sign: s }, { autoplay: false }); window.__loaded = 1; await new Promise((r) => setTimeout(r, 40)); } p.seek(t); window.__clock.tick(0); }, [sign, t]);
  await page.waitForTimeout(100);
  await page.locator('[data-testid="shot-front"]').screenshot({ path: `${out}/${id}-ours${k}.png` });
}
await browser.close();
console.log('ok', id, '辭典影片長', dur.toFixed(2), '我們', tm.duration);
