/**
 * S2 頁面測試：首頁（A2）、上課頁 8 區塊（A3）、未審與頁尾（A16）、小考流程、7 種題型作答（A7）。
 * 只用 stub 服務（createStubServices），不依賴別的 session 的實作。
 */
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ServicesProvider } from '@/app/services';
import { createStubServices } from '@/app/stubs';
import { createFakeClock } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';
import type { AppServices } from '@/contracts/services';
import type { Answer, Question, Quiz } from '@/contracts/quiz';
import { routePatterns } from '@/contracts/paths';
import { pages } from './index';
import { QuestionView } from '@/components/questions';

async function setup(path: string, opts: { passed?: string[] } = {}) {
  const clock = createFakeClock();
  const snap = createEmptySnapshot(clock.now());
  snap.goal = 'hobby';
  for (const id of opts.passed ?? []) snap.lessons[id] = { viewedAt: 1, bestRatio: 1, passedAt: 1, attempts: 1 };
  const base = createStubServices({ clock, snapshot: snap });
  // S6 合併 1：記下真的出題器出的考卷，測試照答案作答（不再靠 stub 的畫面文字）
  const quizzes: Quiz[] = [];
  const services: AppServices = {
    ...base,
    quiz: {
      ...base.quiz,
      generateQuiz: (req, ctx) => {
        const q = base.quiz.generateQuiz(req, ctx);
        quizzes.push(q);
        return q;
      },
    },
  };
  await services.progress.getState().hydrate();
  const P = pages;
  const ui = render(
    <ServicesProvider value={services}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePatterns.home} element={<P.HomePage />} />
          <Route path={routePatterns.lesson} element={<P.LessonPage />} />
          <Route path={routePatterns.lessonQuiz} element={<P.LessonQuizPage />} />
          <Route path={routePatterns.unitExam} element={<P.UnitExamPage />} />
          <Route path={routePatterns.goal} element={<P.GoalPage />} />
        </Routes>
      </MemoryRouter>
    </ServicesProvider>,
  );
  return { services, ui, quizzes };
}

const primaryButtons = (c: HTMLElement) => c.querySelectorAll('.tsl-btn--primary');

describe('首頁（A2）', () => {
  it('目前的課、今日複習、錯題本、單元地圖（鎖住／可上／完成）', async () => {
    const { ui } = await setup('/', { passed: ['0-1'] });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('第 1 課　我、你、他');
    expect(screen.getByRole('link', { name: '開始上課' }).getAttribute('href')).toBe('/lesson/1-1');
    expect(screen.getByText('今天的複習')).toBeTruthy();
    expect(screen.getAllByText('錯題本').length).toBeGreaterThan(0);
    const status = (id: string) => ui.container.querySelector(`[data-lesson="${id}"]`)?.getAttribute('data-status');
    expect(status('0-1')).toBe('completed');
    expect(status('1-1')).toBe('available');
    expect(status('1-3')).toBe('locked');
    expect(primaryButtons(ui.container)).toHaveLength(1);
  });

  it('頁尾有辭典連結和 Rocketbox MIT 授權（A16）', async () => {
    await setup('/');
    const footer = screen.getByTestId('site-footer');
    expect(within(footer).getByRole('link', { name: '台灣手語線上辭典' })).toBeTruthy();
    expect(within(footer).getByRole('link', { name: 'MIT 授權' })).toBeTruthy();
    expect(footer.textContent).toContain('Rocketbox');
  });
});

