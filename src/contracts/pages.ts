/**
 * 頁面清單。S2 在 src/pages/index.ts 匯出一個 PageRegistry；src/app/router.tsx 照這個接路由。
 * 頁面從網址拿參數（useParams），從 useServices()／useProgress()（src/app/services.tsx）拿資料和動作。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { ComponentType } from 'react';

export interface PageRegistry {
  /** paths.goal()：選目標（A1） */
  GoalPage: ComponentType;
  /** paths.home()：首頁（A2） */
  HomePage: ComponentType;
  /** paths.lesson(id)：上課頁（A3），參數 lessonId */
  LessonPage: ComponentType;
  /** paths.lessonQuiz(id)：課後小考，參數 lessonId */
  LessonQuizPage: ComponentType;
  /** paths.review()：每日複習 */
  ReviewPage: ComponentType;
  /** paths.mistakes()：錯題本 */
  MistakesPage: ComponentType;
  /** paths.settings()：設定 */
  SettingsPage: ComponentType;
  /** paths.unitExam(unit)：單元考，參數 unitId */
  UnitExamPage: ComponentType;
  /** paths.exam(id)：畢業考／模擬題，參數 examId */
  ExamPage: ComponentType;
  /** paths.dialogue()／paths.dialogue(id)：對話模擬，參數 dialogueId（可能沒有） */
  DialoguePage: ComponentType;
  /** paths.speedLadder()：速度階梯 */
  SpeedLadderPage: ComponentType;
  /** 找不到頁面 */
  NotFoundPage: ComponentType;
}
