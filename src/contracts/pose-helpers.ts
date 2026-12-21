/**
 * 姿勢資料的純資料工具（不依賴 three.js），給 S1、S4、S5 共用。
 * 數值全部照 reference/prototype/index.html。
 *
 * 凍結介面：要改請寫在自己的 sessions/S*.status.md「需要別人改」。
 */
import type { HandKeyframe, HandPose, HandShape, PoseRef, SignMotion, Vec3, FingerCurl } from './content';
import { FINGER_CURL_FULL } from './content';

/** 放鬆：雙手自然垂在大腿兩側，手心朝向身體（右手座標；原型的 REST） */
export const REST_POSE: HandPose = {
  position: [-0.168, -0.445, 0.035],
  fingerDir: [0.02, -1, 0.08],
  palmNormal: [1, 0, 0],
  shape: { thumb: 0.25, index: 0.35, middle: 0.38, ring: 0.42, pinky: 0.46 },
};

/** 常用手形 */
export const HANDSHAPES = {
  /** 握拳，食指伸出（原型的 POINT） */
  point: { thumb: 1, index: 0, middle: 1, ring: 1, pinky: 1 },
  /** 握拳 */
  fist: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 },
  /** 五指張開 */
  open: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
  /** 四指併攏伸直、拇指貼著（平掌） */
  flat: { thumb: 0.3, index: 0, middle: 0, ring: 0, pinky: 0, spread: 0 },
} as const satisfies Record<string, HandShape>;

/** 原型預設手肘方向 */
export const DEFAULT_ELBOW_POLE: Vec3 = [-0.4, -1, -0.3];

export function resolvePose(p: PoseRef): HandPose {
  return p === 'rest' ? REST_POSE : p;
}

/** 手指彎曲換成三節弧度 */
export function fingerCurlToJoints(c: FingerCurl): Vec3 {
  return typeof c === 'number' ? [FINGER_CURL_FULL[0] * c, FINGER_CURL_FULL[1] * c, FINGER_CURL_FULL[2] * c] : [c[0], c[1], c[2]];
}

/* ---------- 向量小工具 ---------- */
export const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  scale: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  lerp: (a: Vec3, b: Vec3, u: number): Vec3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u],
  normalize: (a: Vec3): Vec3 => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  /** 左右鏡像（x 取負） */
  mirrorX: (a: Vec3): Vec3 => [-a[0], a[1], a[2]],
};

function lerpCurl(a: FingerCurl, b: FingerCurl, u: number): FingerCurl {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * u;
  return v3.lerp(fingerCurlToJoints(a), fingerCurlToJoints(b), u);
}

/** 兩個姿勢線性內插（方向向量內插後正規化） */
export function lerpHandPose(a: HandPose, b: HandPose, u: number): HandPose {
  const sa = a.shape;
  const sb = b.shape;
  const shape: HandShape = {
    thumb: sa.thumb + (sb.thumb - sa.thumb) * u,
    index: lerpCurl(sa.index, sb.index, u),
    middle: lerpCurl(sa.middle, sb.middle, u),
    ring: lerpCurl(sa.ring, sb.ring, u),
    pinky: lerpCurl(sa.pinky, sb.pinky, u),
  };
  if (sa.spread !== undefined || sb.spread !== undefined) {
    const x = sa.spread ?? 1;
    const y = sb.spread ?? 1;
    shape.spread = x + (y - x) * u;
  }
  return {
    position: v3.lerp(a.position, b.position, u),
    fingerDir: v3.normalize(v3.lerp(v3.normalize(a.fingerDir), v3.normalize(b.fingerDir), u)),
    palmNormal: v3.normalize(v3.lerp(v3.normalize(a.palmNormal), v3.normalize(b.palmNormal), u)),
    shape,
  };
}

/** 左右鏡像一個姿勢（右手 ↔ 左手） */
export function mirrorHandPose(p: HandPose): HandPose {
  return { position: v3.mirrorX(p.position), fingerDir: v3.mirrorX(p.fingerDir), palmNormal: v3.mirrorX(p.palmNormal), shape: p.shape };
}

/** 原型的 arcMid：兩姿勢中點，往前帶 dz、往角色右邊帶 0.2·dz，標成經過點 */
export function arcMid(a: HandPose, b: HandPose, dz: number): HandPose {
  const m = lerpHandPose(a, b, 0.5);
  m.position = [m.position[0] - dz * 0.2, m.position[1], m.position[2] + dz];
  return m;
}

