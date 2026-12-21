/**
 * 冒煙測試（S0）：網站開得起來、首次進站導到選目標、選完回首頁、路由都在。
 * 完整的端到端（C4、C6）和截圖比對（C5）由 S6 寫在 tests/e2e、tests/visual。
 */
import { expect, test } from '@playwright/test';

test('首次進站選目標，之後路由都打得開', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveURL(/\/goal$/);
  await expect(page.getByRole('heading', { name: '選目標' })).toBeVisible();

  await page.getByRole('button', { name: '興趣入門' }).click();
  await expect(page).toHaveURL(/\/$/);

  for (const path of ['/lesson/1-1', '/lesson/1-1/quiz', '/review', '/mistakes', '/settings', '/unit/1/exam']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
