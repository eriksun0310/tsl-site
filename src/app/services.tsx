/**
 * 把各 session 的模組組成 AppServices，用 React context 給頁面。
 * 頁面用法：
 *   const { content, quiz, player } = useServices();
 *   const goal = useProgress((s) => s.snapshot.goal);
 */
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import type { AppServices } from '@/contracts/services';
import type { ProgressStoreState } from '@/contracts/progress';
import { createSeededRng, systemClock } from '@/contracts/runtime';
import type { Clock } from '@/contracts/runtime';
import { content } from '@/content';
import { playerModule } from '@/player';
import { quizModule } from '@/quiz';
import { progressModule } from '@/store';
import { routeLogic } from '@/routes-logic';

/** 正式環境的服務。clock 可以換（Playwright 用網址參數 ?now= 固定時間，見 main.tsx） */
export function createAppServices(opts: { clock?: Clock; seed?: number } = {}): AppServices {
  const clock = opts.clock ?? systemClock;
  let seed = opts.seed ?? clock.now();
  return {
    content,
    player: playerModule,
    quiz: quizModule,
    progress: progressModule.createProgressStore({ clock, storage: progressModule.createIndexedDbStorage() }),
    progressQueries: progressModule.queries,
    routes: routeLogic,
    clock,
    createRng: () => createSeededRng(seed++),
  };
}

const ServicesContext = createContext<AppServices | null>(null);

export function ServicesProvider({ value, children }: { value: AppServices; children: ReactNode }) {
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): AppServices {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('useServices 要在 ServicesProvider 裡面用');
  return s;
}

/** 讀進度 store（會跟著更新重繪） */
export function useProgress<T>(selector: (s: ProgressStoreState) => T): T {
  return useStore(useServices().progress, selector);
}
