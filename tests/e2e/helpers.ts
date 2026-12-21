/**
 * e2e 共用（S6）：固定時間開站、照答案作答。
 *
 * 網站用 `?e2e=1` 開時（只在開發伺服器），每份出過的考卷會記在 window.__TSL_E2E__.quizzes（見 src/main.tsx）。
 * 測試從那裡拿到正確答案，再照一般使用者的方式點畫面作答。
 * 用最新一份題數相同的考卷，再用「題目文字＋選項」確認對得上畫面。
 */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Question, Quiz } from '../../src/contracts/quiz';
import type { ProgressSnapshot } from '../../src/contracts/progress';

/** 第一天：2026-12-21 09:00 台灣時間 */
export const DAY1 = Date.parse('2026-12-21T09:00:00+08:00');
export const DAY_MS = 24 * 60 * 60 * 1000;

/** 開某個網址，帶上固定時間、固定亂數、e2e 記錄 */
export async function open(page: Page, path: string, now: number = DAY1, seed = 7) {
  const sep = path.includes('?') ? '&' : '?';
  await page.goto(`${path}${sep}e2e=1&now=${now}&seed=${seed}`);
}

/** 讀 IndexedDB 裡存好的進度（PROGRESS_DB = tsl-site / progress / snapshot） */
export function savedSnapshot(page: Page): Promise<ProgressSnapshot | null> {
  return page.evaluate(
    () =>
      new Promise<ProgressSnapshot | null>((resolve) => {
        const req = indexedDB.open('tsl-site');
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('progress')) return resolve(null);
          const get = db.transaction('progress').objectStore('progress').get('snapshot');
          get.onsuccess = () => resolve((get.result as ProgressSnapshot) ?? null);
          get.onerror = () => resolve(null);
        };
      }),
  );
}

/** 等進度真的寫進 IndexedDB（換頁、重新整理前要等，不然會測到還沒存的狀態） */
export async function waitSaved(page: Page, ok: (s: ProgressSnapshot) => boolean, what: string) {
  await expect.poll(async () => {
    const s = await savedSnapshot(page);
    return !!s && ok(s);
  }, { message: `等 IndexedDB 存好：${what}` }).toBe(true);
}

/** 每頁只有一個主要按鈕（CLAUDE.md 規則），直接用 class 找 */
export const primary = (page: Page) => page.locator('.tsl-btn--primary');

/** 畫面上第 i 題（0 起算）的正確答案 */
async function currentQuestion(page: Page, index: number, total: number): Promise<Question> {
  const prompt = (await page.locator('h1').innerText()).trim();
  const radioLabels = await page
    .getByRole('radiogroup', { name: '選項' })
    .getByRole('radio')
    .allInnerTexts()
    .catch(() => [] as string[]);
  const quizzes = await page.evaluate(() => (window as unknown as { __TSL_E2E__: { quizzes: Quiz[] } }).__TSL_E2E__.quizzes);
  const candidates = quizzes
    .filter((qz) => qz.questions.length === total)
    .map((qz) => qz.questions[index]!)
    .filter((q) => q.prompt === prompt)
    .filter((q) => {
      // 選項是動畫的題型沒有文字可比
      if (!('choices' in q) || q.type === 'pick-sign' || q.type === 'spot-error' || q.type === 'name-handshape') return true;
      // 大字選項（手形、指拼）會把「ㄇㄠ（貓）」拆成兩行，比對前去掉空白
      const flat = (t: string) => t.replace(/\s+/g, '');
      const labels = (q.choices as { label: string }[]).map((c) => flat(c.label));
      return labels.length === radioLabels.length && labels.every((l, i) => flat(radioLabels[i]!).includes(l));
    });
  expect(candidates.length, `找不到第 ${index + 1} 題「${prompt}」的考卷`).toBeGreaterThan(0);
  return candidates.at(-1)!;
}

/** 作答目前這題（answerRight = false 時故意答錯），回傳題型 */
export async function answerCurrent(page: Page, index: number, total: number, answerRight = true): Promise<Question['type']> {
  const q = await currentQuestion(page, index, total);
  if (q.type === 'produce' || q.type === 'practical') {
    await page.getByRole('button', { name: '比好了，看答案' }).click();
    await page.getByRole('radio', { name: answerRight ? '比對了' : '比錯了' }).click();
  } else if (q.type === 'order') {
    const want = answerRight ? q.answer : [...q.answer].reverse();
    for (const id of want) await page.getByRole('button', { name: q.cards.find((c) => c.signId === id)!.label, exact: true }).click();
    await page.getByRole('button', { name: '確定' }).click();
  } else {
    const radios = page.getByRole('radiogroup', { name: '選項' }).getByRole('radio');
    const n = await radios.count();
    await radios.nth(answerRight ? q.answerIndex : (q.answerIndex + 1) % n).click();
  }
  return q.type;
}

/** 照答案作答整份考試，回傳每題題型 */
export async function takeQuiz(page: Page, opts: { wrong?: number[] } = {}): Promise<Question['type'][]> {
  const progress = page.getByText(/第 \d+ 題，共 \d+ 題/);
  await expect(progress).toBeVisible();
  const total = Number((await progress.innerText()).match(/共 (\d+) 題/)![1]);
  const types: Question['type'][] = [];
  for (let i = 0; i < total; i++) {
    await expect(page.getByText(`第 ${i + 1} 題，共 ${total} 題`)).toBeVisible();
    const right = !opts.wrong?.includes(i);
    types.push(await answerCurrent(page, i, total, right));
    await expect(page.getByRole('status').filter({ hasText: right ? '答對了' : /差/ })).toBeVisible();
    await page.getByRole('button', { name: i + 1 < total ? '下一題' : '看成績' }).click();
  }
  await expect(page.locator('h1')).toContainText(`共 ${total} 題`);
  return types;
}

/** 首頁單元地圖上某課的狀態（locked／available／completed） */
export const lessonStatus = (page: Page, id: string) => page.locator(`[data-lesson="${id}"]`).getAttribute('data-status');

/** 上完一課：把每個詞都點過，最後按「去小考」或「去下一課」 */
export async function studyLesson(page: Page) {
  for (let i = 0; i < 12; i++) {
    const btn = primary(page);
    // 等上課頁畫好（換頁、換詞後主要按鈕的字會變）
    await expect(btn).toHaveText(/下一個|去小考|去下一課/);
    const label = (await btn.innerText()).trim();
    if (label.includes('去小考') || label.includes('去下一課')) {
      await btn.click();
      return label;
    }
    expect(label, '上課頁的主要按鈕').toContain('下一個');
    await btn.click();
  }
  throw new Error('上課頁一直沒出現「去小考」');
}
