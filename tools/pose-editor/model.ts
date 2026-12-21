/**
 * 姿勢編輯器的資料層（純函式，不碰 React、不碰 three.js，可以直接用 Vitest 測）。
 *
 * 原則：
 * - 編輯中的草稿就是一份 SignMotion（跟 src/contracts 同型別），不另外發明格式。
 * - 讀入 = 驗證後深拷貝；匯出 = zod 驗證 + 時間檢查。沒動過就讀入再匯出，結果一模一樣。
 * - 拉桿用「角度」顯示方向，但只有使用者真的拖了才改資料（不會偷偷把向量正規化）。
 */
import {
  FINGER_CURL_FULL,
  SignMotionSchema,
  SignSchema,
  checkMotionTiming,
  fingerCurlToJoints,
  v3,
  REST_POSE,
  HANDSHAPES,
  DEFAULT_ELBOW_POLE,
} from '@/contracts';
import type {
  FaceKeyframe,
  FingerCurl,
  HandKeyframe,
  HandPose,
  HandShape,
  HandTrack,
  HeadKeyframe,
  Sign,
  SignMotion,
  Vec3,
} from '@/contracts';

export { DEFAULT_ELBOW_POLE, FINGER_CURL_FULL, HANDSHAPES, REST_POSE };

/* ================================================================
 * 讀入、匯出、驗證
 * ================================================================ */

export const clone = <T>(x: T): T => structuredClone(x);

/** 去掉浮點誤差（拉桿算出來的 0.30000000000000004 → 0.3），只在匯出時用 */
const round = (n: number, digits = 4) => {
  const k = 10 ** digits;
  return Math.round(n * k) / k;
};

function roundDeep<T>(x: T): T {
  if (typeof x === 'number') return round(x) as T;
  if (Array.isArray(x)) return x.map(roundDeep) as T;
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, roundDeep(v)])) as T;
  return x;
}

export type ParseResult = { ok: true; motion: SignMotion } | { ok: false; errors: string[] };

const zodMessages = (issues: { path: PropertyKey[]; message: string }[]): string[] =>
  issues.map((i) => `${i.path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join('').replace(/^\./, '') || '(根)'}：${i.message}`);

/** 讀入一份 motion（物件）：zod 驗證，通過就回傳深拷貝 */
export function loadMotion(raw: unknown): ParseResult {
  const r = SignMotionSchema.safeParse(raw);
  if (!r.success) return { ok: false, errors: zodMessages(r.error.issues) };
  return { ok: true, motion: clone(r.data) };
}

export interface ExportResult {
  /** 通過驗證才有 */
  motion?: SignMotion;
  /** 可以直接貼進 signs/*.json 的 "motion" 欄位的文字（通過驗證才有） */
  json?: string;
  errors: string[];
}

/** 匯出：zod 驗證 + 時間檢查（第一格 t=0、最後一格 = duration、經過點不能在頭尾…） */
export function exportMotion(draft: SignMotion, opts: { round?: boolean } = {}): ExportResult {
  const r = SignMotionSchema.safeParse(compact(opts.round === false ? draft : roundDeep(draft)));
  if (!r.success) return { errors: zodMessages(r.error.issues) };
  const errors = checkMotionTiming(r.data);
  if (errors.length) return { errors };
  return { motion: r.data, json: JSON.stringify(r.data, null, 2), errors: [] };
}

/** 整個詞條（讀入的詞換上新的 motion）：用 SignSchema 驗證，貼進 signs/*.json 的陣列就能用 */
export function exportSign(sign: Sign, draft: SignMotion): { json?: string; errors: string[] } {
  const m = exportMotion(draft);
  if (!m.motion) return { errors: m.errors };
  const r = SignSchema.safeParse({ ...sign, motion: m.motion });
  if (!r.success) return { errors: zodMessages(r.error.issues) };
  return { json: JSON.stringify(r.data, null, 2), errors: [] };
}

/** 即時檢查（不改資料）：給畫面上顯示的問題清單（空 = 可以匯出） */
export function checkAll(draft: SignMotion): string[] {
  return exportMotion(draft).errors;
}

/* ================================================================
 * 空白範本（只有幾何，不含任何詞的比法）
 * ================================================================ */