describe('上課頁（A3）', () => {
  it('照 dev-plan 由上到下 8 個區塊', async () => {
    const { ui } = await setup('/lesson/1-1');
    const c = ui.container;
    const order = [
      screen.getByRole('heading', { level: 1, name: '第 1 課　我、你、他' }), // 1 頂部
      screen.getByRole('tablist', { name: '這一課的詞' }), // 2 詞的切換
      screen.getByTestId('sign-player'), // 3 兩個視角
      screen.getByRole('button', { name: '暫停' }), // 4 播放列
      screen.getByRole('radiogroup', { name: '慣用手' }), // 5 慣用手
      screen.getByRole('heading', { name: '怎麼比「我」' }), // 6 怎麼比
      screen.getByRole('heading', { name: '跟「你」差在哪' }), // 6 怎麼分
      primaryButtons(c)[0]!, // 7 主要按鈕
      screen.getByTestId('site-footer'), // 8 頁尾小字
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(screen.getByText(/步驟 1 \/ 3/)).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: '速度' })).toBeTruthy();
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThan(0);
    expect(primaryButtons(c)).toHaveLength(1);
  });

  it('未審的詞有「未審」提示，五要素和出處都在', async () => {
    await setup('/lesson/1-1');
    expect(screen.getAllByTestId('unreviewed').length).toBeGreaterThan(0);
    expect(screen.getByText('握拳，食指伸出')).toBeTruthy();
    expect(screen.getByRole('link', { name: /台灣手語線上辭典「我_B」/ })).toBeTruthy();
  });

  it('看完所有詞後主要按鈕是「我比好了，去小考」；慣用手改了會存進設定', async () => {
    const { services } = await setup('/lesson/1-1');
    expect(screen.getByRole('button', { name: '我比好了，下一個' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /你/ }));
    fireEvent.click(screen.getByRole('tab', { name: /他/ }));
    expect(screen.getByText(/步驟 2 \/ 3/)).toBeTruthy();
    expect(screen.getByRole('button', { name: '我比好了，去小考' })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: '慣用手' })).getByRole('radio', { name: '左手' }));
    expect(services.progress.getState().snapshot.settings.dominantHand).toBe('left');
    expect(services.progress.getState().snapshot.lessons['1-1']?.viewedAt).not.toBeNull();
  });

  it('鎖住的課不能上', async () => {
    await setup('/lesson/1-4');
    expect(screen.getByText('這一課還鎖著')).toBeTruthy();
  });
});

/** 照答案點畫面作答（answerRight = false 時故意答錯） */
function answerOnScreen(q: Question, answerRight = true) {
  if (q.type === 'produce' || q.type === 'practical') {
    fireEvent.click(screen.getByRole('button', { name: '比好了，看答案' }));
    fireEvent.click(screen.getByRole('radio', { name: answerRight ? '比對了' : '比錯了' }));
    return;
  }
  if (q.type === 'order') {
    const want = answerRight ? q.answer : [...q.answer].reverse();
    for (const id of want) fireEvent.click(screen.getByRole('button', { name: q.cards.find((c) => c.signId === id)!.label }));
    fireEvent.click(screen.getByRole('button', { name: '確定' }));
    return;
  }
  const radios = within(screen.getByRole('radiogroup', { name: '選項' })).getAllByRole('radio');
  const i = answerRight ? q.answerIndex : (q.answerIndex + 1) % radios.length;
  fireEvent.click(radios[i]!);
}

describe('小考', () => {
  it('全部答對：寫進度、過關、解鎖下一課', async () => {
    const { services, quizzes } = await setup('/lesson/1-1/quiz', { passed: ['0-1'] });
    const quiz = quizzes.at(-1)!;
    expect(quiz.questions).toHaveLength(10);
    for (let i = 0; i < 10; i++) {
      expect(screen.getByText(`第 ${i + 1} 題，共 10 題`)).toBeTruthy();
      answerOnScreen(quiz.questions[i]!);
      expect(screen.getByText('答對了')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: i < 9 ? '下一題' : '看成績' }));
    }
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('答對 10 題');
    const s = services.progress.getState().snapshot;
    expect(s.lessons['1-1']?.passedAt).not.toBeNull();
    expect(services.progressQueries.lessonAccess(s, services.content, '1-2').canTakeQuiz).toBe(true);
  });

  it('答錯會說明差在哪、放進錯題本', async () => {
    const { services, quizzes } = await setup('/lesson/1-1/quiz');
    answerOnScreen(quizzes.at(-1)!.questions[0]!, false);
    expect(screen.getByText('這題放進錯題本了，明天會再考一次。')).toBeTruthy();
    expect(Object.keys(services.progress.getState().snapshot.mistakes)).toHaveLength(1);
  });
});

/* ---------- 7 種題型（A7） ---------- */

