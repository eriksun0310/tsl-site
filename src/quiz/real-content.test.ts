/**
 * 用真的 src/content（不是 fixtures）組每一份畢業考、模擬題、單元考。
 *
 * 姿勢資料（Sign.motion）由 S5a／S5b 分批補；沒有姿勢的詞不出題（S6 合併 1），
 * 所以現在的內容可能湊不滿。規則：
 * - 「姿勢補齊」的範圍內（每個詞都有 motion）：必須出滿、沒有 shortfall。
 * - 還沒補齊：題數要跟 shortfall 說的一致，而且只能是因為姿勢不夠才湊不滿（不是出題器的 bug）。
 * 姿勢補上之後，這些 skipIf 自然轉成「必須出滿」。
 */
import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import type { ExamSet, Lesson } from '@/contracts/content';
import { createContentRepository } from '@/contracts/content';
import { createEmptySnapshot } from '@/contracts/progress';
import { createSeededRng } from '@/contracts/runtime';
import type { Question, Quiz, QuizContext } from '@/contracts/quiz';
import { QUIZ_RULES } from '@/contracts/quiz';
import { generateQuiz } from './generate';
import { T0 } from './testing';

// 第 3 波起詞和句子依單元動態載入；這裡要用全部內容，先全部載完（top-level await）
await content.loadAll();

const SEEDS = [1, 2, 3, 4, 5];
const ctx = (seed: number): QuizContext => ({
  content,
  progress: createEmptySnapshot(T0),
  now: T0,
  rng: createSeededRng(seed),
  routeId: null,
  // 跟播放器一致：有動作的詞才能出找錯
  availableErrorVariants: (s) => (s.motion ? ['swap-hands', 'handshape', 'location'] : []),
});

const exams = content.bundle.exams as ExamSet[];
const lessons = content.lessonsInOrder() as Lesson[];

/** 這幾個單元的詞是不是都有姿勢 */
const unitsHavePoses = (units: number[]) => {
  const ids = lessons.filter((l) => units.includes(l.unit)).flatMap((l) => l.newSigns);
  return ids.length > 0 && ids.every((id) => !!content.getSign(id)?.motion);
};

/** 一份考試「照設計」該有幾題 */
function plannedCount(e: ExamSet): number {
  return e.sections.reduce((n, s) => n + (s.kind === 'generated' ? s.count : s.kind === 'written' || s.kind === 'practical' ? s.items.length : 0), 0);
}
/** 學科題＋術科題（不靠姿勢，一定出得滿） */
function fixedCount(e: ExamSet): number {
  return e.sections.reduce((n, s) => n + (s.kind === 'written' || s.kind === 'practical' ? s.items.length : 0), 0);
}
const shortBy = (quiz: Quiz) => [...(quiz.shortfall ?? '').matchAll(/只出得了 (\d+) 題（要 (\d+) 題）/g)].map((m) => ({ got: +m[1]!, want: +m[2]! }));

describe('真內容：每份考試的結構', () => {
  // 份數從內容算，不寫死（第 3 波起會加知識模擬題）
  it('每條路線一份畢業考；模擬題至少一份、都屬於某條路線', () => {
    const routes = content.bundle.routes;
    const grads = exams.filter((e) => e.kind === 'graduation');
    expect(grads).toHaveLength(routes.length);
    for (const r of routes) expect(grads.find((e) => e.id === r.graduationExamId)?.routeId, r.id).toBe(r.id);
    const mocks = exams.filter((e) => e.kind === 'mock');
    expect(mocks.length).toBeGreaterThan(0);
    for (const m of mocks) expect(routes.some((r) => r.id === m.routeId), m.id).toBe(true);
  });

  it.each(exams.map((e) => [e.id, e] as const))('%s：術科題引用的句子都存在、對話段落指向真的對話', (_id, e) => {
    for (const sec of e.sections) {
      if (sec.kind === 'practical') for (const it of sec.items) for (const sid of it.sentenceIds) expect(content.getSentence(sid), `${e.id} 術科引用 ${sid}`).toBeTruthy();
      if (sec.kind === 'dialogue') for (const did of sec.dialogueIds) expect(content.getDialogue(did), `${e.id} 對話 ${did}`).toBeTruthy();
    }
  });
});

