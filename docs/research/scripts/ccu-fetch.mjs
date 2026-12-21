// 逐一查中正大學台灣手語線上辭典（只讀文字 API），可中斷續跑
// 用法：node ccu-fetch.mjs   （進度存在 ../.ccu-progress.json）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const R = path.join(here, '..');
const BASE = 'https://twtsl.ccu.edu.tw';
const PROG = path.join(R, '.ccu-progress.json');
const SEED = '/Users/jiayu/Library/Application Support/Claude/side-session-notes/local_0632eca5-167a-4786-aade-6db6fd294336/S5-generator/cache.json';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = () => sleep(250 + Math.random() * 150);

let P = { search: {}, detail: {}, sent: {} };
if (fs.existsSync(PROG)) P = JSON.parse(fs.readFileSync(PROG, 'utf8'));
else if (fs.existsSync(SEED)) { // 用舊快取當種子（只讀）
  const s = JSON.parse(fs.readFileSync(SEED, 'utf8'));
  P = { search: s.search ?? {}, detail: s.detail ?? {}, sent: s.sent ?? {} };
}
const save = () => { fs.writeFileSync(PROG + '.tmp', JSON.stringify(P)); fs.renameSync(PROG + '.tmp', PROG); };

async function get(p) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(BASE + p, { signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
    } catch {}
    await sleep(1000 * (i + 1));
  }
  return undefined; // 失敗（不寫入快取，下次再試）
}
const base = (n) => n.replace(/_[A-Za-z0-9]+$/, '');

const moe = JSON.parse(fs.readFileSync(path.join(R, 'moe-words.json'), 'utf8'));
const words = [...new Set(moe.filter((x) => x.常用).map((x) => x.詞))];
console.log('常用詞形', words.length);
let n = 0;
for (const w of words) {
  if (P.search[w] === undefined || P.search[w] === null) {
    let all = [];
    for (let page = 1; page <= 5; page++) {
      const r = await get(`/api/manualSearch?name=${encodeURIComponent(w)}&lang=zh&page=${page}&pageSize=50`);
      await gap();
      if (r === undefined) { all = null; break; }
      const rec = r.Record ?? [];
      all.push(...rec);
      if (rec.length < 50) break;
    }
    if (all === null) { console.log('搜尋失敗', w); continue; }
    P.search[w] = all;
  }
  const recs = (P.search[w] ?? []).filter((x) => base(x.name) === w);
  for (const rec of recs) {
    if (P.detail[rec.id] === undefined || P.detail[rec.id] === null) {
      const d = await get(`/api/querySearch?id=${rec.id}&lang=zh`); await gap();
      if (d !== undefined) P.detail[rec.id] = d.Record?.[0] ?? false;
    }
    if (P.sent[rec.id] === undefined) {
      const s = await get(`/api/sentence?id=${rec.id}&lang=zh`); await gap();
      if (s !== undefined) P.sent[rec.id] = s.Record ?? [];
    }
  }
  if (++n % 50 === 0) { save(); console.log(n, '/', words.length, w); }
}
save();
console.log('完成');
