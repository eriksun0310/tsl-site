import { describe, expect, it } from 'vitest';
import { DialogueSchema, createContentRepository } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { createEmptySnapshot } from '@/contracts/progress';
import { dialogueMachine as m } from './index';
import { dialogueAvailability, dialogueProgress, dialogueSummary, ladderEntries, ladderOutcome, nextSpeedFor } from './flow';
import { testBundle } from '@/quiz/testing';

const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);
const withMotion = createContentRepository(testBundle());
const raw = createContentRepository(FIXTURE_BUNDLE);
const open = (s: ReturnType<typeof createEmptySnapshot>, ...ids: string[]) => {
  for (const id of ids) s.lessons[id] = { viewedAt: T0, bestRatio: 1, passedAt: T0, attempts: 1 };
  return s;
};

describe('速度階梯：句子清單', () => {
  it('沒學過的課不出現；學過的句子依「下一階」排，全部過了的放最後', () => {
    const s = open(createEmptySnapshot(T0), '1-1', '1-2', '1-3', '1-4');
    expect(ladderEntries(createEmptySnapshot(T0), withMotion)).toEqual([]);
    const all = ladderEntries(s, withMotion);
    expect(all.length).toBeGreaterThan(1);
    const first = all[0]!.sentenceId;
    s.speedLadder[first] = 'slow';
    const after = ladderEntries(s, withMotion);
    // 練過一階的排到沒練過的後面
    expect(after[after.length - 1]!.sentenceId).toBe(first);
    expect(after.find((e) => e.sentenceId === first)).toMatchObject({ reached: 'slow', next: 'normal' });
    s.speedLadder[first] = 'natural';
    const done = ladderEntries(s, withMotion).find((e) => e.sentenceId === first)!;
    expect(done).toMatchObject({ next: null, ratio: 1 });
  });

  it('沒有動作的詞組成的句子不放進階梯', () => {
    const s = open(createEmptySnapshot(T0), '1-1', '1-2', '1-3', '1-4');
    const withPose = ladderEntries(s, withMotion).length;
    const noPose = ladderEntries(s, raw).length;
    expect(noPose).toBeLessThan(withPose);
  });

  it('答過階梯的句子即使課沒打開也會列出（匯入進度的情況）', () => {
    const s = createEmptySnapshot(T0);
    const id = ladderEntries(open(createEmptySnapshot(T0), '1-4'), withMotion)[0]!.sentenceId;
    s.speedLadder[id] = 'slow';
    expect(ladderEntries(s, withMotion).map((e) => e.sentenceId)).toContain(id);
  });
});

describe('速度階梯：答完之後記什麼', () => {
  const s = createEmptySnapshot(T0);
  it('答對下一階才記，並告訴畫面再下一階', () => {
    expect(ladderOutcome(s, 'x', 'slow', true)).toEqual({ record: 'slow', nextAfter: 'normal' });
    s.speedLadder['x'] = 'slow';
    expect(ladderOutcome(s, 'x', 'normal', true)).toEqual({ record: 'normal', nextAfter: 'natural' });
    s.speedLadder['x'] = 'normal';
    expect(ladderOutcome(s, 'x', 'natural', true)).toEqual({ record: 'natural', nextAfter: null });
  });
  it('答錯、重練已過的階、跳階都不記', () => {
    expect(ladderOutcome(s, 'y', 'slow', false)).toEqual({ record: null, nextAfter: 'slow' });
    s.speedLadder['y'] = 'normal';
    expect(ladderOutcome(s, 'y', 'slow', true)).toEqual({ record: null, nextAfter: 'natural' });
    expect(ladderOutcome(createEmptySnapshot(T0), 'z', 'natural', true).record).toBeNull();
  });
  it('記的速度不在階梯上（很慢）：從第一階開始', () => {
    expect(nextSpeedFor('very-slow')).toBe('slow');
    expect(nextSpeedFor(undefined)).toBe('slow');
  });
});

describe('對話模擬：能不能開', () => {
  const d = DialogueSchema.parse({
    id: 'd-x',
    title: 't',
    situation: 's',
    unit: 1,
    turns: [
      { speaker: 'partner', sentenceId: 's-1-2-1' },
      { speaker: 'me', sentenceId: 's-1-4-1' },
    ],
    source: '自編',
    reviewed: false,
  });

  it('單元沒上完：先完成單元', () => {
    const a = dialogueAvailability(createEmptySnapshot(T0), d, withMotion);
    expect(a).toMatchObject({ unlocked: false, playable: true, lock: 'unit-not-done', reason: '先完成單元 1', completed: false });
  });

  it('單元上完才開；對話完成後 completed', () => {
    const ids = withMotion.lessonsInOrder().filter((l) => l.unit === 1).map((l) => l.id);
    const s = open(createEmptySnapshot(T0), ...ids);
    expect(dialogueAvailability(s, d, withMotion)).toMatchObject({ unlocked: true, lock: null, reason: null });
    s.dialogues['d-x'] = { completedAt: T0, attempts: 1 };
    expect(dialogueAvailability(s, d, withMotion).completed).toBe(true);
  });

  it('句子的詞還沒有動作：動作製作中（比還沒上完優先）', () => {
    expect(dialogueAvailability(createEmptySnapshot(T0), d, raw)).toMatchObject({ playable: false, lock: 'no-motion', reason: '動作製作中' });
  });

  it('找不到句子：資料不完整', () => {
    const bad = { ...d, turns: [...d.turns, { speaker: 'partner' as const, sentenceId: 's-不存在' }] };
    expect(dialogueAvailability(createEmptySnapshot(T0), bad, withMotion)).toMatchObject({ lock: 'missing-sentence', reason: '句子資料不完整' });
  });
});

describe('對話模擬：進度與成績', () => {
  const d = DialogueSchema.parse({
    id: 'd',
    title: 't',
    situation: 's',
    unit: 1,
    turns: [
      { speaker: 'partner', sentenceId: 's-a' },
      { speaker: 'me', sentenceId: 's-b' },
      { speaker: 'partner', sentenceId: 's-c' },
      { speaker: 'me', sentenceId: 's-d' },
    ],
    source: '自編',
    reviewed: false,
  });

  it('進度條：第幾輪、我這方完成幾輪', () => {
    let st = m.start(d);
    expect(dialogueProgress(st, d)).toEqual({ turn: 1, turns: 4, myDone: 0, myTotal: 2 });
    st = m.rate(m.advance(m.advance(st, d), d), d, 'good');
    expect(dialogueProgress(st, d)).toEqual({ turn: 3, turns: 4, myDone: 1, myTotal: 2 });
  });

  it('成績：通過；沒通過時列出要回頭練的句子', () => {
    const run = (r1: 'good' | 'unsure' | 'wrong', r2: 'good' | 'unsure' | 'wrong') => {
      let st = m.rate(m.advance(m.advance(m.start(d), d), d), d, r1);
      st = m.rate(m.advance(m.advance(st, d), d), d, r2);
      return st;
    };
    const ok = run('good', 'good');
    expect(dialogueProgress(ok, d)).toMatchObject({ turn: 4, myDone: 2 });
    expect(dialogueSummary(ok, d)).toEqual({ good: 2, unsure: 0, wrong: 0, total: 2, passed: true, retrySentenceIds: [] });
    expect(dialogueSummary(run('unsure', 'wrong'), d)).toEqual({
      good: 0, unsure: 1, wrong: 1, total: 2, passed: false, retrySentenceIds: ['s-b', 's-d'],
    });
  });

  it('還沒完成不算通過', () => {
    expect(dialogueSummary(m.start(d), d).passed).toBe(false);
  });
});
