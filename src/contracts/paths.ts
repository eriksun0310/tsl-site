/**
 * 網址。src/app/ 的路由和 S2 的頁面連結都用這裡，不要手寫字串。
 * 用 HashRouter 以外的 BrowserRouter，網址長這樣：/lesson/1-1
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { LessonId, UnitId } from './content';

export const paths = {
  /** 首頁：今日複習、目前的課、單元地圖 */
  home: () => '/',
  /** 首次進站選目標（goal 是 null 時自動導過來）；設定頁也可以連過來改 */
  goal: () => '/goal',
  /** 上課頁 */
  lesson: (id: LessonId) => `/lesson/${id}`,
  /** 課後小考 */
  lessonQuiz: (id: LessonId) => `/lesson/${id}/quiz`,
  /** 每日 5 分鐘複習 */
  review: () => '/review',
  /** 錯題本 */
  mistakes: () => '/mistakes',
  /** 設定（目標、慣用手、速度、匯出／匯入、清除） */
  settings: () => '/settings',
  /** 單元考 */
  unitExam: (unit: UnitId) => `/unit/${unit}/exam`,
  /** 畢業考／模擬題 */
  exam: (examId: string) => `/exam/${examId}`,
  /** 對話模擬列表或單一對話 */
  dialogue: (id?: string) => (id ? `/dialogue/${id}` : '/dialogue'),
  /** 速度階梯練習 */
  speedLadder: () => '/speed-ladder',
} as const;

/** react-router 的路由樣式（src/app/router.tsx 用） */
export const routePatterns = {
  home: '/',
  goal: '/goal',
  lesson: '/lesson/:lessonId',
  lessonQuiz: '/lesson/:lessonId/quiz',
  review: '/review',
  mistakes: '/mistakes',
  settings: '/settings',
  unitExam: '/unit/:unitId/exam',
  exam: '/exam/:examId',
  dialogueList: '/dialogue',
  dialogue: '/dialogue/:dialogueId',
  speedLadder: '/speed-ladder',
} as const;
