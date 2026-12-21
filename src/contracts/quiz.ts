/**
 * 考試介面：7 種題型、出題 generateQuiz()、改題 grade()。
 * S3 在 src/quiz/ 實作；S2 的作答畫面照 Question 的型別畫。
 *
 * 出題規則（docs/product-plan.md「考試模式」）：
 * - 只從已學過的詞和句子出題，每次混入舊課。
 * - 課後小考 10 題：本課 6、舊課 4，舊課優先抽答錯過的（錯題本裡、到期的優先）。
 * - 單元考 20 題，題型混合，抽整個單元。
 * - 句子題（sentence、order、句子的 produce）只用「每個詞都已學過」的句子；
 *   隨機的是抽哪句和選項順序，不隨機拼句子。
 * - 錯誤選項優先用易混淆詞（Sign.confusables）；考左右時放左右相反版本（swap-hands 變體）。
 * - 題型有開始的課（QUESTION_TYPE_FROM），之前的課不出那種題。
 * - 路線的 emphasis 決定題型權重。
 * - 所有隨機都用 ctx.rng，時間都用 ctx.now（不能用 Math.random / Date.now）。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type {
  ContentRepository,
  ErrorVariantKind,
  LessonId,
  QuestionType,
  Referent,
  RouteId,
  Sign,
  SentenceId,
  SignId,
  UnitId,
} from './content';
import type { EpochMs, Rng } from './runtime';
import type { ItemId, ProgressSnapshot } from './progress';

export type { QuestionType } from './content';
export { QUESTION_TYPES, QUESTION_TYPE_LABELS } from './content';

/* ---------- 規則常數 ---------- */

export const QUIZ_RULES = {
  /** 課後小考題數 */
  lessonTotal: 10,
  /** 其中本課題數 */
  lessonCurrent: 6,
  /** 其中舊課題數（本課是第一課、沒有舊課時，全部出本課） */
  lessonReview: 4,
  /** 單元考題數 */
  unitExamTotal: 20,
  /** 及格（解鎖下一課）比例 */
  passRatio: 0.8,
  /** 每日複習題數（約 5 分鐘） */
  dailyReviewTotal: 10,
  dailyReviewMinutes: 5,
  /** 選擇題選項數 */
  textChoices: 4,
  /** 看中文選手語的動畫數 */
  animationChoices: 3,
} as const;

/**
 * 每種題型從哪一課開始出（含）。
 * 基礎手勢題（handshape-name、name-handshape、fingerspell）不看課序，看「學過的詞裡有沒有 kind ≠ word 的」，
 * 所以從 '0-1' 起就允許；fingerspell 另外要課的 fingerspell 練習詞拼得出來（spellText 不是 null）。
 */
export const QUESTION_TYPE_FROM: Record<QuestionType, LessonId> = {
  recognize: '1-1',
  'pick-sign': '1-1',
  direction: '1-1',
  'spot-error': '1-3',
  sentence: '1-3',
  order: '1-4',
  produce: '1-1',
  'handshape-name': '0-1',
  'name-handshape': '0-1',
  fingerspell: '0-1',
};

/* ---------- 題目 ---------- */

/** 題目裡要播的動畫（畫面端用 ContentRepository 查出 Sign/Sentence 再交給播放器） */
export type AnimationRef =
  | { kind: 'sign'; signId: SignId; variant?: ErrorVariantKind; seed?: number }
  | { kind: 'sentence'; sentenceId: SentenceId }
  /**
   * 指拼（第 3 波）：連續播一串基礎手勢（注音／字母）。text 是拼的文字（答案顯示用）。
   * 畫面端把它當成一句來播（src/components/player.tsx 的 resolveAnimation 組一個臨時 Sentence）。
   */
  | { kind: 'spelling'; signIds: SignId[]; text: string };

export interface TextChoice {
  /** 顯示的中文 */
  label: string;
  signId?: SignId;
  sentenceId?: SentenceId;
}

export interface QuestionBase {
  /** 題目 id，同一份 Quiz 內唯一 */
  id: string;
  /**
   * 這題考的項目（答完用來更新熟練度和錯題本）。
   * 學科題、術科題沒有對應項目時是 null。
   */
  itemId: ItemId | null;
  /** 這題的詞／句子是哪一課教的 */
  lessonId: LessonId | null;
  /** current = 本課；review = 舊課；mistake = 從錯題本抽的 */
  origin: 'current' | 'review' | 'mistake';
  /** 題目文字，例「這是什麼意思？」「對方比這個，是在指誰？」 */
  prompt: string;
}

