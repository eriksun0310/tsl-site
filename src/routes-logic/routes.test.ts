import { describe, expect, it } from 'vitest';
import { DialogueSchema, createContentRepository } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { createEmptySnapshot } from '@/contracts/progress';
import type { ProgressSnapshot } from '@/contracts/progress';
import { dailyReviewSize, dialogueMachine as m, routeLogic } from './index';

const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);
const content = createContentRepository(FIXTURE_BUNDLE);
const pass = (s: ProgressSnapshot, ...ids: string[]) => {
  for (const id of ids) s.lessons[id] = { viewedAt: T0, bestRatio: 1, passedAt: T0, attempts: 1 };
  return s;
};

describe('路線計畫', () => {
  it('興趣入門：路線的課、每日份量、加重題型、畢業考', () => {
    const plan = routeLogic.routePlan('hobby', createEmptySnapshot(T0), content)!;
    expect(plan.lessons).toEqual(['0-1', '1-1', '1-2', '1-3', '1-4', '1-5']);
    expect(plan.dailyMinutes).toBe(10);
    expect(plan.dailyReviewSize).toBe(10);
    expect(plan.questionWeights).toEqual({
      recognize: 2,
      'pick-sign': 1,
      direction: 2,
      'spot-error': 1,
      sentence: 1,
      order: 1,
      produce: 1,
      // 第 3 波的基礎手勢題型，路線沒加重就是 1
      'handshape-name': 1,
      'name-handshape': 1,
      fingerspell: 1,
    });
    expect(plan.graduationExamId).toBe('grad-hobby');
    expect(plan.graduationUnlocked).toBe(false);
  });

  it('設定裡自訂每日分鐘數優先', () => {
    const s = createEmptySnapshot(T0);
    s.settings.dailyMinutes = 30;
    const plan = routeLogic.routePlan('hobby', s, content)!;
    expect(plan.dailyMinutes).toBe(30);
    expect(plan.dailyReviewSize).toBe(20);
  });

  it('每日複習題數：最少 10、最多 20', () => {
    expect(dailyReviewSize(5)).toBe(10);
    expect(dailyReviewSize(15)).toBe(15);
    expect(dailyReviewSize(60)).toBe(20);
  });

  it('路線內的課全部完成（入門課看過）才開放畢業考', () => {
    const s = pass(createEmptySnapshot(T0), '1-1', '1-2', '1-3', '1-4', '1-5');
    expect(routeLogic.routePlan('hobby', s, content)!.graduationUnlocked).toBe(false);
    s.lessons['0-1'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    expect(routeLogic.routePlan('hobby', s, content)!.graduationUnlocked).toBe(true);
  });

  it('內容裡沒有的路線回傳 null', () => {
    expect(routeLogic.routePlan('chat', createEmptySnapshot(T0), content)).toBeNull();
  });

  it('課在不在路線裡', () => {
    expect(routeLogic.isLessonInRoute('hobby', '1-3', content)).toBe(true);
    expect(routeLogic.isLessonInRoute('chat', '1-3', content)).toBe(false);
    expect(routeLogic.isLessonInRoute('hobby', '9-1', content)).toBe(false);
  });
});

describe('速度階梯', () => {
  it('慢 → 正常 → 自然 → 完成', () => {
    const s = createEmptySnapshot(T0);
    expect(routeLogic.nextLadderSpeed(s, 's-1-4-1')).toBe('slow');
    s.speedLadder['s-1-4-1'] = 'slow';
    expect(routeLogic.nextLadderSpeed(s, 's-1-4-1')).toBe('normal');
    s.speedLadder['s-1-4-1'] = 'normal';
    expect(routeLogic.nextLadderSpeed(s, 's-1-4-1')).toBe('natural');
    s.speedLadder['s-1-4-1'] = 'natural';
    expect(routeLogic.nextLadderSpeed(s, 's-1-4-1')).toBeNull();
  });
});

describe('對話模擬狀態機', () => {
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

  it('對方 → 我（提示 → 答案自評）→ 對方 → 我 → 完成', () => {
    let st = m.start(d);
    expect(st).toEqual({ dialogueId: 'd', turnIndex: 0, phase: 'partner', sentenceId: 's-a', ratings: [] });
    st = m.advance(st, d);
    expect(st).toMatchObject({ turnIndex: 1, phase: 'me-prompt', sentenceId: 's-b' });
    st = m.advance(st, d);
    expect(st.phase).toBe('me-reveal');
    expect(m.advance(st, d)).toBe(st); // 要自評才能往下
    st = m.rate(st, d, 'good');
    expect(st).toMatchObject({ turnIndex: 2, phase: 'partner', ratings: ['good'] });
    expect(m.rate(st, d, 'good')).toBe(st); // 對方那輪不能自評
    st = m.rate(m.advance(m.advance(st, d), d), d, 'good');
    expect(st).toMatchObject({ phase: 'done', sentenceId: null, ratings: ['good', 'good'] });
    expect(m.isPassed(st)).toBe(true);
    expect(m.advance(st, d)).toBe(st);
  });

  it('有一輪不是 good 就沒通過；還沒完成也沒通過', () => {
    let st = m.start(d);
    expect(m.isPassed(st)).toBe(false);
    st = m.rate(m.advance(m.advance(st, d), d), d, 'unsure');
    st = m.rate(m.advance(m.advance(st, d), d), d, 'good');
    expect(st.phase).toBe('done');
    expect(m.isPassed(st)).toBe(false);
  });

  it('我先開始的對話', () => {
    const d2 = { ...d, turns: [{ speaker: 'me' as const, sentenceId: 's-x' }, ...d.turns] };
    expect(m.start(d2)).toMatchObject({ phase: 'me-prompt', sentenceId: 's-x' });
  });

  it('不同對話的狀態不會被推進', () => {
    const st = m.start(d);
    expect(m.advance(st, { ...d, id: 'other' })).toBe(st);
  });
});
