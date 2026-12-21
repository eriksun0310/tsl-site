/**
 * 合併 3a 補的 e2e（S6）：
 *   基礎手勢：興趣入門 → 單元地圖打開「基礎手勢」區 → 上 50-1（手形表）→ 小考過 → 解鎖 50-2
 *   指拼：路線裡有「每個注音／字母都有動作」的指拼課時，上那課的小考並答一題指拼。
 *        現在注音 51、字母 52 全部 motion: null（出處待查），不在任何路線，這段自動略過（理由寫在報告）。
 *   知識課：丙級 → 上 60-1（文章頁）→ 做題 → 考過 → 解鎖 60-2
 *   知識課示範句：乙級 → 語法文章的示範句（在別的單元）真的載入、可以播
 *
 * 「之前的課都過關」用設定頁匯入進度檔（同 wave2-features.spec.ts），不一課課點完。
 * desktop、mobile 都跑（C6）。
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProgressSnapshot } from '../../src/contracts/progress';
import { DAY1, open, primary, studyLesson, takeQuiz, waitSaved } from './helpers';

test.describe.configure({ timeout: 180_000 });

const CONTENT = join(dirname(fileURLToPath(import.meta.url)), '../../src/content');
const readJson = <T>(...p: string[]) => JSON.parse(readFileSync(join(CONTENT, ...p), 'utf8')) as T;
interface UnitJ { id: number; lessons: string[] }
interface LessonJ { id: string; unit: number; kind: string; knowledgeId?: string; fingerspell?: { text: string }[] }
interface RouteJ { id: string; name: string; units: number[] }
const UNITS: UnitJ[] = [
  ...readJson<UnitJ[]>('units.json'),
  ...readdirSync(join(CONTENT, 'units')).flatMap((f) => readJson<UnitJ[]>('units', f)),
];
const ROUTES = readJson<RouteJ[]>('routes.json');
const lessonJ = (id: string) => readJson<LessonJ>('lessons', `${id}.json`);
const SIGNS = new Map(
  readdirSync(join(CONTENT, 'signs')).flatMap((f) => readJson<{ id: string; symbol?: string; kind: string; motion: unknown }[]>('signs', f)).map((s) => [s.id, s]),
);

/** 路線裡排在某單元之前的所有課 */
function lessonsBefore(routeId: string, unit: number): string[] {
  const r = ROUTES.find((x) => x.id === routeId)!;
  const i = r.units.indexOf(unit);
  expect(i, `路線 ${routeId} 有單元 ${unit}`).toBeGreaterThan(0);
  return r.units.slice(0, i).flatMap((u) => UNITS.find((x) => x.id === u)!.lessons);
}

async function chooseGoal(page: Page, id: string) {
  await open(page, '/');
  await expect(page).toHaveURL(/\/goal/);
  await page.getByTestId(`goal-option-${id}`).click();
  await waitSaved(page, (s) => s.goal === id, `目標 ${id}`);
}

