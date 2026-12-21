/**
 * 進度介面：熟練度、錯題本、解鎖、目標、設定，以及存檔格式。
 * S3 在 src/store/ 實作（Zustand + IndexedDB）；S2 的頁面透過 AppServices.progress 讀寫。
 *
 * 規則（docs/product-plan.md「熟練度與解鎖」）：
 * - 熟練度 5 級：新 0 → 認得 1 → 會看 2 → 會比 3 → 熟練 4。答對升一格，答錯降一格（最低 0、最高 4）。
 * - 答錯進錯題本，隔 1、3、7 天再出現；在錯題本裡連續答對 3 次才離開。
 *     到期時間一律是「答題那天（台灣時間 UTC+8）往後數 N 天的午夜 00:00」，不是 now + N×24 小時
 *     （晚上答錯，隔天早上就會出現）。
 *     答錯：stage = 0、streak = 0、dueAt = 台灣時間 1 天後的午夜
 *     答對：streak + 1；streak 到 3 就離開；否則 stage + 1（最多 2）、dueAt = 台灣時間 MISTAKE_INTERVALS_DAYS[stage] 天後的午夜
 * - 課後小考 ≥ 80% 解鎖下一課；沒過可以先看下一課，但下一課的考試要等前一課過了才開。
 * - 首頁每天一組 5 分鐘複習（約 10 題），從「快忘記」的項目抽（錯題本到期的優先，其次熟練度低、很久沒練的）。
 * - 進度存 IndexedDB，重新整理、關掉再開都在；可以匯出／匯入 JSON。
 * - 所有時間都從注入的 Clock 拿。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import { z } from 'zod';
import type { StoreApi } from 'zustand';
import type { ContentRepository, LessonId, RouteId, SentenceId, SignId, UnitId } from './content';
import { MineCameraSchema, RouteIdSchema } from './content';
import type { DominantHand, Speed } from './player';
import { SPEEDS } from './player';
import type { EpochMs } from './runtime';
import type { QuizRequest } from './quiz';

/* ---------- 項目 ---------- */

/**
 * 被追蹤熟練度的項目：詞、句子，或知識課的一題（第 3 波）。
 * 知識題的 id 是「文章 id/題目 id」，例 "knowledge:deaf-culture-1/q2"。
 */
export type ItemId = `sign:${SignId}` | `sentence:${SentenceId}` | `knowledge:${string}`;
export type ItemKind = 'sign' | 'sentence' | 'knowledge';
export const signItem = (id: SignId): ItemId => `sign:${id}`;
export const sentenceItem = (id: SentenceId): ItemId => `sentence:${id}`;
export const knowledgeItem = (articleId: string, questionId: string): ItemId => `knowledge:${articleId}/${questionId}`;
export function parseItemId(id: ItemId): { kind: ItemKind; id: string } {
  const i = id.indexOf(':');
  return { kind: id.slice(0, i) as ItemKind, id: id.slice(i + 1) };
}
/**
 * 項目的中文名稱（錯題本、考完的「答錯的」清單用）。內容還沒載入時退回 id。
 * 詞 → gloss；句子 → 中文；知識題 → 題目文字（文章要先 loadKnowledge）。
 */
export function itemLabel(content: ContentRepository, item: ItemId): string {
  const p = parseItemId(item);
  if (p.kind === 'sign') return content.getSign(p.id)?.gloss ?? p.id;
  if (p.kind === 'sentence') return content.getSentence(p.id)?.zh ?? p.id;
  const k = parseKnowledgeItem(p.id);
  const art = content.getKnowledge(k.articleId);
  return art?.questions.find((q) => q.id === k.questionId)?.prompt ?? art?.title ?? p.id;
}

/** 知識題 item 的 id 拆成文章和題目 */
export function parseKnowledgeItem(id: string): { articleId: string; questionId: string } {
  const i = id.indexOf('/');
  return { articleId: id.slice(0, i), questionId: id.slice(i + 1) };
}
const ItemIdSchema = z.string().regex(/^(sign|sentence|knowledge):.+$/) as unknown as z.ZodType<ItemId>;

/** 熟練度 0–4 */
export type MasteryLevel = 0 | 1 | 2 | 3 | 4;
export const MASTERY_LABELS = ['新', '認得', '會看', '會比', '熟練'] as const;
export const MAX_MASTERY: MasteryLevel = 4;

/** 錯題本的間隔（天） */
export const MISTAKE_INTERVALS_DAYS = [1, 3, 7] as const;
/** 錯題本連對幾次離開 */
export const MISTAKE_EXIT_STREAK = 3;

