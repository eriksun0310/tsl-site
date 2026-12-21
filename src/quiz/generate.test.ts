import { describe, expect, it } from 'vitest';
import type { Question } from '@/contracts/quiz';
import { QUIZ_RULES } from '@/contracts/quiz';
import { DAY_MS, createSeededRng } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';
import { generateQuiz } from './generate';
import { signDistractors } from './builders';
import { allVariants, makeCtx, passLessons, rawFixtureBundle, T0, testBundle } from './testing';

const typesOf = (qs: Question[]) => new Set(qs.map((q) => q.type));
const itemsOf = (qs: Question[]) => qs.map((q) => q.itemId);

describe('課後小考', () => {
  it('第一課（沒有舊課）：10 題全出本課，第一題是看手語選意思', () => {
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx());
    expect(quiz.questions).toHaveLength(QUIZ_RULES.lessonTotal);
    expect(quiz.shortfall).toBeUndefined();
    expect(quiz.passRatio).toBe(0.8);
    expect(quiz.questions[0]?.type).toBe('recognize');
    for (const q of quiz.questions) {
      expect(q.origin).toBe('current');
      expect(['sign:wo', 'sign:ni', 'sign:ta']).toContain(q.itemId);
    }
    // 題目 id 唯一
    expect(new Set(quiz.questions.map((q) => q.id)).size).toBe(10);
  });

  it('本課 6 題、舊課 4 題', () => {
    const ctx = makeCtx({ progress: passLessons(createEmptySnapshot(T0), ['1-1', '1-2', '1-3']) });
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, ctx);
    expect(quiz.questions).toHaveLength(10);
    const current = quiz.questions.filter((q) => q.origin === 'current');
    const review = quiz.questions.filter((q) => q.origin !== 'current');
    expect(current).toHaveLength(QUIZ_RULES.lessonCurrent);
    expect(review).toHaveLength(QUIZ_RULES.lessonReview);
    for (const q of current) expect(q.lessonId).toBe('1-4');
    for (const q of review) expect(['1-1', '1-2', '1-3']).toContain(q.lessonId);
  });

  it('舊課優先抽錯題本到期的、其次答錯過的', () => {
    const s = passLessons(createEmptySnapshot(T0), ['1-1', '1-2', '1-3']);
    s.mistakes['sign:women'] = { itemId: 'sign:women', addedAt: T0 - 3 * DAY_MS, dueAt: T0 - DAY_MS, stage: 0, streak: 0 };
    s.mistakes['sign:shei'] = { itemId: 'sign:shei', addedAt: T0 - 3 * DAY_MS, dueAt: T0 - 2 * DAY_MS, stage: 1, streak: 1 };
    s.items['sign:wo'] = { mastery: 1, seen: 3, correct: 2, wrong: 1, lastAnsweredAt: T0 - DAY_MS, lastCorrect: true };
    for (let seed = 1; seed <= 20; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ progress: s, seed }));
      const review = quiz.questions.filter((q) => q.origin !== 'current');
      const ids = itemsOf(review);
      expect(ids).toContain('sign:women');
      expect(ids).toContain('sign:shei');
      expect(ids).toContain('sign:wo');
      expect(review.filter((q) => q.origin === 'mistake').map((q) => q.itemId).sort()).toEqual(['sign:shei', 'sign:women']);
    }
  });

  it('句子題只用每個詞都學過的句子', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-3' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        expect(q.itemId).not.toBe('sentence:s-test-1-3-x');
        if (q.type === 'sentence') for (const c of q.choices) expect(c.sentenceId).not.toBe('s-test-1-3-x');
      }
    }
  });

  it('題型有開始的課：1-1 不出找錯、看句子、排順序；1-3 不出排順序', () => {
    const early = new Set<Question['type']>();
    const mid = new Set<Question['type']>();
    for (let seed = 1; seed <= 30; seed++) {
      typesOf(generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ seed })).questions).forEach((t) => early.add(t));
      typesOf(generateQuiz({ kind: 'lesson', lessonId: '1-3' }, makeCtx({ seed })).questions).forEach((t) => mid.add(t));
    }
    expect([...early].sort()).toEqual(['direction', 'pick-sign', 'produce', 'recognize']);
    expect(mid.has('spot-error')).toBe(true);
    expect(mid.has('sentence')).toBe(true);
    expect(mid.has('order')).toBe(false);
  });

  it('1-4 起會出排順序：詞卡打亂、答案是句子的詞序', () => {
    let found = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        if (q.type !== 'order') continue;
        found++;
        const s = makeCtx().content.getSentence(q.stimulus.sentenceId)!;
        expect(q.answer).toEqual(s.gloss);
        expect(q.cards.map((c) => c.signId).sort()).toEqual(s.gloss.slice().sort());
        expect(q.cards.map((c) => c.signId)).not.toEqual(s.gloss);
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('同一個 seed 出一樣的考卷', () => {
    const a = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed: 7 }));
    const b = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed: 7 }));
    expect(a).toEqual(b);
  });

  it('入門課沒有小考；找不到的課回報原因', () => {
    expect(generateQuiz({ kind: 'lesson', lessonId: '0-1' }, makeCtx()).shortfall).toBe('入門課沒有小考');
    expect(generateQuiz({ kind: 'lesson', lessonId: '9-9' }, makeCtx()).questions).toHaveLength(0);
  });

  it('同一份考試裡題型分散（不會全是同一種）', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed }));
      expect(typesOf(quiz.questions).size).toBeGreaterThanOrEqual(4);
    }
  });

  it('排列由易到難：看手語選意思在前、自己比在後', () => {
    const order = ['recognize', 'pick-sign', 'direction', 'spot-error', 'sentence', 'order', 'produce'];
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed: 3 }));
    const idx = quiz.questions.map((q) => order.indexOf(q.type));
    expect(idx).toEqual(idx.slice().sort((a, b) => a - b));
  });
});

