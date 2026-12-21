/**
 * 臉部表情（A6）：表情 → 細部通道（眉毛、眼睛、嘴型、頭部動作）→ 角色的表情形狀權重。
 * 純資料，不依賴 three.js。
 *
 * 通道數值照 contracts 的 FaceChannels：brows／eyes -1..1，headShake／headNod／headForward 0..1。
 * 嘴型在內插時換成每種嘴型一個權重，才能平順地從一種嘴型換到另一種。
 */
import type { FaceChannels, FaceExpression, FaceKeyframe } from '@/contracts/content';

export const MOUTHS = ['neutral', 'closed-tight', 'open', 'corners-down', 'smile', 'pursed', 'puffed'] as const;
export type Mouth = (typeof MOUTHS)[number];

/** 內插用的表情狀態 */
export interface FaceState {
  brows: number;
  eyes: number;
  /** 每種嘴型的權重（neutral 不算） */
  mouth: Record<Exclude<Mouth, 'neutral'>, number>;
  headShake: number;
  headNod: number;
  headForward: number;
}

/** 每種表情的預設通道（S1 定義；姿勢編輯器可以用 FaceKeyframe.channels 覆寫部分通道） */
export const EXPRESSION_PRESETS: Record<FaceExpression, FaceChannels> = {
  neutral: { brows: 0, eyes: 0, mouth: 'neutral', headShake: 0, headNod: 0, headForward: 0 },
  // 是非問：眉毛上揚、眼睛睜大、頭微往前
  'question-yn': { brows: 1, eyes: 0.7, mouth: 'neutral', headShake: 0, headNod: 0, headForward: 0.7 },
  // wh 問句：皺眉、頭微往前
  'question-wh': { brows: -0.9, eyes: -0.3, mouth: 'neutral', headShake: 0, headNod: 0, headForward: 0.6 },
  // 否定：搖頭、皺眉、嘴角往下
  negation: { brows: -0.6, eyes: -0.2, mouth: 'corners-down', headShake: 1, headNod: 0, headForward: 0 },
  // 強調：眼睛瞇、嘴抿緊、點一下頭
  emphasis: { brows: -0.3, eyes: -0.8, mouth: 'closed-tight', headShake: 0, headNod: 0.5, headForward: 0.2 },
  happy: { brows: 0.3, eyes: -0.3, mouth: 'smile', headShake: 0, headNod: 0, headForward: 0 },
  sad: { brows: 0.5, eyes: -0.4, mouth: 'corners-down', headShake: 0, headNod: 0, headForward: 0 },
  surprised: { brows: 1, eyes: 1, mouth: 'open', headShake: 0, headNod: 0, headForward: 0 },
};

const ZERO_MOUTH = (): FaceState['mouth'] => ({ 'closed-tight': 0, open: 0, 'corners-down': 0, smile: 0, pursed: 0, puffed: 0 });

export const NEUTRAL_FACE: FaceState = { brows: 0, eyes: 0, mouth: ZERO_MOUTH(), headShake: 0, headNod: 0, headForward: 0 };

/** 表情（加上覆寫通道）× 強度 → 狀態 */
export function faceStateOf(expr: FaceExpression, weight = 1, channels?: Partial<FaceChannels>): FaceState {
  const c = { ...EXPRESSION_PRESETS[expr], ...(channels ?? {}) };
  const mouth = ZERO_MOUTH();
  if (c.mouth !== 'neutral') mouth[c.mouth] = weight;
  return {
    brows: c.brows * weight,
    eyes: c.eyes * weight,
    mouth,
    headShake: c.headShake * weight,
    headNod: c.headNod * weight,
    headForward: c.headForward * weight,
  };
}

export function lerpFace(a: FaceState, b: FaceState, u: number): FaceState {
  const L = (x: number, y: number) => x + (y - x) * u;
  const mouth = ZERO_MOUTH();
  for (const k of Object.keys(mouth) as (keyof FaceState['mouth'])[]) mouth[k] = L(a.mouth[k], b.mouth[k]);
  return {
    brows: L(a.brows, b.brows),
    eyes: L(a.eyes, b.eyes),
    mouth,
    headShake: L(a.headShake, b.headShake),
    headNod: L(a.headNod, b.headNod),
    headForward: L(a.headForward, b.headForward),
  };
}

