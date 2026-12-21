/**
 * GOAL C7：首頁首次載入（不含 3D 模型）< 300 KB gzip。S6 合併 2 加進 `npm run verify`。
 *
 * 先 `vite build`，再讀 dist/index.html：把首頁一開就會載的本機檔案（module script、modulepreload、stylesheet）
 * 加上 index.html 本身，各自 gzip 後加總。另外檢查這些檔案裡沒有 three.js（WebGLRenderer 只能在上課頁才載）。
 * 外部字型（Google Fonts）不在本站、照 unicode-range 分段載，不算在內。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 300;
const dist = join(process.cwd(), 'dist');
const html = readFileSync(join(dist, 'index.html'));
const refs = [...html.toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="(\/[^"]+)"[^>]*>/g)]
  .filter((m) => /type="module"|rel="modulepreload"|rel="stylesheet"/.test(m[0]))
  .map((m) => m[1]!);

const kb = (n: number) => n / 1024;
let total = gzipSync(html).length;
const rows = [`  index.html  ${kb(total).toFixed(1)} KB`];
let hasThree = false;
for (const ref of refs) {
  const buf = readFileSync(join(dist, ref));
  const gz = gzipSync(buf).length;
  total += gz;
  rows.push(`  ${ref}  ${kb(gz).toFixed(1)} KB`);
  if (buf.includes('WebGLRenderer')) hasThree = true;
}
console.log(`首頁首次載入（gzip）：\n${rows.join('\n')}\n  合計 ${kb(total).toFixed(1)} KB（門檻 ${LIMIT_KB} KB）`);
let ok = true;
if (kb(total) >= LIMIT_KB) {
  console.error(`首頁超過 ${LIMIT_KB} KB gzip`);
  ok = false;
}
if (hasThree) {
  console.error('首頁載入的檔案裡有 three.js（應該只在上課頁動態載入）');
  ok = false;
}
if (!ok) process.exit(1);
console.log('C7 通過');
