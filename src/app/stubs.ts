/**
 * 測試用的服務：範例內容、記憶體存檔、固定時間、固定亂數。
 * 各 session 的元件測試可以直接用：
 *   const services = createStubServices({ clock: createFakeClock() });
 *   render(<ServicesProvider value={services}>…</ServicesProvider>)
 */
import type { AppServices } from '@/contracts/services';
import { createContentRepository } from '@/contracts/content';
import type { ContentBundle } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { createFakeClock, createSeededRng } from '@/contracts/runtime';
import type { Clock } from '@/contracts/runtime';
import type { ProgressSnapshot } from '@/contracts/progress';
import { playerModule } from '@/player';
import { quizModule } from '@/quiz';
import { progressModule } from '@/store';
import { routeLogic } from '@/routes-logic';

export function createStubServices(
  opts: { clock?: Clock; seed?: number; bundle?: ContentBundle; snapshot?: ProgressSnapshot | null } = {},
): AppServices {
  const clock = opts.clock ?? createFakeClock();
  let seed = opts.seed ?? 1;
  return {
    content: createContentRepository(opts.bundle ?? FIXTURE_BUNDLE),
    player: playerModule,
    quiz: quizModule,
    progress: progressModule.createProgressStore({ clock, storage: progressModule.createMemoryStorage(opts.snapshot ?? null) }),
    progressQueries: progressModule.queries,
    routes: routeLogic,
    clock,
    createRng: () => createSeededRng(seed++),
  };
}
