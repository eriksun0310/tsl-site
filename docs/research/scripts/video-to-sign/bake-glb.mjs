// 用法：node bake-glb.mjs <sign.json> <輸出.glb> [fps=30]
// 把動作烘成帶動畫的 GLB（需開發伺服器 5173；原理見 src/player/harness/bake.ts）。
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('@playwright/test');
const [signFile, out, fps = '30'] = process.argv.slice(2);
const sign = JSON.parse(readFileSync(signFile, 'utf8'));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 200)));
await p.goto('http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=top&bake=1');
await p.waitForFunction(() => document.body.dataset.ready && window.__bake, null, { timeout: 90000 });
await p.evaluate((s) => { window.__player.load({ kind: 'sign', sign: s }, { autoplay: false }); return new Promise((r) => setTimeout(r, 80)); }, sign);
const b64 = await p.evaluate(([f, d]) => window.__bake(f, d), [+fps, sign.motion.timing.duration]);
writeFileSync(out, Buffer.from(b64, 'base64'));
console.log('寫出', out, (b64.length * 0.75 / 1048576).toFixed(1), 'MB');
await b.close();
