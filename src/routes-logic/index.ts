/**
 * 路線邏輯（S3）。實作 src/contracts/routes.ts 的 RouteLogicModule（A1、A11、A12 的邏輯）。
 *
 * - 路線決定：要上的單元、每日份量、加重題型、畢業考。
 * - 畢業考在路線內所有課（含單元考）都完成後開放。
 * - 每日複習題數跟著每日分鐘數：大約一分鐘一題，最少 10 題（5 分鐘複習），最多 20 題。
 * - 流利聊天的速度階梯：0.5× → 1× → 自然，過一階才往上。
 * - 對話模擬：純函式狀態機。
 */
import type { Dialogue, QuestionType } from '@/contracts/content';
import { QUESTION_TYPES } from '@/contracts/content';
import type { DialogueMachine, DialogueState, RouteLogicModule } from '@/contracts/routes';
import { SPEED_LADDER } from '@/contracts/routes';
import { QUIZ_RULES } from '@/contracts/quiz';
import type { SelfRating } from '@/contracts/quiz';
import { isLessonCompleted, lessonsForGoal } from '@/store/queries';

/** 每日複習最多幾題 */
export const DAILY_REVIEW_MAX = 20;

export function dailyReviewSize(dailyMinutes: number): number {
  return Math.max(QUIZ_RULES.dailyReviewTotal, Math.min(DAILY_REVIEW_MAX, Math.round(dailyMinutes)));
}

function goTo(st: DialogueState, d: Dialogue, i: number, ratings: SelfRating[] = st.ratings): DialogueState {
  const turn = d.turns[i];
  if (!turn) return { ...st, ratings, turnIndex: d.turns.length, phase: 'done', sentenceId: null };
  return { ...st, ratings, turnIndex: i, phase: turn.speaker === 'me' ? 'me-prompt' : 'partner', sentenceId: turn.sentenceId };
}

export const dialogueMachine: DialogueMachine = {
  start(d) {
    return goTo({ dialogueId: d.id, turnIndex: 0, phase: 'partner', sentenceId: null, ratings: [] }, d, 0, []);
  },
  advance(st, d) {
    if (st.dialogueId !== d.id) return st;
    if (st.phase === 'partner') return goTo(st, d, st.turnIndex + 1);
    if (st.phase === 'me-prompt') return { ...st, phase: 'me-reveal' };
    // me-reveal 要自評才能往下；done 不動
    return st;
  },
  rate(st, d, rating) {
    if (st.dialogueId !== d.id || st.phase !== 'me-reveal') return st;
    return goTo(st, d, st.turnIndex + 1, [...st.ratings, rating]);
  },
  isPassed: (st) => st.phase === 'done' && st.ratings.every((r) => r === 'good'),
};

export const routeLogic: RouteLogicModule = {
  routePlan(routeId, s, content) {
    const route = content.getRoute(routeId);
    if (!route) return null;
    // 課表照路線 units 的順序（單元地圖的順序），不是單元編號順序
    const lessonObjs = lessonsForGoal({ ...s, goal: routeId }, content);
    const questionWeights = Object.fromEntries(QUESTION_TYPES.map((t) => [t, route.emphasis[t] ?? 1])) as Record<QuestionType, number>;
    const dailyMinutes = s.settings.dailyMinutes ?? route.dailyMinutes;
    return {
      route,
      lessons: lessonObjs.map((l) => l.id),
      dailyMinutes,
      dailyReviewSize: dailyReviewSize(dailyMinutes),
      questionWeights,
      graduationExamId: route.graduationExamId,
      graduationUnlocked: lessonObjs.length > 0 && lessonObjs.every((l) => isLessonCompleted(s, l)),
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
    // 記錄的速度不在階梯上（例：很慢）：從第一階開始
    return SPEED_LADDER[i + 1] ?? null;
  },

  dialogue: dialogueMachine,
};

export * from './flow';
