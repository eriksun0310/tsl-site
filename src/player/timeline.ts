/**
 * 時間軸（純資料，不依賴 three.js）：關鍵影格、經過點、句子連播（A5）、頭部、表情、提示記號。
 * 取樣算法照 reference/prototype/index.html 的 sample()／lerpPose()。
 *
 * 座標一律是「右手慣用者」的身體座標（contracts 的座標系）。左手慣用的鏡像在 engine 做。
 */
import type {
  FaceExpression,
  HandKeyframe,
  HandPose,
  HeadKeyframe,
  NonDominant,
  Referent,
  Sentence,
  Sign,
  SignMotion,
  Vec3,
} from '@/contracts/content';
import type { PlaybackItem, Speed } from '@/contracts/player';
import { DEFAULT_ELBOW_POLE, REST_POSE, fingerCurlToJoints, v3 } from '@/contracts/pose-helpers';
import type { FaceState } from './expressions';
import { NEUTRAL_FACE, faceStateOf, lerpFace, sampleFace, stackFace } from './expressions';
import { createErrorVariant } from './errors';

/* ---------- 姿勢 ---------- */

/** 手形換算成每節弧度後的樣子（原型 fc() 的結果） */
export interface RShape {
  /** 拇指 0–1 */
  t: number;
  i: Vec3;
  m: Vec3;
  r: Vec3;
  p: Vec3;
  /** 手指張開倍數 */
  spread: number;
}
/** 內部用的姿勢：方向都正規化過 */
export interface RPose {
  p: Vec3;
  f: Vec3;
  n: Vec3;
  c: RShape;
}

export function resolveHandPose(h: HandPose): RPose {
  return {
    p: [...h.position],
    f: v3.normalize(h.fingerDir),
    n: v3.normalize(h.palmNormal),
    c: {
      t: h.shape.thumb,
      i: fingerCurlToJoints(h.shape.index),
      m: fingerCurlToJoints(h.shape.middle),
      r: fingerCurlToJoints(h.shape.ring),
      p: fingerCurlToJoints(h.shape.pinky),
      spread: h.shape.spread ?? 1,
    },
  };
}

/** 放鬆（右手） */
export const REST: RPose = resolveHandPose(REST_POSE);

export function lerpPose(a: RPose, b: RPose, u: number): RPose {
  const L = (x: number, y: number) => x + (y - x) * u;
  return {
    p: v3.lerp(a.p, b.p, u),
    f: v3.normalize(v3.lerp(a.f, b.f, u)),
    n: v3.normalize(v3.lerp(a.n, b.n, u)),
    c: {
      t: L(a.c.t, b.c.t),
      i: v3.lerp(a.c.i, b.c.i, u),
      m: v3.lerp(a.c.m, b.c.m, u),
      r: v3.lerp(a.c.r, b.c.r, u),
      p: v3.lerp(a.c.p, b.c.p, u),
      spread: L(a.c.spread, b.c.spread),
    },
  };
}

/** 左右鏡像（右手座標 ↔ 左手座標） */
export function mirrorPose(a: RPose): RPose {
  return { p: v3.mirrorX(a.p), f: v3.mirrorX(a.f), n: v3.mirrorX(a.n), c: a.c };
}

/* ---------- 關鍵影格取樣（原型 sample()） ---------- */

export interface RKey {
  t: number;
  pose: RPose;
  via: boolean;
  /** 這格是放鬆姿勢（抬手／放手的判斷用） */
  rest: boolean;
}

