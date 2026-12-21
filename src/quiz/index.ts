/**
 * 考試模組（S3 擁有；S0 先放 stub）。實作 src/contracts/quiz.ts 的 QuizModule。
 * stub 只出「看手語選意思」，讓畫面能接；正式的 7 種題型和出題規則由 S3 實作。
 */
import type { Answer, GradeResult, Question, QuizModule, QuizSummary, TextChoice } from '@/contracts/quiz';
import { QUIZ_RULES } from '@/contracts/quiz';
import type { ItemId } from '@/contracts/progress';
import { signItem } from '@/contracts/progress';
import { shuffle } from '@/contracts/runtime';
import type { SignId } from '@/contracts/content';

function choiceIndex(a: Answer): number | null {
  return a.kind === 'choice' ? a.index : null;
}

export const quizModule: QuizModule = {
  generateQuiz(req, ctx) {
    const { content, rng } = ctx;
    let pool: SignId[];
    let lessonId: string | null = null;
    if (req.kind === 'lesson') {
      lessonId = req.lessonId;
      pool = content.getLesson(req.lessonId)?.newSigns ?? [];
    } else if (req.kind === 'unit-exam') {
      lessonId = req.lessonId;
      pool = content
        .lessonsInOrder()
        .filter((l) => l.unit === req.unit)
        .flatMap((l) => l.newSigns);
    } else {
      pool = content.bundle.signs.map((s) => s.id);
    }
    const all = content.bundle.signs.map((s) => s.id);
    const total = req.kind === 'unit-exam' ? QUIZ_RULES.unitExamTotal : QUIZ_RULES.lessonTotal;
    const questions: Question[] = [];
    for (let i = 0; i < total && pool.length > 0; i++) {
      const id = pool[i % pool.length] as SignId;
      const sign = content.getSign(id);
      if (!sign) continue;
      const others = shuffle(rng, [...sign.confusables.map((c) => c.signId), ...all].filter((x, k, arr) => x !== id && arr.indexOf(x) === k));
      const opts = shuffle(rng, [id, ...others.slice(0, QUIZ_RULES.textChoices - 1)]);
      const choices: TextChoice[] = opts.map((sid) => ({ label: content.getSign(sid)?.gloss ?? sid, signId: sid }));
      questions.push({
        id: `q${i + 1}`,
        type: 'recognize',
        itemId: signItem(id),
        lessonId: sign.lesson,
        origin: 'current',
        prompt: '這是什麼意思？',
        stimulus: { kind: 'sign', signId: id },
        choices,
        answerIndex: opts.indexOf(id),
      });
    }
    return {
      id: `quiz-${req.kind}-${lessonId ?? 'all'}`,
      request: req,
      questions,
      passRatio: QUIZ_RULES.passRatio,
      shortfall: questions.length < total ? 'stub：只出看手語選意思' : undefined,
    };
  },

  grade(q, a): GradeResult {
    switch (q.type) {
      case 'recognize':
      case 'sentence':
      case 'written': {
        const ok = choiceIndex(a) === q.answerIndex;
        return { correct: ok, feedback: `正確答案：${q.choices[q.answerIndex]?.label ?? ''}` };
      }
      case 'direction': {
        const ok = choiceIndex(a) === q.answerIndex;
        return { correct: ok, feedback: `正確答案：${q.choices[q.answerIndex]?.label ?? ''}` };
      }
      case 'pick-sign':
      case 'spot-error': {
        const ok = choiceIndex(a) === q.answerIndex;
        return { correct: ok, feedback: `正確的是第 ${q.answerIndex + 1} 段` };
      }
      case 'order': {
        const ok = a.kind === 'order' && a.order.length === q.answer.length && a.order.every((x, i) => x === q.answer[i]);
        return { correct: ok, feedback: '正確順序：' + q.answer.join('、') };
      }
      case 'produce':
      case 'practical': {
        const ok = a.kind === 'self' && a.rating === 'good';
        return { correct: ok, feedback: ok ? '很好' : '再看一次答案' };
      }
    }
  },

  summarize(quiz, responses): QuizSummary {
    const byItem: QuizSummary['byItem'] = {};
    let correct = 0;
    for (const r of responses) {
      if (r.correct) correct++;
      const q = quiz.questions.find((x) => x.id === r.questionId);
      if (!q?.itemId) continue;
      const k: ItemId = q.itemId;
      const e = byItem[k] ?? { correct: 0, wrong: 0 };
      if (r.correct) e.correct++;
      else e.wrong++;
      byItem[k] = e;
    }
    const total = quiz.questions.length;
    const ratio = total ? correct / total : 0;
    return { correct, total, ratio, passed: ratio >= quiz.passRatio, byItem };
  },
};
