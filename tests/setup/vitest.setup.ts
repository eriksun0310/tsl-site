/**
 * Vitest 共用設定（S0 擁有）。
 * - fake-indexeddb：jsdom 沒有 IndexedDB，S3 測存檔時直接可用
 * - 每個測試後清掉 React 畫面
 * - 測試中呼叫 Math.random / Date.now 不會被擋，但請改用 contracts/runtime 的 Clock、Rng
 */
import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