export function resolveKeys(keys: readonly HandKeyframe[], rest: RPose = REST): RKey[] {
  return keys.map((k) => ({
    t: k.t,
    pose: k.pose === 'rest' ? rest : resolveHandPose(k.pose),
    via: k.via === true,
    rest: k.pose === 'rest',
  }));
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

export function sampleKeys(keys: readonly RKey[], t: number): RPose {
  const first = keys[0];
  if (!first) return REST;
  if (t <= first.t) return first.pose;
  for (let i = 0; i < keys.length - 1; i++) {
    const A0 = keys[i]!;
    const A1 = keys[i + 1]!;
    if (t > A1.t) continue;
    // 經過點：把前後兩段當成一段平順的曲線（二次貝茲），中途不停頓
    if (A1.via || A0.via) {
      const s0 = A0.via ? keys[i - 1] : A0;
      const mid = A0.via ? A0 : A1;
      const s1 = A0.via ? A1 : keys[i + 2];
      if (s0 && s1 && s1.t > s0.t) {
        const U0 = (t - s0.t) / (s1.t - s0.t);
        // 抬手：手先快速往上，手掌跟著轉，其他手指先握，食指快到位才伸出來。放下：食指先收，再轉手掌、放下
        let U: number, Uo: number, Uc: number, Ui: number;
        if (s0.rest) {
          U = 1 - Math.pow(1 - U0, 2.2);
          Uo = smooth(U0 / 0.75);
          Uc = smooth(U0 / 0.6);
          Ui = smooth((U0 - 0.45) / 0.5);
        } else {
          U = smooth(U0);
          Ui = smooth(U0 / 0.4);
          Uc = smooth((U0 - 0.2) / 0.6);
          Uo = smooth((U0 - 0.2) / 0.7);
        }
        const r = lerpPose(s0.pose, s1.pose, Uo);
        r.c = { ...lerpPose(s0.pose, s1.pose, Uc).c, i: lerpPose(s0.pose, s1.pose, Ui).c.i };
        const C = v3.add(v3.scale(mid.pose.p, 2), v3.scale(v3.add(s0.pose.p, s1.pose.p), -0.5));
        r.p = v3.add(v3.add(v3.scale(s0.pose.p, (1 - U) * (1 - U)), v3.scale(C, 2 * U * (1 - U))), v3.scale(s1.pose.p, U * U));
        return r;
      }
    }
    // 連續的短路徑（畫圈、來回、重複敲）：每段都 smoothstep 會在每個轉折點停一下，圈看起來是一格一格的多邊形。
    // 前後有相鄰的短段時，改成等速＋Catmull-Rom 曲線，手不停頓地走過每個點。
    const okKey = (k: RKey | undefined): k is RKey => k !== undefined && !k.rest && !k.via;
    const prev = keys[i - 1];
    const next = keys[i + 2];
    const SHORT = 0.35;
    const chained = okKey(A0) && okKey(A1) && A1.t - A0.t <= SHORT && ((okKey(prev) && A0.t - prev.t <= SHORT) || (okKey(next) && next.t - A1.t <= SHORT));
    if (chained && A1.t > A0.t) {
      const lu = (t - A0.t) / (A1.t - A0.t);
      const r = lerpPose(A0.pose, A1.pose, lu);
      const P0 = okKey(prev) && A0.t - prev.t <= SHORT ? prev.pose.p : A0.pose.p;
      const P3 = okKey(next) && next.t - A1.t <= SHORT ? next.pose.p : A1.pose.p;
      const u2 = lu * lu;
      const u3 = u2 * lu;
      r.p = [0, 1, 2].map((d) => {
        const a = P0[d]!, b = A0.pose.p[d]!, c = A1.pose.p[d]!, e = P3[d]!;
        return 0.5 * (2 * b + (-a + c) * lu + (2 * a - 5 * b + 4 * c - e) * u2 + (-a + 3 * b - 3 * c + e) * u3);
      }) as unknown as Vec3;
      return r;
    }
    const u = A1.t > A0.t ? smooth((t - A0.t) / (A1.t - A0.t)) : 1;
    return lerpPose(A0.pose, A1.pose, u);
  }
  return keys[keys.length - 1]!.pose;
}

/* ---------- 頭部 ---------- */

export interface HeadAngles {
  yaw: number;
  pitch: number;
  roll: number;
}
export const HEAD_ZERO: HeadAngles = { yaw: 0, pitch: 0, roll: 0 };

export function sampleHead(keys: readonly HeadKeyframe[] | undefined, t: number): HeadAngles {
  if (!keys || keys.length === 0) return HEAD_ZERO;
  const h = (k: HeadKeyframe): HeadAngles => ({ yaw: k.yaw ?? 0, pitch: k.pitch ?? 0, roll: k.roll ?? 0 });
  if (t <= keys[0]!.t) return h(keys[0]!);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (t <= b.t) return lerpHead(h(a), h(b), b.t > a.t ? smooth((t - a.t) / (b.t - a.t)) : 1);
  }
  return h(keys[keys.length - 1]!);
}
export function lerpHead(a: HeadAngles, b: HeadAngles, u: number): HeadAngles {
  return { yaw: a.yaw + (b.yaw - a.yaw) * u, pitch: a.pitch + (b.pitch - a.pitch) * u, roll: a.roll + (b.roll - a.roll) * u };
}