/* ---------- 存檔格式（也是匯出檔的格式） ---------- */

const MasterySchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

export const ItemProgressSchema = z.object({
  mastery: MasterySchema,
  /** 答過幾次 */
  seen: z.number().int().min(0),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  lastAnsweredAt: z.number().nullable(),
  lastCorrect: z.boolean().nullable(),
});
export type ItemProgress = z.infer<typeof ItemProgressSchema>;

export const MistakeEntrySchema = z.object({
  itemId: ItemIdSchema,
  addedAt: z.number(),
  /** 下次該出現的時間 */
  dueAt: z.number(),
  /** 目前在第幾個間隔（0 = 1 天、1 = 3 天、2 = 7 天） */
  stage: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  /** 在錯題本裡連對幾次 */
  streak: z.number().int().min(0),
});
export type MistakeEntry = z.infer<typeof MistakeEntrySchema>;

/** 一課（含單元考）的紀錄 */
export const LessonRecordSchema = z.object({
  /** 第一次打開上課頁的時間 */
  viewedAt: z.number().nullable(),
  /** 小考最高分（0–1） */
  bestRatio: z.number().min(0).max(1).nullable(),
  /** 第一次及格的時間；有值 = 完成 */
  passedAt: z.number().nullable(),
  attempts: z.number().int().min(0),
});
export type LessonRecord = z.infer<typeof LessonRecordSchema>;

export const ExamRecordSchema = z.object({
  bestRatio: z.number().min(0).max(1).nullable(),
  passedAt: z.number().nullable(),
  attempts: z.number().int().min(0),
});
export type ExamRecord = z.infer<typeof ExamRecordSchema>;

export const QuizAttemptRecordSchema = z.object({
  id: z.string(),
  /** QuizRequest（存成 JSON） */
  request: z.custom<QuizRequest>((v) => typeof v === 'object' && v !== null && 'kind' in v),
  startedAt: z.number(),
  finishedAt: z.number(),
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
  passed: z.boolean(),
});
export type QuizAttemptRecord = z.infer<typeof QuizAttemptRecordSchema>;

