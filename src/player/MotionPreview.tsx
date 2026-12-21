/**
 * 動作預覽（給 S4 姿勢編輯器）：直接播一個 SignMotion，同時看「對方視角」和「我的視角」。
 *
 * 用法：
 *   import { MotionPreview } from '@/player';
 *   <MotionPreview motion={draftMotion} label="我" />
 *
 * - motion 一換（參考變了）就重新從 0 播；編輯器每次改完要刷新，傳新的物件即可。
 *   要避免每次 render 都重播，請用 useMemo 讓 motion 在沒改時維持同一個參考。
 * - 所有控制都有預設值，不給就用內建狀態（慣用手右、肩後鏡頭、循環播放、正常速度）。
 * - playerRef 拿到命令式 SignPlayer：seek(time)、pause()、getState().duration 等，
 *   可以做進度條、跳到某個影格。
 * - 預覽不顯示說明（沒有 mineCaption）。
 */
import { useMemo, useState } from 'react';
import type { MineCamera, SignMotion } from '@/contracts/content';
import type { DominantHand, PlayerEvent, PlaybackItem, SignPlayer, Speed } from '@/contracts/player';
import { SignPlayerView } from './SignPlayer';

export interface MotionPreviewProps {
  motion: SignMotion;
  /** 顯示用名稱（例：詞的名字或「草稿」） */
  label: string;
  playing?: boolean;
  speed?: Speed;
  dominantHand?: DominantHand;
  /** 給了就是受控；沒給就用內建的鏡頭切換 */
  mineCamera?: MineCamera;
  onMineCameraChange?: (cam: MineCamera) => void;
  /** 預設 true（編輯時反覆看） */
  loop?: boolean;
  onEvent?: (e: PlayerEvent) => void;
  playerRef?: (p: SignPlayer | null) => void;
  className?: string;
}

export function MotionPreview(props: MotionPreviewProps) {
  const { motion, label, mineCamera, onMineCameraChange } = props;
  const [innerCam, setInnerCam] = useState<MineCamera>('shoulder');
  const item = useMemo<PlaybackItem>(() => ({ kind: 'motion', motion, label }), [motion, label]);
  return (
    <SignPlayerView
      item={item}
      playing={props.playing ?? true}
      speed={props.speed ?? 'normal'}
      dominantHand={props.dominantHand ?? 'right'}
      mineCamera={mineCamera ?? innerCam}
      onMineCameraChange={(c) => {
        setInnerCam(c);
        onMineCameraChange?.(c);
      }}
      loop={props.loop ?? true}
      showMineCaption={false}
      onEvent={props.onEvent}
      playerRef={props.playerRef}
      className={props.className}
      label={label}
    />
  );
}