/** 設定頁匯出 → 把這些課改成過關 → 匯入 */
async function importPassed(page: Page, lessonIds: string[]) {
  await open(page, '/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('settings-export').click()]);
  const snap = JSON.parse(readFileSync(await download.path(), 'utf8')) as ProgressSnapshot;
  for (const id of lessonIds) snap.lessons[id as keyof typeof snap.lessons] = { viewedAt: DAY1, bestRatio: 1, passedAt: DAY1, attempts: 1 };
  const path = test.info().outputPath('passed.json');
  writeFileSync(path, JSON.stringify(snap));
  await page.getByTestId('settings-import-file').setInputFiles(path);
  await expect(page.getByTestId('settings-message')).toHaveAttribute('data-tone', 'info');
  await waitSaved(page, (s) => lessonIds.every((id) => !!s.lessons[id as keyof typeof s.lessons]?.passedAt), '匯入的課都過關');
}

/** 首頁：打開某個分區（非主線預設收起）再看某課的狀態 */
async function expectLessonStatus(page: Page, track: string, unit: number, lessonId: string, status: string) {
  await open(page, '/');
  const sec = page.getByTestId(`unit-track-${track}`);
  if ((await sec.getAttribute('data-open')) !== 'true') await page.getByTestId(`unit-track-toggle-${track}`).click();
  const unitBox = page.getByTestId(`unit-${unit}`);
  if ((await unitBox.getAttribute('data-open')) === 'false') await page.getByTestId(`unit-toggle-${unit}`).click();
  await expect(page.locator(`[data-lesson="${lessonId}"]`)).toHaveAttribute('data-status', status);
}

test('基礎手勢：上 50-1（手形表）→ 小考過 → 解鎖 50-2', async ({ page }) => {
  await chooseGoal(page, 'hobby');
  await importPassed(page, lessonsBefore('hobby', 50));
  await expectLessonStatus(page, 'basics', 50, '50-1', 'available');

  await open(page, '/lesson/50-1');
  const grid = page.getByTestId('handshape-grid');
  await expect(grid).toBeVisible();
  const cells = grid.getByTestId('handshape-cell');
  // 一格一個本課的手勢
  expect(await cells.count()).toBe(readJson<{ newSigns: string[] }>('lessons', '50-1.json').newSigns.length);
  // 點一格就換成那個手勢（aria-pressed）
  await cells.nth(2).click();
  await expect(cells.nth(2)).toHaveAttribute('aria-pressed', 'true');

  await open(page, '/lesson/50-1');
  expect(await studyLesson(page)).toContain('去小考');
  const types = await takeQuiz(page);
  expect(types.some((t) => t === 'handshape-name' || t === 'name-handshape'), `50-1 小考要有手形題：${types.join('、')}`).toBe(true);
  await expect(page.getByTestId('quiz-result')).toHaveAttribute('data-passed', 'true');
  await waitSaved(page, (s) => !!s.lessons['50-1']?.passedAt, '50-1 過關');
  await expectLessonStatus(page, 'basics', 50, '50-2', 'available');
});

/** 路線裡第一個「每個注音／字母都有動作」的指拼課 */
function playableFingerspell(): { route: RouteJ; lesson: LessonJ } | null {
  for (const route of ROUTES)
    for (const u of route.units)
      for (const id of UNITS.find((x) => x.id === u)!.lessons) {
        const l = lessonJ(id);
        if (!l.fingerspell?.length) continue;
        const letters = [...SIGNS.values()].filter((s) => s.kind !== 'word' && s.symbol);
        const ok = l.fingerspell.some((f) => [...f.text].every((ch) => letters.some((s) => s.symbol === ch && s.motion)));
        if (ok) return { route, lesson: l };
      }
  return null;
}

test('指拼：上指拼課的小考，答一題指拼', async ({ page }) => {
  const found = playableFingerspell();
  test.skip(!found, '注音 51、字母 52 還沒有動作（motion: null，出處待查），不在任何路線；補上動作、排進路線後這段自動啟用');
  const { route, lesson } = found!;
  await chooseGoal(page, route.id);
  await importPassed(page, [...lessonsBefore(route.id, lesson.unit), ...UNITS.find((x) => x.id === lesson.unit)!.lessons.filter((id) => id < lesson.id)]);
  // 出題有亂數；換幾個 seed，直到考卷裡有指拼題
  for (let seed = 1; seed <= 10; seed++) {
    await open(page, `/lesson/${lesson.id}/quiz`, DAY1, seed);
    const quizzes = await page.evaluate(() => (window as unknown as { __TSL_E2E__: { quizzes: { questions: { type: string }[] }[] } }).__TSL_E2E__.quizzes);
    const qs = quizzes.at(-1)?.questions ?? [];
    const idx = qs.findIndex((q) => q.type === 'fingerspell');
    if (idx < 0) continue;
    const types = await takeQuiz(page);
    expect(types[idx]).toBe('fingerspell');
    return;
  }
  throw new Error(`${lesson.id} 換了 10 個 seed 都沒出指拼題`);
});

test('知識課：丙級上 60-1（文章）→ 做題 → 考過 → 解鎖 60-2', async ({ page }) => {
  await chooseGoal(page, 'grade-c');
  await importPassed(page, lessonsBefore('grade-c', 60));
  await expectLessonStatus(page, 'knowledge', 60, '60-1', 'available');

  await open(page, '/lesson/60-1');
  await expect(page.getByTestId('knowledge-article')).toBeVisible();
  expect(await page.getByTestId('knowledge-section').count()).toBeGreaterThan(0);
  await expect(primary(page)).toHaveText('做題');
  await primary(page).click();
  const types = await takeQuiz(page);
  expect(new Set(types)).toEqual(new Set(['written']));
  await expect(page.getByTestId('quiz-result')).toHaveAttribute('data-passed', 'true');
  await waitSaved(page, (s) => !!s.lessons['60-1']?.passedAt, '60-1 過關');
  await expectLessonStatus(page, 'knowledge', 60, '60-2', 'available');
});

test('知識課示範句：乙級語法文章的示範句（在別的單元）載入了、可以播', async ({ page }) => {
  // 找一課有示範句的語法文章
  const lesson = UNITS.filter((u) => u.id >= 60 && u.id <= 69)
    .flatMap((u) => u.lessons)
    .map(lessonJ)
    .find((l) => readJson<{ sections: { exampleSentences?: string[] }[] }>('knowledge', `${l.knowledgeId}.json`).sections.some((s) => s.exampleSentences?.length))!;
  const article = readJson<{ sections: { exampleSentences?: string[] }[] }>('knowledge', `${lesson.knowledgeId}.json`);
  const nExamples = article.sections.reduce((n, s) => n + (s.exampleSentences?.length ?? 0), 0);
  await chooseGoal(page, 'grade-b');
  await importPassed(page, lessonsBefore('grade-b', lesson.unit));
  await open(page, `/lesson/${lesson.id}`);
  await expect(page.getByTestId('knowledge-article')).toBeVisible();
  // 沒載到的示範句畫面會直接略過；載到了每句一個播放鈕
  const examples = page.getByTestId('knowledge-examples');
  await expect(examples.first()).toBeVisible();
  expect(await examples.getByRole('button').count()).toBeGreaterThanOrEqual(nExamples);
});
