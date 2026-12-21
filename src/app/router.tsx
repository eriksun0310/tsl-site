/**
 * 路由。網址在 src/contracts/paths.ts，頁面在 src/pages（PageRegistry）。
 * 首次進站（還沒選目標）一律導到選目標頁。
 */
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { pages } from '@/pages';
import { paths, routePatterns } from '@/contracts/paths';
import { useProgress } from './services';
import { tokens } from '@/design/tokens';

function GoalGuard() {
  const hydrated = useProgress((s) => s.hydrated);
  const goal = useProgress((s) => s.snapshot.goal);
  const loc = useLocation();
  if (!hydrated) {
    return (
      <p role="status" style={{ padding: tokens.space.xl, color: tokens.color.muted }}>
        載入中…
      </p>
    );
  }
  if (goal === null && loc.pathname !== paths.goal()) return <Navigate to={paths.goal()} replace />;
  return <Outlet />;
}

export function AppRoutes() {
  const P = pages;
  return (
    <Routes>
      <Route element={<GoalGuard />}>
        <Route path={routePatterns.home} element={<P.HomePage />} />
        <Route path={routePatterns.goal} element={<P.GoalPage />} />
        <Route path={routePatterns.lesson} element={<P.LessonPage />} />
        <Route path={routePatterns.lessonQuiz} element={<P.LessonQuizPage />} />
        <Route path={routePatterns.review} element={<P.ReviewPage />} />
        <Route path={routePatterns.mistakes} element={<P.MistakesPage />} />
        <Route path={routePatterns.settings} element={<P.SettingsPage />} />
        <Route path={routePatterns.unitExam} element={<P.UnitExamPage />} />
        <Route path={routePatterns.exam} element={<P.ExamPage />} />
        <Route path={routePatterns.dialogueList} element={<P.DialoguePage />} />
        <Route path={routePatterns.dialogue} element={<P.DialoguePage />} />
        <Route path={routePatterns.speedLadder} element={<P.SpeedLadderPage />} />
        <Route path="*" element={<P.NotFoundPage />} />
      </Route>
    </Routes>
  );
}
