import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // 單元測試放在 src/**、scripts/**、tests/unit/**、tools/**（S4 姿勢編輯器）；Playwright 的 *.spec.ts 不歸 Vitest
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'tests/unit/**/*.test.{ts,tsx}', 'tools/**/*.test.ts'],
    environment: 'jsdom',
    setupFiles: ['tests/setup/vitest.setup.ts'],
  },
});
