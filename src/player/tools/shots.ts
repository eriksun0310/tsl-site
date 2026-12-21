/**
 * 定格截圖：原型和新版播放器，我／你／他 × 對方視角／我的視角（GOAL C5 的基準圖）。
 *
 * 執行（先開開發伺服器）：
 *   npx vite --port 5191 --strictPort &
 *   npx tsx src/player/tools/shots.ts [輸出資料夾，預設 tests/visual/baseline] [網址，預設 http://localhost:5191]
 *
 * 原型：把 requestAnimationFrame 的時間凍住（呼吸、眨眼不動），暫停後用進度條跳到 t。
 * 新版：src/player/harness（手動時鐘＋deterministic），seek(t)。
 * 檔名：prototype-<詞>-<視角>.png、player-<詞>-<視角>.png；另外加上左手慣用與「眼睛」「俯視」鏡頭給自己看。
 */
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.argv[2] ?? 'tests/visual/baseline');
const BASE = process.argv[3] ?? 'http://localhost:5191';
const T = 1.0;
const WORDS = ['wo', 'ni', 'ta'] as const;
const PROTO_CAM = { shoulder: 'shoulder', eyes: 'eye', top: 'back' } as const;

interface Shot {
  word: (typeof WORDS)[number];
  hand: 'right' | 'left';
  cam: keyof typeof PROTO_CAM;
}

const name = (s: Shot, view: string) =>
  `${s.word}-${view}${s.hand === 'left' ? '-left' : ''}${s.cam !== 'shoulder' && view === 'mine' ? `-${s.cam}` : ''}.png`;

async function protoShots(page: Page, shots: Shot[]) {
  await page.addInitScript(() => {
    // 凍住時間：原型的呼吸、眨眼、播放都靠 rAF 的時間戳
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf(() => cb(0));
    performance.now = () => 0;
  });
  await page.goto(`${BASE}/reference/prototype/index.html`);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('load1')!).display === 'none', null, { timeout: 60_000 });
  await page.click('#play'); // 暫停
  for (const s of shots) {
    await page.click(`#words button[data-w="${s.word}"]`);
    await page.click(`#dom button[data-d="${s.hand === 'right' ? 'R' : 'L'}"]`);
    await page.click(`#camSel button[data-c="${PROTO_CAM[s.cam]}"]`);
    await page.evaluate((t) => {
      const el = document.getElementById('scrub') as HTMLInputElement;
      el.value = String(Math.round((t / 2.3) * 1000));
      el.dispatchEvent(new Event('input'));
    }, T);
    await page.waitForTimeout(150);
    await page.locator('#viewFront .canvaswrap').screenshot({ path: join(OUT, `prototype-${name(s, 'front')}`) });
    await page.locator('#viewMine .canvaswrap').screenshot({ path: join(OUT, `prototype-${name(s, 'mine')}`) });
  }
}

async function playerShots(page: Page, shots: Shot[]) {
  for (const s of shots) {
    await page.goto(`${BASE}/src/player/harness/index.html?word=${s.word}&hand=${s.hand}&cam=${s.cam}&t=${T}`);
    await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60_000 });
    await page.waitForTimeout(100);
    await page.locator('[data-testid="shot-front"]').screenshot({ path: join(OUT, `player-${name(s, 'front')}`) });
    await page.locator('[data-testid="shot-mine"]').screenshot({ path: join(OUT, `player-${name(s, 'mine')}`) });
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const base: Shot[] = WORDS.map((word) => ({ word, hand: 'right', cam: 'shoulder' }));
  const extra: Shot[] = process.env.SHOTS_EXTRA
    ? [
        ...WORDS.map((word): Shot => ({ word, hand: 'left', cam: 'shoulder' })),
        ...WORDS.flatMap((word): Shot[] => [
          { word, hand: 'right', cam: 'eyes' },
          { word, hand: 'right', cam: 'top' },
        ]),
      ]
    : [];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
  const errors: string[] = [];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await protoShots(page, [...base, ...extra]);
  const page2 = await ctx.newPage();
  page2.on('pageerror', (e) => errors.push(e.message));
  await playerShots(page2, [...base, ...extra]);
  await browser.close();
  if (errors.length) console.log('頁面錯誤：', errors);
  console.log(`截圖寫到 ${OUT}`);
}

void main();
