/**
 * 播放器的 React 元件（受控）：兩個視角的框、標題、我的視角的鏡頭切換和一句說明。
 * 3D 畫面本身由 SignPlayer（./player）畫在視角框裡。版面照原型 .view：
 * 寬螢幕兩視角並排，寬度 < 768px 上下排（A15）。
 */
import type { CSSProperties } from 'react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MineCamera } from '@/contracts/content';
import { MINE_CAMERAS, MINE_CAMERA_LABELS } from '@/contracts/content';
import type { PlayerEvent, PlayerState, SignPlayer, SignPlayerViewProps, ViewId } from '@/contracts/player';
import { VIEW_LABELS, fillCaption } from '@/contracts/player';
import { tokens } from '@/design/tokens';
import { createSignPlayer } from './player';

const VIEW_SUBTITLE: Record<ViewId, string> = { front: '面對面看到的樣子', mine: '照這邊比' };

/* ---------- 樣式（只用 tokens） ---------- */
const S = {
  grid: (cols: number): CSSProperties => ({
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    gap: tokens.space.lg,
    alignItems: 'start',
  }),
  view: {
    background: tokens.color.panel,
    border: `1px solid ${tokens.color.line}`,
    borderRadius: tokens.radius.lg,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    margin: 0,
  } satisfies CSSProperties,
  title: {
    margin: 0,
    padding: `${tokens.space.sm} ${tokens.space.md} ${tokens.space.sm} ${tokens.space.lg}`,
    fontSize: tokens.font.size.small,
    fontWeight: tokens.font.weight.medium,
    color: tokens.color.ink,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.space.sm,
    minHeight: '52px',
    flexWrap: 'wrap',
  } satisfies CSSProperties,
  subtitle: { fontWeight: tokens.font.weight.regular, color: tokens.color.muted, marginLeft: tokens.space.sm } satisfies CSSProperties,
  badge: {
    fontWeight: tokens.font.weight.medium,
    background: tokens.color.soft,
    color: tokens.color.accent,
    borderRadius: tokens.radius.sm,
    padding: `0 ${tokens.space.sm}`,
    marginLeft: tokens.space.sm,
  } satisfies CSSProperties,
  seg: { display: 'inline-flex', gap: tokens.space.xs } satisfies CSSProperties,
  segBtn: (on: boolean): CSSProperties => ({
    minHeight: '34px',
    padding: `0 ${tokens.space.md}`,
    border: 'none',
    borderRadius: tokens.radius.md,
    background: on ? tokens.color.soft : 'transparent',
    color: on ? tokens.color.ink : tokens.color.muted,
    fontWeight: on ? tokens.font.weight.medium : tokens.font.weight.regular,
    fontFamily: 'inherit',
    fontSize: tokens.font.size.small,
    cursor: 'pointer',
  }),
  canvas: (aspect: number): CSSProperties => ({
    position: 'relative',
    aspectRatio: String(aspect),
    background: tokens.color.stage,
    overflow: 'hidden',
  }),
  caption: {
    margin: 0,
    padding: `${tokens.space.md} ${tokens.space.lg}`,
    fontSize: tokens.font.size.small,
    color: tokens.color.ink,
    background: tokens.color.panel,
    borderTop: `1px solid ${tokens.color.line}`,
    minHeight: '3.6em',
  } satisfies CSSProperties,
};

/* ---------- 寬螢幕判斷（A15：< 768px 上下排） ---------- */
const wideQuery = () => `(min-width: ${tokens.layout.mobileBreakpoint}px)`;
function subscribeWide(cb: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia(wideQuery());
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getWide = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(wideQuery()).matches : true);

/**
 * StrictMode 在開發時會「掛上 → 卸載 → 再掛上」，所以卸載時延後一拍才 dispose，
 * 馬上又掛上就取消，同一個播放器繼續用。
 */
function usePlayer(): SignPlayer {
  const [player] = useState(() => createSignPlayer());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    return () => {
      timer.current = setTimeout(() => player.dispose(), 0);
    };
  }, [player]);
  return player;
}

export function SignPlayerView(props: SignPlayerViewProps) {
  const {
    item,
    views = ['front', 'mine'],
    playing,
    speed,
    dominantHand,
    mineCamera,
    onMineCameraChange,
    loop = true,
    showMineCaption = true,
    onEvent,
    playerRef,
    aspect = 4 / 3,
  } = props;
  const player = usePlayer();
  const [status, setStatus] = useState<PlayerState['status']>('idle');
  const boxes = useRef<Partial<Record<ViewId, HTMLDivElement | null>>>({});
  const wide = useSyncExternalStore(subscribeWide, getWide, () => true);
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const off = player.on((e: PlayerEvent) => {
      if (e.type === 'state') setStatus(e.state.status);
      onEventRef.current?.(e);
    });
    playerRef?.(player);
    return () => {
      off();
      playerRef?.(null);
    };
  }, [player, playerRef]);

  const viewsKey = views.join(',');
  useEffect(() => {
    const containers: Partial<Record<ViewId, HTMLElement>> = {};
    for (const v of viewsKey.split(',') as ViewId[]) {
      const el = boxes.current[v];
      if (el) containers[v] = el;
    }
    void player.attach(containers);
  }, [player, viewsKey]);

  useEffect(() => {
    if (item) player.load(item, { autoplay: playing });
  }, [player, item]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (playing ? player.play() : player.pause()), [player, playing]);
  useEffect(() => player.setSpeed(speed), [player, speed]);
  useEffect(() => player.setDominantHand(dominantHand), [player, dominantHand]);
  useEffect(() => player.setMineCamera(mineCamera), [player, mineCamera]);
  useEffect(() => player.setLoop(loop), [player, loop]);

  const caption = item?.kind === 'sign' ? item.sign.mineCaption?.[mineCamera] : undefined;
  const label = props.label ?? '';

  return (
    <div className={props.className} data-testid="sign-player" data-status={status} style={S.grid(wide ? views.length : 1)}>
      {views.map((v) => (
        <figure key={v} style={S.view} aria-label={`${label}${VIEW_LABELS[v]}`} data-view={v}>
          <figcaption style={S.title}>
            {v === 'front' ? (
              <span>
                {VIEW_LABELS.front}
                <small style={S.subtitle}>{VIEW_SUBTITLE.front}</small>
              </span>
            ) : (
              <>
                <span>
                  {VIEW_LABELS.mine}
                  <span style={S.badge}>{VIEW_SUBTITLE.mine}</span>
                </span>
                <span style={S.seg} role="group" aria-label="我的視角的位置">
                  {MINE_CAMERAS.map((c: MineCamera) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={c === mineCamera}
                      style={S.segBtn(c === mineCamera)}
                      onClick={() => onMineCameraChange?.(c)}
                    >
                      {MINE_CAMERA_LABELS[c]}
                    </button>
                  ))}
                </span>
              </>
            )}
          </figcaption>
          <div
            ref={(el) => {
              boxes.current[v] = el;
            }}
            data-testid={`player-canvas-${v}`}
            style={S.canvas(aspect)}
          />
          {v === 'mine' && showMineCaption && caption && <p style={S.caption}>{fillCaption(caption, dominantHand)}</p>}
        </figure>
      ))}
    </div>
  );
}
