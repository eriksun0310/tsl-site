/**
 * 路線邏輯介面（A1、A11、A12）。S3 在 src/routes-logic/ 實作。
 * 路線的資料（單元、每日分鐘、加重題型、畢業考）在內容的 Route；這裡是「怎麼用」。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { ContentRepository, Dialogue, LessonId, QuestionType, Route, RouteId, SentenceId } from './content';
import type { Speed } from './player';
import type { ProgressSnapshot } from './progress';
import type { SelfRating } from './quiz';

export interface RoutePlan {
  route: Route;
  /** 路線要上的課（照順序，含單元考） */
  lessons: LessonId[];
  /** 每日分鐘數（設定有自訂就用設定的） */
  dailyMinutes: number;
  /** 每日複習題數 */
  dailyReviewSize: number;
  /** 每種題型的權重（沒加重 = 1） */
  questionWeights: Record<QuestionType, number>;
  graduationExamId: string;
  /** 畢業考開放了沒（路線內所有課都完成） */
  graduationUnlocked: boolean;
}

/**
 * 流利聊天的速度階梯（A11）：同一句從慢到自然，每階答對才往上。
 * 預設 ['slow', 'normal', 'natural']（0.5× → 1× → 自然，詞間不停頓）。
 */
export const SPEED_LADDER: readonly Speed[] = ['slow', 'normal', 'natural'];

/** 對話模擬的一輪 */
export type DialoguePhase =
  /** 對方在比，看完按「看懂了」 */
  | 'partner'
  /** 輪到我：看中文提示自己比，比完按「比好了」 */
  | 'me-prompt'
  /** 我的那輪：顯示答案動畫對照，自評 */
  | 'me-reveal'
  | 'done';

export interface DialogueState {
  dialogueId: string;
  turnIndex: number;
  phase: DialoguePhase;
  /** 目前這輪的句子 */
  sentenceId: SentenceId | null;
  /** 我這方每輪的自評 */
  ratings: SelfRating[];
}

/** 對話模擬的狀態機（純函式，不存狀態） */
export interface DialogueMachine {
  start(dialogue: Dialogue): DialogueState;
  /** partner → 下一輪；me-prompt → me-reveal */
  advance(state: DialogueState, dialogue: Dialogue): DialogueState;
  /** me-reveal 時自評，進下一輪 */
  rate(state: DialogueState, dialogue: Dialogue, rating: SelfRating): DialogueState;
  /** 全部完成且自評都是 good 才算通過 */
  isPassed(state: DialogueState): boolean;
}

/** 路線模組要匯出的東西（src/routes-logic/index.ts） */
export interface RouteLogicModule {
  routePlan(routeId: RouteId, s: ProgressSnapshot, content: ContentRepository): RoutePlan | null;
  /** 這課在不在路線裡 */
  isLessonInRoute(routeId: RouteId, lessonId: LessonId, content: ContentRepository): boolean;
  /** 速度階梯上，這句下一階要練的速度；全部過了 = null */
  nextLadderSpeed(s: ProgressSnapshot, sentenceId: SentenceId): Speed | null;
  dialogue: DialogueMachine;
}
