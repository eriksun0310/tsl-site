import { describe, expect, it } from 'vitest';
import { KnowledgeArticleSchema, createContentRepository } from '@/contracts/content';
import { createEmptySnapshot } from '@/contracts/progress';
import type { ContentLoaders } from '@/contracts/content';
import type { Question, WrittenQuestion } from '@/contracts/quiz';
import { DAY_MS } from '@/contracts/runtime';
import { applyAnswer, applyQuizAttempt } from '@/store/rules';
import { queries } from '@/store/queries';
import { generateQuiz } from './generate';
import { grade } from './grade';
import { itemFromId } from './items';
import { makeCtx, passLessons, T0 } from './testing';
import { basicsBundle } from './testing-basics';

const SEEDS = Array.from({ length: 15 }, (_, i) => i + 1);
const writtenOf = (qs: Question[]) => qs.filter((q): q is WrittenQuestion => q.type === 'written');
const ctxOf = (over: Parameters<typeof makeCtx>[0] = {}) => makeCtx({ bundle: basicsBundle(), routeId: 'hobby', ...over });

describe('知識課小考', () => {
  it('從文章 questions 出 written 題；題目不夠就全出並寫 shortfall', () => {
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, ctxOf({ seed }));
      expect(quiz.questions).toHaveLength(4);
      expect(quiz.shortfall).toContain('4');
      expect(quiz.shortfall).toContain('10');
      expect(quiz.passRatio).toBe(0.8);
      const ids = quiz.questions.map((q) => q.itemId).sort();
      expect(ids).toEqual([1, 2, 3, 4].map((n) => `knowledge:deaf-culture-test/q${n}`));
      for (const q of quiz.questions) {
        expect(q.type).toBe('written');
        expect(q.lessonId).toBe('60-1');
        expect(q.origin).toBe('current');
      }
      expect(new Set(quiz.questions.map((q) => q.id)).size).toBe(4);
    }
  });

  it('選項洗牌後答案索引還是指到原本的正確選項', () => {
    // 測試文章 qN 的正確選項是「甲乙丙丁」的第 (N-1)%4 個
    const labels = ['甲', '乙', '丙', '丁'];
    for (const seed of SEEDS) {
      for (const q of writtenOf(generateQuiz({ kind: 'lesson', lessonId: '60-1' }, ctxOf({ seed })).questions)) {
        const n = Number((q.itemId as string).split('/q')[1]);
        expect(q.choices[q.answerIndex]?.label).toBe(labels[(n - 1) % 4]);
        expect(q.choices.map((c) => c.label).sort()).toEqual([...labels].sort());
        expect(grade(q, { kind: 'choice', index: q.answerIndex }).correct).toBe(true);
        expect(grade(q, { kind: 'choice', index: (q.answerIndex + 1) % 4 }).feedback).toContain('正確答案');
      }
    }
  });

  it('文章超過 10 題：只出 10 題、不重複、沒有 shortfall；錯題本的題優先', () => {
    const b = basicsBundle();
    const art = b.knowledge.find((k) => k.id === 'deaf-culture-test')!;
    b.knowledge[0] = KnowledgeArticleSchema.parse({
      ...art,
      questions: Array.from({ length: 14 }, (_, i) => ({ id: `q${i + 1}`, prompt: `題 ${i + 1}`, choices: ['甲', '乙'], answer: 0, source: '測試出處' })),
    });
    const s = createEmptySnapshot(T0);
    s.mistakes['knowledge:deaf-culture-test/q14'] = { itemId: 'knowledge:deaf-culture-test/q14', addedAt: T0 - DAY_MS, dueAt: T0 - 1, stage: 0, streak: 0 };
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, makeCtx({ bundle: b, seed, progress: s }));
      expect(quiz.questions).toHaveLength(10);
      expect(quiz.shortfall).toBeUndefined();
      expect(new Set(quiz.questions.map((q) => q.itemId)).size).toBe(10);
      expect(quiz.questions.map((q) => q.itemId)).toContain('knowledge:deaf-culture-test/q14');
      expect(quiz.questions.find((q) => q.itemId === 'knowledge:deaf-culture-test/q14')?.origin).toBe('mistake');
    }
  });

  it('文章還沒載入：出空卷並說明，不丟錯', () => {
    const full = basicsBundle();
    const catalog = { ...full, signs: [], sentences: [], knowledge: [] };
    const loaders: ContentLoaders = { units: {}, knowledge: { 'deaf-culture-test': async () => full.knowledge[0] } };
    const content = createContentRepository(catalog, loaders);
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, makeCtx({ bundle: undefined, ...{ content } }));
    expect(quiz.questions).toHaveLength(0);
    expect(quiz.shortfall).toContain('還沒載入');
  });

  it('載入文章後就出得了', async () => {
    const full = basicsBundle();
    const catalog = { ...full, signs: [], sentences: [], knowledge: [] };
    const loaders: ContentLoaders = { units: {}, knowledge: { 'deaf-culture-test': async () => full.knowledge[0] } };
    const content = createContentRepository(catalog, loaders);
    await content.loadKnowledge('deaf-culture-test');
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, makeCtx({ ...{ content } }));
    expect(quiz.questions).toHaveLength(4);
  });
});

