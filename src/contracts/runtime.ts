/**
 * 執行期共用：時間（Clock）與亂數（Rng）。
 *
 * 規則：任何跟「現在幾點」「今天幾號」「隨機」有關的邏輯，都不能直接呼叫
 * Date.now()、new Date()、Math.random()，一律從參數拿 Clock / Rng。
 * 這樣 Vitest 和 Playwright 才能把時間固定、把出題固定。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */

/** 毫秒時間戳（跟 Date.now() 同單位） */
export type EpochMs = number;

/** 一天的毫秒數 */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** 時間來源。正式環境用 systemClock，測試用 createFakeClock。 */
export interface Clock {
  /** 現在的毫秒時間戳 */
  now(): EpochMs;
}

/** 可以手動撥的時鐘（測試用） */
export interface FakeClock extends Clock {
  /** 往前撥 ms 毫秒 */
  advance(ms: number): void;
  /** 往前撥 n 天 */
  advanceDays(n: number): void;
  /** 直接設定時間 */
  set(t: EpochMs): void;
}

export const systemClock: Clock = {
  now: () => Date.now(),
};

/** 建一個從 start 開始、不會自己走的時鐘 */
export function createFakeClock(start: EpochMs = Date.UTC(2026, 11, 21, 1, 0, 0)): FakeClock {
  let t = start;
  return {
    now: () => t,
    advance: (ms) => {
      t += ms;
    },
    advanceDays: (n) => {
      t += n * DAY_MS;
    },
    set: (v) => {
      t = v;
    },
  };
}

/**
 * 「今天」的日期字串 YYYY-MM-DD，用台灣時間（UTC+8，無夏令時間）。
 * 每日複習、錯題本的「隔 1／3／7 天」都用這個切日，不受使用者電腦時區影響。
 */
export const APP_UTC_OFFSET_MINUTES = 8 * 60;
export function dateKey(t: EpochMs): string {
  const d = new Date(t + APP_UTC_OFFSET_MINUTES * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

/** 亂數來源，回傳 [0, 1) */
export interface Rng {
  next(): number;
}

/** 可重現的亂數（mulberry32）。同一個 seed 一定出一樣的序列。 */
export function createSeededRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export const systemRng: Rng = { next: () => Math.random() };

/** 在 [0, n) 取整數 */
export function rngInt(rng: Rng, n: number): number {
  return Math.floor(rng.next() * n);
}

/** 洗牌（回傳新陣列，不改原陣列） */
export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

/**
 * 動畫用的影格時鐘。播放器用它推進時間，Playwright 定格截圖時可以換成手動版。
 * 正式環境由 requestAnimationFrame 驅動。
 */
export interface FrameClock {
  /** 註冊每一格要做的事，回傳取消函式。dtSec 是距離上一格的秒數。 */
  onFrame(cb: (dtSec: number) => void): () => void;
}

/** 手動影格時鐘：呼叫 tick(dt) 才會前進一格（測試、定格截圖用） */
export interface ManualFrameClock extends FrameClock {
  tick(dtSec: number): void;
}

export function createManualFrameClock(): ManualFrameClock {
  const cbs = new Set<(dt: number) => void>();
  return {
    onFrame(cb) {
      cbs.add(cb);
      return () => cbs.delete(cb);
    },
    tick(dt) {
      for (const cb of [...cbs]) cb(dt);
    },
  };
}

/** 正式環境的影格時鐘（requestAnimationFrame）。dt 上限 0.05 秒，跟原型一樣，切回分頁不會暴衝。 */
export function createRafFrameClock(): FrameClock {
  return {
    onFrame(cb) {
      let last = performance.now();
      let id = 0;
      const loop = (now: number) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        cb(dt);
        id = requestAnimationFrame(loop);
      };
      id = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(id);
    },
  };
}