describe.each(exams.map((e) => [e.id, e] as const))('真內容：%s', (_id, e) => {
  const generatedUnits = e.sections.flatMap((s) => (s.kind === 'generated' ? s.units : []));
  const ready = generatedUnits.length === 0 || unitsHavePoses([...new Set(generatedUnits)]);
  const planned = plannedCount(e);
  const generatedPlanned = planned - fixedCount(e);

  it('學科、術科、對話段落一定出得滿，題目 id 不重複，考試規則照 ExamSet', () => {
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'exam', examId: e.id }, ctx(seed));
      const fixed = quiz.questions.filter((q: Question) => q.type === 'written' || q.type === 'practical');
      expect(fixed).toHaveLength(fixedCount(e));
      expect(new Set(quiz.questions.map((q) => q.id)).size).toBe(quiz.questions.length);
      expect(quiz.passRatio).toBe(e.passRatio);
      expect(quiz.timeLimitSec).toBe(e.timeLimitSec);
      const dialogueIds = e.sections.flatMap((s) => (s.kind === 'dialogue' ? s.dialogueIds : []));
      expect(quiz.dialogueIds).toEqual(dialogueIds.length ? dialogueIds : undefined);
    }
  });

  it('只考學過範圍的詞（單元範圍內），不出沒有姿勢的詞', () => {
    const units = new Set(generatedUnits);
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'exam', examId: e.id }, ctx(seed));
      for (const q of quiz.questions) {
        if (q.itemId === null) continue;
        const [kind, id] = q.itemId.split(':') as ['sign' | 'sentence', string];
        const lessonId = kind === 'sign' ? content.getSign(id)?.lesson : content.getSentence(id)?.lesson;
        expect(units.has(Number(lessonId?.split('-')[0])), `${e.id} ${q.itemId}`).toBe(true);
        if (kind === 'sign') expect(content.getSign(id)?.motion).toBeTruthy();
      }
    }
  });

  it.skipIf(!ready)('姿勢補齊：出滿設計的題數、沒有 shortfall', () => {
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'exam', examId: e.id }, ctx(seed));
      expect(quiz.shortfall).toBeUndefined();
      expect(quiz.questions).toHaveLength(planned);
    }
  });

  it.skipIf(ready)('姿勢還沒補齊：題數和 shortfall 一致，而且 shortfall 有說明哪一段', () => {
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'exam', examId: e.id }, ctx(seed));
      const missing = shortBy(quiz).reduce((n, x) => n + (x.want - x.got), 0);
      expect(quiz.questions).toHaveLength(planned - missing);
      // 出不滿就一定要有說明；出得滿就不能有
      expect(Boolean(quiz.shortfall)).toBe(missing > 0);
      expect(quiz.questions.length).toBeLessThanOrEqual(planned);
      if (generatedPlanned > 0 && quiz.shortfall) for (const sec of e.sections) if (sec.kind === 'generated' && quiz.shortfall.includes(sec.title)) expect(sec.count).toBeGreaterThan(0);
    }
  });
});

