/**
 * 合併 2 補的 e2e（S6）：
 *   A1  設定改目標 → 首頁的目標、每日份量、選單跟著變，重新整理還在
 *   A13 匯出進度檔 → 改壞 → 匯入 → 回到匯出時的進度，重新整理還在；匯入壞檔有警告
 *   A11 流利聊天：速度階梯答對一句往上一階、對話模擬整段比完過關
 *   A12 檢定路線：模擬題考完、畢業考從首頁入口打開並考完
 *
 * A11／A12 要「課都上完」的進度：用設定頁的匯入（真的使用者操作）放一份課都過關的進度檔，
 * 不用把 50 課一課課點完（C4 已經證明上課 → 小考 → 解鎖那條路）。
 * desktop、mobile 兩個 project 都跑（C6）。
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProgressSnapshot } from '../../src/contracts/progress';
import { DAY1, open, primary, savedSnapshot, takeQuiz, waitSaved } from './helpers';

test.describe.configure({ timeout: 180_000 });

const LESSON_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src/content/lessons');
const ALL_LESSONS: { id: string; unit: number }[] = readdirSync(LESSON_DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(LESSON_DIR, f), 'utf8')) as { id: string; unit: number });

/** 選目標（首次進站） */
async function chooseGoal(page: Page, name: string, id: string) {
  await open(page, '/');
  await expect(page).toHaveURL(/\/goal/);
  await page.getByTestId(`goal-option-${id}`).click();
  await waitSaved(page, (s) => s.goal === id, `目標 ${name}`);
  await expect(page.getByTestId('home-goal')).toContainText(name);
}

/** 設定頁按「匯出進度」，回傳下載的檔案內容 */
async function exportFile(page: Page): Promise<string> {
  await open(page, '/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('settings-export').click()]);
  expect(download.suggestedFilename()).toBe('tsl-progress.json');
  await expect(page.getByTestId('settings-message')).toHaveAttribute('data-tone', 'info');
  return readFileSync(await download.path(), 'utf8');
}

/** 設定頁選檔匯入（input[type=file]） */
async function importFile(page: Page, name: string, text: string) {
  const path = test.info().outputPath(name);
  writeFileSync(path, text);
  await open(page, '/settings');
  await page.getByTestId('settings-import-file').setInputFiles(path);
}

/** 匯入一份「這些課都過關」的進度（用匯出的檔改，格式一定對） */
async function importPassed(page: Page, lessonIds: string[]) {
  const snap = JSON.parse(await exportFile(page)) as ProgressSnapshot;
  for (const id of lessonIds) snap.lessons[id as keyof typeof snap.lessons] = { viewedAt: DAY1, bestRatio: 1, passedAt: DAY1, attempts: 1 };
  await importFile(page, 'passed.json', JSON.stringify(snap));
  await expect(page.getByTestId('settings-message')).toHaveAttribute('data-tone', 'info');
  await waitSaved(page, (s) => lessonIds.every((id) => !!s.lessons[id as keyof typeof s.lessons]?.passedAt), '匯入的課都過關');
}

const nav = (page: Page) => page.getByRole('navigation').first();

test('A1 設定改目標：首頁的目標、每日份量、選單跟著變', async ({ page }) => {
  await chooseGoal(page, '興趣入門', 'hobby');
  await expect(page.getByTestId('home-daily')).toHaveText('每天 10 分鐘，複習 10 題');
  await expect(nav(page).getByRole('link', { name: '速度階梯' })).toHaveCount(0);

  await open(page, '/settings');
  await expect(page.getByTestId('settings-goal')).toHaveText('興趣入門');
  await page.getByTestId('settings-change-goal').click();
  await expect(page).toHaveURL(/\/goal/);
  await page.getByTestId('goal-option-chat').click();
  await waitSaved(page, (s) => s.goal === 'chat', '目標改成流利聊天');

  await open(page, '/');
  await expect(page.getByTestId('home-goal')).toContainText('流利聊天');
  await expect(page.getByTestId('home-daily')).toHaveText('每天 15 分鐘，複習 15 題');
  await expect(nav(page).getByRole('link', { name: '速度階梯' })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: '對話練習' })).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('home-goal')).toContainText('流利聊天');
  await open(page, '/settings');
  await expect(page.getByTestId('settings-goal')).toHaveText('流利聊天');
});

test('A13 匯出進度檔，再匯入回來；壞檔有警告', async ({ page }) => {
  await chooseGoal(page, '興趣入門', 'hobby');
  // 做一點進度：設定改成左手慣用、很慢
  await open(page, '/settings');
  await page.getByRole('radio', { name: '很慢' }).click();
  await waitSaved(page, (s) => s.settings.speed === 'very-slow', '速度很慢');

  const exported = await exportFile(page);
  const snap = JSON.parse(exported) as ProgressSnapshot;
  expect(snap.goal).toBe('hobby');
  expect(snap.settings.speed).toBe('very-slow');

  // 換成別的狀態
  await page.getByTestId('settings-change-goal').click();
  await page.getByTestId('goal-option-teach').click();
  await waitSaved(page, (s) => s.goal === 'teach', '目標改成教手語');

  // 壞檔：不是 JSON → 警告，進度不變
  await importFile(page, 'broken.json', '{這不是 JSON');
  await expect(page.getByTestId('settings-message')).toHaveAttribute('data-tone', 'warn');
  await expect(page.getByTestId('settings-message')).toContainText('匯入失敗');
  expect((await savedSnapshot(page))?.goal).toBe('teach');

  // 匯入剛剛匯出的檔 → 回到匯出時的進度
  await importFile(page, 'tsl-progress.json', exported);
  await expect(page.getByTestId('settings-message')).toHaveAttribute('data-tone', 'info');
  await waitSaved(page, (s) => s.goal === 'hobby' && s.settings.speed === 'very-slow', '匯入後回到興趣入門、很慢');
  await expect(page.getByTestId('settings-goal')).toHaveText('興趣入門');

  // 重新整理還在
  await page.reload();
  await expect(page.getByTestId('settings-goal')).toHaveText('興趣入門');
  await expect(page.getByRole('radio', { name: '很慢' })).toHaveAttribute('aria-checked', 'true');
});

