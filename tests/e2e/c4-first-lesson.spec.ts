/**
 * GOAL C4（desktop project）與 C6（mobile project 390×844 自動再跑一次）：
 * 選目標 → 上 0-1 → 上 1-1 → 小考過 → 解鎖 1-2 → 重新整理進度還在 → 每日複習 → 單元 1 考試。
 *
 * 分成兩段（合併 1 時第 2 段因為缺姿勢資料先 fixme，合併 2 S5a 補上後打開）：
 *   第 1 段：選目標 → 0-1 → 1-1 → 小考過 → 解鎖 1-2 → 重新整理 → 每日複習
 *   第 2 段：1-1～1-4 小考 → 單元 1 考試（20 題）
 */
import { expect, test } from '@playwright/test';
import { DAY1, DAY_MS, lessonStatus, open, primary, savedSnapshot, studyLesson, takeQuiz, waitSaved } from './helpers';

test.describe.configure({ mode: 'serial' });
// 整段是幾十個換頁、作答步驟，還有 3D 角色載入；Playwright 預設每個測試 30 秒不夠用
// （單一步驟沒有變慢，是總和超過）。每一步的等待仍是預設的 expect 逾時。
test.describe.configure({ timeout: 180_000 });

test('C4 第 1 段：選目標 → 0-1 → 1-1 → 小考過 → 解鎖 1-2 → 重新整理還在 → 每日複習', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // 選目標
  await open(page, '/');
  await expect(page).toHaveURL(/\/goal/);
  await page.getByRole('button', { name: '興趣入門' }).click();
  await waitSaved(page, (s) => s.goal === 'hobby', '目標');

  // 首頁的主要按鈕就是目前的課：0-1（入門課看完就算完成）
  await expect(primary(page)).toBeVisible();
  await primary(page).click();
  await expect(page).toHaveURL(/\/lesson\/0-1/);
  expect(await studyLesson(page)).toContain('去下一課');
  await waitSaved(page, (s) => !!s.lessons['0-1']?.viewedAt, '0-1 看過');

  // 上 1-1：每個詞都看過，進小考
  await open(page, '/lesson/1-1');
  // 真的 3D：角色模型載入完成（data-status=ready），兩個視角都有畫面
  const player = page.getByTestId('sign-player').first();
  await expect(player).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });
  await expect(player.locator('figure[data-view="front"] canvas')).toBeVisible();
  await expect(player.locator('figure[data-view="mine"] canvas')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('lesson-1-1.png') });
  expect(await studyLesson(page)).toContain('去小考');
  await expect(page).toHaveURL(/\/lesson\/1-1\/quiz/);

  // 小考 10 題全對 → 過關、解鎖下一課
  const types = await takeQuiz(page);
  expect(types).toHaveLength(10);
  await expect(page.getByText('100%，過關了')).toBeVisible();
  await expect(primary(page)).toContainText('下一課');
  await waitSaved(page, (s) => !!s.lessons['1-1']?.passedAt, '1-1 過關');

  // 回首頁看單元地圖
  await open(page, '/');
  expect(await lessonStatus(page, '0-1')).toBe('completed');
  expect(await lessonStatus(page, '1-1')).toBe('completed');
  expect(await lessonStatus(page, '1-2')).toBe('available');

  // 重新整理（IndexedDB）進度還在
  await page.reload();
  await expect(page.locator(`[data-lesson="1-2"]`)).toHaveAttribute('data-status', 'available');
  expect(await lessonStatus(page, '1-1')).toBe('completed');
  await expect(page.locator('h1')).not.toContainText('我、你、他');

  // 隔天：首頁「今天的複習」→ 開始複習 → 做完 → 首頁顯示做完了（重新整理也還在）
  await open(page, '/', DAY1 + DAY_MS);
  const reviewStat = page.locator('.tsl-stat').filter({ hasText: '今天的複習' });
  await expect(reviewStat).toContainText('題');
  await reviewStat.getByRole('link', { name: '開始複習' }).click();
  await expect(page).toHaveURL(/\/review/);
  const shortfall = page.getByTestId('quiz-shortfall');
  if (await shortfall.count()) test.info().annotations.push({ type: '每日複習湊不滿', description: await shortfall.innerText() });
  const reviewTypes = await takeQuiz(page);
  test.info().annotations.push({ type: '每日複習題數', description: String(reviewTypes.length) });
  await primary(page).click(); // 回首頁
  await expect(reviewStat).toContainText('做完了');
  await expect.poll(async () => {
    await page.waitForTimeout(200);
    return (await savedSnapshot(page))?.history.length ?? 0;
  }).toBeGreaterThanOrEqual(2);
  await open(page, '/', DAY1 + DAY_MS);
  await expect(reviewStat).toContainText('做完了');

  expect(errors).toEqual([]);
});

test('C4 第 2 段：1-1～1-4 小考 → 單元 1 考試', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '/');
  await page.getByRole('button', { name: '興趣入門' }).click();
  await waitSaved(page, (s) => s.goal === 'hobby', '目標');
  for (const id of ['1-1', '1-2', '1-3', '1-4']) {
    await open(page, `/lesson/${id}`);
    expect(await studyLesson(page)).toContain('去小考');
    await takeQuiz(page);
    await expect(page.getByText(/過關了/)).toBeVisible();
    await waitSaved(page, (s) => !!s.lessons[id]?.passedAt, `${id} 過關`);
  }
  await open(page, '/unit/1/exam');
  const types = await takeQuiz(page);
  expect(types).toHaveLength(20);
  test.info().annotations.push({ type: '單元 1 考試題型', description: [...new Set(types)].join('、') });
  await expect(page.getByText(/過關了/)).toBeVisible();
  // 換頁前等單元考成績存進 IndexedDB（不然首頁可能讀到還沒存的進度）
  await waitSaved(page, (s) => !!s.lessons['1-5']?.passedAt, '單元 1 考試過關');
  await open(page, '/');
  expect(await lessonStatus(page, '1-5')).toBe('completed');
  expect(errors).toEqual([]);
});