/* ---------- 一格畫面要的東西 ---------- */

export type ActiveMarker = { kind: 'ring'; position: Vec3 } | { kind: 'arrow'; length: number };

export interface Frame {
  /** 慣用手（右手座標） */
  dom: RPose;
  /** 輔助手（左手座標，直接是左手的位置） */
  nonDom: RPose;
  /** 手肘方向（手抬起時用；dom 是右手座標、nonDom 是左手座標） */
  domPole: Vec3;
  nonDomPole: Vec3;
  /** 手抬起的程度 0–1：手肘方向混合、「眼睛」鏡頭跟著手 */
  domRaised: number;
  nonDomRaised: number;
  head: HeadAngles;
  face: FaceState;
  markers: ActiveMarker[];
  wordIndex: number;
  referent?: Referent;
}

export interface Clip {
  /** 總長（秒，正常速度） */
  duration: number;
  /** 句子的詞數；不是句子 = 1 */
  words: number;
  /** 對方視角取景（wide = 拉遠、往伸手那側移） */
  framing: 'normal' | 'wide';
  /** 「肩後」鏡頭要不要用看胸口的角度（原型「我」用斜後方稍高） */
  nearChest: boolean;
  /** 動作還沒做（motion: null） */
  pending: boolean;
  sample(t: number, expressionOverride: FaceExpression | null): Frame;
}

const REST_LEFT = mirrorPose(REST);
const DEFAULT_POLE_LEFT = v3.mirrorX(DEFAULT_ELBOW_POLE);

/** 手離放鬆位置多遠 → 抬起程度（原型的 presence()，0.4 秒內從 0 到 1） */
function raisedOf(p: Vec3, rest: Vec3): number {
  const d = Math.hypot(p[0] - rest[0], p[1] - rest[1], p[2] - rest[2]);
  return smooth(d / 0.3);
}

/** 一個詞（一段動作）的取樣器：本地時間 → 畫面 */
interface MotionSampler {
  motion: SignMotion;
  at(t: number): Omit<Frame, 'wordIndex' | 'referent'>;
}

