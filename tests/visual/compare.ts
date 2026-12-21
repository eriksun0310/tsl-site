/**
 * C5 共用（S6）：在瀏覽器裡比兩張 PNG，不用另外裝套件。
 * 差異：任一色彩通道差 > CHANNEL_TOLERANCE 的像素比例。
 */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** 差多少算「不一樣的像素」（單通道 0–255） */
export const CHANNEL_TOLERANCE = 24;

/** 在瀏覽器裡比兩張 PNG：回傳不一樣像素的比例，並畫一張差異圖（紅色＝不一樣） */
export async function comparePng(page: Page, actual: Buffer, expected: Buffer): Promise<{ ratio: number; diff: Buffer; size: string }> {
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

