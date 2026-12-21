import { describe, expect, it } from 'vitest';
import { QUESTION_TYPES, createContentRepository, spellText } from '@/contracts/content';
import type { Sign } from '@/contracts/content';
import { createEmptySnapshot } from '@/contracts/progress';
import type { Question } from '@/contracts/quiz';
import { createSeededRng } from '@/contracts/runtime';
import { BASICS_SIGN_TYPES, basicsDistractors } from './builders';
import type { BuildEnv } from './builders';
import { generateQuiz } from './generate';
import { grade, summarize } from './grade';
import { makeCtx, passLessons, T0 } from './testing';
import { basicsBundle } from './testing-basics';

const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);
const BASICS = ['handshape-name', 'name-handshape', 'fingerspell'];
const quizOf = (lessonId: string, seed: number, over: Parameters<typeof makeCtx>[0] = {}) =>
  generateQuiz({ kind: 'lesson', lessonId }, makeCtx({ bundle: basicsBundle(), seed, routeId: 'hobby', ...over }));
const ofType = <T extends Question['type']>(qs: Question[], t: T) => qs.filter((q): q is Extract<Question, { type: T }> => q.type === t);

describe('handshape-name（看手形選名稱）', () => {
  it('播一個 kind ≠ word 的詞，選項是同 kind 的名稱，答案索引正確', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const ctx = makeCtx({ bundle: basicsBundle(), seed, routeId: 'hobby' });
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctx).questions, 'handshape-name')) {
        seen++;
        const sign = ctx.content.getSign(q.stimulus.signId) as Sign;
        expect(sign.kind).not.toBe('word');
        expect(q.choices[q.answerIndex]?.label).toBe(sign.gloss);
        expect(q.itemId).toBe(`sign:${sign.id}`);
        for (const c of q.choices) expect(ctx.content.getSign(c.signId as string)?.kind).toBe(sign.kind);
        expect(new Set(q.choices.map((c) => c.label)).size).toBe(q.choices.length);
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('錯誤選項：易混淆優先，再用同 kind，不混進一般詞', () => {
    const ctx = makeCtx({ bundle: basicsBundle() });
    const env: BuildEnv = {
      ctx,
      rng: createSeededRng(3),
      learnedSigns: new Set(ctx.content.signsLearnedThrough('50-1')),
      learnedSentences: [],
      frontier: '50-1',
    };
    for (let i = 0; i < 10; i++) {
      const ds = basicsDistractors(env, ctx.content.getSign('hs-a') as Sign);
      expect(ds[0]?.id).toBe('hs-b');
      expect(ds.map((d) => d.id).sort()).toEqual(['hs-b', 'hs-c', 'hs-d']);
    }
  });

  it('一般詞（word）不出基礎手勢題；基礎手勢也不出方向、找錯、看中文選手語', () => {
    for (const seed of SEEDS) {
      const q1 = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, makeCtx({ bundle: basicsBundle(), seed })).questions;
      expect(q1.every((q) => !BASICS.includes(q.type))).toBe(true);
      const q2 = quizOf('50-1', seed).questions;
      expect(q2.length).toBeGreaterThan(0);
      for (const q of q2) expect([...BASICS_SIGN_TYPES, 'fingerspell']).toContain(q.type);
    }
  });

  it('基礎手勢也出 recognize、produce', () => {
    const types = new Set(SEEDS.flatMap((s) => quizOf('50-1', s).questions.map((q) => q.type)));
    expect(types.has('recognize')).toBe(true);
    expect(types.has('produce')).toBe(true);
    expect(types.has('handshape-name')).toBe(true);
    expect(types.has('name-handshape')).toBe(true);
  });

  it('同 kind 的詞只有自己時出不了（不改出一般詞當選項）', () => {
    const b = basicsBundle();
    b.signs = b.signs.filter((s) => !['hs-b', 'hs-c', 'hs-d'].includes(s.id));
    b.lessons.find((l) => l.id === '50-1')!.newSigns = ['hs-a'];
    const q = generateQuiz({ kind: 'lesson', lessonId: '50-1' }, makeCtx({ bundle: b }));
    expect(q.questions.every((x) => x.type !== 'handshape-name' && x.type !== 'name-handshape')).toBe(true);
  });

  it('作答：選對才算對', () => {
    const q = ofType(quizOf('51-1', 1).questions, 'handshape-name')[0];
    if (!q) throw new Error('沒有 handshape-name 題');
    expect(grade(q, { kind: 'choice', index: q.answerIndex }).correct).toBe(true);
    expect(grade(q, { kind: 'choice', index: (q.answerIndex + 1) % q.choices.length }).correct).toBe(false);
  });
});

