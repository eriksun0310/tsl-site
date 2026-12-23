// 逐格對照：台灣手語線上辭典影片 vs 我們的 3D。辭典影片只拿來對照（截圖存暫存資料夾，不進 repo、不下載影片、不轉成動作資料，見 CLAUDE.md）。
// 用法：node compare.mjs <輸出資料夾> <單元檔名 例如 unit-01.json> <詞 id，可用逗號接多個> [格數=10]
// 之後：python3 sheet.py <輸出資料夾> <詞 id>  拼成一張「左＝辭典、右＝我們」的對照圖來看。
// 前提：開發伺服器 http://localhost:5173 在跑（沒有就 npm run dev）。
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const [out, file, ids, nArg] = process.argv.slice(2);
const N = +(nArg ?? 10);
mkdirSync(out, { recursive: true });
const signs = JSON.parse(readFileSync(`${repo}/src/content/signs/${file}`, 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
const ours = await ctx.newPage();
await ours.goto('http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=top');
await ours.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const dp = await ctx.newPage();
for (const id of ids.split(',')) {
  try {
    const sign = signs.find((s) => s.id === id);
    if (!sign?.motion) throw new Error('找不到這個詞或沒有動作');
    const dictId = /word\/(\d+)/.exec(JSON.stringify(sign.source ?? ''))?.[1];
    if (!dictId) throw new Error('沒有辭典連結');
    // 辭典影片逐格
    await dp.goto(`https://twtsl.ccu.edu.tw/word/${dictId}/x`, { waitUntil: 'domcontentloaded' });
    await dp.waitForSelector('video', { timeout: 30000 });
    await dp.waitForFunction(() => document.querySelector('video').readyState >= 2, null, { timeout: 30000 });
    const dur = await dp.evaluate(() => { const v = document.querySelector('video'); v.pause(); v.muted = true; return v.duration; });
    for (let k = 0; k < N; k++) {
      const t = dur * (0.12 + (0.76 * k) / (N - 1));
      await dp.evaluate((t) => new Promise((r) => { const v = document.querySelector('video'); v.onseeked = () => r(); v.currentTime = t; }), t);
      await dp.waitForTimeout(150);
      await dp.locator('video').first().screenshot({ path: `${out}/${id}-dict${k}.png` });
    }
    // 我們的 3D（每個詞重新載入）
    const tm = sign.motion.timing;
    await ours.evaluate(([s]) => { window.__player.load({ kind: 'sign', sign: s }, { autoplay: false }); return new Promise((r) => setTimeout(r, 60)); }, [sign]);
    for (let k = 0; k < N; k++) {
      const t = tm.duration * (0.12 + (0.76 * k) / (N - 1));
      await ours.evaluate((t) => { window.__player.seek(t); window.__clock.tick(0); }, t);
      await ours.waitForTimeout(100);
      await ours.locator('[data-testid="shot-front"]').screenshot({ path: `${out}/${id}-ours${k}.png` });
    }
    console.log('ok', id, '辭典影片長', dur.toFixed(2), '我們', tm.duration);
  } catch (e) {
    console.log('失敗', id, String(e.message ?? e).split('\n')[0]);
  }
}
await browser.close();