function samplerOf(motion: SignMotion): MotionSampler {
  const dom = resolveKeys(motion.dominant.keys);
  const nd: NonDominant = motion.nonDominant ?? { mode: 'rest' };
  const ndKeys = nd.mode === 'track' ? resolveKeys(nd.track.keys, REST_LEFT) : null;
  const domPole = motion.dominant.elbowPole ?? DEFAULT_ELBOW_POLE;
  const nonDomPole =
    nd.mode === 'track' ? (nd.track.elbowPole ?? DEFAULT_POLE_LEFT) : nd.mode === 'mirror' ? v3.mirrorX(domPole) : DEFAULT_POLE_LEFT;
  return {
    motion,
    at(t) {
      const d = sampleKeys(dom, t);
      const n = nd.mode === 'mirror' ? mirrorPose(d) : ndKeys ? sampleKeys(ndKeys, t) : REST_LEFT;
      const markers: ActiveMarker[] = [];
      for (const m of motion.markers ?? []) {
        if (t <= m.from || t >= m.to) continue;
        markers.push(m.kind === 'ring' ? { kind: 'ring', position: m.position } : { kind: 'arrow', length: m.length });
      }
      return {
        dom: d,
        nonDom: n,
        domPole,
        nonDomPole,
        domRaised: raisedOf(d.p, REST.p),
        nonDomRaised: raisedOf(n.p, REST_LEFT.p),
        head: sampleHead(motion.head, t),
        face: sampleFace(motion.face, t),
        markers,
      };
    },
  };
}

/** 放鬆不動的動作（motion: null 的詞用） */
export const REST_MOTION: SignMotion = {
  timing: { duration: 2.3, coreStart: 0.65, coreEnd: 1.45 },
  dominant: {
    keys: [
      { t: 0, pose: 'rest' },
      { t: 2.3, pose: 'rest' },
    ],
  },
  nonDominant: { mode: 'rest' },
};

function isNearChest(motion: SignMotion): boolean {
  const p = sampleKeys(resolveKeys(motion.dominant.keys), motion.timing.coreStart).p;
  return p[2] < 0.25 && Math.abs(p[0]) < 0.2 && p[1] > -0.3;
}

function lerpFrame(a: Frame, b: Frame, u: number): Frame {
  return {
    dom: lerpPose(a.dom, b.dom, u),
    nonDom: lerpPose(a.nonDom, b.nonDom, u),
    domPole: v3.lerp(a.domPole, b.domPole, u),
    nonDomPole: v3.lerp(a.nonDomPole, b.nonDomPole, u),
    domRaised: a.domRaised + (b.domRaised - a.domRaised) * u,
    nonDomRaised: a.nonDomRaised + (b.nonDomRaised - a.nonDomRaised) * u,
    head: lerpHead(a.head, b.head, u),
    face: lerpFace(a.face, b.face, u),
    markers: [],
    wordIndex: u < 0.5 ? a.wordIndex : b.wordIndex,
    referent: u < 0.5 ? a.referent : b.referent,
  };
}

/* ---------- 句子連播（A5） ---------- */

/** 詞與詞之間的過渡時間（秒，正常速度）：從上個詞的 coreEnd 直接移到下個詞的 coreStart，不回垂手 */
export const SENTENCE_TRANSITION = 0.4;
/** 「自然」速度：過渡更短，詞尾停住的時間也縮短（不停頓） */
export const NATURAL_TRANSITION = 0.28;
export const NATURAL_HOLD = 0.12;
/** 句子表情淡入淡出的時間 */
const NON_MANUAL_RAMP = 0.25;

interface Seg {
  kind: 'word' | 'trans';
  /** 詞的索引（trans = 前一個詞） */
  i: number;
  g0: number;
  g1: number;
  /** word：本地時間起點 */
  l0: number;
}

export interface WordPart {
  motion: SignMotion | null;
  referent?: Referent;
}

/**
 * 把多個詞接成一段。
 * 第一個詞從放鬆抬手開始播到 coreEnd；中間的詞只播 coreStart→coreEnd；最後一個詞從 coreStart 播到放下。
 */
