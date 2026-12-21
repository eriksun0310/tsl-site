/**
 * C4 不穩的回歸測試（S6 合併 2）。
 *
 * 原因：React Router 預設用 startTransition 換頁；上課頁的播放器每一格都發 time 事件、
 * 用一般優先更新進度條，transition 一直被打斷重算，機器慢時按「去小考」後網址變了、
 * 畫面卻一直停在上課頁（CPU 降速 6 倍時 90 秒都沒出來）。
 * 修法：src/app/App.tsx 的 BrowserRouter 關掉 useTransitions。
 * 這裡把 CPU 降速 6 倍，播放器在播的時候按「去小考」，小考要在 10 秒內出來（修好後約 0.6 秒）。
 */
import { expect, test } from '@playwright/test';
import { open, primary, waitSaved } from './helpers';

test('播放器在播時換頁不會卡住（CPU 降速 6 倍）', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'CPU 降速只在 desktop 跑一次就夠');
  test.setTimeout(90_000);
  await open(page, '/');
  await page.getByRole('button', { name: '興趣入門' }).click();
  await waitSaved(page, (s) => s.goal === 'hobby', '目標');
  await open(page, '/lesson/1-1');
  await expect(page.getByTestId('sign-player').first()).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });
  // 把每個詞都點過，停在「去小考」
  await expect(async () => {
    const label = await primary(page).innerText();
    if (!label.includes('去小考')) await primary(page).click();
    expect(await primary(page).innerText()).toContain('去小考');
  }).toPass({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible(); // 播放器在播

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const t0 = Date.now();
  await primary(page).click();
  await expect(page.getByText(/第 \d+ 題，共 \d+ 題/)).toBeVisible({ timeout: 10_000 });
  info.annotations.push({ type: '降速 6 倍換頁', description: `${Date.now() - t0} ms` });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});
