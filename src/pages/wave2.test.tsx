/**
 * S2 第 2 波頁面測試：A1 設定改目標、A11 速度階梯與對話模擬、A12 畢業考／模擬題、
 * A13 匯出匯入的 testid、A15 模型載入進度、詞的備註收起來。
 */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ServicesProvider } from '@/app/services';
import { createStubServices } from '@/app/stubs';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { ExamSetSchema, RouteSchema, SignSchema } from '@/contracts/content';
import type { ContentBundle } from '@/contracts/content';
import { createFakeClock } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';
import type { AppServices } from '@/contracts/services';
import type { PlayerEvent, SignPlayerViewProps } from '@/contracts/player';
import { routePatterns } from '@/contracts/paths';
import { Stage, usePlayback } from '@/components/player';
import { pages } from './index';

afterEach(cleanup);

/** 內容：加一條有速度階梯和對話的路線、一份有學科＋術科＋對話的模擬題 */
const BUNDLE: ContentBundle = {
  ...FIXTURE_BUNDLE,
  routes: [
    ...FIXTURE_BUNDLE.routes,
    RouteSchema.parse({
      id: 'chat',
      name: '流利聊天',
      endpoint: '跟聾人朋友正常速度聊日常',
      levelRange: [0, 70],
      units: [0, 1],
      dailyMinutes: 15,
      graduationExamId: 'grad-hobby',
      features: ['speed-ladder', 'dialogue'],
    }),
  ],
  exams: [
    ...FIXTURE_BUNDLE.exams,
    ExamSetSchema.parse({
      id: 'mock-hobby',
      routeId: 'hobby',
      title: '興趣入門模擬題',
      kind: 'mock',
      timeLimitSec: 600,
      sections: [
        { kind: 'written', title: '學科', items: [{ id: 'w1', prompt: '「他」指向哪裡？', choices: ['對方', '自己'], answer: 0, source: '自編' }] },
        { kind: 'practical', title: '術科', items: [{ id: 'p1', prompt: '比出「他是我朋友」', sentenceIds: ['s-1-4-1'], rubric: ['詞序正確'], timeLimitSec: 30 }] },
        { kind: 'dialogue', title: '對話', dialogueIds: ['d-fixture'] },
      ],
      source: '自編',
      reviewed: false,
    }),
  ],
};

const ALL_LESSONS = ['0-1', '1-1', '1-2', '1-3', '1-4', '1-5'];

async function setup(path: string, opts: { goal?: 'hobby' | 'chat'; passed?: string[]; services?: Partial<AppServices> } = {}) {
  const clock = createFakeClock();
  const snap = createEmptySnapshot(clock.now());
  snap.goal = opts.goal ?? 'hobby';
  for (const id of opts.passed ?? []) snap.lessons[id] = { viewedAt: 1, bestRatio: 1, passedAt: 1, attempts: 1 };
  const services: AppServices = { ...createStubServices({ clock, snapshot: snap, bundle: BUNDLE }), ...opts.services };
  await services.progress.getState().hydrate();
  const P = pages;
  const ui = render(
    <ServicesProvider value={services}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePatterns.home} element={<P.HomePage />} />
          <Route path={routePatterns.goal} element={<P.GoalPage />} />
          <Route path={routePatterns.settings} element={<P.SettingsPage />} />
          <Route path={routePatterns.lesson} element={<P.LessonPage />} />
          <Route path={routePatterns.exam} element={<P.ExamPage />} />
          <Route path={routePatterns.dialogueList} element={<P.DialoguePage />} />
          <Route path={routePatterns.dialogue} element={<P.DialoguePage />} />
          <Route path={routePatterns.speedLadder} element={<P.SpeedLadderPage />} />
        </Routes>
      </MemoryRouter>
    </ServicesProvider>,
  );
  return { services, ui };
}

const primaryButtons = (c: HTMLElement) => c.querySelectorAll('.tsl-btn--primary');

describe('設定改目標，首頁跟著變（A1）', () => {
  it('興趣入門 → 流利聊天：首頁的目標、每日份量、選單都換了', async () => {
    const { ui, services } = await setup('/settings');
    expect(screen.getByTestId('settings-goal').textContent).toBe('興趣入門');
    fireEvent.click(screen.getByTestId('settings-change-goal'));
    fireEvent.click(await screen.findByTestId('goal-option-chat'));
    // 選完直接回首頁
    expect(await screen.findByTestId('home-goal')).toBeTruthy();
    expect(services.progress.getState().snapshot.goal).toBe('chat');
    expect(screen.getByTestId('home-goal').textContent).toContain('流利聊天');
    expect(screen.getByTestId('home-daily').textContent).toContain('15 分鐘');
    expect(within(screen.getByRole('navigation', { name: '主選單' })).getByText('速度階梯')).toBeTruthy();
    expect(primaryButtons(ui.container).length).toBe(1);
  });

  it('首頁的目標是興趣入門時，每日份量是 10 分鐘、選單沒有速度階梯', async () => {
    await setup('/');
    expect(screen.getByTestId('home-daily').textContent).toContain('10 分鐘');
    expect(screen.queryByText('速度階梯')).toBeNull();
  });
});

