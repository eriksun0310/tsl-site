/**
 * 詞還沒載入（閘門只載路線內的單元）時，出題器要略過那個詞、不能丟錯。
 * 用 createContentRepository(catalog, loaders) 只載一部分單元。
 */
import { describe, expect, it } from 'vitest';
import { createContentRepository, parseLessonId } from '@/contracts/content';
import type { ContentBundle, ContentRepository } from '@/contracts/content';
import { createEmptySnapshot } from '@/contracts/progress';
import { DAY_MS } from '@/contracts/runtime';
import { applyAnswer } from '@/store/rules';
import { generateQuiz } from './generate';
import { makeCtx, passLessons, T0 } from './testing';
import { basicsBundle } from './testing-basics';

const SEEDS = Array.from({ length: 15 }, (_, i) => i + 1);

/** 目錄（沒有詞句）＋依單元載入的 loaders，跟網站裡 src/content 的做法一樣 */
function lazyContent(full: ContentBundle): ContentRepository {
  const catalog: ContentBundle = { ...structuredClone(full), signs: [], sentences: [], knowledge: [] };
  const units = new Set(full.lessons.map((l) => l.unit));
  const loaders: Record<number, () => Promise<Record<string, unknown>>> = {};
  for (const u of units) {
    loaders[u] = async () => ({
      [`signs/unit-${u}.json`]: full.signs.filter((s) => parseLessonId(s.lesson).unit === u),
      [`sentences/unit-${u}.json`]: full.sentences.filter((s) => parseLessonId(s.lesson).unit === u),
    });
  }
  return createContentRepository(catalog, { units: loaders, knowledge: {} });
}
const ctxWith = (content: ContentRepository, over: Parameters<typeof makeCtx>[0] = {}) => ({ ...makeCtx({ routeId: 'hobby', ...over }), content });

describe('只載入部分單元也能出題', () => {
  it('本課的詞都沒載入：出空卷、不丟錯', () => {
    const content = lazyContent(basicsBundle());
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-1' }, ctxWith(content, { seed }));
      expect(quiz.questions).toHaveLength(0);
      expect(quiz.shortfall).toBeDefined();
    }
  });

  it('只載單元 1：單元 1 的課照常出題；沒載入的基礎手勢課出空卷', async () => {
    const content = lazyContent(basicsBundle());
    await content.loadUnits([1]);
    const q1 = generateQuiz({ kind: 'lesson', lessonId: '1-4' }, ctxWith(content, { progress: passLessons(createEmptySnapshot(T0), ['1-1', '1-2', '1-3']), routeId: null }));
    expect(q1.questions).toHaveLength(10);
    expect(generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctxWith(content)).questions).toHaveLength(0);
    expect(generateQuiz({ kind: 'lesson', lessonId: '52-1' }, ctxWith(content)).questions).toHaveLength(0);
  });

  it('只載單元 51：指拼、看手形選名稱照常出；注音課之前的單元 50、52 沒載入也不影響', async () => {
    const content = lazyContent(basicsBundle());
    await content.loadUnits([51]);
    const types = new Set<string>();
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctxWith(content, { seed }));
      expect(quiz.questions.length).toBeGreaterThan(0);
      for (const q of quiz.questions) types.add(q.type);
    }
    expect(types.has('fingerspell')).toBe(true);
    expect(types.has('handshape-name')).toBe(true);
    // 沒載入的單元 52 的字母不會被拿來當選項、也拼不出字母指拼
    const b = basicsBundle();
    b.lessons.find((l) => l.id === '51-1')!.fingerspell = [{ text: 'TSL' }, { text: 'ㄇㄠ', zh: '貓' }];
    const content2 = lazyContent(b);
    await content2.loadUnits([51]);
    for (const seed of SEEDS) {
      for (const q of generateQuiz({ kind: 'lesson', lessonId: '51-1' }, ctxWith(content2, { seed })).questions) {
        if (q.type === 'fingerspell') expect(q.stimulus.text).toBe('ㄇㄠ');
      }
    }
  });

  it('舊課的單元沒載入：舊課題略過，本課補滿', async () => {
    const content = lazyContent(basicsBundle());
    await content.loadUnits([52]); // 50、51 沒載入
    const progress = passLessons(createEmptySnapshot(T0), ['50-1', '51-1']);
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '52-1' }, ctxWith(content, { seed, progress }));
      expect(quiz.questions).toHaveLength(10);
      for (const q of quiz.questions) expect(q.lessonId).toBe('52-1');
    }
  });

  it('每日複習、錯題本：進度裡的詞沒載入就略過', async () => {
    const content = lazyContent(basicsBundle());
    await content.loadUnits([50]);
    const s = passLessons(createEmptySnapshot(T0), ['1-1', '50-1']);
    applyAnswer(s, 'sign:wo', false, T0 - 2 * DAY_MS); // 單元 1 沒載入
    applyAnswer(s, 'sign:hs-a', false, T0 - 2 * DAY_MS);
    applyAnswer(s, 'sentence:s-test-1-3-1', false, T0 - 2 * DAY_MS);
    applyAnswer(s, 'sign:不存在的詞', false, T0 - 2 * DAY_MS);
    for (const seed of SEEDS) {
      const daily = generateQuiz({ kind: 'daily-review' }, ctxWith(content, { seed, progress: s }));
      const mistakes = generateQuiz({ kind: 'mistakes' }, ctxWith(content, { seed, progress: s }));
      for (const q of [...daily.questions, ...mistakes.questions]) expect(q.itemId).toBe('sign:hs-a');
      expect(mistakes.questions.length).toBeGreaterThan(0);
    }
  });

  it('單元考、模擬題：範圍內的詞沒載入也不丟錯', async () => {
    const content = lazyContent(basicsBundle());
    const ctx = ctxWith(content);
    expect(() => generateQuiz({ kind: 'exam', examId: 'mock-test' }, ctx)).not.toThrow();
    expect(() => generateQuiz({ kind: 'unit-exam', unit: 1, lessonId: '1-5' }, ctx)).not.toThrow();
    const quiz = generateQuiz({ kind: 'exam', examId: 'mock-test' }, ctx);
    // 看手語區塊沒詞可出，學科、術科題還在
    expect(quiz.questions.some((q) => q.type === 'written')).toBe(true);
  });

  it('載入之後同一個出題器就出得了題', async () => {
    const content = lazyContent(basicsBundle());
    expect(generateQuiz({ kind: 'lesson', lessonId: '50-1' }, ctxWith(content)).questions).toHaveLength(0);
    await content.loadUnits([50]);
    expect(generateQuiz({ kind: 'lesson', lessonId: '50-1' }, ctxWith(content)).questions.length).toBeGreaterThan(0);
  });
});
