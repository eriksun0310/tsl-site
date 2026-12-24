// 影片 → 逐格手部（21 點，含公尺單位的 3D 世界座標）與臉部（52 個表情係數、頭部旋轉矩陣）偵測。
// 另外偵測身體姿態（肩、肘、腕、鼻；選用，放 pose_landmarker_full.task 即啟用），用來自動校準比例。
// 前提：MP_DIR 資料夾（放在專案外）已安裝 @mediapipe/tasks-vision，並放入 hand_landmarker.task、face_landmarker.task（見 README）。
// 用法：MP_DIR=... node detect.mjs <影片> <起秒> <迄秒> <fps> <輸出.json> [臉部裁切 x,y,w,h 比例，預設 0.34,0.05,0.31,0.55]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const [video, t0, t1, fps, out, crop = '0.34,0.05,0.31,0.55'] = process.argv.slice(2);
const MP = process.env.MP_DIR;
if (!MP || !existsSync(MP + '/hand_landmarker.task') || !existsSync(MP + '/face_landmarker.task')) throw new Error('請設定 MP_DIR，並放入 hand_landmarker.task 與 face_landmarker.task（見 README）');
for (const f of ['hand.html', 'face.html', 'pose.html']) copyFileSync(`${here}/${f}`, `${MP}/${f}`);
const dir = `${MP}/seq`, dirF = `${MP}/seqf`;
for (const d of [dir, dirF]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); }
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', t0, '-t', String(+t1 - +t0), '-i', video, '-vf', `fps=${fps}`, `${dir}/f_%04d.png`]);
const files = readdirSync(dir).sort();
// 臉部另外裁出來放大（臉在畫面裡很小時，整張圖偵測不到）
const [cx, cy, cw, ch] = crop.split(',').map(Number);
const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', video]).toString().trim().split(',').map(Number);
const [W, H] = probe;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', t0, '-t', String(+t1 - +t0), '-i', video, '-vf', `fps=${fps},crop=${Math.round(cw * W)}:${Math.round(ch * H)}:${Math.round(cx * W)}:${Math.round(cy * H)},scale=512:512`, `${dirF}/f_%04d.png`]);
const MIME = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png' };
const srv = createServer((req, res) => { const p = join(MP, decodeURIComponent(req.url.split('?')[0])); if (!existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }); res.end(readFileSync(p)); });
await new Promise((r) => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ph = await b.newPage(); await ph.goto(base + '/hand.html'); await ph.waitForFunction(() => window.ready, null, { timeout: 90000 });
const pp = existsSync(MP + '/pose_landmarker_full.task') ? await b.newPage() : null;
if (pp) { await pp.goto(base + '/pose.html'); await pp.waitForFunction(() => window.ready, null, { timeout: 90000 }); }
const pf = await b.newPage(); await pf.goto(base + '/face.html'); await pf.waitForFunction(() => window.ready, null, { timeout: 90000 });
const res = [];
for (let i = 0; i < files.length; i++) {
  const h = await ph.evaluate((n) => window.detect('./seq/' + n), files[i]);
  const f = await pf.evaluate((n) => window.face('./seqf/' + n), files[i]);
  const po = pp ? await pp.evaluate((n) => window.pose('./seq/' + n), files[i]) : null;
  res.push({ t: +t0 + i / +fps, w: h.w, h: h.h, hands: h.hands, face: f, pose: po });
}
writeFileSync(out, JSON.stringify(res));
console.log(`格 ${res.length}；有手 ${res.filter((r) => r.hands.length).length}；兩手 ${res.filter((r) => r.hands.length == 2).length}；有臉 ${res.filter((r) => r.face).length}；有姿態 ${res.filter((r) => r.pose).length}`);
await b.close(); srv.close();