export function compileSequence(
  words: readonly WordPart[],
  opts: { speed?: Speed; nonManual?: Sentence['nonManual']; framing?: 'normal' | 'wide'; nearChest?: boolean } = {},
): Clip {
  const natural = opts.speed === 'natural';
  const trans = natural ? NATURAL_TRANSITION : SENTENCE_TRANSITION;
  const parts = words.length > 0 ? words : [{ motion: null }];
  const samplers = parts.map((w) => samplerOf(w.motion ?? REST_MOTION));
  const segs: Seg[] = [];
  let g = 0;
  samplers.forEach((s, i) => {
    const tm = s.motion.timing;
    const first = i === 0;
    const last = i === samplers.length - 1;
    let end = last ? tm.duration : tm.coreEnd;
    if (natural && !last) {
      const hold = s.motion.segments?.find((x) => x.kind === 'hold');
      end = Math.min(tm.coreEnd, Math.max(tm.coreStart, (hold?.start ?? tm.coreEnd) + NATURAL_HOLD));
    }
    const start = first ? 0 : tm.coreStart;
    segs.push({ kind: 'word', i, g0: g, g1: g + (end - start), l0: start });
    g += end - start;
    if (!last) {
      segs.push({ kind: 'trans', i, g0: g, g1: g + trans, l0: 0 });
      g += trans;
    }
  });
  const duration = g;

  const wordFrame = (i: number, local: number): Frame => ({
    ...samplers[i]!.at(local),
    wordIndex: i,
    referent: parts[i]!.referent,
  });
  const wordSeg = (i: number) => segs.find((s) => s.kind === 'word' && s.i === i)!;

  // 句子層級的表情（nonManual）換成時間範圍
  const spans = (opts.nonManual ?? [])
    .filter((s) => s.from <= s.to && s.from < parts.length)
    .map((s) => ({ expression: s.expression, g0: wordSeg(s.from).g0, g1: wordSeg(Math.min(s.to, parts.length - 1)).g1 }));

  return {
    duration,
    words: parts.length,
    framing: opts.framing ?? 'normal',
    nearChest: opts.nearChest ?? false,
    pending: parts.every((p) => !p.motion),
    sample(t, override) {
      const tt = Math.min(duration, Math.max(0, t));
      const seg = segs.find((s) => tt <= s.g1) ?? segs[segs.length - 1]!;
      let f: Frame;
      if (seg.kind === 'word') f = wordFrame(seg.i, seg.l0 + (tt - seg.g0));
      else {
        const a = wordSeg(seg.i);
        const b = wordSeg(seg.i + 1);
        const fa = wordFrame(seg.i, a.l0 + (a.g1 - a.g0));
        const fb = wordFrame(seg.i + 1, b.l0);
        f = lerpFrame(fa, fb, smooth((tt - seg.g0) / (seg.g1 - seg.g0)));
      }
      if (override) f.face = faceStateOf(override);
      else {
        for (const s of spans) {
          if (tt < s.g0 || tt > s.g1) continue;
          const w = Math.min(smooth((tt - s.g0) / NON_MANUAL_RAMP + (s.g0 === 0 ? 1 : 0)), smooth((s.g1 - tt) / NON_MANUAL_RAMP + (s.g1 === duration ? 1 : 0)));
          f.face = stackFace(f.face, faceStateOf(s.expression, w));
        }
      }
      return f;
    },
  };
}

/** 要播的東西 → 時間軸 */
export function compileItem(item: PlaybackItem, speed: Speed = 'normal'): Clip {
  if (item.kind === 'motion') {
    return compileSequence([{ motion: item.motion }], { nearChest: isNearChest(item.motion) });
  }
  if (item.kind === 'sign') {
    const variant = item.variant ? createErrorVariant(item.sign, item.variant, item.seed ?? 0) : null;
    const motion = variant?.motion ?? item.sign.motion;
    return compileSequence([{ motion, referent: item.sign.referent }], {
      framing: item.sign.framing ?? 'normal',
      nearChest: motion ? isNearChest(motion) : false,
    });
  }
  const signs: Sign[] = item.signs;
  return compileSequence(
    signs.map((s) => ({ motion: s.motion, referent: s.referent })),
    {
      speed,
      nonManual: item.sentence.nonManual,
      framing: signs.some((s) => s.framing === 'wide') ? 'wide' : 'normal',
      nearChest: false,
    },
  );
}

export { NEUTRAL_FACE };
