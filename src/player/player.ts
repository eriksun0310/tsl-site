/**
 * SignPlayer（命令式介面）：狀態、時間、事件。這個檔不 import three.js；
 * 第一次 attach() 時才用動態 import 載入 ./engine（GOAL C7：首頁不帶 three.js）。
 */
import type { FaceExpression } from '@/contracts/content';
import type {
  CreateSignPlayer,
  PlaybackItem,
  PlayerEvent,
  PlayerOptions,
  PlayerState,
  SignPlayer,
  Speed,
  ViewId,
} from '@/contracts/player';
import { SPEED_FACTORS } from '@/contracts/player';
import { createRafFrameClock } from '@/contracts/runtime';
import type { Engine } from './engine';
import type { Clip } from './timeline';
import { compileItem } from './timeline';
import { DEFAULT_AVATAR_URL } from './avatar-url';

export const PENDING_TEXT = '動作製作中';
export const LOAD_FAIL_TEXT = '角色載入失敗，請重新整理頁面。';
export const loadingText = (p: number) => `角色載入中… ${Math.round(p * 100)}%`;

/** 測試可以換掉 engine（不需要 WebGL） */
export type EngineFactory = () => Promise<Engine>;
const defaultEngineFactory: EngineFactory = () => import('./engine').then((m) => m.createEngine());

export function createSignPlayerWith(engineFactory: EngineFactory, opts: PlayerOptions = {}): SignPlayer {
  const listeners = new Set<(e: PlayerEvent) => void>();
  const deterministic = opts.deterministic === true;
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
  let item: PlaybackItem | null = null;
  let clip: Clip | null = null;
  let engine: Engine | null = null;
  let loading: Promise<void> | null = null;
  let stopClock: (() => void) | null = null;
  let animClock = 0;
  let disposed = false;

  const emit = (e: PlayerEvent) => {
    for (const l of [...listeners]) l(e);
  };
  const emitState = () => emit({ type: 'state', state: { ...state } });

  const overlay = () => {
    if (!engine) return;
    if (state.status === 'loading') engine.setOverlay(loadingText(state.loadProgress));
    else if (state.status === 'error') engine.setOverlay(LOAD_FAIL_TEXT);
    else engine.setOverlay(clip?.pending ? PENDING_TEXT : '');
  };

  const render = () => {
    if (!engine || !clip || state.status !== 'ready') return;
    const frame = clip.sample(state.time, state.expressionOverride);
    engine.render({
      frame,
      framing: clip.framing,
      nearChest: clip.nearChest,
      pending: clip.pending,
      hand: state.dominantHand,
      mineCamera: state.mineCamera,
      time: state.time,
      animClock,
      deterministic,
    });
  };

  const updateWord = () => {
    if (!clip || clip.words <= 1) return;
    const wi = clip.sample(state.time, null).wordIndex;
    if (wi !== state.wordIndex) {
      state.wordIndex = wi;
      emit({ type: 'word', index: wi });
    }
  };

  const tick = (dt: number) => {
    if (disposed) return;
    if (!deterministic) animClock += dt;
    // 角色載入中時間不走（考試題目要等看得到才開始）；載入失敗時照樣走，流程才不會卡住
    if (state.playing && state.duration > 0 && state.status !== 'loading') {
      state.time += dt * SPEED_FACTORS[state.speed];
      if (state.time >= state.duration) {
        if (state.loop) state.time %= state.duration;
        else {
          state.time = state.duration;
          state.playing = false;
          updateWord();
          emit({ type: 'time', time: state.time, duration: state.duration });
          emit({ type: 'ended' });
          emitState();
          render();
          return;
        }
      }
      updateWord();
      emit({ type: 'time', time: state.time, duration: state.duration });
    }
    render();
  };

  const startClock = () => {
    if (stopClock || disposed) return;
    stopClock = (opts.frameClock ?? createRafFrameClock()).onFrame(tick);
  };

  const recompile = (keepRatio: boolean) => {
    if (!item) return;
    const ratio = keepRatio && state.duration > 0 ? state.time / state.duration : 0;
    clip = compileItem(item, state.speed);
    state.duration = clip.duration;
    state.time = ratio * clip.duration;
    state.wordIndex = clip.words > 1 ? clip.sample(state.time, null).wordIndex : 0;
  };

  const p: SignPlayer = {
    async attach(containers: Partial<Record<ViewId, HTMLElement>>) {
      if (disposed) return;
      startClock();
      if (!loading) {
        state.status = 'loading';
        state.loadProgress = 0;
        emitState();
        loading = (async () => {
          try {
            const e = await engineFactory();
            if (disposed) {
              e.dispose();
              return;
            }
            engine = e;
            engine.setViews(containers);
            overlay();
            await engine.load(opts.avatarUrl ?? DEFAULT_AVATAR_URL, (pr) => {
              if (disposed || pr <= state.loadProgress) return;
              state.loadProgress = pr;
              emit({ type: 'load-progress', progress: pr });
              overlay();
            });
            if (disposed) return;
            state.status = 'ready';
            state.loadProgress = 1;
            overlay();
            emit({ type: 'ready' });
            emitState();
            render();
          } catch (err) {
            if (disposed) return;
            state.status = 'error';
            overlay();
            emit({ type: 'error', message: err instanceof Error ? err.message : String(err) });
            emitState();
          }
        })();
        await loading;
        return;
      }
      await loading;
      if (engine && !disposed) {
        engine.setViews(containers);
        overlay();
        render();
      }
    },
    load(next, o) {
      item = next;
      state.time = 0;
      state.wordIndex = 0;
      recompile(false);
      state.playing = o?.autoplay ?? true;
      startClock();
      overlay();
      emitState();
      emit({ type: 'time', time: 0, duration: state.duration });
      render();
    },
    play() {
      if (state.duration > 0 && state.time >= state.duration && !state.loop) state.time = 0;
      state.playing = true;
      emitState();
    },
    pause() {
      state.playing = false;
      emitState();
    },
    seek(t) {
      state.time = Math.max(0, Math.min(state.duration, t));
      updateWord();
      emit({ type: 'time', time: state.time, duration: state.duration });
      render();
    },
    setSpeed(s: Speed) {
      if (s === state.speed) return;
      const wasNatural = state.speed === 'natural';
      state.speed = s;
      // 「自然」速度的句子時間軸不一樣（詞間不停頓），要重算
      if (item?.kind === 'sentence' && wasNatural !== (s === 'natural')) recompile(true);
      emitState();
      render();
    },
    setDominantHand(h) {
      state.dominantHand = h;
      emitState();
      render();
    },
    setMineCamera(c) {
      state.mineCamera = c;
      emitState();
      render();
    },
    setLoop(l) {
      state.loop = l;
      emitState();
    },
    setExpression(e: FaceExpression | null) {
      state.expressionOverride = e;
      emitState();
      render();
    },
    getState: () => ({ ...state }),
    on(l) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    dispose() {
      disposed = true;
      stopClock?.();
      stopClock = null;
      engine?.dispose();
      engine = null;
      listeners.clear();
    },
  };
  return p;
}

export const createSignPlayer: CreateSignPlayer = (opts) => createSignPlayerWith(defaultEngineFactory, opts);