/** 兩個表情疊起來：數值大的優先（句子的表情疊在詞的表情上） */
export function stackFace(base: FaceState, top: FaceState): FaceState {
  const pick = (x: number, y: number) => (Math.abs(y) >= Math.abs(x) ? y : x);
  const mouth = ZERO_MOUTH();
  for (const k of Object.keys(mouth) as (keyof FaceState['mouth'])[]) mouth[k] = Math.max(base.mouth[k], top.mouth[k]);
  return {
    brows: pick(base.brows, top.brows),
    eyes: pick(base.eyes, top.eyes),
    mouth,
    headShake: Math.max(base.headShake, top.headShake),
    headNod: Math.max(base.headNod, top.headNod),
    headForward: Math.max(base.headForward, top.headForward),
  };
}

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 表情影格 → t 時的狀態（影格之間 smoothstep） */
export function sampleFace(keys: readonly FaceKeyframe[] | undefined, t: number): FaceState {
  if (!keys || keys.length === 0) return NEUTRAL_FACE;
  const st = (k: FaceKeyframe) => faceStateOf(k.expression, k.weight ?? 1, k.channels);
  const first = keys[0]!;
  if (t <= first.t) return st(first);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (t <= b.t) return lerpFace(st(a), st(b), b.t > a.t ? smooth((t - a.t) / (b.t - a.t)) : 1);
  }
  return st(keys[keys.length - 1]!);
}

/**
 * 頭部動作：搖頭、點頭是週期動作，用時間軸時間算（同一個 time 一定一樣，定格截圖可重現）。
 * 回傳要加在頭上的 yaw／pitch（弧度）。
 */
export function faceHeadOffset(f: FaceState, t: number): { yaw: number; pitch: number } {
  const shake = f.headShake * 0.22 * Math.sin(2 * Math.PI * 2.2 * t);
  const nod = f.headNod * 0.12 * Math.max(0, Math.sin(2 * Math.PI * 1.6 * t));
  return { yaw: shake, pitch: nod + f.headForward * 0.1 };
}

/**
 * 狀態 → 角色表情形狀（Rocketbox 的 ARKit 形狀名稱）的權重。
 * 左右成對的形狀一起設。
 */
export function faceMorphWeights(f: FaceState): Record<string, number> {
  const pos = (x: number) => Math.max(0, x);
  const neg = (x: number) => Math.max(0, -x);
  const both = (name: string, v: number): Record<string, number> => ({ [`${name}Left`]: v, [`${name}Right`]: v });
  const m = f.mouth;
  return {
    BrowInnerUp: pos(f.brows) * 0.9,
    ...both('BrowOuterUp', pos(f.brows) * 0.8),
    ...both('BrowDown', neg(f.brows) * 0.9),
    ...both('EyeWide', pos(f.eyes) * 0.8),
    ...both('EyeSquint', neg(f.eyes) * 0.8),
    // eyes 低於 -0.85 才開始閉眼（既有表情最低 -0.8，不受影響）；-1 是完全閉上（例：視障「雙眼閉起」）
    ...both('EyeBlink', Math.min(1, Math.max(0, (neg(f.eyes) - 0.85) / 0.15))),
    ...both('MouthPress', m['closed-tight'] * 0.8),
    MouthRollLower: m['closed-tight'] * 0.3,
    JawOpen: m.open * 0.35,
    ...both('MouthFrown', m['corners-down'] * 0.9),
    ...both('MouthStretch', m['corners-down'] * 0.2),
    ...both('MouthSmile', m.smile * 0.8),
    MouthPucker: m.pursed * 0.8,
    MouthFunnel: m.pursed * 0.2,
    CheekPuff: m.puffed * 0.9,
    MouthClose: m.puffed * 0.4,
  };
}
