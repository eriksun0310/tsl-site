import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

/**
 * 編輯器自己的 Vitest 設定（只跑編輯器的測試時用）：
 *   npx vitest run --config tools/pose-editor/vitest.config.ts
 * 根目錄的 vitest.config.ts 已包含 tools/（S6 合併時加），npm run verify 也會跑。
 */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  test: { include: ['tools/pose-editor/**/*.test.ts'], root: fileURLToPath(new URL('../..', import.meta.url)), environment: 'node' },
});
