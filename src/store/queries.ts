/**
 * 進度查詢（純函式）：解鎖、目前的課、錯題到期、每日複習抽題、已學過的項目。
 *
 * 解鎖規則（product-plan「熟練度與解鎖」）：
 * - 課後小考 ≥ 80% 才算完成；完成就解鎖下一課的考試。
 * - 沒過可以先「看」下一課（只能往前看一課），但下一課的考試要等前一課過了才開。
 * - 入門課（intro）沒有考試：打開看過就算完成，也不擋後面的課。
 * - 單元考沒有上課內容，能考才能打開。
 * - 選了路線時，只在路線的課之間排先後（路線跳過的單元不會擋住後面）。
 */
import type { ContentRepository, Lesson, LessonId, RouteId } from '@/contracts/content';
import type { ItemId, LessonAccess, LessonStatus, MistakeEntry, ProgressQueries, ProgressSnapshot } from '@/contracts/progress';
import { sentenceItem, signItem } from '@/contracts/progress';
import { DAY_MS, dateKey } from '@/contracts/runtime';
import type { EpochMs } from '@/contracts/runtime';

/**
 * 路線內的課，照路線 units 的順序排（單元地圖的順序），單元內照課序。
 * 沒選路線或找不到路線 = 全部的課（單元編號、課序）。
 * 路線的 units 可以很多（詞彙單元上百個）：結果依（內容、路線）快取，不用每次重排。
 */
interface GoalOrder {
  lessons: Lesson[];
  index: Map<LessonId, number>;
}
const goalOrderCache = new WeakMap<ContentRepository, Map<string, GoalOrder & { size: number }>>();

function goalOrder(goal: RouteId | null, content: ContentRepository): GoalOrder {
  const size = content.bundle.lessons.length;
  let perRepo = goalOrderCache.get(content);
  if (!perRepo) goalOrderCache.set(content, (perRepo = new Map()));
  const key = goal ?? '';
  const hit = perRepo.get(key);
  if (hit && hit.size === size) return hit;
  const all = content.lessonsInOrder();
  const route = goal ? content.getRoute(goal) : undefined;
  let lessons = all;
  if (route) {
    const byUnit = new Map<number, Lesson[]>();
    for (const l of all) {
      const list = byUnit.get(l.unit);
      if (list) list.push(l);
      else byUnit.set(l.unit, [l]);
    }
    lessons = [...new Set(route.units)].flatMap((u) => byUnit.get(u) ?? []);
  }
  const entry = { lessons, index: new Map(lessons.map((l, i) => [l.id, i] as const)), size };
  perRepo.set(key, entry);
  return entry;
}

export function lessonsForGoal(s: ProgressSnapshot, content: ContentRepository): Lesson[] {
  return goalOrder(s.goal, content).lessons;
}

/** 這課算不算完成 */
export function isLessonCompleted(s: ProgressSnapshot, lesson: Lesson): boolean {
  const r = s.lessons[lesson.id];
  if (lesson.kind === 'intro') return r?.viewedAt != null || r?.passedAt != null;
  return r?.passedAt != null;
}

function lessonAccess(s: ProgressSnapshot, content: ContentRepository, lessonId: LessonId): LessonAccess {
  const lesson = content.getLesson(lessonId);
  if (!lesson) return { status: 'locked', canView: false, canTakeQuiz: false };

  // 在哪個順序裡排先後：課在路線裡就用路線的課，不然用全部的課
  const route = goalOrder(s.goal, content);
  const inRoute = route.index.has(lessonId);
  const global = inRoute ? route : goalOrder(null, content);
  const order = global.lessons;
  const idx = global.index.get(lessonId) ?? -1;

  /** 往前找最近一個「會擋人」的課（入門課不擋） */
  const gateBefore = (i: number): number => {
    for (let k = i - 1; k >= 0; k--) if (order[k]?.kind !== 'intro') return k;
    return -1;
  };
  const passed = (k: number) => k < 0 || isLessonCompleted(s, order[k] as Lesson);

  const g1 = gateBefore(idx);
  const quizOpen = passed(g1);
  const previewOpen = quizOpen || (g1 >= 0 && passed(gateBefore(g1)));

  if (lesson.kind === 'intro') {
    return { status: isLessonCompleted(s, lesson) ? 'completed' : 'available', canView: true, canTakeQuiz: false };
  }
  const canView = lesson.kind === 'unit-exam' ? quizOpen : previewOpen;
  if (isLessonCompleted(s, lesson)) return { status: 'completed', canView: true, canTakeQuiz: true };
  return { status: canView ? 'available' : 'locked', canView, canTakeQuiz: quizOpen };
}

