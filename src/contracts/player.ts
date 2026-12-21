/**
 * 3D 播放器介面。S1 在 src/player/ 實作；S2 的頁面只透過這裡使用播放器。
 *
 * 畫面基準是 reference/prototype/index.html：同一個角色、同一個場景，兩台相機
 * 「對方視角」「我的視角」。燈光、背景、參考人形、左右手標籤、位置圈和箭頭照
 * docs/dev-plan.md「原型基準」。原型裡已隱藏的功能（鏡像、逐格、背景切換、顯示秒數、
 * 標籤開關）不做。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { ComponentType } from 'react';
import type { ErrorVariantKind, FaceExpression, MineCamera, Sentence, Sign, SignMotion } from './content';
import type { FrameClock } from './runtime';

export type { MineCamera, ErrorVariantKind, FaceExpression } from './content';
export { MINE_CAMERAS, MINE_CAMERA_LABELS, ERROR_VARIANT_KINDS, ERROR_VARIANT_LABELS } from './content';

/** 慣用手 */
export type DominantHand = 'right' | 'left';
export const DOMINANT_HAND_LABELS: Record<DominantHand, string> = { right: '右手', left: '左手' };

/**
 * 速度。介面只顯示文字，不顯示倍數（dev-plan）。
 * natural = 正常速度，而且句子詞與詞之間完全不停頓（流利聊天的速度階梯最後一階）。
 */
export const SPEEDS = ['very-slow', 'slow', 'normal', 'natural'] as const;
export type Speed = (typeof SPEEDS)[number];
export const SPEED_LABELS: Record<Speed, string> = { 'very-slow': '很慢', slow: '慢', normal: '正常速度', natural: '自然' };
/** 時間倍率（照原型的 select：很慢 0.25、慢 0.5、正常 1） */
export const SPEED_FACTORS: Record<Speed, number> = { 'very-slow': 0.25, slow: 0.5, normal: 1, natural: 1 };
/** 上課頁的速度選項（不含 natural） */
export const LESSON_SPEEDS: readonly Speed[] = ['very-slow', 'slow', 'normal'];

/** 兩個視角 */
export type ViewId = 'front' | 'mine';
export const VIEW_LABELS: Record<ViewId, string> = { front: '對方視角', mine: '我的視角' };

/**
 * 要播什麼。
 * - sign：一個詞。variant 有值時播「錯誤版本」（找錯題），seed 讓錯誤版本可重現。
 * - sentence：一句。signs 是照 sentence.gloss 順序解析好的詞（呼叫端負責查 content）。
 *   詞與詞之間不回垂手（A5），句子的 nonManual 表情疊在對應的詞上。
 * - motion：直接播一段動作（姿勢編輯器預覽用）。
 * 詞的 motion 是 null（還沒做）時，播放器顯示放鬆姿勢＋「動作製作中」，不能壞掉。
 */
export type PlaybackItem =
  | { kind: 'sign'; sign: Sign; variant?: ErrorVariantKind; seed?: number }
  | { kind: 'sentence'; sentence: Sentence; signs: Sign[] }
  | { kind: 'motion'; motion: SignMotion; label: string };

export interface PlayerState {
  /** 角色模型載入狀態 */
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** 載入進度 0–1（A15：手機上要顯示） */
  loadProgress: number;
  playing: boolean;
  /** 目前時間（秒，正常速度下的時間軸） */
  time: number;
  /** 總長（秒） */
  duration: number;
  speed: Speed;
  dominantHand: DominantHand;
  mineCamera: MineCamera;
  loop: boolean;
  /** 句子播放時，目前在第幾個詞（從 0 算）；不是句子就是 0 */
  wordIndex: number;
  /** 覆寫的表情（setExpression），null = 用資料裡的 */
  expressionOverride: FaceExpression | null;
}

/** 播放器事件 */
export type PlayerEvent =
  | { type: 'load-progress'; progress: number }
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'time'; time: number; duration: number }
  | { type: 'word'; index: number }
  | { type: 'ended' }
  | { type: 'state'; state: PlayerState };

export interface PlayerOptions {
  /**
   * 影格時鐘。不給 = requestAnimationFrame。
   * Playwright 定格截圖時換成手動時鐘，再用 seek() 停在指定時間。
   */
  frameClock?: FrameClock;
  /**
   * 固定畫面：關掉呼吸微晃、隨機眨眼等跟時間無關的動作，同一個 time 一定畫出一樣的圖（C5 截圖比對用）。
   */
  deterministic?: boolean;
  /** 角色模型網址，預設 /avatar/male_adult_20.glb */
  avatarUrl?: string;
}

/**
 * 命令式介面。一個 SignPlayer = 一個角色場景，可以接 1–2 個視角的畫布。
 * 所有 setXxx 立刻生效，並發出 state 事件。
 */