describe('錯誤選項用易混淆詞', () => {
  it('易混淆詞排在最前面', () => {
    const ctx = makeCtx();
    const content = ctx.content;
    const env = {
      ctx,
      rng: createSeededRng(1),
      learnedSigns: new Set(content.signsLearnedThrough('1-4')),
      learnedSentences: [],
      frontier: '1-4',
    };
    expect(signDistractors(env, content.getSign('shi')!)[0]?.id).toBe('bushi');
    expect(signDistractors(env, content.getSign('ta')!)[0]?.id).toBe('ni');
    // 不含自己
    expect(signDistractors(env, content.getSign('ta')!).map((s) => s.id)).not.toContain('ta');
  });

  it('看手語選意思：選項裡一定有易混淆詞', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        if (q.type !== 'recognize') continue;
        const sign = makeCtx().content.getSign(q.stimulus.signId)!;
        const conf = sign.confusables.map((c) => c.signId);
        expect(q.choices.some((c) => c.signId && conf.includes(c.signId))).toBe(true);
        expect(q.choices[q.answerIndex]?.signId).toBe(sign.id);
        expect(q.choices.length).toBeGreaterThanOrEqual(3);
        expect(q.choices.length).toBeLessThanOrEqual(QUIZ_RULES.textChoices);
      }
    }
  });

  it('看中文選手語：3 段動畫；空間類的詞放一段左右相反版本', () => {
    let spatial = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        if (q.type !== 'pick-sign') continue;
        expect(q.choices).toHaveLength(QUIZ_RULES.animationChoices);
        const right = q.choices[q.answerIndex]!;
        expect(right.kind === 'sign' && !right.variant).toBe(true);
        if (q.itemId === 'sign:ta') {
          spatial++;
          expect(q.choices.some((c) => c.kind === 'sign' && c.signId === 'ta' && c.variant === 'swap-hands')).toBe(true);
        }
      }
    }
    expect(spatial).toBeGreaterThan(0);
  });

  it('方向題只出有寫 referent 的詞，答案對應 referent', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ seed }));
      for (const q of quiz.questions) {
        if (q.type !== 'direction') continue;
        const sign = makeCtx().content.getSign(q.stimulus.signId)!;
        expect(q.choices[q.answerIndex]?.referent).toBe(sign.referent);
      }
    }
    const q2 = generateQuiz({ kind: 'lesson', lessonId: '1-3' }, makeCtx({ seed: 1 }));
    expect(q2.questions.filter((q) => q.type === 'direction' && q.origin === 'current')).toHaveLength(0);
  });

  it('找錯：只出播放器說能做的錯誤；一段對一段錯', () => {
    const ctx = (seed: number) => makeCtx({ seed, availableErrorVariants: allVariants });
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-3' }, ctx(seed));
      for (const q of quiz.questions) {
        if (q.type !== 'spot-error') continue;
        n++;
        // fixtures 只有我／你／他有動作
        expect(['wo', 'ni', 'ta']).toContain(q.signId);
        expect(q.choices).toHaveLength(2);
        const right = q.choices[q.answerIndex]!;
        const wrong = q.choices[1 - q.answerIndex]!;
        expect(right.kind === 'sign' && right.variant).toBeFalsy();
        expect(wrong.kind === 'sign' && wrong.variant).toBe(q.errorKind);
        if (q.signId === 'ta') expect(q.errorKind).toBe('swap-hands');
      }
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('路線加重題型', () => {
  it('興趣入門（看手語、方向 ×2）比不加權多出這兩種', () => {
    const count = (routeId: 'hobby' | null) => {
      let c = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const quiz = generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, makeCtx({ seed, routeId }));
        c += quiz.questions.filter((q) => q.type === 'recognize' || q.type === 'direction').length;
      }
      return c;
    };
    expect(count('hobby')).toBeGreaterThan(count(null));
  });
});

