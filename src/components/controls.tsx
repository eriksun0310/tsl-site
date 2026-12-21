/**
 * 播放相關的控制元件：詞的切換、速度、慣用手、播放列。
 * 播放器本身（兩個視角）是 S1 的 SignPlayerView，這些元件只改受控的 props。
 */
import type { ReactNode } from 'react';
import { tokens } from '@/design/tokens';
import type { DominantHand, Speed } from '@/contracts/player';
import { LESSON_SPEEDS, SPEED_LABELS } from '@/contracts/player';
import { Button, UnreviewedBadge } from './basics';

/* ---------- 一排互斥按鈕 ---------- */

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <span role="radiogroup" aria-label={label} style={{ display: 'inline-flex', gap: tokens.space.xs, flexWrap: 'wrap' }}>
      {options.map((o) => (
        <Button key={o.value} role="radio" aria-checked={o.value === value} on={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </Button>
      ))}
    </span>
  );
}

/* ---------- 詞的切換 ---------- */

export interface WordTab {
  id: string;
  label: string;
  reviewed: boolean;
}

export function WordTabs({ words, value, onChange }: { words: WordTab[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" aria-label="這一課的詞" style={{ display: 'flex', gap: tokens.space.sm, flexWrap: 'wrap' }}>
      {words.map((w) => (
        <button
          key={w.id}
          type="button"
          role="tab"
          className="tsl-tab"
          aria-selected={w.id === value}
          onClick={() => onChange(w.id)}
        >
          {w.label}
          {!w.reviewed && <span className="tsl-sr">（未審）</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- 速度 ---------- */

export function SpeedPicker({ value, onChange, speeds = LESSON_SPEEDS }: { value: Speed; onChange: (s: Speed) => void; speeds?: readonly Speed[] }) {
  return <Segmented label="速度" options={speeds.map((s) => ({ value: s, label: SPEED_LABELS[s] }))} value={value} onChange={onChange} />;
}

/* ---------- 慣用手 ---------- */

export function HandednessToggle({ value, onChange }: { value: DominantHand; onChange: (h: DominantHand) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, flexWrap: 'wrap' }}>
      <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>我的慣用手</span>
      <Segmented
        label="慣用手"
        options={[
          { value: 'right', label: '右手' },
          { value: 'left', label: '左手' },
        ]}
        value={value}
        onChange={onChange}
      />
      <span style={{ color: tokens.color.muted, fontSize: tokens.font.size.small }}>
        {value === 'right' ? '用右手比主要動作' : '用左手比主要動作，角色會左右換過來'}
      </span>
    </div>
  );
}

/* ---------- 播放列 ---------- */

export function PlaybackBar({
  playing,
  onTogglePlay,
  time,
  duration,
  onSeek,
  speed,
  onSpeedChange,
  speeds,
  extra,
}: {
  playing: boolean;
  onTogglePlay: () => void;
  time: number;
  duration: number;
  onSeek: (t: number) => void;
  speed: Speed;
  onSpeedChange: (s: Speed) => void;
  speeds?: readonly Speed[];
  extra?: ReactNode;
}) {
  const max = duration > 0 ? duration : 1;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: tokens.space.md,
        padding: `${tokens.space.sm} ${tokens.space.md}`,
        background: tokens.color.panel,
        border: `1px solid ${tokens.color.line}`,
        borderRadius: tokens.radius.lg,
      }}
    >
      <Button iconOnly icon={playing ? 'pause' : 'play'} aria-label={playing ? '暫停' : '播放'} onClick={onTogglePlay} on={!playing} />
      <span style={{ flex: '1 1 160px', display: 'flex', alignItems: 'center' }}>
        <input
          className="tsl-range"
          type="range"
          aria-label="播放進度"
          min={0}
          max={max}
          step={0.01}
          value={Math.min(time, max)}
          onChange={(e) => onSeek(Number(e.target.value))}
        />
      </span>
      <SpeedPicker value={speed} onChange={onSpeedChange} speeds={speeds} />
      {extra}
    </div>
  );
}

export { UnreviewedBadge };
