import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

/**
 * 編輯器自己的 Vitest 設定（根目錄的 include 還沒包含 tools/）：
 *   npx vitest run --config tools/pose-editor/vitest.config.ts
 * 根目錄的 vitest.config.ts 加上 'tools/**\/*.test.ts' 之後，npm run verify 也會跑（見 S4.status.md）。
 */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  test: { include: ['tools/pose-editor/**/*.test.ts'], root: fileURLToPath(new URL('../..', import.meta.url)), environment: 'node' },
});
