/**
 * 播放器模組（S1）：實作 src/contracts/player.ts 的 PlayerModule。
 *
 * - player.ts：命令式 SignPlayer（狀態、時間、事件），第一次 attach 才動態載入 three.js（./engine）
 * - SignPlayer.tsx：React 元件（兩個視角、鏡頭切換、說明）
 * - timeline.ts：關鍵影格、經過點、句子連播（A5）
 * - errors.ts：錯誤版本產生器（A9）
 * - expressions.ts：表情（A6）
 * - engine.ts／stage.ts／ik.ts／avatar.ts：three.js 的部分
 *
 * 對外（其他 session 只准從 '@/player' import）：
 * - playerModule／SignPlayerView／createSignPlayer／createErrorVariant／availableErrorVariants
 * - MotionPreview：給姿勢編輯器（S4）直接播一個 SignMotion，見 MotionPreview.tsx 的用法
 *
 * 這個檔不能直接 import three.js（GOAL C7）。
 */
import type { PlayerModule } from '@/contracts/player';
import { SignPlayerView } from './SignPlayer';
import { availableErrorVariants, createErrorVariant } from './errors';
import { createSignPlayer } from './player';

export { SignPlayerView, createSignPlayer, createErrorVariant, availableErrorVariants };
export { MotionPreview } from './MotionPreview';
export type { MotionPreviewProps } from './MotionPreview';

export const playerModule: PlayerModule = {
  createSignPlayer,
  SignPlayerView,
  createErrorVariant,
  availableErrorVariants,
};
