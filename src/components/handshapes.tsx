/**
 * 基礎手勢的手形表（第 3 波）：格狀排列，點一格就播放那個手勢。
 * 注音、字母、數字、六十基本手勢都用同一個版面；格子裡是大字（symbol），點了換播放器的內容。
 * 一個畫面只有一個主要按鈕，所以格子都是次要樣式。
 */
import { tokens } from '@/design/tokens';
import type { Sign } from '@/contracts/content';
import { Icon } from './Icon';

/** 這個詞是基礎手勢（手形表版面）嗎 */
export const isBasicSign = (s: Sign) => s.kind !== 'word';

/** 格子上的大字：優先用 symbol，沒有就用 gloss */
export const cellText = (s: Sign) => s.symbol ?? s.gloss;

export function HandshapeGrid({
  signs,
  value,
  visited,
  onSelect,
  label = '手形表',
}: {
  signs: Sign[];
  /** 目前播放的 sign id；播指拼或對照時傳 null */
  value: string | null;
  visited: ReadonlySet<string>;
  onSelect: (id: string) => void;
  label?: string;
}) {
  return (
    <div className="tsl-cell-grid" role="group" aria-label={label} data-testid="handshape-grid">
      {signs.map((s) => {
        const text = cellText(s);
        const seen = visited.has(s.id);
        return (
          <button
            key={s.id}
            type="button"
            className="tsl-cell"
            aria-pressed={s.id === value}
            aria-label={`播放「${s.gloss}」`}
            data-testid="handshape-cell"
            data-sign={s.id}
            data-seen={seen}
            onClick={() => onSelect(s.id)}
          >
            <span aria-hidden="true">{text}</span>
            {!s.gloss.startsWith(text) && (
              <span aria-hidden="true" style={{ fontSize: tokens.font.size.caption, color: tokens.color.muted, fontWeight: tokens.font.weight.regular }}>
                {s.gloss}
              </span>
            )}
            {seen && (
              <span style={{ position: 'absolute', top: tokens.space.xs, right: tokens.space.xs, color: tokens.color.accent, display: 'flex' }}>
                <Icon name="check" size={tokens.icon.sm} />
              </span>
            )}
            {!s.reviewed && <span className="tsl-sr">（未審）</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 指拼練習詞：點了把這串注音／字母連續播出來 */
export function SpellingList({
  items,
  value,
  playable,
  onSelect,
}: {
  items: { text: string; zh?: string }[];
  value: string | null;
  /** 每個詞能不能拼（拼得出來才可點） */
  playable: (text: string) => boolean;
  onSelect: (text: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.md }} data-testid="fingerspell-list">
      <h2 style={{ fontSize: tokens.font.size.title, fontWeight: tokens.font.weight.bold, lineHeight: tokens.font.lineHeightTight }}>指拼練習</h2>
      <p style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>把字母一個一個連起來比，看角色怎麼拼。</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.space.sm }}>
        {items.map((it) => (
          <button
            key={it.text}
            type="button"
            className={`tsl-btn${it.text === value ? ' tsl-btn--on' : ''}`}
            style={{ fontSize: tokens.font.size.tab }}
            disabled={!playable(it.text)}
            aria-pressed={it.text === value}
            data-testid="fingerspell-item"
            onClick={() => onSelect(it.text)}
          >
            <Icon name="play" size={tokens.icon.sm} />
            {it.text}
            {it.zh ? `（${it.zh}）` : ''}
          </button>
        ))}
      </div>
    </div>
  );
}
