import { describe, expect, it } from 'vitest';
import type { Question, Quiz, QuizResponse } from '@/contracts/quiz';
import { generateQuiz } from './generate';
import { grade, summarize } from './grade';
import { makeCtx, T0 } from './testing';

const base = { itemId: 'sign:wo' as const, lessonId: '1-1', origin: 'current' as const, prompt: '' };

describe('改題', () => {
  it('選擇題：選到正確答案才對，回饋寫正確答案', () => {
    const q: Question = {
      ...base,
      id: 'q1',
      type: 'recognize',
      stimulus: { kind: 'sign', signId: 'wo' },
      choices: [{ label: '你' }, { label: '我' }],
      answerIndex: 1,
    };
    expect(grade(q, { kind: 'choice', index: 1 })).toEqual({ correct: true, feedback: '正確答案：我' });
    expect(grade(q, { kind: 'choice', index: 0 }).correct).toBe(false);
    // 作答種類不對算錯
    expect(grade(q, { kind: 'self', rating: 'good' }).correct).toBe(false);
  });

  it('方向題、看句子、學科題', () => {
    const d: Question = {
      ...base,
      id: 'q',
      type: 'direction',
      stimulus: { kind: 'sign', signId: 'ta' },
      choices: [
        { label: '比的人自己', referent: 'self' },
        { label: '旁邊的人', referent: 'third' },
      ],
      answerIndex: 1,
    };
    expect(grade(d, { kind: 'choice', index: 1 })).toEqual({ correct: true, feedback: '正確答案：旁邊的人' });
    const w: Question = { ...base, itemId: null, id: 'w', type: 'written', choices: [{ label: 'A' }, { label: 'B' }], answerIndex: 0, explanation: '因為' };
    expect(grade(w, { kind: 'choice', index: 0 }).feedback).toBe('正確答案：A。因為');
  });

  it('看中文選手語、找錯：回饋說第幾段、錯在哪', () => {
    const p: Question = { ...base, id: 'q', type: 'pick-sign', target: '我', choices: [{ kind: 'sign', signId: 'ni' }, { kind: 'sign', signId: 'wo' }], answerIndex: 1 };
    expect(grade(p, { kind: 'choice', index: 1 })).toEqual({ correct: true, feedback: '「我」是第 2 段' });
    const s: Question = {
      ...base,
      id: 'q',
      type: 'spot-error',
      signId: 'wo',
      choices: [{ kind: 'sign', signId: 'wo', variant: 'handshape', seed: 1 }, { kind: 'sign', signId: 'wo' }],
      answerIndex: 1,
      errorKind: 'handshape',
    };
    const r = grade(s, { kind: 'choice', index: 0 });
    expect(r.correct).toBe(false);
    expect(r.feedback).toContain('手指改錯');
  });

  it('排順序：每個位置都對才對', () => {
    const q: Question = {
      ...base,
      itemId: 'sentence:s-1-4-1',
      id: 'q',
      type: 'order',
      stimulus: { kind: 'sentence', sentenceId: 's-1-4-1' },
      cards: [
        { signId: 'wo', label: '我' },
        { signId: 'pengyou', label: '朋友' },
        { signId: 'ta', label: '他' },
      ],
      answer: ['ta', 'wo', 'pengyou'],
    };
    expect(grade(q, { kind: 'order', order: ['ta', 'wo', 'pengyou'] })).toEqual({ correct: true, feedback: '正確順序：他 我 朋友' });
    expect(grade(q, { kind: 'order', order: ['wo', 'ta', 'pengyou'] }).correct).toBe(false);
    expect(grade(q, { kind: 'order', order: ['ta', 'wo'] }).correct).toBe(false);
    expect(grade(q, { kind: 'choice', index: 0 }).correct).toBe(false);
  });

  it('自己比、術科：只有自評 good 算對', () => {
    const q: Question = { ...base, id: 'q', type: 'produce', target: '我', reference: { kind: 'sign', signId: 'wo' } };
    expect(grade(q, { kind: 'self', rating: 'good' }).correct).toBe(true);
    expect(grade(q, { kind: 'self', rating: 'unsure' }).correct).toBe(false);
    expect(grade(q, { kind: 'self', rating: 'wrong' }).correct).toBe(false);
    const p: Question = { ...base, itemId: null, id: 'p', type: 'practical', target: 'x', references: [], rubric: ['詞序'] };
    expect(grade(p, { kind: 'self', rating: 'good' }).correct).toBe(true);
  });

  it('出題器出的每一題，答正確答案都會被改成對', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const quiz = generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        const a =
          q.type === 'order'
            ? ({ kind: 'order', order: q.answer } as const)
            : q.type === 'produce' || q.type === 'practical'
              ? ({ kind: 'self', rating: 'good' } as const)
              : ({ kind: 'choice', index: q.answerIndex } as const);
        expect(grade(q, a).correct).toBe(true);
      }
    }
  });
});

describe('算分', () => {
  const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx());
  const resp = (i: number, correct: boolean, t = 0): QuizResponse => ({
    questionId: quiz.questions[i]!.id,
    answer: { kind: 'choice', index: 0 },
    correct,
    answeredAt: T0 + t,
  });

  it('8/10 及格、7/10 不及格', () => {
    const r8 = quiz.questions.map((_, i) => resp(i, i < 8));
    expect(summarize(quiz, r8)).toMatchObject({ correct: 8, total: 10, ratio: 0.8, passed: true });
    const r7 = quiz.questions.map((_, i) => resp(i, i < 7));
    expect(summarize(quiz, r7).passed).toBe(false);
  });

  it('沒答的算錯；同一題答兩次以最後一次為準；不在考卷裡的回答不算', () => {
    const rs = [resp(0, false), resp(0, true, 1), resp(1, true), { ...resp(2, true), questionId: 'nope' }];
    const s = summarize(quiz, rs);
    expect(s.correct).toBe(2);
    expect(s.total).toBe(10);
    expect(s.passed).toBe(false);
  });

  it('每個項目答對幾題、答錯幾題', () => {
    const rs = quiz.questions.map((_, i) => resp(i, i % 2 === 0));
    const s = summarize(quiz, rs);
    let c = 0;
    let w = 0;
    for (const v of Object.values(s.byItem)) {
      c += v?.correct ?? 0;
      w += v?.wrong ?? 0;
    }
    expect(c).toBe(5);
    expect(w).toBe(5);
  });

  it('空考卷不算及格', () => {
    const empty: Quiz = { id: 'x', request: { kind: 'mistakes' }, questions: [], passRatio: 0.8 };
    expect(summarize(empty, [])).toMatchObject({ total: 0, ratio: 0, passed: false });
  });
});
