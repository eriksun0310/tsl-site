/**
 * 播放器模組（S1 擁有；S0 先放 stub）。實作 src/contracts/player.ts 的 PlayerModule。
 * S1 把這裡換成真的 three.js 播放器時，只要維持匯出 playerModule 即可。
 */
import type { PlayerModule } from '@/contracts/player';
import { StubSignPlayerView, availableErrorVariants, createErrorVariant, createStubSignPlayer } from './stub';

export const playerModule: PlayerModule = {
  createSignPlayer: createStubSignPlayer,
  SignPlayerView: StubSignPlayerView,
  createErrorVariant,
  availableErrorVariants,
};
