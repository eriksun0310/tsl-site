/**
 * 路由。網址在 src/contracts/paths.ts，頁面在 src/pages（PageRegistry）。
 * 首次進站（還沒選目標）一律導到選目標頁。
 */
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { pages } from '@/pages';
import { paths, routePatterns } from '@/contracts/paths';
import { useProgress } from './services';
import { tokens } from '@/design/tokens';
import { ContentGate, dialogueNeed, examNeed, lessonNeed, progressNeed, speedLadderNeed, unitExamNeed } from './content-gate';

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
        {/* 要用到詞、句子的頁面先過 ContentGate：依網址把需要的單元載好（第 3 波動態載入） */}
        <Route path={routePatterns.lesson} element={<ContentGate need={lessonNeed}><P.LessonPage /></ContentGate>} />
        <Route path={routePatterns.lessonQuiz} element={<ContentGate need={lessonNeed}><P.LessonQuizPage /></ContentGate>} />
        <Route path={routePatterns.review} element={<ContentGate need={progressNeed}><P.ReviewPage /></ContentGate>} />
        <Route path={routePatterns.mistakes} element={<ContentGate need={progressNeed}><P.MistakesPage /></ContentGate>} />
        <Route path={routePatterns.settings} element={<P.SettingsPage />} />
        <Route path={routePatterns.unitExam} element={<ContentGate need={unitExamNeed}><P.UnitExamPage /></ContentGate>} />
        <Route path={routePatterns.exam} element={<ContentGate need={examNeed}><P.ExamPage /></ContentGate>} />
        <Route path={routePatterns.dialogueList} element={<ContentGate need={dialogueNeed}><P.DialoguePage /></ContentGate>} />
        <Route path={routePatterns.dialogue} element={<ContentGate need={dialogueNeed}><P.DialoguePage /></ContentGate>} />
        <Route path={routePatterns.speedLadder} element={<ContentGate need={speedLadderNeed}><P.SpeedLadderPage /></ContentGate>} />
        <Route path="*" element={<P.NotFoundPage />} />
      </Route>
    </Routes>
  );
}
