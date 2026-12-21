/**
 * 頁面共用的小工具。
 */
import type { ContentRepository, Lesson, LessonId } from '@/contracts/content';
import { paths } from '@/contracts/paths';
import type { ProgressSnapshot } from '@/contracts/progress';
import type { AppServices } from '@/contracts/services';

/** 「第 2 課　我們、你們、他們」；單元考直接用課名 */
export function lessonLabel(l: Lesson): string {
  return l.kind === 'unit-exam' ? l.title : `第 ${l.order} 課　${l.title}`;
}

/** 上課頁或單元考的網址 */
export function lessonHref(l: Lesson): string {
  return l.kind === 'unit-exam' ? paths.unitExam(l.unit) : paths.lesson(l.id);
}

/** 照順序的下一課 */
export function nextLesson(content: ContentRepository, id: LessonId): Lesson | null {
  const all = content.lessonsInOrder();
  const i = all.findIndex((l) => l.id === id);
  return i >= 0 ? (all[i + 1] ?? null) : null;
}

/** 使用者路線要上的課（路線還沒資料時用全部的課） */
export function routeLessonIds(services: AppServices, s: ProgressSnapshot): LessonId[] {
  const plan = s.goal ? services.routes.routePlan(s.goal, s, services.content) : null;
  return plan?.lessons ?? services.content.lessonsInOrder().map((l) => l.id);
}
