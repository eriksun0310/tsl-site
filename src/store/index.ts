/**
 * 進度模組（S3）。實作 src/contracts/progress.ts 的 ProgressModule：
 * Zustand store（store.ts）、IndexedDB／記憶體存檔（storage.ts）、規則（rules.ts）、查詢（queries.ts）。
 */
import type { ProgressModule } from '@/contracts/progress';
import { queries } from './queries';
import { createIndexedDbStorage, createMemoryStorage } from './storage';
import { createProgressStore } from './store';

export const progressModule: ProgressModule = {
  createProgressStore,
  createIndexedDbStorage,
  createMemoryStorage,
  queries,
};
