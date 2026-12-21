import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';
import { createStubServices } from './stubs';
import { playerModule } from '@/player';
import { quizModule } from '@/quiz';
import { createSeededRng } from '@/contracts/runtime';
import { createEmptySnapshot } from '@/contracts/progress';

describe('App 骨架', () => {
  it('還沒選目標時導到選目標頁', async () => {
    window.history.pushState({}, '', '/lesson/1-1');
    render(<App services={createStubServices()} />);
    expect(await screen.findByRole('heading', { name: '選目標' })).toBeTruthy();
    expect(window.location.pathname).toBe('/goal');
  });

  it('stub 服務彼此接得起來：出題、改題、錯誤變體', () => {
    const s = createStubServices();
    const quiz = s.quiz.generateQuiz(
      { kind: 'lesson', lessonId: '1-1' },
      {
        content: s.content,
        progress: createEmptySnapshot(s.clock.now()),
        now: s.clock.now(),
        rng: createSeededRng(1),
        routeId: null,
        availableErrorVariants: playerModule.availableErrorVariants,
      },
    );
    expect(quiz.questions).toHaveLength(10);
    const q = quiz.questions[0]!;
    expect(q.type).toBe('recognize');
    if (q.type === 'recognize') expect(quizModule.grade(q, { kind: 'choice', index: q.answerIndex }).correct).toBe(true);
    const wo = s.content.getSign('wo')!;
    expect(playerModule.createErrorVariant(wo, 'swap-hands', 1)?.motion).toBeTruthy();
  });

  it('進度 stub：答錯進錯題本，匯出再匯入', async () => {
    const s = createStubServices();
    const st = s.progress.getState();
    await st.hydrate();
    s.progress.getState().recordAnswer('sign:wo', false);
    expect(s.progress.getState().snapshot.mistakes['sign:wo']).toBeTruthy();
    const json = s.progress.getState().exportProgress();
    await s.progress.getState().reset();
    expect(s.progress.getState().importProgress(json)).toEqual({ ok: true });
    expect(s.progress.getState().snapshot.items['sign:wo']?.wrong).toBe(1);
  });
});