/** 看手語選意思：對方視角播一個詞，3–4 個中文選項 */
export interface RecognizeQuestion extends QuestionBase {
  type: 'recognize';
  stimulus: AnimationRef & { kind: 'sign' };
  choices: TextChoice[];
  answerIndex: number;
}

/** 看中文選手語：題目寫「他」，從 3 段動畫挑 */
export interface PickSignQuestion extends QuestionBase {
  type: 'pick-sign';
  /** 要找的中文 */
  target: string;
  choices: AnimationRef[];
  answerIndex: number;
}

/** 方向題：「對方比這個，是在指誰？」選項是 REFERENT_LABELS */
export interface DirectionQuestion extends QuestionBase {
  type: 'direction';
  stimulus: AnimationRef & { kind: 'sign' };
  choices: { label: string; referent: Referent }[];
  answerIndex: number;
}

/** 找錯：兩段動畫一對一錯，選對的 */
export interface SpotErrorQuestion extends QuestionBase {
  type: 'spot-error';
  signId: SignId;
  /** 兩個選項：一個沒有 variant（正確），一個有 variant（錯誤） */
  choices: AnimationRef[];
  /** 正確那段的索引 */
  answerIndex: number;
  /** 錯誤那段錯在哪一種 */
  errorKind: ErrorVariantKind;
}

/** 看句子：連續比完一句，選意思 */
export interface SentenceQuestion extends QuestionBase {
  type: 'sentence';
  stimulus: AnimationRef & { kind: 'sentence' };
  choices: TextChoice[];
  answerIndex: number;
}

/** 排順序：看完一句，把詞卡排成手語順序 */
export interface OrderQuestion extends QuestionBase {
  type: 'order';
  stimulus: AnimationRef & { kind: 'sentence' };
  /** 打亂後的詞卡 */
  cards: { signId: SignId; label: string }[];
  /** 正確順序（= sentence.gloss） */
  answer: SignId[];
}

/** 自己比：看中文自己比，再看答案對照，自評 */
export interface ProduceQuestion extends QuestionBase {
  type: 'produce';
  /** 要比的中文 */
  target: string;
  /** 對照用的答案動畫（看完自評） */
  reference: AnimationRef;
}

/** 看手形選名稱（第 3 波）：播一個基礎手勢（kind ≠ word），選它的名稱（Sign.gloss／symbol） */
export interface HandshapeNameQuestion extends QuestionBase {
  type: 'handshape-name';
  stimulus: AnimationRef & { kind: 'sign' };
  choices: TextChoice[];
  answerIndex: number;
}

/** 看名稱選手形（第 3 波）：題目寫名稱（例「ㄅ」），從 3 段基礎手勢動畫挑 */
export interface NameHandshapeQuestion extends QuestionBase {
  type: 'name-handshape';
  /** 要找的名稱 */
  target: string;
  choices: (AnimationRef & { kind: 'sign' })[];
  answerIndex: number;
}

/**
 * 指拼（第 3 波）：連續播一串注音／字母手勢，選拼的是哪個詞。
 * itemId = null（整串不進錯題本）；個別注音／字母的熟練度由 handshape-name／name-handshape 題追蹤。
 */
export interface FingerspellQuestion extends QuestionBase {
  type: 'fingerspell';
  stimulus: AnimationRef & { kind: 'spelling' };
  /** 選項：拼的文字（label），正確那個有 zh 時 label 寫「ㄇㄠ（貓）」 */
  choices: TextChoice[];
  answerIndex: number;
}

/** 學科選擇題（檢定路線模擬題、畢業考，或知識課的課後題），來自 ExamSet 的 written 區塊或 KnowledgeArticle.questions */
export interface WrittenQuestion extends QuestionBase {
  type: 'written';
  choices: TextChoice[];
  answerIndex: number;
  explanation?: string;
}

/** 術科題：看中文自己比，對照 sentenceIds 的動畫，依 rubric 自評 */
export interface PracticalQuestion extends QuestionBase {
  type: 'practical';
  target: string;
  references: AnimationRef[];
  rubric: string[];
  timeLimitSec?: number;
}