export interface SignPlayer {
  /**
   * 把視角接到 DOM 容器上（播放器自己在裡面建 canvas、左右手標籤、載入中提示）。
   * 可以只給 front（小考「看手語選意思」只用對方視角）。
   * 第一次呼叫會開始載入角色，載入完成發 ready。
   */
  attach(containers: Partial<Record<ViewId, HTMLElement>>): Promise<void>;
  /** 換要播的內容，時間歸 0。是否自動開始播看 autoplay，預設 true */
  load(item: PlaybackItem, opts?: { autoplay?: boolean }): void;
  play(): void;
  pause(): void;
  /** 跳到某時間（秒），不改變播放／暫停狀態 */
  seek(time: number): void;
  setSpeed(speed: Speed): void;
  setDominantHand(hand: DominantHand): void;
  setMineCamera(cam: MineCamera): void;
  /** 播完是否重播，預設 true（上課頁）；考試題目用 false，播完發 ended */
  setLoop(loop: boolean): void;
  /** 強制某個表情（編輯器、表情練習用），null = 恢復資料裡的 */
  setExpression(expr: FaceExpression | null): void;
  getState(): PlayerState;
  /** 訂閱事件，回傳取消訂閱 */
  on(listener: (e: PlayerEvent) => void): () => void;
  /** 釋放 WebGL 資源 */
  dispose(): void;
}

export type CreateSignPlayer = (opts?: PlayerOptions) => SignPlayer;

/**
 * React 元件：S2 的頁面用這個放播放器。
 * 元件內部建立 SignPlayer、在卸載時 dispose。控制狀態由 props 決定（受控元件）。
 *
 * 版面（A15）：寬螢幕兩視角並排；寬度 < 768px 時上下排。views 只給一個時就只有那個。
 * 每個視角上方有標題（「對方視角 面對面看到的樣子」「我的視角 照這邊比」），
 * 我的視角標題旁有鏡頭切換（肩後／眼睛／俯視），下方有一句說明（Sign.mineCaption）。
 * 播放列（播放／暫停、進度條、速度）和慣用手切換是 S2 的元件，不在這裡面。
 */
export interface SignPlayerViewProps {
  item: PlaybackItem | null;
  /** 要顯示哪些視角，預設 ['front', 'mine'] */
  views?: ViewId[];
  playing: boolean;
  speed: Speed;
  dominantHand: DominantHand;
  mineCamera: MineCamera;
  onMineCameraChange?: (cam: MineCamera) => void;
  loop?: boolean;
  /** 是否顯示我的視角下方的說明，預設 true */
  showMineCaption?: boolean;
  /** 收所有播放器事件（例：time 事件拿來更新 S2 的進度條） */
  onEvent?: (e: PlayerEvent) => void;
  /** 拿到命令式介面（例：進度條拖動時呼叫 seek） */
  playerRef?: (p: SignPlayer | null) => void;
  /** 視角比例，預設 4/3 */
  aspect?: number;
  className?: string;
  /** 給畫面元素用的 aria-label 前綴 */
  label?: string;
}

/** 錯誤版本 */
export interface ErrorVariant {
  kind: ErrorVariantKind;
  motion: SignMotion;
  /** 錯在哪，一句話，答完題顯示。例「手指改錯：伸出的是中指」 */
  description: string;
}

/**
 * 錯誤版本產生器（A9，純資料，不需要 three.js）。
 * - swap-hands：改用輔助手比（整個動作左右鏡像並交換左右手），或指向相反那側
 * - handshape：手形改錯（優先用 sign.errorHints.handshape）
 * - location：位置改錯（優先用 sign.errorHints.location）
 * 同一個 (sign, kind, seed) 一定產生一樣的結果。
 * 這個詞不適合這種錯（errorHints.disallow、或 motion 是 null）時回傳 null。
 */
export type CreateErrorVariant = (sign: Sign, kind: ErrorVariantKind, seed: number) => ErrorVariant | null;

/** 播放器模組要匯出的東西（src/player/index.ts） */
export interface PlayerModule {
  createSignPlayer: CreateSignPlayer;
  SignPlayerView: ComponentType<SignPlayerViewProps>;
  createErrorVariant: CreateErrorVariant;
  /** 這個詞能出哪幾種錯（出題器用，避免出 null） */
  availableErrorVariants(sign: Sign): ErrorVariantKind[];
}

/** 把 mineCaption 的 {慣用}、{非慣用} 換成「右」「左」 */
export function fillCaption(text: string, hand: DominantHand): string {
  const dom = hand === 'right' ? '右' : '左';
  const other = hand === 'right' ? '左' : '右';
  return text.replaceAll('{慣用}', dom).replaceAll('{非慣用}', other);
}
