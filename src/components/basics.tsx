/**
 * 基本元件：按鈕、進度條、左右手標籤、未審提示、出處連結。
 * 顏色、字級、間距只用 tokens；滑過、聚焦的樣式在 src/design/globalCss.ts。
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { tokens } from '@/design/tokens';
import { SOURCE_PENDING, isSourcePending, sourceKindOf, sourcesOf } from '@/contracts/content';
import type { SourceList } from '@/contracts/content';
import { Icon } from './Icon';
import type { IconName } from './Icon';

/* ---------- 按鈕 ---------- */

/**
 * primary：主要按鈕，每個畫面只放一個。
 * secondary：白底框線。quiet：沒有框的文字按鈕。
 */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

function btnClass(variant: ButtonVariant, extra?: string, iconOnly?: boolean, on?: boolean) {
  return ['tsl-btn', variant !== 'secondary' && `tsl-btn--${variant}`, iconOnly && 'tsl-btn--icon', on && 'tsl-btn--on', extra]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: IconName;
  /** 只有圖示時一定要給 aria-label */
  iconOnly?: boolean;
  /** 切換按鈕的「選中」狀態 */
  on?: boolean;
}

export function Button({ variant = 'secondary', icon, iconOnly, on, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={btnClass(variant, className, iconOnly, on)} {...rest}>
      {icon && <Icon name={icon} />}
      {!iconOnly && children}
    </button>
  );
}

/** 長得像按鈕的連結（換頁用） */
export function ButtonLink({
  to,
  variant = 'secondary',
  icon,
  iconOnly,
  children,
  ...rest
}: {
  to: string;
  variant?: ButtonVariant;
  icon?: IconName;
  iconOnly?: boolean;
  children?: ReactNode;
  'aria-label'?: string;
  'data-testid'?: string;
}) {
  return (
    <Link to={to} className={btnClass(variant, undefined, iconOnly)} {...rest}>
      {icon && <Icon name={icon} />}
      {!iconOnly && children}
    </Link>
  );
}

/* ---------- 進度條 ---------- */

export function ProgressBar({ value, label, width }: { value: number; label: string; width?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      style={{
        display: 'block',
        flex: 'none',
        width: width ?? '100%',
        height: tokens.bar.height,
        borderRadius: tokens.radius.bar,
        background: tokens.color.track,
        overflow: 'hidden',
      }}
    >
      <span style={{ display: 'block', width: `${pct}%`, height: '100%', borderRadius: tokens.radius.bar, background: tokens.color.accent }} />
    </span>
  );
}

/* ---------- 左右手標籤 ---------- */

/** 左右手一定同時寫字，不能只靠顏色 */
export function HandLabel({ side }: { side: 'right' | 'left' }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: `0 ${tokens.space.sm}`,
        borderRadius: tokens.radius.sm,
        background: side === 'right' ? tokens.color.right : tokens.color.left,
        color: tokens.color.ink,
        fontSize: tokens.font.size.caption,
        fontWeight: tokens.font.weight.medium,
        lineHeight: tokens.font.lineHeight,
        whiteSpace: 'nowrap',
      }}
    >
      {side === 'right' ? '右手' : '左手'}
    </span>
  );
}

/* ---------- 未審 ---------- */

/** 沒審過的詞、句子旁邊放這個 */
export function UnreviewedBadge({ title = '比法還沒有人審過，請對照辭典' }: { title?: string }) {
  return (
    <span
      title={title}
      data-testid="unreviewed"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: tokens.space.xs,
        padding: `0 ${tokens.space.sm}`,
        borderRadius: tokens.radius.sm,
        border: `1px solid ${tokens.color.warnLine}`,
        background: tokens.color.warnSoft,
        color: tokens.color.warnInk,
        fontSize: tokens.font.size.caption,
        fontWeight: tokens.font.weight.medium,
        lineHeight: tokens.font.lineHeight,
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
      }}
    >
      <Icon name="alert" size={tokens.icon.sm} />
      未審
    </span>
  );
}

/* ---------- 出處 ---------- */

/**
 * 出處連結。source 可以是一個或多個（第 3 波：中正＋教育部並列）。
 * 第一個用 label（沒給就依網址顯示辭典名）；其餘依網址顯示「台灣手語線上辭典」或「教育部常用手語辭典」。
 */
/** 國家文化記憶庫（台南手語）的網址開頭 */
export const TCMB_PREFIX = 'https://tcmb.culture.tw/';

export function SourceLink({ source, label, prefix = '比法出處' }: { source: SourceList; label?: string; prefix?: string }) {
  const style = { fontSize: tokens.font.size.small, color: tokens.color.muted };
  if (isSourcePending(source)) return <p style={style}>{prefix}：待查</p>;
  const list = sourcesOf(source).filter((x) => x !== SOURCE_PENDING);
  // 國家文化記憶庫的台南手語（CC BY 3.0 TW）不是中正或教育部辭典，連結文字要看得出是台南手語
  const nameOf = (url: string) =>
    url.startsWith(TCMB_PREFIX) ? '台南手語・國家文化記憶庫' : sourceKindOf(url) === 'moe' ? '教育部常用手語辭典' : '台灣手語線上辭典';
  return (
    <p style={style}>
      {prefix}：
      {list.map((src, i) => {
        const text = i === 0 && label ? label : /^https?:\/\//.test(src) ? nameOf(src) : src;
        return (
          <span key={src}>
            {i > 0 ? '、' : null}
            {/^https?:\/\//.test(src) ? (
              <a href={src} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.space.xs }}>
                {text}
                <Icon name="external" size={tokens.icon.sm} />
              </a>
            ) : (
              text
            )}
          </span>
        );
      })}
    </p>
  );
}

/* ---------- 區塊標題 ---------- */

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} style={{ fontSize: tokens.font.size.title, fontWeight: tokens.font.weight.bold, lineHeight: tokens.font.lineHeightTight }}>
      {children}
    </h2>
  );
}

export function Muted({ children, small }: { children: ReactNode; small?: boolean }) {
  return <p style={{ color: tokens.color.muted, fontSize: small ? tokens.font.size.small : undefined }}>{children}</p>;
}

/* ---------- 收起來的備註 ---------- */

/** 辭典原文很長的 notes：預設收起來，點開才看（不是給學的人讀的主要內容） */
export function CollapsedNotes({ notes, title = '審稿備註' }: { notes?: string; title?: string }) {
  if (!notes) return null;
  return (
    <details className="tsl-notes" data-testid="collapsed-notes">
      <summary>{title}</summary>
      <p style={{ color: tokens.color.muted, fontSize: tokens.font.size.small, whiteSpace: 'pre-wrap' }}>{notes}</p>
    </details>
  );
}
