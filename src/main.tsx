/**
 * 入口。
 * 測試用網址參數（只影響這次載入）：
 *   ?now=2026-12-24T09:00:00+08:00  固定「現在時間」（ISO 字串或毫秒），時間不會走
 *   ?seed=42                         固定出題亂數
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppServices } from './app/services';
import { createFakeClock } from './contracts/runtime';
import { tokens } from './design/tokens';

const q = new URLSearchParams(location.search);
const nowParam = q.get('now');
const seedParam = q.get('seed');
const fixedNow = nowParam ? (/^\d+$/.test(nowParam) ? Number(nowParam) : Date.parse(nowParam)) : NaN;

const services = createAppServices({
  clock: Number.isFinite(fixedNow) ? createFakeClock(fixedNow) : undefined,
  seed: seedParam ? Number(seedParam) : undefined,
});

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