describe('單元考', () => {
  it('20 題，抽整個單元，題型混合', () => {
    const quiz = generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, makeCtx({ seed: 2 }));
    expect(quiz.questions).toHaveLength(QUIZ_RULES.unitExamTotal);
    const lessons = new Set(quiz.questions.map((q) => q.lessonId));
    expect([...lessons].sort()).toEqual(['1-1', '1-2', '1-3', '1-4']);
    expect(typesOf(quiz.questions).size).toBeGreaterThanOrEqual(5);
  });

  it('用課後小考的請求打開單元考，也出 20 題', () => {
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-5' }, makeCtx());
    expect(quiz.questions).toHaveLength(20);
    expect(quiz.request).toEqual({ kind: 'lesson', lessonId: '1-5' });
  });

  it('examScope 限定範圍', () => {
    const b = testBundle();
    b.lessons.find((l) => l.id === '1-5')!.examScope = ['1-1'];
    const quiz = generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, makeCtx({ bundle: b }));
    expect(new Set(quiz.questions.map((q) => q.lessonId))).toEqual(new Set(['1-1']));
    expect(quiz.questions).toHaveLength(20);
  });

  it('錯題本的項目一定會考到', () => {
    const s = createEmptySnapshot(T0);
    s.mistakes['sign:mingzi'] = { itemId: 'sign:mingzi', addedAt: T0, dueAt: T0 + DAY_MS, stage: 0, streak: 0 };
    const quiz = generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, makeCtx({ progress: s }));
    expect(quiz.questions.find((q) => q.itemId === 'sign:mingzi')?.origin).toBe('mistake');
  });
});

describe('每日複習、錯題本', () => {
  it('什麼都沒學過：不出題並說明', () => {
    const quiz = generateQuiz({ kind: 'daily-review' }, makeCtx());
    expect(quiz.questions).toHaveLength(0);
    expect(quiz.shortfall).toBeTruthy();
  });

  it('約 10 題，錯題本到期的在裡面、標成 mistake', () => {
    const s = passLessons(createEmptySnapshot(T0 - 10 * DAY_MS), ['1-1', '1-2', '1-3', '1-4']);
    const ids = ['wo', 'ni', 'ta', 'women', 'nimen', 'tamen', 'mingzi', 'shenme', 'shei', 'pengyou', 'shi', 'bushi'];
    ids.forEach((id, i) => {
      s.items[`sign:${id}`] = { mastery: 3, seen: 3, correct: 3, wrong: 0, lastAnsweredAt: T0 - i * DAY_MS, lastCorrect: true };
    });
    s.mistakes['sign:wo'] = { itemId: 'sign:wo', addedAt: T0 - DAY_MS, dueAt: T0 - 1000, stage: 0, streak: 0 };
    const quiz = generateQuiz({ kind: 'daily-review' }, makeCtx({ progress: s }));
    expect(quiz.questions).toHaveLength(QUIZ_RULES.dailyReviewTotal);
    expect(quiz.questions.find((q) => q.itemId === 'sign:wo')?.origin).toBe('mistake');
    // 很久沒練的（bushi 11 天前）一定在；昨天剛練的 ni 不在（快忘記的優先）
    expect(itemsOf(quiz.questions)).toContain('sign:bushi');
    expect(itemsOf(quiz.questions)).not.toContain('sign:ni');
  });

  it('錯題本練習只出到期的', () => {
    const s = passLessons(createEmptySnapshot(T0), ['1-1']);
    s.mistakes['sign:wo'] = { itemId: 'sign:wo', addedAt: T0, dueAt: T0 - 1, stage: 0, streak: 0 };
    s.mistakes['sign:ni'] = { itemId: 'sign:ni', addedAt: T0, dueAt: T0 + DAY_MS, stage: 0, streak: 0 };
    const quiz = generateQuiz({ kind: 'mistakes' }, makeCtx({ progress: s }));
    expect(itemsOf(quiz.questions)).toEqual(['sign:wo']);
    expect(quiz.questions[0]?.origin).toBe('mistake');
    const none = generateQuiz({ kind: 'mistakes' }, makeCtx({ progress: passLessons(createEmptySnapshot(T0), ['1-1']) }));
    expect(none.questions).toHaveLength(0);
    expect(none.shortfall).toBe('今天沒有到期的錯題');
  });
});

