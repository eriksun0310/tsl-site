/**
 * 播放器 stub（S0 放的，S1 會換成真的 three.js 播放器）。
 * 不畫 3D，只畫兩個灰框、詞名和左右手標籤，時間照樣會走，事件照樣會發。
 */
import { useEffect, useRef, useState } from 'react';
import type {
  CreateErrorVariant,
  PlayerEvent,
  PlayerModule,
  PlayerState,
  SignPlayer,
  SignPlayerViewProps,
  PlaybackItem,
  ViewId,
} from '@/contracts/player';
import { SPEED_FACTORS, VIEW_LABELS, fillCaption } from '@/contracts/player';
import type { ErrorVariantKind, HandPose, Sign, SignMotion } from '@/contracts/content';
import { createRafFrameClock } from '@/contracts/runtime';
import { mirrorHandPose, v3 } from '@/contracts/pose-helpers';
import { tokens } from '@/design/tokens';

const STUB_SENTENCE_WORD_SEC = 1.2;

function itemDuration(item: PlaybackItem | null): number {
  if (!item) return 0;
  if (item.kind === 'sign') return item.sign.motion?.timing.duration ?? 2.3;
  if (item.kind === 'motion') return item.motion.timing.duration;
  return Math.max(1, item.signs.length) * STUB_SENTENCE_WORD_SEC + 1;
}

function itemLabel(item: PlaybackItem | null): string {
  if (!item) return '';
  if (item.kind === 'sign') return item.sign.gloss + (item.variant ? '（錯誤版本）' : '');
  if (item.kind === 'motion') return item.label;
  return item.sentence.zh;
}