/** 7 種核心題型 */
export type CoreQuestion =
  | RecognizeQuestion
  | PickSignQuestion
  | DirectionQuestion
  | SpotErrorQuestion
  | SentenceQuestion
  | OrderQuestion
  | ProduceQuestion;

/** 基礎手勢題型（第 3 波） */
export type BasicsQuestion = HandshapeNameQuestion | NameHandshapeQuestion | FingerspellQuestion;

/** 所有題目（含基礎手勢題、檢定用的學科、術科） */
export type Question = CoreQuestion | BasicsQuestion | WrittenQuestion | PracticalQuestion;

/* ---------- 作答 ---------- */

/** 自評：good = 比對了，unsure = 不太確定，wrong = 比錯了。只有 good 算答對。 */
export type SelfRating = 'good' | 'unsure' | 'wrong';

export type Answer =
  /** 選擇題（recognize、pick-sign、direction、spot-error、sentence、written、handshape-name、name-handshape、fingerspell） */
  | { kind: 'choice'; index: number }
  /** 排順序 */
  | { kind: 'order'; order: SignId[] }
  /** 自評（produce、practical） */
  | { kind: 'self'; rating: SelfRating };

export interface GradeResult {
  correct: boolean;
  /** 正確答案的中文說明，例「正確答案：他」「錯在：手指改錯」 */
  feedback: string;
}

export interface QuizResponse {
  questionId: string;
  answer: Answer;
  correct: boolean;
  answeredAt: EpochMs;
}

/* ---------- 出題 ---------- */

export type QuizRequest =
  /**
   * 課後小考。課是 knowledge 類時，題目從 KnowledgeArticle.questions 出（written 題型），
   * 呼叫前要先 await content.loadKnowledge(lesson.knowledgeId)。
   */
  | { kind: 'lesson'; lessonId: LessonId }
  /** 單元考（lessonId 是那個單元 kind = unit-exam 的課） */
  | { kind: 'unit-exam'; unit: UnitId; lessonId: LessonId }
  /** 每日 5 分鐘複習 */
  | {
      kind: 'daily-review';
      /** 題數；沒給 = QUIZ_RULES.dailyReviewTotal。路線的 RoutePlan.dailyReviewSize（10–20）從這裡傳進來 */
      size?: number;
    }
  /** 錯題本練習（只出到期的） */
  | { kind: 'mistakes' }
  /** 畢業考或模擬題（ExamSet） */
  | { kind: 'exam'; examId: string };

export interface QuizContext {
  /**
   * 內容。generateQuiz 是同步的，只看得到「已載入」的詞句：
   * 呼叫端（src/app/content-gate.tsx 依網址）要先 loadThrough／ensureSigns／loadKnowledge。
   * 出題器遇到 getSign 回傳 undefined 的詞要略過，不能丟錯。
   */
  content: ContentRepository;
  progress: ProgressSnapshot;
  /** 現在時間（判斷錯題本到期、每日複習） */
  now: EpochMs;
  rng: Rng;
  /** 使用者選的路線，決定題型權重；null = 不加權 */
  routeId: RouteId | null;
  /** 某個詞能出哪幾種找錯（由播放器模組提供，見 player.ts PlayerModule.availableErrorVariants） */
  availableErrorVariants: (sign: Sign) => ErrorVariantKind[];
}

export interface Quiz {
  id: string;
  request: QuizRequest;
  questions: Question[];
  /** 及格比例 */
  passRatio: number;
  timeLimitSec?: number;
  /** 考完要接著做的對話模擬（流利聊天畢業考） */
  dialogueIds?: string[];
  /** 內容不夠、出不滿題數時說明原因（例：「本課只有 3 個詞」）；出滿就是 undefined */
  shortfall?: string;
}

export interface QuizSummary {
  correct: number;
  total: number;
  /** 0–1 */
  ratio: number;
  passed: boolean;
  /** 每個項目這次答對幾題、答錯幾題 */
  byItem: Record<ItemId, { correct: number; wrong: number }>;
}

/** 考試模組要匯出的東西（src/quiz/index.ts） */
export interface QuizModule {
  generateQuiz(req: QuizRequest, ctx: QuizContext): Quiz;
  grade(question: Question, answer: Answer): GradeResult;
  summarize(quiz: Quiz, responses: QuizResponse[]): QuizSummary;
}
