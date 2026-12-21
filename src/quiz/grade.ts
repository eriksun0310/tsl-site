/**
 * 改題、算分。
 * - 選擇題：選到 answerIndex 才對。
 * - 排順序：每個位置的詞都對才對（同一個詞出現兩次時，看詞不看是哪張卡）。
 * - 自己比、術科：自評 good 才算對（unsure、wrong 都算錯，會進錯題本）。
 * - 作答種類跟題型對不上（例：選擇題給排序答案）一律算錯。
 */
import { ERROR_VARIANT_LABELS } from '@/contracts/content';
import type { ItemId } from '@/contracts/progress';
import type { Answer, GradeResult, Question, Quiz, QuizResponse, QuizSummary } from '@/contracts/quiz';

function choiceIs(a: Answer, index: number): boolean {
  return a.kind === 'choice' && a.index === index;
}

export function grade(q: Question, a: Answer): GradeResult {
  switch (q.type) {
    case 'recognize':
    case 'sentence':
    case 'written':
    case 'direction':
    case 'handshape-name':
    case 'fingerspell': {
      const correct = choiceIs(a, q.answerIndex);
      const label = q.choices[q.answerIndex]?.label ?? '';
      const extra = q.type === 'written' && q.explanation ? `。${q.explanation}` : '';
      return { correct, feedback: `正確答案：${label}${extra}` };
    }
    case 'pick-sign':
    case 'name-handshape':
      return { correct: choiceIs(a, q.answerIndex), feedback: `「${q.target}」是第 ${q.answerIndex + 1} 段` };
    case 'spot-error':
      return {
        correct: choiceIs(a, q.answerIndex),
        feedback: `比對的是第 ${q.answerIndex + 1} 段；另一段錯在：${ERROR_VARIANT_LABELS[q.errorKind]}`,
      };
    case 'order': {
      const correct = a.kind === 'order' && a.order.length === q.answer.length && a.order.every((x, i) => x === q.answer[i]);
      const label = (id: string) => q.cards.find((c) => c.signId === id)?.label ?? id;
      return { correct, feedback: `正確順序：${q.answer.map(label).join(' ')}` };
    }
    case 'produce':
    case 'practical': {
      const correct = a.kind === 'self' && a.rating === 'good';
      return { correct, feedback: correct ? '比對了' : '再對照答案多練幾次' };
    }
  }
}

/**
 * 算分：分母是整份考試的題數（沒答的算錯）；同一題答了好幾次，以最後一次為準。
 * 只算這份考試裡的題目。
 */
export function summarize(quiz: Quiz, responses: QuizResponse[]): QuizSummary {
  const last = new Map<string, QuizResponse>();
  for (const r of responses) last.set(r.questionId, r);
  const byItem: QuizSummary['byItem'] = {};
  let correct = 0;
  for (const q of quiz.questions) {
    const r = last.get(q.id);
    if (!r) continue;
    if (r.correct) correct++;
    if (!q.itemId) continue;
    const k: ItemId = q.itemId;
    const e = byItem[k] ?? { correct: 0, wrong: 0 };
    if (r.correct) e.correct++;
    else e.wrong++;
    byItem[k] = e;
  }
  const total = quiz.questions.length;
  const ratio = total ? correct / total : 0;
  // 浮點誤差：8/10 要算 0.8 及格
  const passed = total > 0 && ratio + 1e-9 >= quiz.passRatio;
  return { correct, total, ratio, passed, byItem };
}