describe('畢業考、模擬題', () => {
  it('generated 區塊只出指定題型和題數', () => {
    const quiz = generateQuiz({ kind: 'exam', examId: 'grad-hobby' }, makeCtx());
    expect(quiz.questions).toHaveLength(10);
    for (const q of quiz.questions) expect(['recognize', 'pick-sign', 'direction']).toContain(q.type);
  });

  it('學科、術科、對話區塊；及格比例和時間照題組', () => {
    const quiz = generateQuiz({ kind: 'exam', examId: 'mock-test' }, makeCtx());
    expect(quiz.passRatio).toBe(0.6);
    expect(quiz.timeLimitSec).toBe(600);
    expect(quiz.dialogueIds).toEqual(['d-fixture']);
    expect(quiz.questions.map((q) => q.type)).toEqual(['recognize', 'recognize', 'recognize', 'written', 'practical']);
    const w = quiz.questions[3]!;
    if (w.type !== 'written') throw new Error();
    expect(w.choices[w.answerIndex]?.label).toBe('顏色');
    const p = quiz.questions[4]!;
    if (p.type !== 'practical') throw new Error();
    expect(p.references).toEqual([{ kind: 'sentence', sentenceId: 's-1-4-1' }]);
    expect(new Set(quiz.questions.map((q) => q.id)).size).toBe(5);
  });

  it('找不到考試', () => {
    expect(generateQuiz({ kind: 'exam', examId: 'nope' }, makeCtx()).shortfall).toContain('nope');
  });
});

describe('內容不夠時', () => {
  it('一課只有一個詞：用不同題型、再重複題型出滿 10 題', () => {
    const b = testBundle();
    b.lessons.find((l) => l.id === '1-1')!.newSigns = ['wo'];
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ bundle: b }));
    expect(quiz.questions).toHaveLength(10);
    expect(new Set(quiz.questions.map((q) => q.itemId))).toEqual(new Set(['sign:wo']));
    // 選項只能用學過的詞（S6 合併 1）：只學一個詞時沒有錯誤選項，只剩方向題、自己比
    expect(typesOf(quiz.questions)).toEqual(new Set(['direction', 'produce']));
  });

  it('選項只用學過的詞；沒有姿勢的詞和句子不出題（S6 合併 1）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const ctx = makeCtx({ seed, bundle: rawFixtureBundle(), availableErrorVariants: allVariants });
      const learned = new Set(ctx.content.signsLearnedThrough('1-1'));
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, ctx);
      for (const q of quiz.questions) {
        // fixtures 只有我／你／他有動作
        expect(['sign:wo', 'sign:ni', 'sign:ta']).toContain(q.itemId);
        if (q.type === 'recognize') for (const c of q.choices) expect(learned.has(c.signId!)).toBe(true);
        if (q.type === 'pick-sign')
          for (const c of q.choices) if (c.kind === 'sign') expect(ctx.content.getSign(c.signId)?.motion).toBeTruthy();
      }
    }
  });

  it('連一題都出不了：回報 shortfall', () => {
    const b = testBundle();
    b.lessons.find((l) => l.id === '1-1')!.newSigns = [];
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ bundle: b }));
    expect(quiz.questions).toHaveLength(0);
    expect(quiz.shortfall).toContain('只出得了 0 題');
  });
});
