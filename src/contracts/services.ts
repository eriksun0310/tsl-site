/**
 * 全站服務。src/app/services.tsx 把各 session 的模組組起來，用 React context 給頁面。
 * 測試時可以整包換成 stub（見 src/app/stubs.ts 的 createStubServices）。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { ContentRepository } from './content';
import type { PlayerModule } from './player';
import type { ProgressModule, ProgressStore } from './progress';
import type { QuizModule } from './quiz';
import type { RouteLogicModule } from './routes';
import type { Clock, Rng } from './runtime';

export interface AppServices {
  content: ContentRepository;
  player: PlayerModule;
  quiz: QuizModule;
  /** 已建立好的進度 store（啟動時 hydrate） */
  progress: ProgressStore;
  progressQueries: ProgressModule['queries'];
  routes: RouteLogicModule;
  clock: Clock;
  /** 建亂數：出題時每份考試一個新的 rng。正式環境 seed 用時間，測試固定 */
  createRng(): Rng;
}
