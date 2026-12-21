/**
 * 第 3 波畫面測試：單元地圖分區與收合、基礎手勢手形表、知識課文章頁、3 種新題型。
 * 用 wave3-fixtures.ts 的自製內容（不等 S7、S8、S9 的真內容）。
 */
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ServicesProvider } from '@/app/services';
import { createStubServices } from '@/app/stubs';
import { createFakeClock } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';
import type { Answer, Question } from '@/contracts/quiz';
import { routePatterns } from '@/contracts/paths';
import { QuestionView } from '@/components/questions';
import { pages } from './index';
import { wave3Bundle } from './wave3-fixtures';

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

async function setup(path: string, opts: { passed?: string[] } = {}) {
  const clock = createFakeClock();
  const snap = createEmptySnapshot(clock.now());
  snap.goal = 'hobby';
  for (const id of opts.passed ?? []) snap.lessons[id] = { viewedAt: 1, bestRatio: 1, passedAt: 1, attempts: 1 };
  const services = createStubServices({ clock, snapshot: snap, bundle: wave3Bundle() });
  await services.progress.getState().hydrate();
  const P = pages;
  const ui = render(
    <ServicesProvider value={services}>
      <MemoryRouter initialEntries={[path]}>
        <Where />
        <Routes>
          <Route path={routePatterns.home} element={<P.HomePage />} />
          <Route path={routePatterns.lesson} element={<P.LessonPage />} />
          <Route path={routePatterns.lessonQuiz} element={<P.LessonQuizPage />} />
        </Routes>
      </MemoryRouter>
    </ServicesProvider>,
  );
  return { services, ui };
}

const primaryButtons = (c: HTMLElement) => c.querySelectorAll('.tsl-btn--primary');
/** 到某課前的所有課都過了 */
const before = (services: ReturnType<typeof createStubServices>, id: string) => {
  const all = services.content.lessonsInOrder().map((l) => l.id);
  return all.slice(0, all.indexOf(id));
};
const allBefore = (id: string) => {
  const c = createStubServices({ bundle: wave3Bundle() });
  return before(c, id);
};

describe('單元地圖依 track 分區、可收合', () => {
  it('主線、基礎手勢、知識、詞彙擴充各一區；詞彙預設收起，點開才看到單元', async () => {
    const { ui } = await setup('/', { passed: allBefore('50-1') });
    expect(screen.getByTestId('unit-track-core')).toBeTruthy();
    expect(screen.getByTestId('unit-track-basics').getAttribute('data-open')).toBe('true'); // 現在要上的課在這
    expect(screen.getByTestId('unit-track-knowledge').getAttribute('data-open')).toBe('false');
    const vocab = screen.getByTestId('unit-track-vocab');
    expect(vocab.getAttribute('data-open')).toBe('false');
    expect(screen.queryByTestId('unit-100')).toBeNull();
    fireEvent.click(screen.getByTestId('unit-track-toggle-vocab'));
    expect(vocab.getAttribute('data-open')).toBe('true');
    // 詞彙區的單元也各自收合
    expect(screen.getByTestId('unit-100').getAttribute('data-open')).toBe('false');
    expect(ui.container.querySelector('[data-lesson="100-1"]')).toBeNull();
    fireEvent.click(screen.getByTestId('unit-toggle-100'));
    expect(ui.container.querySelector('[data-lesson="100-1"]')).toBeTruthy();
    expect(primaryButtons(ui.container)).toHaveLength(1);
  });

  it('顯示學習階段（第一階段…）', async () => {
    await setup('/', { passed: allBefore('50-1') });
    expect(within(screen.getByTestId('unit-50')).getByTestId('unit-stage').textContent).toContain('第一階段');
  });
});