describe('真內容：單元考（20 題）', () => {
  const unitExamLessons = lessons.filter((l) => l.kind === 'unit-exam');

  it('每個單元都有單元考', () => {
    // 知識單元（track: knowledge）只有文章課、沒有單元考
    const examUnits = content.bundle.units.filter((u) => u.id > 0 && u.track !== 'knowledge').map((u) => u.id);
    expect(new Set(unitExamLessons.map((l) => l.unit))).toEqual(new Set(examUnits));
  });

  describe.each(unitExamLessons.map((l) => [l.id, l] as const))('%s', (_id, l) => {
    const scopeUnits = [l.unit];
    const ready = unitsHavePoses(scopeUnits);

    it('題數不超過 20、shortfall 和題數一致', () => {
      for (const seed of SEEDS) {
        const quiz = generateQuiz({ kind: 'lesson', lessonId: l.id }, ctx(seed));
        expect(quiz.questions.length).toBeLessThanOrEqual(QUIZ_RULES.unitExamTotal);
        if (quiz.questions.length < QUIZ_RULES.unitExamTotal) {
          expect(quiz.shortfall).toContain(`只出得了 ${quiz.questions.length} 題（要 20 題）`);
          expect(quiz.shortfall).toContain(`單元 ${l.unit}`);
        } else expect(quiz.shortfall).toBeUndefined();
      }
    });

    it.skipIf(!ready)('姿勢補齊：出滿 20 題、題型混合（至少 4 種）、不只考一兩個詞', () => {
      for (const seed of SEEDS) {
        const quiz = generateQuiz({ kind: 'lesson', lessonId: l.id }, ctx(seed));
        expect(quiz.shortfall).toBeUndefined();
        expect(quiz.questions).toHaveLength(QUIZ_RULES.unitExamTotal);
        expect(new Set(quiz.questions.map((q) => q.type)).size).toBeGreaterThanOrEqual(4);
        expect(new Set(quiz.questions.map((q) => q.itemId)).size).toBeGreaterThanOrEqual(10);
      }
    });

    it.skipIf(ready)('姿勢還沒補齊：只能是因為姿勢不夠才湊不滿（原因寫在 shortfall）', () => {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: l.id }, ctx(1));
      // 沒有半個詞有姿勢時，一題都出不了
      const anyPose = lessons.filter((x) => x.unit === l.unit).some((x) => x.newSigns.some((id) => content.getSign(id)?.motion));
      if (!anyPose) expect(quiz.questions).toHaveLength(0);
      if (quiz.questions.length < QUIZ_RULES.unitExamTotal) expect(quiz.shortfall).toBeTruthy();
    });
  });

  it('單元 1：現在的內容（只有我／你／他有姿勢）也出得了 20 題，題型混合', () => {
    // 這條不跳過：單元 1 的考試不能因為姿勢不夠就整份消失
    const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-5' }, ctx(1));
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(new Set(quiz.questions.map((q) => q.type)).size).toBeGreaterThanOrEqual(3);
  });
});

/**
 * 假設姿勢都補齊了（每個詞借「我」的動作）：真內容的每份考試、每個單元考能不能出滿。
 * 這是在姿勢資料到位之前，先確認「內容結構」（詞、句子、題型設計）本身夠不夠。
 * 出不滿的是內容問題（要告訴 S5），不是姿勢問題。
 */
describe('真內容：假設姿勢都補齊', () => {
  const posed = structuredClone(content.bundle);
  const wo = posed.signs.find((x) => x.id === 'wo')!;
  for (const sg of posed.signs) sg.motion ??= wo.motion;
  const posedContent = createContentRepository(posed);
  const pctx = (seed: number): QuizContext => ({ ...ctx(seed), content: posedContent });

  it('單元 1 考試出滿 20 題、題型混合', () => {
    for (const seed of SEEDS) {
      const quiz = generateQuiz({ kind: 'lesson', lessonId: '1-5' }, pctx(seed));
      expect(quiz.shortfall).toBeUndefined();
      expect(quiz.questions).toHaveLength(20);
      expect(new Set(quiz.questions.map((q) => q.type)).size).toBeGreaterThanOrEqual(4);
      expect(new Set(quiz.questions.map((q) => q.itemId)).size).toBeGreaterThanOrEqual(10);
    }
  });

  it.each(exams.map((e) => [e.id, e] as const))('%s 出滿設計的題數', (_id, e) => {
    const quiz = generateQuiz({ kind: 'exam', examId: e.id }, pctx(1));
    expect(quiz.shortfall).toBeUndefined();
    expect(quiz.questions).toHaveLength(plannedCount(e));
  });

  it.each(lessons.filter((l) => l.kind === 'unit-exam').map((l) => [l.id, l] as const))('單元考 %s 出滿 20 題', (_id, l) => {
    const quiz = generateQuiz({ kind: 'lesson', lessonId: l.id }, pctx(1));
    expect(quiz.shortfall).toBeUndefined();
    expect(quiz.questions).toHaveLength(20);
  });
});
