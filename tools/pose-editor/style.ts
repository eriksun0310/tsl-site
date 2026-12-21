/** 編輯器的樣式。顏色、字級、間距全部取自 src/design/tokens.ts。 */
import { tokens as t } from '@/design/tokens';

export const editorCss = `
* { box-sizing: border-box; }
body { margin: 0; background: ${t.color.bg}; color: ${t.color.ink}; font-family: ${t.font.family}; font-size: ${t.font.size.small}; line-height: ${t.font.lineHeightTight}; }
button, input, select, textarea { font: inherit; color: inherit; }
.ed { display: grid; grid-template-columns: minmax(520px, 1fr) minmax(420px, 1.2fr); gap: ${t.space.lg}; padding: ${t.space.lg}; max-width: 1600px; margin: 0 auto; }
@media (max-width: ${t.layout.mobileBreakpoint}px) { .ed { grid-template-columns: 1fr; } }
.col { display: flex; flex-direction: column; gap: ${t.space.md}; min-width: 0; }
.sticky { position: sticky; top: ${t.space.lg}; align-self: start; }
.panel { background: ${t.color.panel}; border: 1px solid ${t.color.line}; border-radius: ${t.radius.lg}; padding: ${t.space.md} ${t.space.lg}; }
.panel > h2 { margin: 0 0 ${t.space.sm}; font-size: ${t.font.size.body}; font-weight: ${t.font.weight.bold}; }
.row { display: flex; flex-wrap: wrap; gap: ${t.space.sm}; align-items: center; }
.row + .row { margin-top: ${t.space.sm}; }
.grow { flex: 1; }
.muted { color: ${t.color.muted}; font-size: ${t.font.size.caption}; }
button { min-height: ${t.control.sm}; padding: 0 ${t.space.lg}; border: 1px solid ${t.color.lineStrong}; border-radius: ${t.radius.button}; background: ${t.color.panel}; cursor: pointer; }
button:hover:not(:disabled) { background: ${t.color.soft}; }
button:disabled { opacity: .45; cursor: default; }
button.primary { background: ${t.color.accent}; color: ${t.color.accentInk}; border-color: ${t.color.accent}; font-weight: ${t.font.weight.bold}; }
button.primary:hover:not(:disabled) { background: ${t.color.accentHover}; }
button.on { background: ${t.color.soft}; border-color: ${t.color.accent}; font-weight: ${t.font.weight.bold}; }
button.danger { color: ${t.color.dangerInk}; border-color: ${t.color.danger}; }
select, input[type=number], input[type=text] { min-height: ${t.control.sm}; padding: 0 ${t.space.sm}; border: 1px solid ${t.color.lineStrong}; border-radius: ${t.radius.md}; background: ${t.color.panel}; }
input[type=number] { width: 84px; }
.slider { display: grid; grid-template-columns: 92px 1fr 130px; gap: ${t.space.sm}; align-items: center; margin: ${t.space.xs} 0; }
.slider .muted { white-space: nowrap; }
.slider label { color: ${t.color.muted}; }
.slider input[type=range] { width: 100%; accent-color: ${t.color.accent}; }
.hand-right { border-left: 6px solid ${t.color.right}; }
.hand-left { border-left: 6px solid ${t.color.left}; }
.tag-right { color: ${t.color.right}; font-weight: ${t.font.weight.bold}; }
.tag-left { color: ${t.color.left}; font-weight: ${t.font.weight.bold}; }
.tl { position: relative; height: 56px; margin: ${t.space.sm} 12px ${t.space.md}; border-bottom: 2px solid ${t.color.line}; }
.tl .core { position: absolute; top: 0; bottom: 0; background: ${t.color.soft}; border-radius: ${t.radius.sm}; }
.tl .key { position: absolute; bottom: -9px; width: 18px; height: 18px; margin-left: -9px; border-radius: ${t.radius.round}; border: 2px solid ${t.color.lineStrong}; background: ${t.color.panel}; padding: 0; min-height: 0; }
.tl .key.via { border-radius: ${t.radius.sm}; transform: rotate(45deg); }
.tl .key.sel { border-color: ${t.color.accent}; background: ${t.color.accent}; }
.tl .tick { position: absolute; top: 4px; font-size: ${t.font.size.caption}; color: ${t.color.muted}; transform: translateX(-50%); }
.errs { background: ${t.color.dangerSoft}; color: ${t.color.dangerInk}; border-radius: ${t.radius.md}; padding: ${t.space.sm} ${t.space.md}; margin: 0; list-style: none; }
.ok { background: ${t.color.soft}; color: ${t.color.accent}; border-radius: ${t.radius.md}; padding: ${t.space.sm} ${t.space.md}; }
.warn { background: ${t.color.warnSoft}; color: ${t.color.warnInk}; border: 1px solid ${t.color.warnLine}; border-radius: ${t.radius.md}; padding: ${t.space.sm} ${t.space.md}; }
textarea.json { width: 100%; min-height: 160px; font-family: ui-monospace, Menlo, monospace; font-size: ${t.font.size.caption}; border: 1px solid ${t.color.lineStrong}; border-radius: ${t.radius.md}; padding: ${t.space.sm}; }
.sub { margin-top: ${t.space.sm}; padding-top: ${t.space.sm}; border-top: 1px dashed ${t.color.line}; }
.sub > h3 { margin: 0 0 ${t.space.xs}; font-size: ${t.font.size.small}; font-weight: ${t.font.weight.bold}; }
`;
