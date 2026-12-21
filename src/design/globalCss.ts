/**
 * 全站共用的 CSS（由 tokens 產生，不寫死顏色）。
 * 放滑過、聚焦、手機版面這些 inline style 做不到的東西。
 * 由 src/components/PageShell.tsx 的 <GlobalStyle /> 放進頁面。
 */
import { tokens as t } from './tokens';

const c = t.color;
const mobile = `@media (max-width: ${t.layout.mobileBreakpoint - 1}px)`;

export const globalCss = `
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; background: ${c.bg}; color: ${c.ink}; font-family: ${t.font.family}; font-size: ${t.font.size.body}; line-height: ${t.font.lineHeight}; }
a { color: ${c.accent}; }
a:hover { color: ${c.accentHover}; }
button { font: inherit; color: inherit; }
:focus-visible { outline: 3px solid ${c.accent}; outline-offset: 2px; }
h1, h2, h3, p, dl, dd, ol, ul { margin: 0; }
.tsl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.tsl-btn { display: inline-flex; align-items: center; justify-content: center; gap: ${t.space.sm}; min-height: ${t.control.md}; padding: 0 ${t.space.lg}; border-radius: ${t.radius.md}; border: 1px solid ${c.line}; background: ${c.panel}; color: ${c.ink}; cursor: pointer; text-decoration: none; font-size: ${t.font.size.small}; transition: background ${t.motion.fast}, border-color ${t.motion.fast}; }
.tsl-btn:hover { border-color: ${c.accent}; color: ${c.ink}; }
.tsl-btn:disabled { cursor: not-allowed; opacity: 0.5; }
.tsl-btn--primary { min-height: ${t.control.lg}; padding: 0 ${t.space.xxl}; border-radius: ${t.radius.button}; border: none; background: ${c.accent}; color: ${c.accentInk}; font-size: ${t.font.size.body}; font-weight: ${t.font.weight.medium}; }
.tsl-btn--primary:hover { background: ${c.accentHover}; color: ${c.accentInk}; }
.tsl-btn--quiet { min-height: ${t.control.lg}; border: none; background: transparent; font-size: ${t.font.size.body}; }
.tsl-btn--quiet:hover { color: ${c.accent}; }
.tsl-btn--icon { width: ${t.control.md}; padding: 0; flex: none; }
.tsl-btn--on { border: 2px solid ${c.accent}; background: ${c.soft}; font-weight: ${t.font.weight.medium}; }

.tsl-tab { min-height: ${t.control.tab}; padding: 0 ${t.space.xl}; border-radius: ${t.radius.md}; border: 1px solid ${c.line}; background: ${c.panel}; font-size: ${t.font.size.tab}; cursor: pointer; display: inline-flex; align-items: center; gap: ${t.space.sm}; }
.tsl-tab:hover { border-color: ${c.accent}; }
.tsl-tab[aria-selected="true"] { border: 2px solid ${c.accent}; background: ${c.soft}; font-weight: ${t.font.weight.bold}; }

.tsl-choice { width: 100%; min-height: ${t.control.choice}; padding: ${t.space.sm} ${t.space.xl}; border: 1px solid ${c.line}; border-radius: ${t.radius.button}; background: ${c.panel}; color: ${c.ink}; display: flex; align-items: center; justify-content: space-between; gap: ${t.space.md}; text-align: left; cursor: pointer; font-size: ${t.font.size.body}; }
.tsl-choice:hover:not(:disabled) { border-color: ${c.accent}; }
.tsl-choice:disabled { cursor: default; }
.tsl-choice--picked { border: 2px solid ${c.accent}; background: ${c.soft}; }
.tsl-choice--correct { border: 2px solid ${c.accent}; background: ${c.soft}; font-weight: ${t.font.weight.bold}; }
.tsl-choice--wrong { border: 2px solid ${c.danger}; background: ${c.dangerSoft}; }
.tsl-choice--dim { color: ${c.muted}; }

.tsl-cell { position: relative; min-height: ${t.control.glyphChoice}; padding: ${t.space.sm}; border: 1px solid ${c.line}; border-radius: ${t.radius.button}; background: ${c.panel}; color: ${c.ink}; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${t.space.xs}; font-size: ${t.font.size.glyph}; line-height: ${t.font.lineHeightTight}; transition: background ${t.motion.fast}, border-color ${t.motion.fast}; }
.tsl-cell:hover { border-color: ${c.accent}; }
.tsl-cell[aria-pressed="true"] { border: 2px solid ${c.accent}; background: ${c.soft}; font-weight: ${t.font.weight.bold}; }
.tsl-cell-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(${t.control.cell}, 1fr)); gap: ${t.space.sm}; }
.tsl-choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: ${t.space.sm}; }
.tsl-choice--glyph { min-height: ${t.control.glyphChoice}; justify-content: center; text-align: center; flex-direction: column; gap: ${t.space.xs}; font-size: ${t.font.size.glyph}; line-height: ${t.font.lineHeightTight}; }
.tsl-collapse { display: flex; align-items: center; gap: ${t.space.md}; width: 100%; min-height: ${t.control.md}; padding: ${t.space.sm} ${t.space.xs}; border: none; background: transparent; cursor: pointer; text-align: left; font-size: inherit; }
.tsl-collapse:hover { color: ${c.accent}; }

.tsl-range { width: 100%; accent-color: ${c.accent}; height: ${t.control.md}; margin: 0; cursor: pointer; }

.tsl-home { min-height: 100vh; display: flex; flex-wrap: wrap; }
.tsl-sidebar { flex: 1 1 ${t.layout.sidebarWidth}; max-width: ${t.layout.sidebarWidth}; padding: ${t.space.xxl} ${t.space.lg}; border-right: 1px solid ${c.line}; display: flex; flex-direction: column; gap: ${t.space.xs}; }
.tsl-navlink { display: flex; align-items: center; gap: ${t.space.md}; padding: ${t.space.sm} ${t.space.md}; min-height: ${t.control.md}; border-radius: ${t.radius.md}; color: ${c.muted}; text-decoration: none; }
.tsl-navlink:hover { color: ${c.ink}; background: ${c.soft}; }
.tsl-navlink[aria-current="page"] { background: ${c.soft}; color: ${c.ink}; font-weight: ${t.font.weight.medium}; }
.tsl-home-main { flex: 999 1 560px; min-width: 0; max-width: ${t.layout.homeWidth}; padding: ${t.space.huge} ${t.space.huge} ${t.space.huge}; display: flex; flex-direction: column; gap: ${t.space.xxxl}; }
.tsl-stats { display: flex; flex-wrap: wrap; background: ${c.panel}; border: 1px solid ${c.line}; border-radius: ${t.radius.lg}; }
.tsl-stat { flex: 1 1 220px; padding: ${t.space.xl} ${t.space.xl}; display: flex; flex-direction: column; gap: ${t.space.xs}; border-right: 1px solid ${c.line}; }
.tsl-stat:last-child { border-right: none; }
.tsl-maprow { display: flex; align-items: center; gap: ${t.space.lg}; padding: ${t.space.lg} ${t.space.xs}; border-bottom: 1px solid ${c.line}; color: inherit; text-decoration: none; }
a.tsl-maprow:hover { background: ${c.soft}; color: inherit; }

.tsl-two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); gap: ${t.space.xxxl}; }
.tsl-player { width: 100%; }
.tsl-notes summary { cursor: pointer; color: ${c.muted}; font-size: ${t.font.size.small}; min-height: ${t.control.sm}; display: flex; align-items: center; }
.tsl-notes[open] summary { color: ${c.ink}; }
${mobile} {
  .tsl-sidebar { max-width: none; flex-basis: 100%; flex-direction: row; flex-wrap: wrap; align-items: center; padding: ${t.space.md} ${t.space.lg}; border-right: none; border-bottom: 1px solid ${c.line}; }
  .tsl-sidebar .tsl-brand { flex-basis: 100%; padding-bottom: ${t.space.xs}; }
  .tsl-navlink { padding: ${t.space.xs} ${t.space.sm}; }
  .tsl-home-main { padding: ${t.space.xl} ${t.space.lg} ${t.space.xxxl}; gap: ${t.space.xxl}; }
  .tsl-stat { border-right: none; border-bottom: 1px solid ${c.line}; }
  .tsl-stat:last-child { border-bottom: none; }
  .tsl-display { font-size: ${t.font.size.hero} !important; }
  /* 手機上兩個視角上下排 */
  .tsl-player { grid-template-columns: minmax(0, 1fr) !important; }
  .tsl-player > * { grid-column: 1 / -1; }
  .tsl-hide-mobile { display: none !important; }
}
`;