describe('知識題進錯題本、每日複習、錯題本', () => {
  it('答錯進錯題本（itemId = knowledge:…），答對不進', () => {
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, ctxOf());
    const s = createEmptySnapshot(T0);
    const [wrong, right] = quiz.questions;
    applyAnswer(s, wrong!.itemId!, false, T0);
    applyAnswer(s, right!.itemId!, true, T0);
    expect(Object.keys(s.mistakes)).toEqual([wrong!.itemId]);
    expect(s.items[wrong!.itemId!]?.wrong).toBe(1);
  });

  it('錯題本到期後，錯題本練習能重出那一題（origin = mistake）', () => {
    const s = passLessons(createEmptySnapshot(T0), ['60-1']);
    const id = 'knowledge:deaf-culture-test/q2';
    applyAnswer(s, id, false, T0 - 2 * DAY_MS);
    expect(queries.dueMistakes(s, T0).map((m) => m.itemId)).toEqual([id]);
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'mistakes' }, ctxOf({ progress: s, seed }));
      expect(quiz.questions).toHaveLength(1);
      const q = quiz.questions[0] as WrittenQuestion;
      expect(q.type).toBe('written');
      expect(q.itemId).toBe(id);
      expect(q.origin).toBe('mistake');
      expect(q.lessonId).toBe('60-1');
    }
  });

  it('每日複習：知識題和詞、句子混在一起重出', () => {
    const s = passLessons(createEmptySnapshot(T0), ['60-1', '50-1']);
    applyAnswer(s, 'knowledge:deaf-culture-test/q1', false, T0 - 2 * DAY_MS);
    applyAnswer(s, 'knowledge:deaf-culture-test/q3', true, T0 - 3 * DAY_MS);
    applyAnswer(s, 'sign:hs-a', true, T0 - 3 * DAY_MS);
    applyAnswer(s, 'sign:hs-b', true, T0 - 3 * DAY_MS);
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'daily-review' }, ctxOf({ progress: s, seed }));
      const ids = quiz.questions.map((q) => q.itemId);
      expect(ids).toContain('knowledge:deaf-culture-test/q1');
      expect(ids).toContain('knowledge:deaf-culture-test/q3');
      expect(quiz.questions.some((q) => q.type === 'written')).toBe(true);
      expect(quiz.questions.some((q) => q.type !== 'written')).toBe(true);
    }
  });

  it('每日複習：文章沒載入的知識題略過，不丟錯', () => {
    const full = basicsBundle();
    const catalog = { ...full, knowledge: [] };
    const content = createContentRepository(catalog, { units: {}, knowledge: { 'deaf-culture-test': async () => full.knowledge[0] } });
    const s = passLessons(createEmptySnapshot(T0), ['1-1', '60-1']);
    applyAnswer(s, 'knowledge:deaf-culture-test/q1', false, T0 - 2 * DAY_MS);
    applyAnswer(s, 'sign:wo', true, T0 - 3 * DAY_MS);
    const quiz = generateQuiz({ kind: 'daily-review' }, makeCtx({ ...{ content }, progress: s }));
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(quiz.questions.every((q) => q.itemId === 'sign:wo')).toBe(true);
  });

  it('itemFromId：知識題接上；文章或題目不存在回傳 null', () => {
    const { content } = ctxOf();
    const it = itemFromId(content, 'knowledge:deaf-culture-test/q2');
    expect(it?.kind).toBe('knowledge');
    expect(it?.kind === 'knowledge' && it.lessonId).toBe('60-1');
    expect(itemFromId(content, 'knowledge:deaf-culture-test/q99')).toBeNull();
    expect(itemFromId(content, 'knowledge:nope/q1')).toBeNull();
  });
});

describe('知識課解鎖', () => {
  it('考過文章題就解鎖下一課（沒有新詞也一樣）', () => {
    const { content } = ctxOf();
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    expect(queries.lessonAccess(s, content, '61-1').canTakeQuiz).toBe(false);
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '60-1' }, ctxOf());
    applyQuizAttempt(s, { request: quiz.request, correct: 4, total: 4, passed: true, finishedAt: T0 } as never);
    expect(s.lessons['60-1']?.passedAt).toBe(T0);
    expect(queries.lessonAccess(s, content, '61-1').canTakeQuiz).toBe(true);
    expect(queries.lessonAccess(s, content, '61-2').canTakeQuiz).toBe(false);
  });
});