function renderQuestion(q: Question, services: AppServices) {
  const onAnswer = vi.fn<(a: Answer) => void>();
  const wrap = (children: ReactNode) => (
    <ServicesProvider value={services}>
      <MemoryRouter>{children}</MemoryRouter>
    </ServicesProvider>
  );
  render(wrap(<QuestionView question={q} answered={null} onAnswer={onAnswer} />));
  return onAnswer;
}

const base = { itemId: 'sign:ta' as const, lessonId: '1-1', origin: 'current' as const, prompt: '題目' };

describe('7 種題型都能作答（A7）', () => {
  it('看手語選意思、方向題、看句子：點選項回傳 choice', () => {
    const s = createStubServices();
    const qs: Question[] = [
      { ...base, id: 'a', type: 'recognize', stimulus: { kind: 'sign', signId: 'ta' }, choices: [{ label: '我' }, { label: '他' }], answerIndex: 1 },
      {
        ...base,
        id: 'b',
        type: 'direction',
        stimulus: { kind: 'sign', signId: 'ta' },
        choices: [
          { label: '比的人自己', referent: 'self' },
          { label: '旁邊的人', referent: 'third' },
        ],
        answerIndex: 1,
      },
      { ...base, id: 'c', type: 'sentence', stimulus: { kind: 'sentence', sentenceId: 's-1-4-1' }, choices: [{ label: '甲' }, { label: '他' }], answerIndex: 1 },
    ];
    for (const q of qs) {
      const onAnswer = renderQuestion(q, s);
      fireEvent.click(screen.getAllByRole('radio')[1]!);
      expect(onAnswer).toHaveBeenCalledWith({ kind: 'choice', index: 1 });
      cleanup();
    }
  });

  it('看中文選手語、找錯：可以分段播，再選一段', () => {
    const s = createStubServices();
    const qs: Question[] = [
      {
        ...base,
        id: 'd',
        type: 'pick-sign',
        target: '他',
        choices: [
          { kind: 'sign', signId: 'wo' },
          { kind: 'sign', signId: 'ta' },
          { kind: 'sign', signId: 'ni' },
        ],
        answerIndex: 1,
      },
      {
        ...base,
        id: 'e',
        type: 'spot-error',
        signId: 'ta',
        choices: [
          { kind: 'sign', signId: 'ta', variant: 'location', seed: 1 },
          { kind: 'sign', signId: 'ta' },
        ],
        answerIndex: 1,
        errorKind: 'location',
      },
    ];
    for (const q of qs) {
      const onAnswer = renderQuestion(q, s);
      fireEvent.click(screen.getByRole('button', { name: '播第 2 段' }));
      expect(screen.getByLabelText(/第 2 段對方視角/)).toBeTruthy();
      fireEvent.click(screen.getByRole('radio', { name: /選第 2 段/ }));
      expect(onAnswer).toHaveBeenCalledWith({ kind: 'choice', index: 1 });
      cleanup();
    }
  });

  it('排順序：點詞卡排好再確定', () => {
    const s = createStubServices();
    const onAnswer = renderQuestion(
      {
        ...base,
        id: 'f',
        type: 'order',
        stimulus: { kind: 'sentence', sentenceId: 's-1-4-1' },
        cards: [
          { signId: 'ni', label: '你' },
          { signId: 'wo', label: '我' },
        ],
        answer: ['wo', 'ni'],
      },
      s,
    );
    const confirm = screen.getByRole('button', { name: '確定' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '我' }));
    fireEvent.click(screen.getByRole('button', { name: '你' }));
    fireEvent.click(confirm);
    expect(onAnswer).toHaveBeenCalledWith({ kind: 'order', order: ['wo', 'ni'] });
  });

  it('自己比：先比，看答案（兩個視角），再自評', () => {
    const s = createStubServices();
    const onAnswer = renderQuestion({ ...base, id: 'g', type: 'produce', target: '他', reference: { kind: 'sign', signId: 'ta' } }, s);
    expect(screen.queryByTestId('sign-player')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '比好了，看答案' }));
    expect(screen.getByLabelText(/答案我的視角/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '比對了' }));
    expect(onAnswer).toHaveBeenCalledWith({ kind: 'self', rating: 'good' });
  });
});