describe('基礎手勢手形表', () => {
  it('格狀顯示每個手勢，點一格換成播那個手勢；只有一個主要按鈕', async () => {
    const { ui } = await setup('/lesson/50-1', { passed: allBefore('50-1') });
    const cells = screen.getAllByTestId('handshape-cell');
    expect(cells).toHaveLength(8);
    expect(cells[0]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(cells[3]!);
    expect(screen.getAllByTestId('handshape-cell')[3]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByTestId('handshape-cell')[0]!.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(primaryButtons(ui.container)).toHaveLength(1);
  });

  it('指拼練習：點練習詞就把一串注音連播', async () => {
    await setup('/lesson/51-1', { passed: allBefore('51-1') });
    const items = screen.getAllByTestId('fingerspell-item');
    expect(items).toHaveLength(3);
    // ㄇㄚ 兩個字都學過 → 可點；ㄇㄠ 也在本課
    expect((items[0] as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(items[0]!);
    expect(screen.getByText(/正在播指拼「ㄇㄚ」/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '回到手形表' }));
    expect(screen.queryByText(/正在播指拼/)).toBeNull();
  });
});

describe('知識課文章頁', () => {
  it('小標、每段出處（多出處）、示範句，最後一個主要按鈕「做題」', async () => {
    const { ui } = await setup('/lesson/60-1', { passed: allBefore('60-1') });
    expect(screen.getByTestId('knowledge-article')).toBeTruthy();
    const secs = screen.getAllByTestId('knowledge-section');
    expect(secs).toHaveLength(3);
    // 每一段都有出處
    for (const s of secs) expect(s.textContent).toContain('出處：');
    // 第一段兩個出處、第一個用 sourceLabel
    expect(within(secs[0]!).getByRole('link', { name: /法規資料庫/ })).toBeTruthy();
    expect(secs[0]!.textContent).toContain('測試資料：請替換成正式出處');
    // 第二段有示範句
    expect(within(secs[1]!).getByTestId('knowledge-examples')).toBeTruthy();
    expect(screen.getByTestId('unreviewed')).toBeTruthy();
    expect(primaryButtons(ui.container)).toHaveLength(1);
    expect(screen.getByTestId('knowledge-quiz').textContent).toBe('做題');
    fireEvent.click(screen.getByTestId('knowledge-quiz'));
    expect(screen.getByTestId('where').textContent).toBe('/lesson/60-1/quiz');
  });

  it('鎖住的知識課不顯示文章', async () => {
    await setup('/lesson/60-1', { passed: [] });
    expect(screen.queryByTestId('knowledge-article')).toBeNull();
    expect(screen.getByText('這一課還鎖著')).toBeTruthy();
  });
});

describe('3 種基礎手勢題型的專用畫面', () => {
  const base = { itemId: 'sign:zy-m' as const, lessonId: '51-1', origin: 'current' as const, prompt: '題目' };
  const renderQ = (q: Question, answered: Parameters<typeof QuestionView>[0]['answered'] = null) => {
    const services = createStubServices({ bundle: wave3Bundle() });
    const onAnswer = vi.fn<(a: Answer) => void>();
    render(
      <ServicesProvider value={services}>
        <MemoryRouter>
          <QuestionView question={q} answered={answered} onAnswer={onAnswer} />
        </MemoryRouter>
      </ServicesProvider>,
    );
    return onAnswer;
  };

  it('看手形選名稱：選項用大字格（2 欄），點選回傳 choice', () => {
    const onAnswer = renderQ({
      ...base,
      id: 'h1',
      type: 'handshape-name',
      stimulus: { kind: 'sign', signId: 'zy-m' },
      choices: [{ label: 'ㄅ' }, { label: 'ㄇ' }, { label: 'ㄈ' }],
      answerIndex: 1,
    });
    expect(document.querySelector('.tsl-choice-grid')).toBeTruthy();
    expect(document.querySelectorAll('.tsl-choice--glyph')).toHaveLength(3);
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    expect(onAnswer).toHaveBeenCalledWith({ kind: 'choice', index: 1 });
  });

  it('看名稱選手形：名稱放大，從幾段挑一段', () => {
    const onAnswer = renderQ({
      ...base,
      id: 'h2',
      type: 'name-handshape',
      target: 'ㄇ',
      choices: [
        { kind: 'sign', signId: 'zy-b' },
        { kind: 'sign', signId: 'zy-m' },
        { kind: 'sign', signId: 'zy-f' },
      ],
      answerIndex: 1,
    });
    expect(screen.getByTestId('name-handshape-target').textContent).toBe('ㄇ');
    fireEvent.click(screen.getByRole('radio', { name: /選第 2 段/ }));
    expect(onAnswer).toHaveBeenCalledWith({ kind: 'choice', index: 1 });
  });

  it('指拼：顯示拼了幾個字的進度，不洩漏答案；答完顯示拼完', () => {
    const q: Question = {
      ...base,
      itemId: null,
      id: 'h3',
      type: 'fingerspell',
      stimulus: { kind: 'spelling', signIds: ['zy-m', 'zy-ao'], text: 'ㄇㄠ' },
      choices: [{ label: 'ㄇㄠ（貓）' }, { label: 'ㄇㄚ（媽）' }],
      answerIndex: 0,
    };
    const onAnswer = renderQ(q);
    const prog = screen.getByTestId('fingerspell-progress');
    expect(prog.getAttribute('data-total')).toBe('2');
    expect(prog.textContent).toContain('拼了 0 / 2 個字');
    expect(prog.textContent).not.toContain('ㄇㄠ');
    expect(screen.getByRole('progressbar', { name: '指拼進度' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    expect(onAnswer).toHaveBeenCalledWith({ kind: 'choice', index: 0 });
    cleanup();
    renderQ(q, { answer: { kind: 'choice', index: 0 }, result: { correct: true, feedback: '' } as never });
    expect(screen.getByTestId('fingerspell-progress').textContent).toContain('拼了 2 / 2 個字');
  });
});