export const SettingsSchema = z.object({
  dominantHand: z.enum(['right', 'left']) as z.ZodType<DominantHand>,
  speed: z.enum(SPEEDS) as z.ZodType<Speed>,
  mineCamera: MineCameraSchema,
  /** 自訂每日分鐘數；null = 用路線預設 */
  dailyMinutes: z.number().int().positive().nullable(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = { dominantHand: 'right', speed: 'slow', mineCamera: 'shoulder', dailyMinutes: null };

export const PROGRESS_VERSION = 1;

export const ProgressSnapshotSchema = z.object({
  version: z.literal(PROGRESS_VERSION),
  /** 選的目標路線；null = 還沒選（首次進站要先去選） */
  goal: RouteIdSchema.nullable(),
  settings: SettingsSchema,
  items: z.record(z.string(), ItemProgressSchema) as unknown as z.ZodType<Partial<Record<ItemId, ItemProgress>>>,
  mistakes: z.record(z.string(), MistakeEntrySchema) as unknown as z.ZodType<Partial<Record<ItemId, MistakeEntry>>>,
  lessons: z.record(z.string(), LessonRecordSchema) as z.ZodType<Partial<Record<LessonId, LessonRecord>>>,
  exams: z.record(z.string(), ExamRecordSchema) as z.ZodType<Partial<Record<string, ExamRecord>>>,
  /** 每天的紀錄，key = dateKey()（台灣時間 YYYY-MM-DD） */
  daily: z.record(z.string(), z.object({ reviewDone: z.boolean(), answered: z.number().int().min(0) })),
  /** 速度階梯：每個句子通過的最快速度（流利聊天路線） */
  speedLadder: z.record(z.string(), z.enum(SPEEDS)) as unknown as z.ZodType<Partial<Record<SentenceId, Speed>>>,
  /** 對話模擬紀錄 */
  dialogues: z.record(z.string(), z.object({ completedAt: z.number().nullable(), attempts: z.number().int().min(0) })),
  /** 考試紀錄（最近的在後面） */
  history: z.array(QuizAttemptRecordSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type ProgressSnapshot = z.infer<typeof ProgressSnapshotSchema>;

export function createEmptySnapshot(now: EpochMs): ProgressSnapshot {
  return {
    version: PROGRESS_VERSION,
    goal: null,
    settings: { ...DEFAULT_SETTINGS },
    items: {},
    mistakes: {},
    lessons: {},
    exams: {},
    daily: {},
    speedLadder: {},
    dialogues: {},
    history: [],
    createdAt: now,
    updatedAt: now,
  };
}

/* ---------- 存檔 ---------- */

/** 存檔位置。正式 = IndexedDB（S3 實作）；測試 = 記憶體 */
export interface ProgressStorage {
  load(): Promise<ProgressSnapshot | null>;
  save(s: ProgressSnapshot): Promise<void>;
  clear(): Promise<void>;
}

/** IndexedDB 名稱（固定，改了舊進度會讀不到） */
export const PROGRESS_DB = { name: 'tsl-site', store: 'progress', key: 'snapshot' } as const;

/* ---------- Store（Zustand） ---------- */

export interface ProgressActions {
  /** 從 ProgressStorage 載入。完成前 hydrated = false，頁面要顯示載入中 */
  hydrate(): Promise<void>;
  setGoal(route: RouteId): void;
  updateSettings(patch: Partial<Settings>): void;
  /** 打開上課頁時呼叫 */
  markLessonViewed(lessonId: LessonId): void;
  /** 每答一題呼叫一次：更新熟練度、錯題本、今天的答題數 */
  recordAnswer(itemId: ItemId, correct: boolean): void;
  /** 考完一份考試呼叫：更新課／單元考／畢業考紀錄（及格就解鎖）、寫進 history */
  recordQuizAttempt(attempt: QuizAttemptRecord): void;
  /** 完成今天的每日複習 */
  markDailyReviewDone(): void;
  /** 速度階梯：某句在某速度通過 */
  recordSpeedLadder(sentenceId: SentenceId, speed: Speed): void;
  /** 對話模擬 */
  recordDialogue(dialogueId: string, completed: boolean): void;
  /** 匯出成 JSON 字串（格式 = ProgressSnapshotSchema） */
  exportProgress(): string;
  /** 匯入 JSON；格式錯就回傳錯誤、不改現在的進度 */
  importProgress(json: string): { ok: true } | { ok: false; error: string };
  /** 清空進度（設定頁） */
  reset(): Promise<void>;
}

export interface ProgressStoreState extends ProgressActions {
  hydrated: boolean;
  snapshot: ProgressSnapshot;
}

/** Zustand vanilla store。React 端用 useStore(store, selector)（見 src/app/services.tsx 的 useProgress） */
export type ProgressStore = StoreApi<ProgressStoreState>;

/* ---------- 查詢（純函式） ---------- */

/** 單元地圖上的狀態：鎖住／可上／完成 */
export type LessonStatus = 'locked' | 'available' | 'completed';
export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = { locked: '鎖住', available: '可上', completed: '完成' };

export interface LessonAccess {
  status: LessonStatus;
  /** 能不能打開上課頁 */
  canView: boolean;
  /** 能不能考這課的小考（前一課要及格） */
  canTakeQuiz: boolean;
}

export interface ProgressQueries {
  lessonAccess(s: ProgressSnapshot, content: ContentRepository, lessonId: LessonId): LessonAccess;
  unitStatus(s: ProgressSnapshot, content: ContentRepository, unit: UnitId): LessonStatus;
  /** 目前該上的課（路線內第一個還沒完成、可以上的課）；全部完成 = null */
  currentLesson(s: ProgressSnapshot, content: ContentRepository): LessonId | null;
  /** 到期的錯題（dueAt <= now），最早到期的在前 */
  dueMistakes(s: ProgressSnapshot, now: EpochMs): MistakeEntry[];
  /** 今天的複習要抽哪些項目（「快忘記」的），最多 limit 個 */
  dailyReviewItems(s: ProgressSnapshot, now: EpochMs, limit: number): ItemId[];
  isDailyReviewDone(s: ProgressSnapshot, now: EpochMs): boolean;
  /** 已學過（至少答過一次，或所在的課已打開過）的項目 */
  learnedItems(s: ProgressSnapshot, content: ContentRepository): ItemId[];
}

/** 進度模組要匯出的東西（src/store/index.ts） */
export interface ProgressModule {
  /** 建 store。clock 決定所有時間戳；storage 決定存哪 */
  createProgressStore(deps: { clock: { now(): EpochMs }; storage: ProgressStorage }): ProgressStore;
  /** IndexedDB 存檔（正式用） */
  createIndexedDbStorage(): ProgressStorage;
  /** 記憶體存檔（測試用） */
  createMemoryStorage(initial?: ProgressSnapshot | null): ProgressStorage;
  queries: ProgressQueries;
}
