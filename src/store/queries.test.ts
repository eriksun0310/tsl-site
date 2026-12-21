import { describe, expect, it } from 'vitest';
import { createContentRepository } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { createEmptySnapshot } from '@/contracts/progress';
import type { ProgressSnapshot } from '@/contracts/progress';
import { DAY_MS } from '@/contracts/runtime';
import { forgetScore, queries } from './queries';

const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);
const content = createContentRepository(FIXTURE_BUNDLE);
const pass = (s: ProgressSnapshot, ...ids: string[]) => {
  for (const id of ids) s.lessons[id] = { viewedAt: T0, bestRatio: 0.9, passedAt: T0, attempts: 1 };
  return s;
};
const access = (s: ProgressSnapshot, id: string) => queries.lessonAccess(s, content, id);

describe('解鎖', () => {
  it('一開始：入門課和第一課可上；第二課可以先看但不能考；第三課鎖住', () => {
    const s = createEmptySnapshot(T0);
    expect(access(s, '0-1')).toEqual({ status: 'available', canView: true, canTakeQuiz: false });
    expect(access(s, '1-1')).toEqual({ status: 'available', canView: true, canTakeQuiz: true });
    expect(access(s, '1-2')).toEqual({ status: 'available', canView: true, canTakeQuiz: false });
    expect(access(s, '1-3')).toEqual({ status: 'locked', canView: false, canTakeQuiz: false });
  });

  it('入門課看過就算完成', () => {
    const s = createEmptySnapshot(T0);
    s.lessons['0-1'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    expect(access(s, '0-1').status).toBe('completed');
  });

  it('1-1 小考過了：1-1 完成、1-2 能考、1-3 能先看', () => {
    const s = pass(createEmptySnapshot(T0), '1-1');
    expect(access(s, '1-1').status).toBe('completed');
    expect(access(s, '1-2').canTakeQuiz).toBe(true);
    expect(access(s, '1-3')).toEqual({ status: 'available', canView: true, canTakeQuiz: false });
  });

  it('沒過（只有考過）不解鎖', () => {
    const s = createEmptySnapshot(T0);
    s.lessons['1-1'] = { viewedAt: T0, bestRatio: 0.7, passedAt: null, attempts: 1 };
    expect(access(s, '1-2').canTakeQuiz).toBe(false);
  });

  it('單元考要前一課過了才能打開', () => {
    const s = pass(createEmptySnapshot(T0), '1-1', '1-2', '1-3');
    expect(access(s, '1-5')).toEqual({ status: 'locked', canView: false, canTakeQuiz: false });
    pass(s, '1-4');
    expect(access(s, '1-5')).toEqual({ status: 'available', canView: true, canTakeQuiz: true });
  });

  it('找不到的課鎖住', () => {
    expect(access(createEmptySnapshot(T0), '9-9').status).toBe('locked');
  });

  it('單元狀態：鎖住／可上／完成', () => {
    const s = createEmptySnapshot(T0);
    expect(queries.unitStatus(s, content, 1)).toBe('available');
    expect(queries.unitStatus(s, content, 7)).toBe('locked');
    pass(s, '1-1', '1-2', '1-3', '1-4', '1-5');
    expect(queries.unitStatus(s, content, 1)).toBe('completed');
  });
});

describe('目前的課', () => {
  it('依序：入門課 → 1-1 → …；全部完成 = null', () => {
    const s = createEmptySnapshot(T0);
    expect(queries.currentLesson(s, content)).toBe('0-1');
    s.lessons['0-1'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    expect(queries.currentLesson(s, content)).toBe('1-1');
    pass(s, '1-1', '1-2');
    expect(queries.currentLesson(s, content)).toBe('1-3');
    pass(s, '1-3', '1-4', '1-5');
    expect(queries.currentLesson(s, content)).toBeNull();
  });

  it('選了路線：只看路線裡的單元', () => {
    const b = structuredClone(FIXTURE_BUNDLE);
    b.routes[0]!.units = [1];
    const c = createContentRepository(b);
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    expect(queries.currentLesson(s, c)).toBe('1-1');
  });
});

describe('錯題到期、每日複習', () => {
  it('dueMistakes：只有到期的，最早到期的在前', () => {
    const s = createEmptySnapshot(T0);
    s.mistakes['sign:wo'] = { itemId: 'sign:wo', addedAt: 0, dueAt: T0 - 10, stage: 0, streak: 0 };
    s.mistakes['sign:ni'] = { itemId: 'sign:ni', addedAt: 0, dueAt: T0 - 20, stage: 0, streak: 0 };
    s.mistakes['sign:ta'] = { itemId: 'sign:ta', addedAt: 0, dueAt: T0 + 10, stage: 0, streak: 0 };
    expect(queries.dueMistakes(s, T0).map((m) => m.itemId)).toEqual(['sign:ni', 'sign:wo']);
  });

  it('每日複習：到期錯題 → 快忘記的 → 未到期錯題；最多 limit 個', () => {
    const s = createEmptySnapshot(T0);
    const item = (mastery: 0 | 1 | 2 | 3 | 4, daysAgo: number) => ({
      mastery,
      seen: 1,
      correct: 1,
      wrong: 0,
      lastAnsweredAt: T0 - daysAgo * DAY_MS,
      lastCorrect: true,
    });
    s.items['sign:wo'] = item(4, 1); // 很熟、昨天才練：不急
    s.items['sign:ni'] = item(1, 3); // 不熟、三天沒練：快忘了
    s.items['sign:ta'] = item(2, 2);
    s.items['sign:women'] = item(0, 0);
    s.items['sign:tamen'] = item(0, 0);
    s.mistakes['sign:women'] = { itemId: 'sign:women', addedAt: T0, dueAt: T0 - 1, stage: 0, streak: 0 };
    s.mistakes['sign:tamen'] = { itemId: 'sign:tamen', addedAt: T0, dueAt: T0 + DAY_MS, stage: 0, streak: 0 };
    expect(queries.dailyReviewItems(s, T0, 10)).toEqual(['sign:women', 'sign:ni', 'sign:ta', 'sign:wo', 'sign:tamen']);
    expect(queries.dailyReviewItems(s, T0, 2)).toEqual(['sign:women', 'sign:ni']);
  });

  it('forgetScore：越不熟、越久沒練、上次答錯，分數越高', () => {
    const s = createEmptySnapshot(T0);
    s.items['sign:wo'] = { mastery: 4, seen: 1, correct: 1, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    s.items['sign:ni'] = { mastery: 1, seen: 1, correct: 1, wrong: 0, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    s.items['sign:ta'] = { mastery: 1, seen: 1, correct: 0, wrong: 1, lastAnsweredAt: T0 - DAY_MS, lastCorrect: false };
    expect(forgetScore(s, 'sign:ni', T0)).toBeGreaterThan(forgetScore(s, 'sign:wo', T0));
    expect(forgetScore(s, 'sign:ta', T0)).toBeGreaterThan(forgetScore(s, 'sign:ni', T0));
  });

  it('每日複習完成與否照台灣時間的日期', () => {
    const s = createEmptySnapshot(T0);
    s.daily['2026-12-21'] = { reviewDone: true, answered: 10 };
    expect(queries.isDailyReviewDone(s, T0)).toBe(true);
    // 台灣 12/22 00:30
    expect(queries.isDailyReviewDone(s, Date.UTC(2026, 11, 21, 16, 30))).toBe(false);
  });
});

describe('已學過的項目', () => {
  it('打開過的課的詞和句子，加上答過的', () => {
    const s = createEmptySnapshot(T0);
    s.lessons['1-2'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    s.items['sign:pengyou'] = { mastery: 1, seen: 1, correct: 1, wrong: 0, lastAnsweredAt: T0, lastCorrect: true };
    expect(queries.learnedItems(s, content)).toEqual([
      'sign:women',
      'sign:nimen',
      'sign:tamen',
      'sentence:s-1-2-1',
      'sentence:s-1-2-2',
      'sign:pengyou',
    ]);
  });

  it('入門課的示範詞不算學過', () => {
    const s = createEmptySnapshot(T0);
    s.lessons['0-1'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    expect(queries.learnedItems(s, content)).toEqual([]);
  });
});
