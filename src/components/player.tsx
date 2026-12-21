/**
 * 播放器接線：只透過 contracts 的 SignPlayerView（AppServices.player）使用 S1 的播放器。
 * - usePlayerSettings：速度、慣用手、我的視角鏡頭存在進度的設定裡（重新整理還在）。
 * - usePlayback：播放／暫停、目前時間、拖進度條、重播。
 * - Stage：放播放器的外框（手機上兩個視角上下排，見 globalCss 的 .tsl-player）。
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { useProgress, useServices } from '@/app/services';
import type { DominantHand, MineCamera, PlaybackItem, PlayerEvent, SignPlayer, Speed, ViewId } from '@/contracts/player';
import type { AnimationRef } from '@/contracts/quiz';
import type { ContentRepository, Sign } from '@/contracts/content';
import { tokens } from '@/design/tokens';
import { ProgressBar } from './basics';
import { Notice } from './layout';

export function usePlayerSettings() {
  const settings = useProgress((s) => s.snapshot.settings);
  const update = useProgress((s) => s.updateSettings);
  return {
    speed: settings.speed,
    dominantHand: settings.dominantHand,
    mineCamera: settings.mineCamera,
    setSpeed: (speed: Speed) => update({ speed }),
    setDominantHand: (dominantHand: DominantHand) => update({ dominantHand }),
    setMineCamera: (mineCamera: MineCamera) => update({ mineCamera }),
  };
}

export function usePlayback(initialPlaying = true) {
  const [playing, setPlaying] = useState(initialPlaying);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ended, setEnded] = useState(false);
  /** 模型載入進度（A15）：null = 沒在載入（還沒開始或已載入完） */
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const ref = useRef<SignPlayer | null>(null);

  const onEvent = useCallback((e: PlayerEvent) => {
    if (e.type === 'load-progress') {
      setLoadError(null);
      setLoadProgress(e.progress < 1 ? e.progress : null);
    } else if (e.type === 'ready') {
      setLoadProgress(null);
    } else if (e.type === 'error') {
      setLoadProgress(null);
      setLoadError(e.message);
    } else if (e.type === 'time') {
      setTime(e.time);
      setDuration(e.duration);
    } else if (e.type === 'state') {
      // 只拿總長；播放／暫停由這邊的 props 決定（受控），不跟著 state 事件改
      setDuration(e.state.duration);
      if (e.state.status === 'loading') setLoadProgress(e.state.loadProgress < 1 ? e.state.loadProgress : null);
      else if (e.state.status === 'ready') setLoadProgress(null);
    } else if (e.type === 'ended') {
      setPlaying(false);
      setEnded(true);
    }
  }, []);
  const playerRef = useCallback((p: SignPlayer | null) => {
    ref.current = p;
  }, []);

  const seek = useCallback((t: number) => {
    ref.current?.seek(t);
    setTime(t);
  }, []);
  const replay = useCallback(() => {
    ref.current?.seek(0);
    ref.current?.play();
    setTime(0);
    setEnded(false);
    setPlaying(true);
  }, []);
  const toggle = useCallback(() => {
    setEnded(false);
    setPlaying((p) => !p);
  }, []);
  /** 換內容時呼叫：時間歸零、開始播 */
  const reset = useCallback((autoplay = true) => {
    setTime(0);
    setEnded(false);
    setPlaying(autoplay);
  }, []);

  return { playing, setPlaying, time, duration, ended, loadProgress, loadError, onEvent, playerRef, seek, replay, toggle, reset };
}

/** 題目的 AnimationRef → 播放器的 PlaybackItem（查內容） */
export function resolveAnimation(content: ContentRepository, ref: AnimationRef): PlaybackItem | null {
  if (ref.kind === 'sign') {
    const sign = content.getSign(ref.signId);
    if (!sign) return null;
    return { kind: 'sign', sign, variant: ref.variant, seed: ref.seed };
  }
  const sentence = content.getSentence(ref.sentenceId);
  if (!sentence) return null;
  const signs = sentence.gloss.map((id) => content.getSign(id)).filter((s): s is Sign => !!s);
  return { kind: 'sentence', sentence, signs };
}

/** 用 AppServices.player.SignPlayerView 放播放器 */
export function Stage({
  item,
  views,
  playback,
  loop = true,
  label,
  showMineCaption,
  aspect,
  speed,
}: {
  item: PlaybackItem | null;
  /** 不給 = 用設定裡的速度 */
  speed?: Speed;
  views?: ViewId[];
  playback: ReturnType<typeof usePlayback>;
  loop?: boolean;
  label?: string;
  showMineCaption?: boolean;
  aspect?: number;
}) {
  const { player } = useServices();
  const settings = usePlayerSettings();
  const View = player.SignPlayerView;
  const v = useMemo(() => views ?? (['front', 'mine'] as ViewId[]), [views]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.space.sm }}>
      <ModelLoading progress={playback.loadProgress} error={playback.loadError} />
      <View
      className="tsl-player"
      item={item}
      views={v}
      playing={playback.playing}
      speed={speed ?? settings.speed}
      dominantHand={settings.dominantHand}
      mineCamera={settings.mineCamera}
      onMineCameraChange={settings.setMineCamera}
      loop={loop}
      showMineCaption={showMineCaption}
      onEvent={playback.onEvent}
      playerRef={playback.playerRef}
      label={label}
      aspect={aspect}
      />
    </div>
  );
}

/** 角色模型載入進度（A15，手機上特別需要）。載入完就消失。S1 的播放器發 load-progress／ready／error 事件。 */
function ModelLoading({ progress, error }: { progress: number | null; error: string | null }) {
  if (error) return <Notice tone="warn">角色載入失敗，重新整理頁面再試一次。</Notice>;
  if (progress === null) return null;
  const pct = Math.round(progress * 100);
  return (
    <div data-testid="model-loading" role="status" style={{ display: 'flex', alignItems: 'center', gap: tokens.space.md, color: tokens.color.muted, fontSize: tokens.font.size.small }}>
      <span style={{ flex: 'none' }}>角色載入中 {pct}%</span>
      <ProgressBar value={progress} label="角色載入進度" />
    </div>
  );
}
