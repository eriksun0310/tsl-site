/**
 * 進度規則的純函式：熟練度、錯題本、考試紀錄。store 和測試都用這裡，不碰 IndexedDB。
 * 規則來源：docs/product-plan.md「熟練度與解鎖」、src/contracts/progress.ts 注解。
 */
import type {
  ExamRecord,
  ItemId,
  ItemProgress,
  LessonRecord,
  MasteryLevel,
  MistakeEntry,
  ProgressSnapshot,
  QuizAttemptRecord,
} from '@/contracts/progress';
import { MAX_MASTERY, MISTAKE_EXIT_STREAK, MISTAKE_INTERVALS_DAYS } from '@/contracts/progress';
import type { SentenceId } from '@/contracts/content';
import type { Speed } from '@/contracts/player';
import { SPEEDS } from '@/contracts/player';
import { APP_UTC_OFFSET_MINUTES, DAY_MS, dateKey } from '@/contracts/runtime';
import type { EpochMs } from '@/contracts/runtime';

/** 考試紀錄最多留幾筆（太多會讓匯出檔變大） */
export const HISTORY_LIMIT = 200;

const OFFSET_MS = APP_UTC_OFFSET_MINUTES * 60 * 1000;

/** 台灣時間當天 00:00 的時間戳 */
export function startOfAppDay(t: EpochMs): EpochMs {
  return Math.floor((t + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;
}

/**
 * 錯題「隔 N 天」的到期時間：從答題那天（台灣時間）往後數 N 天的 00:00。
 * 用日界線而不是「現在 + 24 小時」，晚上答錯的題隔天早上的複習就會出現。
 */
export function mistakeDueAt(now: EpochMs, days: number): EpochMs {
  return startOfAppDay(now) + days * DAY_MS;
}

export function emptyItemProgress(): ItemProgress {
  return { mastery: 0, seen: 0, correct: 0, wrong: 0, lastAnsweredAt: null, lastCorrect: null };
}

export function emptyLessonRecord(): LessonRecord {
  return { viewedAt: null, bestRatio: null, passedAt: null, attempts: 0 };
}

export function emptyExamRecord(): ExamRecord {
  return { bestRatio: null, passedAt: null, attempts: 0 };
}

/** 熟練度：答對升一格、答錯降一格，夾在 0–4 */
export function nextMastery(m: MasteryLevel, correct: boolean): MasteryLevel {
  return Math.max(0, Math.min(MAX_MASTERY, m + (correct ? 1 : -1))) as MasteryLevel;
}

/**
 * 錯題本的下一個狀態；回傳 null = 不在（或離開）錯題本。
 * - 答錯（任何時候）：stage 0、streak 0、隔 1 天。
 * - 答對、而且已經到期：streak + 1；到 3 就離開；否則 stage + 1（最多 2），隔 3／7 天。
 * - 答對但還沒到期（例：答錯後同一天的小考又出現）：不算數、不變。間隔重複要等到期才有效。
 */
export function nextMistake(m: MistakeEntry | undefined, itemId: ItemId, correct: boolean, now: EpochMs): MistakeEntry | null {
  if (!correct) {
    return { itemId, addedAt: m?.addedAt ?? now, dueAt: mistakeDueAt(now, MISTAKE_INTERVALS_DAYS[0]), stage: 0, streak: 0 };
  }
  if (!m) return null;
  if (now < m.dueAt) return m;
  const streak = m.streak + 1;
  if (streak >= MISTAKE_EXIT_STREAK) return null;
  const stage = Math.min(MISTAKE_INTERVALS_DAYS.length - 1, m.stage + 1) as MistakeEntry['stage'];
  return { ...m, streak, stage, dueAt: mistakeDueAt(now, MISTAKE_INTERVALS_DAYS[stage]) };
}

/** 答一題：更新熟練度、錯題本、今天的答題數（直接改 s） */
export function applyAnswer(s: ProgressSnapshot, itemId: ItemId, correct: boolean, now: EpochMs): void {
  const p = s.items[itemId] ?? emptyItemProgress();
  s.items[itemId] = {
    mastery: nextMastery(p.mastery, correct),
    seen: p.seen + 1,
    correct: p.correct + (correct ? 1 : 0),
    wrong: p.wrong + (correct ? 0 : 1),
    lastAnsweredAt: now,
    lastCorrect: correct,
  };
  const m = nextMistake(s.mistakes[itemId], itemId, correct, now);
  if (m) s.mistakes[itemId] = m;
  else delete s.mistakes[itemId];

  const day = dateKey(now);
  const d = s.daily[day] ?? { reviewDone: false, answered: 0 };
  s.daily[day] = { ...d, answered: d.answered + 1 };
}

/** 考完一份考試：更新課／單元考／畢業考紀錄（及格就解鎖）、寫進 history（直接改 s） */
export function applyQuizAttempt(s: ProgressSnapshot, a: QuizAttemptRecord): void {
  s.history.push(a);
  if (s.history.length > HISTORY_LIMIT) s.history.splice(0, s.history.length - HISTORY_LIMIT);
  const ratio = a.total > 0 ? Math.min(1, a.correct / a.total) : 0;
  const upd = <T extends { bestRatio: number | null; passedAt: number | null; attempts: number }>(r: T): T => ({
    ...r,
    attempts: r.attempts + 1,
    bestRatio: Math.max(r.bestRatio ?? 0, ratio),
    passedAt: r.passedAt ?? (a.passed ? a.finishedAt : null),
  });
  const req = a.request;
  if (req.kind === 'lesson' || req.kind === 'unit-exam') {
    s.lessons[req.lessonId] = upd(s.lessons[req.lessonId] ?? emptyLessonRecord());
  } else if (req.kind === 'exam') {
    s.exams[req.examId] = upd(s.exams[req.examId] ?? emptyExamRecord());
  }
}

/** 速度階梯：只往上記（之前用更快的速度過了，就不會被較慢的蓋掉） */
export function applySpeedLadder(s: ProgressSnapshot, sentenceId: SentenceId, speed: Speed): void {
  const prev = s.speedLadder[sentenceId];
  if (prev && SPEEDS.indexOf(prev) >= SPEEDS.indexOf(speed)) return;
  s.speedLadder[sentenceId] = speed;
}
