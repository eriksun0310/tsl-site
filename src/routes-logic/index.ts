/**
 * 路線邏輯（S3 擁有；S0 先放 stub）。實作 src/contracts/routes.ts 的 RouteLogicModule。
 */
import type { QuestionType } from '@/contracts/content';
import { QUESTION_TYPES } from '@/contracts/content';
import type { DialogueState, RouteLogicModule } from '@/contracts/routes';
import { SPEED_LADDER } from '@/contracts/routes';
import { QUIZ_RULES } from '@/contracts/quiz';

export const routeLogic: RouteLogicModule = {
  routePlan(routeId, s, content) {
    const route = content.getRoute(routeId);
    if (!route) return null;
    const lessons = content
      .lessonsInOrder()
      .filter((l) => route.units.includes(l.unit))
      .map((l) => l.id);
    const questionWeights = Object.fromEntries(QUESTION_TYPES.map((t) => [t, route.emphasis[t] ?? 1])) as Record<QuestionType, number>;
    return {
      route,
      lessons,
      dailyMinutes: s.settings.dailyMinutes ?? route.dailyMinutes,
      dailyReviewSize: QUIZ_RULES.dailyReviewTotal,
      questionWeights,
      graduationExamId: route.graduationExamId,
      graduationUnlocked: lessons.every((id) => s.lessons[id]?.passedAt != null),
    };
  },
  isLessonInRoute(routeId, lessonId, content) {
    const route = content.getRoute(routeId);
    const lesson = content.getLesson(lessonId);
    return !!route && !!lesson && route.units.includes(lesson.unit);
  },
  nextLadderSpeed(s, sentenceId) {
    const reached = s.speedLadder[sentenceId];
    const i = reached ? SPEED_LADDER.indexOf(reached) : -1;
    return SPEED_LADDER[i + 1] ?? null;
  },
  dialogue: {
    start(d) {
      const first = d.turns[0];
      return {
        dialogueId: d.id,
        turnIndex: 0,
        phase: first?.speaker === 'me' ? 'me-prompt' : 'partner',
        sentenceId: first?.sentenceId ?? null,
        ratings: [],
      };
    },
    advance(st, d) {
      if (st.phase === 'me-prompt') return { ...st, phase: 'me-reveal' };
      if (st.phase === 'partner') return goTo(st, d, st.turnIndex + 1);
      return st;
    },
    rate(st, d, rating) {
      if (st.phase !== 'me-reveal') return st;
      return goTo({ ...st, ratings: [...st.ratings, rating] }, d, st.turnIndex + 1);
    },
    isPassed: (st) => st.phase === 'done' && st.ratings.every((r) => r === 'good'),
  },
};

function goTo(st: DialogueState, d: { turns: { speaker: 'partner' | 'me'; sentenceId: string }[] }, i: number): DialogueState {
  const turn = d.turns[i];
  if (!turn) return { ...st, turnIndex: i, phase: 'done', sentenceId: null };
  return { ...st, turnIndex: i, phase: turn.speaker === 'me' ? 'me-prompt' : 'partner', sentenceId: turn.sentenceId };
}