/** 新詞的起點：放鬆 → 抬手（經過點）→ 到位 → 停住 → 放下 → 放鬆。手心朝內、手指朝前。 */
export function blankMotion(): SignMotion {
  const hold: HandPose = {
    position: [-0.12, -0.05, 0.3],
    fingerDir: [0, 0.2, 1],
    palmNormal: [1, 0, 0],
    shape: { ...HANDSHAPES.open },
  };
  const via: HandPose = { ...clone(hold), position: [-0.15, -0.25, 0.2] };
  const keys: HandKeyframe[] = [
    { t: 0, pose: 'rest' },
    { t: 0.3, pose: via, via: true },
    { t: 0.65, pose: clone(hold) },
    { t: 1.45, pose: clone(hold) },
    { t: 1.8, pose: { ...clone(hold), position: [-0.15, -0.25, 0.2] }, via: true },
    { t: 2.3, pose: 'rest' },
  ];
  return { timing: { duration: 2.3, coreStart: 0.65, coreEnd: 1.45 }, dominant: { keys }, nonDominant: { mode: 'rest' } };
}

/* ================================================================
 * 方向：向量 ⇄ 角度
 *
 * 手指方向用兩個角：
 *   左右角（azimuth）：0° = 正前方，正 = 往角色的左邊（x 正），負 = 往角色的右邊。
 *   上下角（elevation）：0° = 水平，正 = 往上，負 = 往下。
 * 手心朝向用「翻轉角」（roll）：繞著手指方向轉，0° = 手心朝上，90° = 朝角色左邊側，
 *   180° = 朝下，-90° = 朝角色右邊側（手指水平朝前時；手指朝其他方向時以此類推）。
 * ================================================================ */

const DEG = 180 / Math.PI;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function dirToAngles(v: Vec3): { azimuth: number; elevation: number } {
  const n = v3.normalize(v);
  const elevation = Math.asin(Math.max(-1, Math.min(1, n[1]))) * DEG;
  const azimuth = Math.hypot(n[0], n[2]) < 1e-6 ? 0 : Math.atan2(n[0], n[2]) * DEG;
  return { azimuth, elevation };
}

export function anglesToDir(azimuthDeg: number, elevationDeg: number): Vec3 {
  const a = azimuthDeg / DEG;
  const e = elevationDeg / DEG;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}

