/**
 * 入口。
 * 測試用網址參數（只影響這次載入）：
 *   ?now=2026-12-24T09:00:00+08:00  固定「現在時間」（ISO 字串或毫秒），時間不會走
 *   ?seed=42                         固定出題亂數
 *   ?e2e=1                           （只在開發伺服器）把出過的考卷記在 window.__TSL_E2E__，給 Playwright 照答案作答（S6）
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppServices } from './app/services';
import { createFakeClock } from './contracts/runtime';
import { tokens } from './design/tokens';
import type { Quiz } from './contracts/quiz';

const q = new URLSearchParams(location.search);
const nowParam = q.get('now');
const seedParam = q.get('seed');
const fixedNow = nowParam ? (/^\d+$/.test(nowParam) ? Number(nowParam) : Date.parse(nowParam)) : NaN;

const services = createAppServices({
  clock: Number.isFinite(fixedNow) ? createFakeClock(fixedNow) : undefined,
  seed: seedParam ? Number(seedParam) : undefined,
});

if (import.meta.env.DEV && q.has('e2e')) {
  // Playwright 用：記下每份出過的考卷（正式 build 不會有這段）
  const quizzes: Quiz[] = [];
  (window as unknown as { __TSL_E2E__: { quizzes: Quiz[] } }).__TSL_E2E__ = { quizzes };
  const generateQuiz = services.quiz.generateQuiz;
  // StrictMode 開發時會連叫兩次出題（同一個請求、同一份進度），第二次回傳同一份，畫面上的就是記下來的這份
  let last: { key: string; progress: object; quiz: Quiz } | null = null;
  services.quiz = {
    ...services.quiz,
    generateQuiz: (req, ctx) => {
      const key = JSON.stringify(req);
      if (last && last.key === key && last.progress === ctx.progress) return last.quiz;
      const quiz = generateQuiz(req, ctx);
      last = { key, progress: ctx.progress, quiz };
      quizzes.push(quiz);
      return quiz;
    },
  };
}

Object.assign(document.body.style, {
  margin: '0',
  background: tokens.color.bg,
  color: tokens.color.ink,
  fontFamily: tokens.font.family,
  fontSize: tokens.font.size.body,
  lineHeight: String(tokens.font.lineHeight),
});

const root = document.getElementById('root');
if (!root) throw new Error('找不到 #root');
createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);
