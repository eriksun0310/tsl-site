import { describe, expect, it } from 'vitest';
import { createEmptySnapshot } from '@/contracts/progress';
import type { MistakeEntry, QuizAttemptRecord } from '@/contracts/progress';
import { DAY_MS, dateKey } from '@/contracts/runtime';
import { HISTORY_LIMIT, applyAnswer, applyQuizAttempt, applySpeedLadder, mistakeDueAt, nextMastery, nextMistake, startOfAppDay } from './rules';

/** 2026-12-21 09:00 台灣時間 */
const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);
/** 台灣時間 2026-12-21 00:00 */
const DAY0 = Date.UTC(2026, 11, 20, 16, 0, 0);

describe('台灣時間切日', () => {
  it('當天 00:00', () => {
    expect(startOfAppDay(T0)).toBe(DAY0);
    // 台灣 23:59 還是同一天
    expect(startOfAppDay(DAY0 + DAY_MS - 1)).toBe(DAY0);
    expect(dateKey(startOfAppDay(T0))).toBe('2026-12-21');
  });

  it('隔 N 天 = 往後數 N 天的 00:00（晚上答錯，隔天早上就到期）', () => {
    const late = DAY0 + 23 * 3600 * 1000; // 23:00
    expect(mistakeDueAt(late, 1)).toBe(DAY0 + DAY_MS);
    expect(dateKey(mistakeDueAt(T0, 7))).toBe('2026-12-28');
  });
});

describe('熟練度 5 級', () => {
  it('答對升一格、答錯降一格，夾在 0–4', () => {
    expect(nextMastery(0, true)).toBe(1);
    expect(nextMastery(3, true)).toBe(4);
    expect(nextMastery(4, true)).toBe(4);
    expect(nextMastery(2, false)).toBe(1);
    expect(nextMastery(0, false)).toBe(0);
  });

  it('applyAnswer 累計次數、記最後答題時間', () => {
    const s = createEmptySnapshot(T0);
    applyAnswer(s, 'sign:wo', true, T0);
    applyAnswer(s, 'sign:wo', true, T0 + 1);
    applyAnswer(s, 'sign:wo', false, T0 + 2);
    expect(s.items['sign:wo']).toEqual({ mastery: 1, seen: 3, correct: 2, wrong: 1, lastAnsweredAt: T0 + 2, lastCorrect: false });
    expect(s.daily['2026-12-21']).toEqual({ reviewDone: false, answered: 3 });
  });
});

describe('錯題本 1／3／7 天、連對 3 次離開', () => {
  it('答錯：進錯題本，隔 1 天', () => {
    const m = nextMistake(undefined, 'sign:wo', false, T0)!;
    expect(m).toEqual({ itemId: 'sign:wo', addedAt: T0, dueAt: DAY0 + DAY_MS, stage: 0, streak: 0 });
  });

  it('不在錯題本時答對：沒事', () => {
    expect(nextMistake(undefined, 'sign:wo', true, T0)).toBeNull();
  });

  it('完整流程：錯 → 1 天後對 → 3 天後對 → 7 天後對 → 離開', () => {
    let m: MistakeEntry | null = nextMistake(undefined, 'sign:wo', false, T0);
    let t = m!.dueAt;
    m = nextMistake(m!, 'sign:wo', true, t);
    expect(m).toMatchObject({ stage: 1, streak: 1, dueAt: startOfAppDay(t) + 3 * DAY_MS });
    t = m!.dueAt + 10 * 3600 * 1000;
    m = nextMistake(m!, 'sign:wo', true, t);
    expect(m).toMatchObject({ stage: 2, streak: 2, dueAt: startOfAppDay(t) + 7 * DAY_MS });
    t = m!.dueAt;
    expect(nextMistake(m!, 'sign:wo', true, t)).toBeNull();
  });

  it('還沒到期就答對：不算、不變', () => {
    const m = nextMistake(undefined, 'sign:wo', false, T0)!;
    expect(nextMistake(m, 'sign:wo', true, T0 + 1000)).toBe(m);
  });

  it('中途答錯：從頭來（stage 0、streak 0），但保留第一次進錯題本的時間', () => {
    const m: MistakeEntry = { itemId: 'sign:wo', addedAt: T0 - 9 * DAY_MS, dueAt: T0, stage: 2, streak: 2 };
    expect(nextMistake(m, 'sign:wo', false, T0)).toEqual({ itemId: 'sign:wo', addedAt: T0 - 9 * DAY_MS, dueAt: DAY0 + DAY_MS, stage: 0, streak: 0 });
  });

  it('applyAnswer 離開錯題本時刪掉這筆', () => {
    const s = createEmptySnapshot(T0);
    s.mistakes['sign:wo'] = { itemId: 'sign:wo', addedAt: T0, dueAt: T0, stage: 2, streak: 2 };
    applyAnswer(s, 'sign:wo', true, T0);
    expect(s.mistakes['sign:wo']).toBeUndefined();
  });
});

describe('考試紀錄與解鎖', () => {
  const attempt = (correct: number, total: number, finishedAt = T0): QuizAttemptRecord => ({
    id: `a${finishedAt}`,
    request: { kind: 'lesson', lessonId: '1-1' },
    startedAt: finishedAt - 60000,
    finishedAt,
    correct,
    total,
    passed: correct / total >= 0.8,
  });

  it('沒過：記次數和最高分，不解鎖', () => {
    const s = createEmptySnapshot(T0);
    applyQuizAttempt(s, attempt(7, 10));
    expect(s.lessons['1-1']).toEqual({ viewedAt: null, bestRatio: 0.7, passedAt: null, attempts: 1 });
  });

  it('過了：記第一次及格的時間；之後考差不會蓋掉', () => {
    const s = createEmptySnapshot(T0);
    applyQuizAttempt(s, attempt(8, 10, T0));
    applyQuizAttempt(s, attempt(5, 10, T0 + 1));
    expect(s.lessons['1-1']).toMatchObject({ bestRatio: 0.8, passedAt: T0, attempts: 2 });
    expect(s.history).toHaveLength(2);
  });

  it('單元考記在單元考那課；畢業考記在 exams', () => {
    const s = createEmptySnapshot(T0);
    applyQuizAttempt(s, { ...attempt(20, 20), request: { kind: 'unit-exam', unit: 1, lessonId: '1-5' } });
    applyQuizAttempt(s, { ...attempt(9, 10), request: { kind: 'exam', examId: 'grad-hobby' } });
    applyQuizAttempt(s, { ...attempt(9, 10), request: { kind: 'daily-review' } });
    expect(s.lessons['1-5']?.passedAt).toBe(T0);
    expect(s.exams['grad-hobby']?.passedAt).toBe(T0);
    expect(Object.keys(s.lessons)).toEqual(['1-5']);
  });

  it(`history 最多留 ${HISTORY_LIMIT} 筆，丟最舊的`, () => {
    const s = createEmptySnapshot(T0);
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) applyQuizAttempt(s, attempt(1, 10, T0 + i));
    expect(s.history).toHaveLength(HISTORY_LIMIT);
    expect(s.history[0]?.finishedAt).toBe(T0 + 5);
  });
});

describe('速度階梯', () => {
  it('只往上記', () => {
    const s = createEmptySnapshot(T0);
    applySpeedLadder(s, 's-1-4-1', 'normal');
    applySpeedLadder(s, 's-1-4-1', 'slow');
    expect(s.speedLadder['s-1-4-1']).toBe('normal');
    applySpeedLadder(s, 's-1-4-1', 'natural');
    expect(s.speedLadder['s-1-4-1']).toBe('natural');
  });
});