/** 翻轉角的基準：跟手指垂直、盡量朝上的方向；手指幾乎垂直時改用前方 */
function palmBasis(fingerDir: Vec3): { n0: Vec3; n1: Vec3 } {
  const f = v3.normalize(fingerDir);
  const ref: Vec3 = Math.abs(f[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
  const proj = v3.add(ref, v3.scale(f, -dot(ref, f)));
  const n0 = v3.normalize(proj);
  const n1 = cross(f, n0);
  return { n0, n1 };
}

export function palmToRoll(fingerDir: Vec3, palmNormal: Vec3): number {
  const { n0, n1 } = palmBasis(fingerDir);
  const n = v3.normalize(palmNormal);
  return Math.atan2(dot(n, n1), dot(n, n0)) * DEG;
}

export function rollToPalm(fingerDir: Vec3, rollDeg: number): Vec3 {
  const { n0, n1 } = palmBasis(fingerDir);
  const r = rollDeg / DEG;
  return v3.normalize(v3.add(v3.scale(n0, Math.cos(r)), v3.scale(n1, Math.sin(r))));
}

/** 改手指方向，手心翻轉角維持不變（手心會跟著手指轉） */
export function withFingerAngles(p: HandPose, azimuth: number, elevation: number): HandPose {
  const roll = palmToRoll(p.fingerDir, p.palmNormal);
  const fingerDir = anglesToDir(azimuth, elevation);
  return { ...p, fingerDir, palmNormal: rollToPalm(fingerDir, roll) };
}

export function withPalmRoll(p: HandPose, roll: number): HandPose {
  return { ...p, palmNormal: rollToPalm(p.fingerDir, roll) };
}

/** 文字描述一個方向，例「朝前、稍朝下」，讓不看 3D 也知道在指哪裡。向量是角色身體座標（x 負 = 角色右邊）。 */
export function describeDir(v: Vec3): string {
  const n = v3.normalize(v);
  const axes: { name: string; val: number }[] = [
    { name: '前', val: n[2] },
    { name: '後', val: -n[2] },
    { name: '上', val: n[1] },
    { name: '下', val: -n[1] },
    { name: '角色的左', val: n[0] },
    { name: '角色的右', val: -n[0] },
  ].sort((a, b) => b.val - a.val);
  const [a, b] = axes;
  if (!a || !b) return '';
  if (a.val < 0.35) return '斜向';
  return b.val > 0.4 ? `朝${a.name}、${b.val > 0.65 ? '' : '稍'}朝${b.name}` : `朝${a.name}`;
}

/* ================================================================
 * 手指彎曲：數字 ⇄ 分節
 * ================================================================ */

export const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
export type FingerName = (typeof FINGERS)[number];
export const FINGER_LABELS: Record<FingerName | 'thumb', string> = {
  thumb: '拇指',
  index: '食指',
  middle: '中指',
  ring: '無名指',
  pinky: '小指',
};

/** 整根數字 → 三節 */
export const curlToJoints = (c: FingerCurl): Vec3 => fingerCurlToJoints(c);

/** 三節 → 整根數字（取三節相對全彎的平均，夾在 0–1），分節轉回整根時用 */
export function jointsToCurl(j: Vec3): number {
  const r = (j[0] / FINGER_CURL_FULL[0] + j[1] / FINGER_CURL_FULL[1] + j[2] / FINGER_CURL_FULL[2]) / 3;
  return Math.max(0, Math.min(1, r));
}

/* ================================================================
 * 手形預設（純幾何手形）
 * ================================================================ */

export const SHAPE_PRESETS: { id: keyof typeof HANDSHAPES; label: string }[] = [
  { id: 'fist', label: '握拳' },
  { id: 'point', label: '食指伸出' },
  { id: 'flat', label: '平掌' },
  { id: 'open', label: '五指張開' },
];

export const shapePreset = (id: keyof typeof HANDSHAPES): HandShape => clone(HANDSHAPES[id]) as HandShape;

/* ================================================================
 * 關鍵影格操作
 * ================================================================ */

export type HandId = 'dominant' | 'nonDominant';

/** 取某隻手的軌；輔助手不是 track 就回 undefined */
export function getTrack(m: SignMotion, hand: HandId): HandTrack | undefined {
  if (hand === 'dominant') return m.dominant;
  return m.nonDominant.mode === 'track' ? m.nonDominant.track : undefined;
}

export function setTrack(m: SignMotion, hand: HandId, track: HandTrack): SignMotion {
  if (hand === 'dominant') return { ...m, dominant: track };
  return { ...m, nonDominant: { mode: 'track', track } };
}

export function setKeyAt(track: HandTrack, i: number, key: HandKeyframe): HandTrack {
  return { ...track, keys: track.keys.map((k, j) => (j === i ? key : k)) };
}

export const roundT = (t: number) => Math.round(t * 100) / 100;

/**
 * 在第 i 格後面插入一格：時間取與下一格的中點、姿勢複製第 i 格（想要不同就再拉拉桿）。
 * 回傳新軌和新格的索引。i 是最後一格時插在它前面一點。
 */
export function insertKeyAfter(track: HandTrack, i: number): { track: HandTrack; index: number } {
  const keys = track.keys;
  const last = keys.length - 1;
  const at = Math.min(i, last - 1);
  const a = keys[at];
  const b = keys[at + 1];
  if (!a || !b) return { track, index: i };
  const t = roundT((a.t + b.t) / 2);
  const src = keys[Math.min(i, last)] ?? a;
  const nk: HandKeyframe = { t, pose: clone(src.pose === 'rest' ? REST_POSE : src.pose) };
  const next = [...keys.slice(0, at + 1), nk, ...keys.slice(at + 1)];
  return { track: { ...track, keys: next }, index: at + 1 };
}

/** 刪掉第 i 格；頭尾兩格不能刪（t=0 和 t=duration 必須存在），至少留 2 格 */
export function deleteKey(track: HandTrack, i: number): HandTrack {
  if (i <= 0 || i >= track.keys.length - 1) return track;
  return { ...track, keys: track.keys.filter((_, j) => j !== i) };
}

/** 改第 i 格的時間：夾在前後兩格之間，頭尾兩格的時間固定 */
export function moveKeyTime(track: HandTrack, i: number, t: number): HandTrack {
  const keys = track.keys;
  if (i <= 0 || i >= keys.length - 1) return track;
  const lo = keys[i - 1]?.t ?? 0;
  const hi = keys[i + 1]?.t ?? t;
  const k = keys[i];
  if (!k) return track;
  return setKeyAt(track, i, { ...k, t: roundT(Math.max(lo, Math.min(hi, t))) });
}

/** 改總長：兩隻手軌的最後一格跟著走，核心區間夾進範圍內，頭／表情超出的影格拉回 */
export function setDuration(m: SignMotion, duration: number): SignMotion {
  const d = Math.max(0.5, roundT(duration));
  const fixLast = (tr: HandTrack): HandTrack => {
    const keys = tr.keys.map((k) => ({ ...k }));
    const lastKey = keys[keys.length - 1];
    if (lastKey) lastKey.t = d;
    // 倒數第二格若超過新的總長，往前擠
    for (let i = keys.length - 2; i > 0; i--) {
      const k = keys[i];
      const nx = keys[i + 1];
      if (k && nx && k.t > nx.t) k.t = nx.t;
    }
    return { ...tr, keys };
  };
  const next: SignMotion = { ...m, dominant: fixLast(m.dominant) };
  if (m.nonDominant.mode === 'track') next.nonDominant = { mode: 'track', track: fixLast(m.nonDominant.track) };
  const coreEnd = Math.min(m.timing.coreEnd, d);
  const coreStart = Math.min(m.timing.coreStart, Math.max(0, coreEnd - 0.1));
  next.timing = { duration: d, coreStart, coreEnd };
  if (m.head) next.head = m.head.map((k) => ({ ...k, t: Math.min(k.t, d) }));
  if (m.face) next.face = m.face.map((k) => ({ ...k, t: Math.min(k.t, d) }));
  // 分段標記跟著新長度失去意義，丟掉讓使用者之後重新決定（segments 是選填）
  if (m.segments && d !== m.timing.duration) delete next.segments;
  return next;
}

/** 輔助手改模式：切到 track 時，用慣用手左右鏡像當起點；切回 rest／mirror 就丟掉軌 */
export function setNonDominantMode(m: SignMotion, mode: 'rest' | 'mirror' | 'track'): SignMotion {
  if (m.nonDominant.mode === mode) return m;
  if (mode !== 'track') return { ...m, nonDominant: { mode } };
  const mirrored: HandTrack = {
    ...clone(m.dominant),
    keys: m.dominant.keys.map((k) => ({
      ...clone(k),
      pose: k.pose === 'rest' ? 'rest' : { ...clone(k.pose), position: v3.mirrorX(k.pose.position), fingerDir: v3.mirrorX(k.pose.fingerDir), palmNormal: v3.mirrorX(k.pose.palmNormal) },
    })),
  };
  if (mirrored.elbowPole) mirrored.elbowPole = v3.mirrorX(mirrored.elbowPole);
  return { ...m, nonDominant: { mode: 'track', track: mirrored } };
}

/* ---------- 頭、表情 ---------- */

export function addHeadKey(m: SignMotion): SignMotion {
  const head = m.head ? [...m.head] : [];
  const last = head[head.length - 1];
  const t = roundT(last ? Math.min(m.timing.duration, last.t + 0.3) : m.timing.coreStart);
  head.push({ t, yaw: last?.yaw ?? 0, pitch: last?.pitch ?? 0, roll: last?.roll ?? 0 });
  head.sort((a, b) => a.t - b.t);
  return { ...m, head };
}

export function addFaceKey(m: SignMotion): SignMotion {
  const face = m.face ? [...m.face] : [];
  const last = face[face.length - 1];
  const t = roundT(last ? Math.min(m.timing.duration, last.t + 0.3) : m.timing.coreStart);
  face.push({ t, expression: last?.expression ?? 'neutral', weight: 1 });
  face.sort((a, b) => a.t - b.t);
  return { ...m, face };
}

export function removeAt<T>(list: T[] | undefined, i: number): T[] | undefined {
  const next = (list ?? []).filter((_, j) => j !== i);
  return next.length ? next : undefined;
}

/** 空的 head／face 陣列在匯出時整個拿掉（跟既有 JSON 一致） */
export const compact = (m: SignMotion): SignMotion => {
  const out = { ...m };
  if (out.head && out.head.length === 0) delete out.head;
  if (out.face && out.face.length === 0) delete out.face;
  return out;
};

export type { FaceKeyframe, HeadKeyframe };
