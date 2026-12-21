/**
 * 頁面（S2 擁有；S0 先放「施工中」stub）。實作 src/contracts/pages.ts 的 PageRegistry。
 * S2 換成真的頁面時，只要維持匯出 pages 即可。
 */
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { PageRegistry } from '@/contracts/pages';
import { paths } from '@/contracts/paths';
import { ROUTE_LABELS, ROUTE_IDS } from '@/contracts/content';
import { useProgress } from '@/app/services';
import { tokens } from '@/design/tokens';

function UnderConstruction({ title }: { title: string }) {
  const params = useParams();
  const extra = Object.values(params).filter(Boolean).join(' ');
  return (
    <main style={{ maxWidth: tokens.layout.maxWidth, margin: '0 auto', padding: tokens.space.xl }}>
      <h1 style={{ fontSize: tokens.font.size.title }}>
        {title}
        {extra ? `　${extra}` : ''}
      </h1>
      <p style={{ color: tokens.color.muted }}>施工中</p>
      <nav aria-label="開發用導覽" style={{ display: 'flex', gap: tokens.space.md, flexWrap: 'wrap', fontSize: tokens.font.size.small }}>
        <Link to={paths.home()}>首頁</Link>
        <Link to={paths.lesson('1-1')}>上課 1-1</Link>
        <Link to={paths.lessonQuiz('1-1')}>小考 1-1</Link>
        <Link to={paths.review()}>複習</Link>
        <Link to={paths.mistakes()}>錯題本</Link>
        <Link to={paths.settings()}>設定</Link>
        <Link to={paths.unitExam(1)}>單元 1 考試</Link>
      </nav>
    </main>
  );
}

const make = (title: string) => {
  const Page = () => <UnderConstruction title={title} />;
  Page.displayName = title;
  return Page;
};

function GoalPage() {
  const setGoal = useProgress((s) => s.setGoal);
  const nav = useNavigate();
  return (
    <main style={{ maxWidth: tokens.layout.maxWidth, margin: '0 auto', padding: tokens.space.xl }}>
      <h1 style={{ fontSize: tokens.font.size.title }}>選目標</h1>
      <p style={{ color: tokens.color.muted }}>施工中</p>
      <div style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
        {ROUTE_IDS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => {
              setGoal(r);
              nav(paths.home());
            }}
          >
            {ROUTE_LABELS[r]}
          </button>
        ))}
      </div>
    </main>
  );
}

export const pages: PageRegistry = {
  GoalPage,
  HomePage: make('首頁'),
  LessonPage: make('上課'),
  LessonQuizPage: make('小考'),
  ReviewPage: make('每日複習'),
  MistakesPage: make('錯題本'),
  SettingsPage: make('設定'),
  UnitExamPage: make('單元考'),
  ExamPage: make('畢業考'),
  DialoguePage: make('對話模擬'),
  SpeedLadderPage: make('速度階梯'),
  NotFoundPage: make('找不到這一頁'),
};
