/**
 * 每日複習的題數（QuizRequest daily-review 的 size）：
 * 路線的 RoutePlan.dailyReviewSize（10–20）傳進來就出那麼多題（內容夠時）；不夠時回報 shortfall。
 */
import { describe, expect, it } from 'vitest';
import { DAY_MS } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';
import type { ProgressSnapshot } from '@/contracts/progress';
import { routeLogic } from '@/routes-logic';
import { generateQuiz } from './generate';
import type { ContentBundle } from '@/contracts/content';
import { allVariants, makeCtx as baseCtx, passLessons, T0, testBundle } from './testing';

/** testBundle 只有 19 個項目；多加 6 個詞到 1-4，讓 size 20 湊得滿 */
function bigBundle(): ContentBundle {
  const b = testBundle();
  const wo = b.signs.find((x) => x.id === 'wo')!;
  const lesson = b.lessons.find((l) => l.id === '1-4')!;
  for (let i = 1; i <= 6; i++) {
    b.signs.push({ ...structuredClone(wo), id: `extra${i}`, gloss: `額外${i}`, lesson: '1-4' });
    lesson.newSigns.push(`extra${i}`);
  }
  return b;
}
const makeCtx: typeof baseCtx = (over = {}) => baseCtx({ bundle: bigBundle(), ...over });

const LESSONS = ['1-1', '1-2', '1-3', '1-4', '1-5'];

/** 學過 1-1～1-5，並把這些課裡所有詞、句子都答過（昨天），讓每日複習有東西可抽 */
function learnedProgress(): ProgressSnapshot {
  const ctx = makeCtx();
  const s = passLessons(createEmptySnapshot(T0 - 10 * DAY_MS), LESSONS);
  for (const l of ctx.content.lessonsInOrder().filter((x) => LESSONS.includes(x.id))) {
    for (const id of l.newSigns) s.items[`sign:${id}`] = { mastery: 2, seen: 2, correct: 2, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    for (const id of l.sentences) s.items[`sentence:${id}`] = { mastery: 2, seen: 2, correct: 2, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
  }
  return s;
}

describe('每日複習題數 size', () => {
  const s = learnedProgress();
  const learnedCount = Object.keys(s.items).length;

  it('測試資料夠多（不然下面的測試沒有意義）', () => {
    expect(learnedCount).toBeGreaterThanOrEqual(20);
  });

  it.each([10, 12, 15, 18, 20])('size = %i：出剛好那麼多題、沒有 shortfall、題目不重複', (size) => {
    for (const seed of [1, 2, 3]) {
      const quiz = generateQuiz({ kind: 'daily-review', size }, makeCtx({ seed, progress: s, availableErrorVariants: allVariants }));
      expect(quiz.questions).toHaveLength(size);
      expect(quiz.shortfall).toBeUndefined();
      expect(new Set(quiz.questions.map((q) => q.itemId)).size).toBe(size);
    }
  });

  it('沒給 size：預設 10 題', () => {
    expect(generateQuiz({ kind: 'daily-review' }, makeCtx({ progress: s })).questions).toHaveLength(10);
  });

  it('路線的每日分鐘數 → dailyReviewSize → 出題數（5、15、60 分鐘）', () => {
    const ctx0 = makeCtx({ progress: s });
    for (const [minutes, want] of [[5, 10], [15, 15], [60, 20]] as const) {
      const snap = structuredClone(s);
      snap.settings.dailyMinutes = minutes;
      const plan = routeLogic.routePlan('hobby', snap, ctx0.content)!;
      expect(plan.dailyReviewSize).toBe(want);
      const quiz = generateQuiz({ kind: 'daily-review', size: plan.dailyReviewSize }, makeCtx({ progress: snap }));
      expect(quiz.questions).toHaveLength(want);
    }
  });

  it('答過的項目比 size 少：出得了多少出多少，並說明', () => {
    const few = passLessons(createEmptySnapshot(T0 - 10 * DAY_MS), ['1-1']);
    few.items['sign:wo'] = { mastery: 1, seen: 1, correct: 1, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    few.items['sign:ni'] = { mastery: 1, seen: 1, correct: 1, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    const quiz = generateQuiz({ kind: 'daily-review', size: 15 }, makeCtx({ progress: few }));
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(quiz.questions.length).toBeLessThan(15);
    expect(quiz.shortfall).toContain('要 15 題');
  });

  it('size 大於可抽的項目數時，不會用同一個項目湊數', () => {
    const quiz = generateQuiz({ kind: 'daily-review', size: 20 }, makeCtx({ progress: s }));
    const ids = quiz.questions.map((q) => q.itemId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