test('A11 流利聊天：速度階梯答對往上一階、對話模擬整段比完', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await chooseGoal(page, '流利聊天', 'chat');
  // 單元 0–2 都上完（對話 d-2-meet 要單元 2 完成）
  await importPassed(page, ALL_LESSONS.filter((l) => l.unit <= 2).map((l) => l.id));

  /* 速度階梯 */
  await nav(page).getByRole('link', { name: '速度階梯' }).click();
  await expect(page).toHaveURL(/\/speed-ladder/);
  const rows = page.getByTestId('ladder-list').locator('li');
  await expect(rows.first()).toBeVisible();
  const firstId = await rows.first().getAttribute('data-sentence');
  // 階梯是 慢 → 正常速度 → 自然（SPEED_LADDER），沒練過的句子從第一階開始
  expect(await rows.first().getAttribute('data-next')).toBe('slow');
  // 一回練的順序就是清單的順序：第一題是清單第一句
  const firstZh = (await rows.first().locator('span').first().innerText()).replace('未審', '').trim();
  await primary(page).click(); // 開始練習
  await expect(page.getByTestId('ladder-speed')).toContainText('慢');
  const options = page.getByRole('radiogroup', { name: '選意思' });
  if (await options.count()) await options.getByRole('radio', { name: firstZh, exact: true }).click();
  else await page.getByRole('button', { name: '看懂了' }).click();
  await expect(page.getByRole('status').filter({ hasText: '慢過了' })).toBeVisible();
  await waitSaved(page, (s) => s.speedLadder[firstId as keyof typeof s.speedLadder] === 'slow', '速度階梯記下慢');
  await page.getByRole('link', { name: '離開練習' }).click();
  await expect(page.locator(`[data-sentence="${firstId}"]`)).toHaveAttribute('data-next', 'normal');

  /* 對話模擬 */
  await nav(page).getByRole('link', { name: '對話練習' }).click();
  const row = page.locator('[data-dialogue="d-2-meet"]');
  await expect(row).toHaveAttribute('data-open', 'true');
  await expect(page.locator('[data-dialogue="d-11-plan"]')).toHaveAttribute('data-open', 'false');
  await row.getByRole('link').click();
  await expect(page).toHaveURL(/\/dialogue\/d-2-meet/);
  for (let i = 0; i < 40; i++) {
    if (await page.getByText('這段對話過了').isVisible()) break;
    const seen = page.getByRole('button', { name: '看懂了' });
    const signed = page.getByRole('button', { name: '比好了' });
    const good = page.getByRole('radio', { name: '比對了' }).or(page.getByRole('button', { name: '比對了' }));
    await expect(seen.or(signed).or(good).or(page.getByText('這段對話過了')).first()).toBeVisible();
    if (await seen.isVisible()) await seen.click();
    else if (await signed.isVisible()) await signed.click();
    else if (await good.first().isVisible()) await good.first().click();
  }
  await expect(page.getByText('這段對話過了')).toBeVisible();
  await waitSaved(page, (s) => !!s.dialogues['d-2-meet']?.completedAt, '對話過關');
  expect(errors).toEqual([]);
});

test('A12 檢定路線：模擬題、畢業考（首頁入口）考完', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await chooseGoal(page, '手語翻譯丙級', 'grade-c');
  // 畢業考還沒開：寫原因
  await expect(page.getByTestId('home-graduation-row')).toHaveAttribute('data-unlocked', 'false');
  await expect(page.getByTestId('home-graduation-reason')).toContainText('還差');

  /* 模擬題 */
  await page.getByTestId('home-mock').filter({ has: page.locator('a') }).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/exam\/mock-/);
  await expect(page.getByTestId('exam-sections')).toBeVisible();
  await page.getByTestId('exam-start').click();
  const mockTypes = await takeQuiz(page);
  test.info().annotations.push({ type: '模擬題題型', description: `${mockTypes.length} 題：${[...new Set(mockTypes)].join('、')}` });
  await expect(page.getByTestId('quiz-result')).toHaveAttribute('data-passed', 'true');

  /* 課都上完 → 畢業考從首頁打開 */
  await importPassed(page, ALL_LESSONS.map((l) => l.id));
  await open(page, '/');
  // 路線的課都完成：首頁最上面的主要按鈕就是「去考畢業考」
  await expect(page.getByRole('heading', { name: '可以考畢業考了' })).toBeVisible();
  await expect(primary(page)).toHaveText('去考畢業考');
  await page.getByTestId('home-graduation').first().click();
  await expect(page).toHaveURL(/\/exam\/grad-grade-c/);
  await expect(page.getByTestId('exam-not-ready')).toHaveCount(0);
  await expect(page.getByTestId('exam-sections')).toBeVisible();
  await page.getByTestId('exam-start').click();
  const gradTypes = await takeQuiz(page);
  test.info().annotations.push({ type: '畢業考題型', description: `${gradTypes.length} 題：${[...new Set(gradTypes)].join('、')}` });
  await expect(page.getByTestId('quiz-result')).toHaveAttribute('data-passed', 'true');
  await waitSaved(page, (s) => !!s.exams['grad-grade-c']?.passedAt, '畢業考過關');
  expect(errors).toEqual([]);
});
