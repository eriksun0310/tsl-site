/**
 * 頁面（S2 擁有）。實作 src/contracts/pages.ts 的 PageRegistry；src/app/router.tsx 照這個接路由。
 */
import type { PageRegistry } from '@/contracts/pages';
import { HomePage } from './HomePage';
import { LessonPage } from './LessonPage';
import { ExamPage, LessonQuizPage, ReviewPage, UnitExamPage } from './QuizPages';
import { GoalPage, MistakesPage, SettingsPage, makeComingSoon } from './OtherPages';

export const pages: PageRegistry = {
  GoalPage,
  HomePage,
  LessonPage,
  LessonQuizPage,
  ReviewPage,
  MistakesPage,
  SettingsPage,
  UnitExamPage,
  ExamPage,
  DialoguePage: makeComingSoon('對話練習'),
  SpeedLadderPage: makeComingSoon('速度階梯'),
  NotFoundPage: makeComingSoon('找不到這一頁'),
};