describe('name-handshape（看名稱選手形）', () => {
  it('題目寫名稱，3 段同 kind 動畫，答案那段是它', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const ctx = makeCtx({ bundle: basicsBundle(), seed, routeId: 'hobby' });
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '52-1' }, ctx).questions, 'name-handshape')) {
        seen++;
        const right = q.choices[q.answerIndex];
        const rs = ctx.content.getSign(right?.signId as string) as Sign;
        expect(rs.gloss).toBe(q.target);
        expect(q.choices).toHaveLength(3);
        for (const c of q.choices) {
          const s = ctx.content.getSign(c.signId) as Sign;
          expect(s.kind).toBe(rs.kind);
          expect(s.motion).not.toBeNull();
          expect(c.variant).toBeUndefined();
        }
        expect(new Set(q.choices.map((c) => c.signId)).size).toBe(3);
        expect(grade(q, { kind: 'choice', index: q.answerIndex }).correct).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('選項沒有姿勢的手勢不當選項', () => {
    const b = basicsBundle();
    for (const s of b.signs) if (['hs-b', 'hs-c'].includes(s.id)) s.motion = null;
    for (const seed of SEEDS) {
      const ctx = makeCtx({ bundle: b, seed, routeId: 'hobby' });
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '50-1' }, ctx).questions, 'name-handshape')) {
        for (const c of q.choices) expect(['hs-b', 'hs-c']).not.toContain(c.signId);
      }
    }
  });
});

