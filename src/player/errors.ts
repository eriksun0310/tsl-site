/**
 * 錯誤版本產生器（A9「找錯」題）。純資料，不依賴 three.js。
 * 同一個 (sign, kind, seed) 一定產生一樣的結果。
 */
import type { ErrorVariantKind, HandKeyframe, HandPose, HandShape, HandTrack, Sign, SignMotion, Vec3 } from '@/contracts/content';
import type { CreateErrorVariant, ErrorVariant } from '@/contracts/player';
import { createSeededRng, rngInt } from '@/contracts/runtime';
import { fingerCurlToJoints, mirrorHandPose, v3 } from '@/contracts/pose-helpers';

const ALL: ErrorVariantKind[] = ['swap-hands', 'handshape', 'location'];

export function availableErrorVariants(sign: Sign): ErrorVariantKind[] {
  if (!sign.motion) return [];
  const deny = new Set(sign.errorHints?.disallow ?? []);
  // 左右對稱的雙手詞，左右對調看起來一樣
  if (sign.motion.nonDominant.mode === 'mirror') deny.add('swap-hands');
  return ALL.filter((k) => !deny.has(k));
}

function mapTrack(track: HandTrack, f: (p: HandPose) => HandPose): HandTrack {
  return { ...track, keys: track.keys.map((k): HandKeyframe => (k.pose === 'rest' ? k : { ...k, pose: f(k.pose) })) };
}

function mapAllHands(m: SignMotion, f: (p: HandPose) => HandPose): SignMotion {
  const nd = m.nonDominant.mode === 'track' ? { mode: 'track' as const, track: mapTrack(m.nonDominant.track, f) } : m.nonDominant;
  return { ...m, dominant: mapTrack(m.dominant, f), nonDominant: nd };
}

/** 左右對調：慣用手的動作改由另一隻手做（整個動作左右鏡像、左右手互換），頭的方向也跟著反過來 */
function swapHands(m: SignMotion): SignMotion {
  const mirrorTrack = (t: HandTrack): HandTrack => ({
    keys: t.keys.map((k) => (k.pose === 'rest' ? k : { ...k, pose: mirrorHandPose(k.pose) })),
    ...(t.elbowPole ? { elbowPole: v3.mirrorX(t.elbowPole) } : {}),
  });
  const restTrack: HandTrack = {
    keys: [
      { t: 0, pose: 'rest' },
      { t: m.timing.duration, pose: 'rest' },
    ],
  };
  const newDominant = m.nonDominant.mode === 'track' ? mirrorTrack(m.nonDominant.track) : restTrack;
  return {
    ...m,
    dominant: newDominant,
    nonDominant: { mode: 'track', track: mirrorTrack(m.dominant) },
    head: m.head?.map((h) => ({ ...h, yaw: -(h.yaw ?? 0), roll: -(h.roll ?? 0) })),
    markers: m.markers?.map((k) => (k.kind === 'ring' ? { ...k, position: v3.mirrorX(k.position) } : k)),
  };
}

const extended = (c: HandShape['index']) => {
  const j = fingerCurlToJoints(c);
  return j[0] + j[1] + j[2] < 1.2;
};

/** 預設的手指改錯：依原本的手形挑一種常見錯誤 */
function defaultHandshape(shape: HandShape, seed: number): { shape: HandShape; description: string } {
  const idx = extended(shape.index);
  const mid = extended(shape.middle);
  const ring = extended(shape.ring);
  const pinky = extended(shape.pinky);
  const options: { shape: HandShape; description: string }[] = [];
  if (idx && !mid) {
    options.push({ shape: { ...shape, index: 1, middle: 0 }, description: '手指改錯：伸出的是中指，不是食指' });
    options.push({ shape: { ...shape, middle: 0 }, description: '手指改錯：多伸了中指' });
    options.push({ shape: { ...shape, index: 1, pinky: 0 }, description: '手指改錯：伸出的是小指，不是食指' });
  } else if (!idx && !mid && !ring && !pinky) {
    // 握拳或彎指：改成食指伸出
    options.push({ shape: { ...shape, index: 0 }, description: '手指改錯：食指伸出來了' });
    options.push({ shape: { ...shape, thumb: 0 }, description: '手指改錯：拇指張開了' });
  } else if (idx && mid && ring && pinky) {
    // 五指張開或平掌：改成握拳
    options.push({ shape: { ...shape, index: 1, middle: 1, ring: 1, pinky: 1 }, description: '手指改錯：手握成拳頭' });
    options.push({ shape: { ...shape, ring: 1, pinky: 1 }, description: '手指改錯：無名指和小指收起來了' });
  } else {
    options.push({ shape: { thumb: 1, index: 0, middle: 1, ring: 1, pinky: 1 }, description: '手指改錯：只伸出食指' });
    options.push({ shape: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 }, description: '手指改錯：手握成拳頭' });
  }
  return options[rngInt(createSeededRng(seed), options.length)]!;
}

const LOCATION_OPTIONS: { offset: Vec3; description: string }[] = [
  { offset: [0, -0.16, 0], description: '位置改錯：位置太低' },
  { offset: [0, 0.14, 0], description: '位置改錯：位置太高' },
  { offset: [0.16, 0, 0], description: '位置改錯：手跑到身體另一側' },
];

/** 慣用手在詞的本體時用的手形（找不到就用第一個非放鬆姿勢） */
function coreShape(m: SignMotion): HandShape | null {
  const keys = m.dominant.keys.filter((k) => k.pose !== 'rest' && !k.via);
  const core = keys.find((k) => k.t >= m.timing.coreStart) ?? keys[0];
  return core && core.pose !== 'rest' ? core.pose.shape : null;
}

export const createErrorVariant: CreateErrorVariant = (sign, kind, seed): ErrorVariant | null => {
  const m = sign.motion;
  if (!m || !availableErrorVariants(sign).includes(kind)) return null;
  const h = sign.errorHints;
  if (kind === 'swap-hands') {
    return { kind, motion: swapHands(m), description: h?.swapHands?.description ?? '左右對調：用了另一隻手比' };
  }
  if (kind === 'handshape') {
    const base = coreShape(m);
    if (!base) return null;
    const pick = h?.handshape ?? defaultHandshape(base, seed);
    // 只換慣用手；經過點也換，抬手時手形就是錯的
    return {
      kind,
      motion: { ...m, dominant: mapTrack(m.dominant, (p) => ({ ...p, shape: pick.shape })) },
      description: pick.description,
    };
  }
  const pick = h?.location ?? LOCATION_OPTIONS[rngInt(createSeededRng(seed + 7), LOCATION_OPTIONS.length)]!;
  const off = pick.offset;
  return {
    kind,
    motion: {
      ...mapAllHands(m, (p) => ({ ...p, position: v3.add(p.position, off) })),
      markers: m.markers?.map((k) => (k.kind === 'ring' ? { ...k, position: v3.add(k.position, off) } : k)),
    },
    description: pick.description,
  };
};
