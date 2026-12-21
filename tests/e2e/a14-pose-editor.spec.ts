/**
 * GOAL A14：姿勢編輯器 `tools/pose-editor`（S4）。S6 合併 S4 時補的 e2e。
 *
 * 開編輯器 → 下拉選單有 src/content/signs 裡全部有動作的詞（數量從內容算，不寫死） → 讀入單元 5 的「明天」→ 選停住的那一格
 * → 拉「左右」拉桿 → 兩個視角都重畫、顯示「驗證通過」→ 匯出的 motion JSON 用
 * `SignMotionSchema`＋`checkMotionTiming`（src/contracts）在 Node 這邊再驗一次，而且手的位置真的改了。
 * 只在 desktop 跑（編輯器是桌面工具）。
 */
import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SignMotionSchema } from '../../src/contracts/content';
import type { HandPose, PoseRef } from '../../src/contracts/content';
import { checkMotionTiming } from '../../src/contracts/pose-helpers';

const SIGN_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src/content/signs');
const ALL_SIGNS = readdirSync(SIGN_DIR)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(SIGN_DIR, f), 'utf8')) as { id: string; lesson: string; motion: unknown }[])
  // 編輯器只列有動作的詞（motion: null 的讀進來也沒東西可調）
  .filter((s) => s.motion);
const WORD = 'mingtian'; // 單元 5「明天」
const posOf = (p: PoseRef | undefined): HandPose['position'] => {
  if (!p || p === 'rest') throw new Error('這一格是放鬆姿勢');
  return p.position;
};

test.use({ viewport: { width: 1500, height: 1000 }, launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('A14 姿勢編輯器：讀入單元 5 的詞 → 調拉桿 → 驗證通過 → 匯出 JSON 通過 schema', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', '編輯器是桌面工具，只在 desktop 跑');
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  expect(ALL_SIGNS.find((s) => s.id === WORD)?.lesson).toMatch(/^5-/);

  await page.goto('/tools/pose-editor/index.html');
  // 下拉選單：第一個是提示，之後每個詞一個
  const options = page.getByTestId('pick-sign').locator('option');
  await expect(options).toHaveCount(ALL_SIGNS.length + 1);
  // 詞數從內容算：每個 id 只出現一次，下拉選單才對得上
  expect(new Set(ALL_SIGNS.map((s) => s.id)).size).toBe(ALL_SIGNS.length);

  await page.getByTestId('pick-sign').selectOption(WORD);
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(WORD);
  await expect(page.getByTestId('sign-player').first()).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  await expect(page.getByTestId('valid')).toBeVisible();
  const original = SignMotionSchema.parse(JSON.parse(await page.getByTestId('motion-json').inputValue()));

  // 停在本體開始的那一格（時間 ≥ coreStart 的第一格），再拉「左右」
  const keyIndex = original.dominant.keys.findIndex((k) => k.t >= original.timing.coreStart - 1e-6);
  expect(keyIndex).toBeGreaterThan(0);
  await page.getByTestId(`r-key-${keyIndex}`).click();
  const canvas = (v: 'front' | 'mine') => page.getByTestId(`player-canvas-${v}`);
  await page.waitForTimeout(500);
  const before = { front: await canvas('front').screenshot(), mine: await canvas('mine').screenshot() };
  const x0 = posOf(original.dominant.keys[keyIndex]!.pose)[0];
  const x1 = Math.round((x0 + 0.06) * 1000) / 1000;
  await page.getByTestId('r-pos-0').fill(String(x1));
  await expect.poll(async () => !(await canvas('front').screenshot()).equals(before.front), { message: '對方視角要重畫' }).toBe(true);
  await expect.poll(async () => !(await canvas('mine').screenshot()).equals(before.mine), { message: '我的視角要重畫' }).toBe(true);

  // 驗證通過、匯出的 JSON 通過 schema 和時間檢查，而且位置真的改了
  await expect(page.getByTestId('valid')).toBeVisible();
  await expect(page.getByTestId('issues')).toHaveCount(0);
  await expect(page.getByTestId('copy-motion')).toBeEnabled();
  const exported = SignMotionSchema.parse(JSON.parse(await page.getByTestId('motion-json').inputValue()));
  expect(checkMotionTiming(exported)).toEqual([]);
  expect(posOf(exported.dominant.keys[keyIndex]!.pose)[0]).toBeCloseTo(x1, 3);
  expect(exported.dominant.keys.length).toBe(original.dominant.keys.length);
  info.annotations.push({ type: '拉桿', description: `${WORD} 第 ${keyIndex} 格 右手左右 ${x0} → ${x1}` });
  await page.screenshot({ path: info.outputPath('editor-mingtian.png') });
  expect(errors).toEqual([]);
});