describe('fingerspell（指拼）', () => {
  it('從課的練習詞出：手勢串＝spellText、itemId = null；四個選項都有中文時附中文', () => {
    const b = basicsBundle();
    b.lessons.find((l) => l.id === '51-1')!.fingerspell = [
      { text: 'ㄇㄠ', zh: '貓' },
      { text: 'ㄅㄠ', zh: '包' },
      { text: 'ㄈㄠ', zh: '（測試一）' },
      { text: 'ㄆㄠ', zh: '（測試二）' },
    ];
    const zhOf: Record<string, string> = { ㄇㄠ: '貓', ㄅㄠ: '包', ㄈㄠ: '（測試一）', ㄆㄠ: '（測試二）' };
    let seen = 0;
    for (const seed of SEEDS) {
      const ctx = makeCtx({ bundle: b, seed, routeId: 'hobby' });
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctx);
      for (const q of ofType(quiz.questions, 'fingerspell')) {
        seen++;
        expect(q.itemId).toBeNull();
        expect(q.lessonId).toBe('51-1');
        expect(q.stimulus.signIds).toEqual(spellText(q.stimulus.text, ctx.content.bundle.signs));
        expect(q.choices[q.answerIndex]?.label).toBe(`${q.stimulus.text}（${zhOf[q.stimulus.text]}）`);
        expect(q.choices.every((c) => c.label.endsWith('）'))).toBe(true);
        expect(new Set(q.choices.map((c) => c.label)).size).toBe(q.choices.length);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('練習詞不夠 4 個：用換字母的版本補滿，選項不附中文', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const ctx = makeCtx({ bundle: basicsBundle(), seed, routeId: 'hobby' });
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctx).questions, 'fingerspell')) {
        seen++;
        expect(q.choices).toHaveLength(4);
        expect(q.choices[q.answerIndex]?.label).toBe(q.stimulus.text);
        for (const c of q.choices) expect(c.label).not.toContain('（');
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('練習詞沒有中文時，選項只寫拼的文字', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      for (const q of ofType(quizOf('52-1', seed).questions, 'fingerspell').filter((x) => x.lessonId === '52-1')) {
        seen++;
        expect(['TSL', 'MSN']).toContain(q.choices[q.answerIndex]?.label);
        for (const c of q.choices) expect(c.label).toMatch(/^[A-Z]+$/);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('只有部分有中文：一律不附（避免從括號猜出答案）', () => {
    const b = basicsBundle();
    b.lessons.find((l) => l.id === '51-1')!.fingerspell = [{ text: 'ㄇㄠ', zh: '貓' }, { text: 'ㄅㄠ' }];
    let seen = 0;
    for (const seed of SEEDS) {
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '51-1' }, makeCtx({ bundle: b, seed, routeId: 'hobby' })).questions, 'fingerspell')) {
        seen++;
        for (const c of q.choices) expect(c.label).not.toContain('（');
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('只有一個練習詞：錯誤選項是換一個字母的版本（長度相同、只差一個字）', () => {
    const b = basicsBundle();
    b.lessons.find((l) => l.id === '52-1')!.fingerspell = [{ text: 'TSL' }];
    let seen = 0;
    for (const seed of SEEDS) {
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '52-1' }, makeCtx({ bundle: b, seed, routeId: 'hobby' })).questions, 'fingerspell').filter((x) => x.lessonId === '52-1')) {
        seen++;
        expect(q.choices[q.answerIndex]?.label).toBe('TSL');
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
        q.choices.forEach((c, i) => {
          if (i === q.answerIndex) return;
          expect(c.label).toHaveLength(3);
          const diff = [...c.label].filter((ch, k) => ch !== 'TSL'[k]).length;
          expect(diff).toBe(1);
          expect(c.label).toMatch(/^[A-Z]+$/);
        });
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('拼不出來（有還沒學過的字）、手勢沒有姿勢的練習詞不出題', () => {
    const b = basicsBundle();
    // ㄉ 不存在；ㄅㄠ 的 ㄠ 沒有姿勢
    b.lessons.find((l) => l.id === '51-1')!.fingerspell = [{ text: 'ㄇㄉ' }, { text: 'ㄅㄠ' }];
    b.signs.find((s) => s.id === 'zy-ao')!.motion = null;
    for (const seed of SEEDS) {
      const q = generateQuiz({ kind: 'lesson', lessonId: '51-1' }, makeCtx({ bundle: b, seed, routeId: 'hobby' }));
      expect(ofType(q.questions, 'fingerspell')).toHaveLength(0);
    }
  });

  it('注音的指拼不能用字母手勢（只認已學過的注音／字母）', () => {
    // 52 的字母還沒學（51-1 之前）：在 51-1 拼 "T" 拼不出來
    const b = basicsBundle();
    b.lessons.find((l) => l.id === '51-1')!.fingerspell = [{ text: 'TSL' }, { text: 'ㄇㄠ' }];
    for (const seed of SEEDS) {
      for (const q of ofType(generateQuiz({ kind: 'lesson', lessonId: '51-1' }, makeCtx({ bundle: b, seed, routeId: 'hobby' })).questions, 'fingerspell')) {
        expect(q.stimulus.text).toBe('ㄇㄠ');
      }
    }
  });

  it('作答、算分：指拼不進熟練度（itemId = null）', () => {
    const quiz = quizOf('51-1', 2);
    const q = ofType(quiz.questions, 'fingerspell')[0] ?? ofType(quizOf('51-1', 5).questions, 'fingerspell')[0];
    if (!q) throw new Error('沒有指拼題');
    expect(grade(q, { kind: 'choice', index: q.answerIndex }).correct).toBe(true);
    expect(grade(q, { kind: 'choice', index: (q.answerIndex + 1) % q.choices.length }).correct).toBe(false);
    const s = summarize({ ...quiz, questions: [q] }, [{ questionId: q.id, answer: { kind: 'choice', index: q.answerIndex }, correct: true, answeredAt: T0 }]);
    expect(s.correct).toBe(1);
    expect(s.byItem).toEqual({});
  });

  it('單元考／模擬題的 generated 區塊限定題型時，不會混進指拼', () => {
    const b = basicsBundle();
    b.exams.push({
      id: 'mock-basics',
      routeId: 'hobby',
      title: '測試',
      kind: 'mock',
      passRatio: 0.6,
      sections: [{ kind: 'generated', title: '手形', questionTypes: ['recognize', 'handshape-name'], units: [51], count: 5 }],
      source: '自編',
      reviewed: false,
    } as never);
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'exam', examId: 'mock-basics' }, makeCtx({ bundle: b, seed, routeId: 'hobby' }));
      for (const q of quiz.questions) expect(['recognize', 'handshape-name']).toContain(q.type);
    }
  });
});

describe('基礎手勢題在複習裡', () => {
  it('每日複習能重出已學過的基礎手勢（handshape-name、name-handshape）', () => {
    const s = passLessons(createEmptySnapshot(T0), ['50-1']);
    for (const id of ['hs-a', 'hs-b', 'hs-c', 'hs-d']) {
      s.items[`sign:${id}`] = { mastery: 1, seen: 2, correct: 1, wrong: 1, lastAnsweredAt: T0 - 86400000, lastCorrect: false };
    }
    const types = new Set<string>();
    for (const seed of SEEDS) {
      const q = generateQuiz({ kind: 'daily-review' }, makeCtx({ bundle: basicsBundle(), progress: s, seed }));
      expect(q.questions.length).toBeGreaterThan(0);
      for (const x of q.questions) types.add(x.type);
    }
    expect(types.has('handshape-name')).toBe(true);
    expect(types.has('name-handshape')).toBe(true);
  });

  it('題型表有 3 個基礎手勢題型，路線 emphasis 能加重', () => {
    for (const t of BASICS) expect(QUESTION_TYPES).toContain(t);
    const b = basicsBundle();
    b.routes[0]!.emphasis = { 'handshape-name': 50 };
    let hs = 0;
    let other = 0;
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '50-1' }, makeCtx({ bundle: b, seed, routeId: 'hobby' }));
      for (const q of quiz.questions) {
        if (q.type === 'handshape-name') hs++;
        else other++;
      }
    }
    expect(hs).toBeGreaterThan(0);
    expect(createContentRepository(b).getRoute('hobby')?.emphasis['handshape-name']).toBe(50);
    expect(hs).toBeGreaterThanOrEqual(other / 3);
  });
});

describe('舊課只取路線內的課', () => {
  it('路線只有基礎手勢單元時，小考不會冒出核心課的舊詞；沒選路線時照舊用全部舊課', () => {
    for (const seed of SEEDS) {
      const quiz = quizOf('51-1', seed);
      for (const q of quiz.questions) expect(['50-1', '51-1']).toContain(q.lessonId);
    }
    const lessons = new Set(SEEDS.flatMap((seed) => generateQuiz({ kind: 'lesson', lessonId: '51-1' }, makeCtx({ bundle: basicsBundle(), seed })).questions.map((q) => q.lessonId)));
    expect([...lessons].some((l) => l?.startsWith('1-'))).toBe(true);
  });
});