describe('速度階梯（A11）', () => {
  it('沒有學過的句子時說明原因', async () => {
    await setup('/speed-ladder', { goal: 'chat' });
    expect(screen.getByText(/上完有句子的課/)).toBeTruthy();
  });

  it('答對才往上一階：慢 → 正常速度', async () => {
    const { services, ui } = await setup('/speed-ladder', { goal: 'chat', passed: ALL_LESSONS });
    expect(within(screen.getByTestId('ladder-list')).getAllByRole('listitem').length).toBe(3);
    fireEvent.click(screen.getByRole('button', { name: /開始練習/ }));
    expect(screen.getByTestId('ladder-speed').textContent).toContain('慢');
    // 第一句是 1-2 的「我們」；選別句的意思 = 答錯，不記錄
    const group = screen.getByRole('radiogroup', { name: '選意思' });
    fireEvent.click(within(group).getByRole('radio', { name: '我們' }));
    expect(services.progress.getState().snapshot.speedLadder['s-1-2-1']).toBe('slow');
    expect(screen.getByText('慢過了')).toBeTruthy();
    expect(primaryButtons(ui.container).length).toBe(1);
    expect(screen.getByRole('button', { name: '下一句' })).toBeTruthy();
  });

  it('答錯：不往上，這一階下次再練', async () => {
    const { services } = await setup('/speed-ladder', { goal: 'chat', passed: ALL_LESSONS });
    fireEvent.click(screen.getByRole('button', { name: /開始練習/ }));
    const group = screen.getByRole('radiogroup', { name: '選意思' });
    fireEvent.click(within(group).getByRole('radio', { name: '他們' }));
    expect(services.progress.getState().snapshot.speedLadder['s-1-2-1']).toBeUndefined();
    expect(screen.getByText('這一階下次再練。')).toBeTruthy();
  });

  it('記錄過的階梯：下一階從正常速度開始', async () => {
    const { services } = await setup('/speed-ladder', { goal: 'chat', passed: ALL_LESSONS });
    services.progress.getState().recordSpeedLadder('s-1-2-1', 'slow');
    const row = await waitFor(() => document.querySelector('[data-sentence="s-1-2-1"]'));
    expect(row?.getAttribute('data-next')).toBe('normal');
  });
});

describe('對話模擬（A11）', () => {
  it('列表：單元沒完成顯示開放條件', async () => {
    await setup('/dialogue', { goal: 'chat' });
    const row = screen.getByTestId('dialogue-list').querySelector('[data-dialogue="d-fixture"]');
    expect(row?.getAttribute('data-open')).toBe('false');
    expect(row?.textContent).toContain('單元 1 完成後開放');
  });

  it('對方 → 我 → 自評：全部比對了就過關，進度寫下來', async () => {
    const { services, ui } = await setup('/dialogue/d-fixture', { goal: 'chat', passed: ALL_LESSONS });
    expect(screen.getByText('對方比了什麼？')).toBeTruthy();
    expect(primaryButtons(ui.container).length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: '看懂了' }));
    expect(screen.getByText('輪到你，用手語回答')).toBeTruthy();
    expect(screen.getByText('說他是你的朋友')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '比好了' }));
    expect(screen.getByText('跟答案比一比')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '比對了' }));
    expect(screen.getByText('這段對話過了')).toBeTruthy();
    const rec = services.progress.getState().snapshot.dialogues['d-fixture'];
    expect(rec?.completedAt).not.toBeNull();
  });

  it('有一輪比錯：不算過，可以再練一次', async () => {
    const { services } = await setup('/dialogue/d-fixture', { goal: 'chat', passed: ALL_LESSONS });
    fireEvent.click(screen.getByRole('button', { name: '看懂了' }));
    fireEvent.click(screen.getByRole('button', { name: '比好了' }));
    fireEvent.click(screen.getByRole('button', { name: '比錯了' }));
    expect(screen.getByText('再練一次會更順')).toBeTruthy();
    expect(services.progress.getState().snapshot.dialogues['d-fixture']?.completedAt).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '再練一次' }));
    expect(screen.getByText('對方比了什麼？')).toBeTruthy();
  });
});