export const createStubSignPlayer: PlayerModule['createSignPlayer'] = (opts = {}) => {
  const listeners = new Set<(e: PlayerEvent) => void>();
  let item: PlaybackItem | null = null;
  const state: PlayerState = {
    status: 'idle',
    loadProgress: 0,
    playing: false,
    time: 0,
    duration: 0,
    speed: 'slow',
    dominantHand: 'right',
    mineCamera: 'shoulder',
    loop: true,
    wordIndex: 0,
    expressionOverride: null,
  };
  const emit = (e: PlayerEvent) => listeners.forEach((l) => l(e));
  const emitState = () => emit({ type: 'state', state: { ...state } });
  const clock = opts.frameClock ?? createRafFrameClock();
  let stop: (() => void) | null = null;

  const tick = (dt: number) => {
    if (!state.playing || state.duration <= 0) return;
    state.time += dt * SPEED_FACTORS[state.speed];
    if (state.time >= state.duration) {
      if (state.loop) state.time %= state.duration;
      else {
        state.time = state.duration;
        state.playing = false;
        emit({ type: 'ended' });
        emitState();
      }
    }
    if (item?.kind === 'sentence') {
      const wi = Math.min(item.signs.length - 1, Math.floor(state.time / STUB_SENTENCE_WORD_SEC));
      if (wi !== state.wordIndex) {
        state.wordIndex = wi;
        emit({ type: 'word', index: wi });
      }
    }
    emit({ type: 'time', time: state.time, duration: state.duration });
  };

  const p: SignPlayer = {
    async attach() {
      if (state.status === 'ready') return;
      state.status = 'loading';
      emitState();
      state.loadProgress = 1;
      emit({ type: 'load-progress', progress: 1 });
      state.status = 'ready';
      stop = clock.onFrame(tick);
      emit({ type: 'ready' });
      emitState();
    },
    load(next, o) {
      item = next;
      state.time = 0;
      state.wordIndex = 0;
      state.duration = itemDuration(next);
      state.playing = o?.autoplay ?? true;
      emitState();
    },
    play() {
      state.playing = true;
      emitState();
    },
    pause() {
      state.playing = false;
      emitState();
    },
    seek(t) {
      state.time = Math.max(0, Math.min(state.duration, t));
      emit({ type: 'time', time: state.time, duration: state.duration });
    },
    setSpeed(s) {
      state.speed = s;
      emitState();
    },
    setDominantHand(h) {
      state.dominantHand = h;
      emitState();
    },
    setMineCamera(c) {
      state.mineCamera = c;
      emitState();
    },
    setLoop(l) {
      state.loop = l;
      emitState();
    },
    setExpression(e) {
      state.expressionOverride = e;
      emitState();
    },
    getState: () => ({ ...state }),
    on(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    dispose() {
      stop?.();
      listeners.clear();
    },
  };
  return p;
};

const box = {
  position: 'relative' as const,
  background: tokens.color.stage,
  color: tokens.color.accentInk,
  borderRadius: tokens.radius.lg,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: tokens.font.size.large,
};

export function StubSignPlayerView(props: SignPlayerViewProps) {
  const { item, views = ['front', 'mine'], playing, speed, dominantHand, mineCamera, loop = true, onEvent, playerRef } = props;
  const [player] = useState(() => createStubSignPlayer());
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const off = player.on((e) => onEventRef.current?.(e));
    void player.attach({});
    playerRef?.(player);
    return () => {
      off();
      playerRef?.(null);
    };
  }, [player, playerRef]);
  useEffect(() => () => player.dispose(), [player]);
  useEffect(() => {
    if (item) player.load(item, { autoplay: playing });
  }, [player, item]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (playing ? player.play() : player.pause()), [player, playing]);
  useEffect(() => player.setSpeed(speed), [player, speed]);
  useEffect(() => player.setDominantHand(dominantHand), [player, dominantHand]);
  useEffect(() => player.setMineCamera(mineCamera), [player, mineCamera]);
  useEffect(() => player.setLoop(loop), [player, loop]);

  const caption = item?.kind === 'sign' ? item.sign.mineCaption?.[mineCamera] : undefined;
  const handTag = (side: 'right' | 'left') => (
    <span
      style={{
        position: 'absolute',
        top: tokens.space.sm,
        [side === 'right' ? 'left' : 'right']: tokens.space.sm,
        background: side === 'right' ? tokens.color.right : tokens.color.left,
        color: tokens.color.ink,
        borderRadius: tokens.radius.sm,
        padding: `0 ${tokens.space.sm}`,
        fontSize: tokens.font.size.small,
      }}
    >
      {side === 'right' ? '右手' : '左手'}
    </span>
  );
  return (
    <div className={props.className} data-testid="sign-player" style={{ display: 'grid', gap: tokens.space.lg, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' }}>
      {views.map((v: ViewId) => (
        <figure key={v} style={{ margin: 0 }} aria-label={`${props.label ?? ''}${VIEW_LABELS[v]}`}>
          <figcaption style={{ fontSize: tokens.font.size.small, color: tokens.color.muted }}>{VIEW_LABELS[v]}</figcaption>
          <div style={{ ...box, aspectRatio: String(props.aspect ?? 4 / 3) }}>
            {/* 對方視角裡角色的右手在畫面左邊；我的視角裡右手在畫面右邊 */}
            {handTag(v === 'front' ? 'right' : 'left')}
            {handTag(v === 'front' ? 'left' : 'right')}
            <span>{itemLabel(item) || '（3D 播放器施工中）'}</span>
          </div>
          {v === 'mine' && caption && props.showMineCaption !== false && (
            <p style={{ margin: 0, fontSize: tokens.font.size.small }}>{fillCaption(caption, dominantHand)}</p>
          )}
        </figure>
      ))}
    </div>
  );
}

/* ---------- 錯誤變體（純資料）stub ---------- */

function mapPoses(m: SignMotion, f: (p: HandPose) => HandPose): SignMotion {
  return {
    ...m,
    dominant: { ...m.dominant, keys: m.dominant.keys.map((k) => (k.pose === 'rest' ? k : { ...k, pose: f(k.pose) })) },
  };
}

export function availableErrorVariants(sign: Sign): ErrorVariantKind[] {
  if (!sign.motion) return [];
  const all: ErrorVariantKind[] = ['swap-hands', 'handshape', 'location'];
  const deny = new Set(sign.errorHints?.disallow ?? []);
  if (sign.motion.nonDominant.mode === 'mirror') deny.add('swap-hands');
  return all.filter((k) => !deny.has(k));
}

export const createErrorVariant: CreateErrorVariant = (sign, kind) => {
  const m = sign.motion;
  if (!m || !availableErrorVariants(sign).includes(kind)) return null;
  const h = sign.errorHints;
  if (kind === 'swap-hands') {
    return { kind, motion: mapPoses(m, mirrorHandPose), description: h?.swapHands?.description ?? '左右對調：方向比反了' };
  }
  if (kind === 'handshape') {
    const shape = h?.handshape?.shape ?? { thumb: 0, index: 0, middle: 0, ring: 1, pinky: 1 };
    return { kind, motion: mapPoses(m, (p) => ({ ...p, shape })), description: h?.handshape?.description ?? '手指改錯：多伸了一根手指' };
  }
  const off = h?.location?.offset ?? [0, -0.15, 0];
  return { kind, motion: mapPoses(m, (p) => ({ ...p, position: v3.add(p.position, off) })), description: h?.location?.description ?? '位置改錯：位置太低' };
};