function unitStatus(s: ProgressSnapshot, content: ContentRepository, unit: number): LessonStatus {
  const u = content.getUnit(unit);
  if (!u || u.lessons.length === 0) return 'locked';
  const st = u.lessons.map((id) => lessonAccess(s, content, id).status);
  if (st.every((x) => x === 'completed')) return 'completed';
  return st.some((x) => x !== 'locked') ? 'available' : 'locked';
}

function currentLesson(s: ProgressSnapshot, content: ContentRepository): LessonId | null {
  const lessons = lessonsForGoal(s, content);
  const pending = lessons.filter((l) => !isLessonCompleted(s, l));
  if (pending.length === 0) return null;
  const open = pending.find((l) => lessonAccess(s, content, l.id).canView);
  return (open ?? pending[0])?.id ?? null;
}

function dueMistakes(s: ProgressSnapshot, now: EpochMs): MistakeEntry[] {
  return Object.values(s.mistakes)
    .filter((m): m is MistakeEntry => !!m && m.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || a.itemId.localeCompare(b.itemId));
}

/**
 * 每種熟練度大約幾天會開始忘（越熟越久）。用來算「快忘記」的程度：
 * 距離上次答題的天數 ÷ 這個天數，越大越該複習。
 */
export const FORGET_HALF_LIFE_DAYS = [0.5, 1, 3, 7, 14] as const;

/** 「快忘記」分數，越大越該複習；從沒答過 = 很大 */
export function forgetScore(s: ProgressSnapshot, itemId: ItemId, now: EpochMs): number {
  const p = s.items[itemId];
  if (!p || p.lastAnsweredAt == null) return 1000;
  const days = Math.max(0, now - p.lastAnsweredAt) / DAY_MS;
  let score = days / FORGET_HALF_LIFE_DAYS[p.mastery];
  if (p.lastCorrect === false) score += 1;
  return score;
}

/**
 * 每日複習抽哪些項目：
 * 1. 錯題本到期的（最早到期的在前）
 * 2. 其他答過的項目，依「快忘記」分數由高到低
 * 3. 錯題本裡還沒到期的放最後（間隔還沒到，提早練效果差），只在不夠時補
 */
function dailyReviewItems(s: ProgressSnapshot, now: EpochMs, limit: number): ItemId[] {
  const due = dueMistakes(s, now).map((m) => m.itemId);
  const dueSet = new Set(due);
  const waiting = new Set(
    Object.values(s.mistakes)
      .filter((m): m is MistakeEntry => !!m && m.dueAt > now)
      .map((m) => m.itemId),
  );
  const rest = (Object.keys(s.items) as ItemId[]).filter((k) => !dueSet.has(k) && !waiting.has(k));
  const byScore = (a: ItemId, b: ItemId) => forgetScore(s, b, now) - forgetScore(s, a, now) || a.localeCompare(b);
  rest.sort(byScore);
  const late = [...waiting].sort(byScore);
  return [...due, ...rest, ...late].slice(0, Math.max(0, limit));
}

function isDailyReviewDone(s: ProgressSnapshot, now: EpochMs): boolean {
  return s.daily[dateKey(now)]?.reviewDone ?? false;
}

/** 已學過的項目：所在的課打開過（或考過），或至少答過一次。照課的順序排，答過但內容裡找不到的放最後 */
function learnedItems(s: ProgressSnapshot, content: ContentRepository): ItemId[] {
  const out: ItemId[] = [];
  const seen = new Set<ItemId>();
  const add = (id: ItemId) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };
  for (const l of content.lessonsInOrder()) {
    const r = s.lessons[l.id];
    const opened = r?.viewedAt != null || (r?.attempts ?? 0) > 0;
    for (const id of l.newSigns) if (opened || s.items[signItem(id)]) add(signItem(id));
    for (const id of l.sentences) if (opened || s.items[sentenceItem(id)]) add(sentenceItem(id));
  }
  for (const k of Object.keys(s.items) as ItemId[]) add(k);
  return out;
}

export const queries: ProgressQueries = {
  lessonAccess,
  unitStatus,
  currentLesson,
  dueMistakes,
  dailyReviewItems,
  isDailyReviewDone,
  learnedItems,
};