describe('畢業考與模擬題（A12）', () => {
  it('首頁：路線沒上完，畢業考寫原因；有模擬題入口', async () => {
    const { ui } = await setup('/');
    const row = screen.getByTestId('home-graduation-row');
    expect(row.getAttribute('data-unlocked')).toBe('false');
    expect(screen.getByTestId('home-graduation-reason').textContent).toMatch(/還差 \d+ 課/);
    expect(screen.getByTestId('home-mock').textContent).toContain('興趣入門模擬題');
    expect(primaryButtons(ui.container).length).toBe(1);
  });

  it('首頁：路線全部完成後，主要按鈕是「去考畢業考」', async () => {
    const { ui } = await setup('/', { passed: ALL_LESSONS });
    expect(screen.getByTestId('home-graduation').textContent).toContain('去考畢業考');
    expect(primaryButtons(ui.container).length).toBe(1);
  });

  it('考試說明：學科、術科、對話區塊、時間限制；按開始才出題', async () => {
    const { ui } = await setup('/exam/mock-hobby');
    const sections = screen.getByTestId('exam-sections');
    expect(within(sections).getByText('學科')).toBeTruthy();
    expect(within(sections).getByText(/每題建議 30 秒/)).toBeTruthy();
    expect(within(sections).getByText('對話')).toBeTruthy();
    expect(screen.getByText(/建議在 10 分鐘內完成/)).toBeTruthy();
    expect(screen.getAllByTestId('unreviewed').length).toBeGreaterThan(0);
    expect(primaryButtons(ui.container).length).toBe(1);
    fireEvent.click(screen.getByTestId('exam-start'));
    expect(screen.queryByTestId('exam-sections')).toBeNull();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('畢業考還沒開：說明頁提醒，但仍可以考', async () => {
    await setup('/exam/grad-hobby');
    expect(screen.getByTestId('exam-not-ready')).toBeTruthy();
    expect(screen.getByTestId('exam-start')).toBeTruthy();
  });
});

describe('設定的匯出／匯入有 testid（A13）', () => {
  it('匯入進度檔：成功與失敗都有訊息', async () => {
    const { services } = await setup('/settings');
    expect(screen.getByTestId('settings-export')).toBeTruthy();
    expect(screen.getByTestId('settings-import')).toBeTruthy();
    const input = screen.getByTestId('settings-import-file') as HTMLInputElement;
    const good = services.progress.getState().exportProgress();
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([good], 'p.json', { type: 'application/json' })] } });
    });
    await waitFor(() => expect(screen.getByTestId('settings-message').getAttribute('data-tone')).toBe('info'));
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(['不是 JSON'], 'bad.json')] } });
    });
    await waitFor(() => expect(screen.getByTestId('settings-message').getAttribute('data-tone')).toBe('warn'));
    expect(screen.getByTestId('settings-message').textContent).toContain('匯入失敗');
  });
});

describe('詞的備註收起來', () => {
  it('notes 在「審稿備註」裡，預設收起', async () => {
    const withNotes: ContentBundle = {
      ...BUNDLE,
      signs: BUNDLE.signs.map((s) => (s.id === 'wo' ? SignSchema.parse({ ...s, notes: '辭典原文：很長很長的說明……' }) : s)),
    };
    const clock = createFakeClock();
    const snap = createEmptySnapshot(clock.now());
    snap.goal = 'hobby';
    snap.lessons['0-1'] = { viewedAt: 1, bestRatio: 1, passedAt: 1, attempts: 1 };
    const services = createStubServices({ clock, snapshot: snap, bundle: withNotes });
    await services.progress.getState().hydrate();
    render(
      <ServicesProvider value={services}>
        <MemoryRouter initialEntries={['/lesson/1-1']}>
          <Routes>
            <Route path={routePatterns.lesson} element={<pages.LessonPage />} />
          </Routes>
        </MemoryRouter>
      </ServicesProvider>,
    );
    const box = screen.getByTestId('collapsed-notes') as HTMLDetailsElement;
    expect(box.open).toBe(false);
    expect(within(box).getByText('審稿備註')).toBeTruthy();
    fireEvent.click(within(box).getByText('審稿備註'));
  });
});

describe('模型載入進度（A15）', () => {
  it('收到 load-progress 顯示進度，ready 後消失', async () => {
    let emit: (e: PlayerEvent) => void = () => {};
    const stub = createStubServices();
    const FakeView = (p: SignPlayerViewProps) => {
      emit = p.onEvent ?? (() => {});
      return <div data-testid="fake-player" />;
    };
    const services: AppServices = { ...stub, player: { ...stub.player, SignPlayerView: FakeView } };
    function Demo() {
      const playback = usePlayback(false);
      return <Stage item={null} playback={playback} />;
    }
    render(
      <ServicesProvider value={services}>
        <MemoryRouter>
          <Demo />
        </MemoryRouter>
      </ServicesProvider>,
    );
    expect(screen.queryByTestId('model-loading')).toBeNull();
    act(() => emit({ type: 'load-progress', progress: 0.4 }));
    expect(screen.getByTestId('model-loading').textContent).toContain('40%');
    expect(screen.getByRole('progressbar', { name: '角色載入進度' }).getAttribute('aria-valuenow')).toBe('40');
    act(() => emit({ type: 'ready' }));
    expect(screen.queryByTestId('model-loading')).toBeNull();
    act(() => emit({ type: 'error', message: 'x' }));
    expect(screen.getByRole('alert').textContent).toContain('載入失敗');
  });
});