/**
 * 照原型 build() 產生「抬手 → 碰／指一下 → 停住 → 放下」的單手詞動作。
 * 時間：0 放鬆、0.25 開始抬、0.45 經過點、0.65 到位（往前 jab）、0.8 回到 pose、
 *       1.45 開始放、1.7 經過點、1.95 回放鬆、2.3 結束。
 * @param pose 停住時的姿勢
 * @param jab 碰／指的位移：數字 = 沿 fingerDir 方向的距離；向量 = 直接位移
 * @param arc 抬手、放手弧線往前帶的距離，預設 0.08
 */
export function buildSimpleSignMotion(
  pose: HandPose,
  jab: number | Vec3,
  arc = 0.08,
  extra: Partial<Pick<SignMotion, 'head' | 'face' | 'markers'>> & { elbowPole?: Vec3 } = {},
): SignMotion {
  const fd = v3.normalize(pose.fingerDir);
  const p: HandPose = { ...pose, fingerDir: fd, palmNormal: v3.normalize(pose.palmNormal) };
  const a: HandPose = { ...p, position: v3.add(p.position, typeof jab === 'number' ? v3.scale(fd, jab) : jab) };
  const keys: HandKeyframe[] = [
    { t: 0, pose: 'rest' },
    { t: 0.25, pose: 'rest' },
    { t: 0.45, pose: arcMid(REST_POSE, a, arc), via: true },
    { t: 0.65, pose: a },
    { t: 0.8, pose: p },
    { t: 1.45, pose: p },
    { t: 1.7, pose: arcMid(p, REST_POSE, arc), via: true },
    { t: 1.95, pose: 'rest' },
    { t: 2.3, pose: 'rest' },
  ];
  return {
    timing: { duration: 2.3, coreStart: 0.65, coreEnd: 1.45 },
    dominant: extra.elbowPole ? { keys, elbowPole: extra.elbowPole } : { keys },
    nonDominant: { mode: 'rest' },
    head: extra.head,
    face: extra.face,
    markers: extra.markers,
    segments: [
      { kind: 'prepare', start: 0, end: 0.65 },
      { kind: 'stroke', start: 0.65, end: 0.8 },
      { kind: 'hold', start: 0.8, end: 1.45 },
      { kind: 'retract', start: 1.45, end: 2.3 },
    ],
  };
}

/**
 * 檢查一個動作的時間是否合理，回傳問題清單（空陣列 = 沒問題）。
 * validate-content 和姿勢編輯器都用這個。
 */
export function checkMotionTiming(m: SignMotion): string[] {
  const out: string[] = [];
  const { duration, coreStart, coreEnd } = m.timing;
  if (!(coreStart < coreEnd)) out.push('timing.coreStart 要小於 coreEnd');
  if (coreEnd > duration) out.push('timing.coreEnd 不能大於 duration');
  const checkKeys = (name: string, keys: { t: number }[]) => {
    if (keys.length === 0) return;
    if (keys[0]?.t !== 0) out.push(`${name} 第一格 t 必須是 0`);
    const last = keys[keys.length - 1]?.t ?? 0;
    if (Math.abs(last - duration) > 1e-6) out.push(`${name} 最後一格 t（${last}）必須等於 duration（${duration}）`);
    for (let i = 1; i < keys.length; i++) {
      if ((keys[i]?.t ?? 0) < (keys[i - 1]?.t ?? 0)) out.push(`${name} 第 ${i} 格時間倒退`);
    }
  };
  checkKeys('dominant.keys', m.dominant.keys);
  if (m.nonDominant.mode === 'track') checkKeys('nonDominant.track.keys', m.nonDominant.track.keys);
  for (const k of m.head ?? []) if (k.t > duration) out.push('head 影格超過 duration');
  for (const k of m.face ?? []) if (k.t > duration) out.push('face 影格超過 duration');
  const firstVia = m.dominant.keys[0]?.via;
  const lastVia = m.dominant.keys[m.dominant.keys.length - 1]?.via;
  if (firstVia || lastVia) out.push('dominant.keys 的第一格和最後一格不能是經過點');
  return out;
}
