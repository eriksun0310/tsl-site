// 用法：node preview.mjs <sign.json> <輸出資料夾> <t1> <t2> ...
// 在開發伺服器（5173）的測試頁載入該動作，於指定時間截「對方視角」定格圖。
// 再用 ffmpeg 與原影片同時間畫格並排：見 README 第 5 步。
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('@playwright/test');
const [signFile, outDir, ...ts] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const sign = JSON.parse(readFileSync(signFile, 'utf8'));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
p.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 200)));
await p.goto('http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=top');
await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
await p.evaluate((s) => { window.__player.load({ kind: 'sign', sign: s }, { autoplay: false }); return new Promise(r => setTimeout(r, 80)); }, sign);
for (const t of ts) {
  await p.evaluate((t) => { window.__player.seek(+t); window.__clock.tick(0); }, t);
  await p.waitForTimeout(120);
  await p.locator('[data-testid="shot-front"]').screenshot({ path: `${outDir}/ours_${t}.png` });
}
await b.close(); console.log('ok', ts.length, '張');
