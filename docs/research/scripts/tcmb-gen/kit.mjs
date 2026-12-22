// 姿勢產生工具（S5a）：把簡短的姿勢規格轉成 SignMotion。座標系同 contracts：x 負 = 角色右邊，y 上，z 前。
export const SH = {
  point: { thumb: 1, index: 0, middle: 1, ring: 1, pinky: 1 },
  // 辭典「一」：食指伸直，其餘握住
  fist: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 },
  open: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
  flat: { thumb: 0.3, index: 0, middle: 0, ring: 0, pinky: 0, spread: 0 },
  thumb: { thumb: 0, index: 1, middle: 1, ring: 1, pinky: 1 }, // 拇指伸直（男／讚）
  L: { thumb: 0, index: 0, middle: 1, ring: 1, pinky: 1 }, // 拇指＋食指（六）
  Y: { thumb: 0, index: 1, middle: 1, ring: 1, pinky: 0 }, // 拇指＋小指
  pinky: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 0 },
  V: { thumb: 1, index: 0, middle: 0, ring: 1, pinky: 1, spread: 1.4 },
  H: { thumb: 1, index: 0, middle: 0, ring: 1, pinky: 1, spread: 0 }, // 食中併攏
  three: { thumb: 1, index: 0, middle: 0, ring: 0, pinky: 1, spread: 1 },
  four: { thumb: 1, index: 0, middle: 0, ring: 0, pinky: 0, spread: 1 },
  bent: { thumb: 0.5, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5, spread: 0.3 }, // 半彎
  C: { thumb: 0.2, index: [0.8, 0.9, 0.5], middle: [0.8, 0.9, 0.5], ring: [0.8, 0.9, 0.5], pinky: [0.8, 0.9, 0.5], spread: 0.5 },
  O: { thumb: 0.5, index: [0.9, 1.1, 0.7], middle: [0.9, 1.1, 0.7], ring: [0.9, 1.1, 0.7], pinky: [0.9, 1.1, 0.7], spread: 0.2 },
  hook: { thumb: 1, index: [1.2, 0.9, 0.2], middle: 1, ring: 1, pinky: 1 }, // 食指彎鉤
  pinch: { thumb: 0.4, index: [0.8, 1, 0.6], middle: 0, ring: 0, pinky: 0, spread: 0.6 },
};
const REST = { position: [-0.168, -0.445, 0.035], fingerDir: [0.02, -1, 0.08], palmNormal: [1, 0, 0], shape: { thumb: 0.25, index: 0.35, middle: 0.38, ring: 0.42, pinky: 0.46 } };
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => +(x / l).toFixed(4)); };
const lerp3 = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const r3 = (a) => a.map((x) => +x.toFixed(4));
const mirX = (a) => [-a[0], a[1], a[2]];
const mirP = (p) => ({ position: mirX(p.position), fingerDir: mirX(p.fingerDir), palmNormal: mirX(p.palmNormal), shape: p.shape });
const lerpP = (a, b, u) => ({ position: lerp3(a.position, b.position, u), fingerDir: norm(lerp3(norm(a.fingerDir), norm(b.fingerDir), u)), palmNormal: norm(lerp3(norm(a.palmNormal), norm(b.palmNormal), u)), shape: b.shape });
const arcMid = (a, b, dz) => { const m = lerpP(a, b, 0.5); m.position = [m.position[0] - dz * 0.2, m.position[1], m.position[2] + dz]; return m; };
const clean = (p) => ({ position: r3(p.position), fingerDir: norm(p.fingerDir), palmNormal: norm(p.palmNormal), shape: typeof p.shape === 'string' ? SH[p.shape] : p.shape });
/** 姿勢：P(位置, 手指方向, 手心朝向, 手形名或物件) */
export const P = (position, fingerDir, palmNormal, shape) => ({ position, fingerDir, palmNormal, shape: typeof shape === 'string' ? SH[shape] ?? (() => { throw new Error('沒有手形 ' + shape); })() : shape });
/** 同一姿勢換位置／手形 */
export const at = (p, position, shape) => ({ ...p, position, ...(shape ? { shape: typeof shape === 'string' ? SH[shape] : shape } : {}) });
export const mv = (p, d) => ({ ...p, position: p.position.map((x, i) => x + d[i]) });
export const sh = (p, shape) => ({ ...p, shape: typeof shape === 'string' ? SH[shape] : shape });
export const dir = (p, fingerDir, palmNormal) => ({ ...p, fingerDir, palmNormal: palmNormal ?? p.palmNormal });
/** 在平面上畫圈：center 圓心，r 半徑，u、v 平面兩軸，n 點數，回傳位置陣列（含回到起點） */
export function circle(center, r, u, v, n = 8, start = 0, ccw = true) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = start + (ccw ? 1 : -1) * (i / n) * Math.PI * 2;
    out.push(r3(center.map((c, k) => c + r * (Math.cos(a) * u[k] + Math.sin(a) * v[k]))));
  }
  return out;
}
/** 一段來回：沿 axis 位移 amp，來回 reps 次，回傳位置陣列 */
export function wiggle(base, axis, amp, reps = 2) {
  const out = [base];
  for (let i = 0; i < reps; i++) { out.push(base.map((x, k) => x + axis[k] * amp)); out.push(base.map((x, k) => x - axis[k] * amp)); }
  out.push(base);
  return out;
}
/** 位置序列 → 路徑點（姿勢相同，只換位置） */
export const trace = (pose, positions, dt = 0.12, nd) => positions.map((p, i) => ({ d: at(pose, p), ...(nd ? { n: nd(p, i) } : {}), dt }));
/**
 * 建立動作。
 * path: [{d: 慣用手姿勢, n?: 輔助手姿勢（左手的真實座標）, dt: 與上一點的間隔秒數}]
 * nd: 'rest'（預設）|'mirror'|'track'（有任何 n 時自動 track）
 */
export function build({ path, nd, hold = 0.3, arc = 0.08, ndArc, elbow, ndElbow, head, face, markers }) {
  const hasN = path.some((w) => w.n);
  const mode = nd ?? (hasN ? 'track' : 'rest');
  const t0 = 0.65;
  let t = t0;
  const times = path.map((w, i) => (i === 0 ? t0 : (t += w.dt ?? 0.15)));
  const coreEnd = +(times[times.length - 1] + hold).toFixed(3);
  const duration = +(coreEnd + 0.85).toFixed(3);
  const mk = (sel, mirror, arcDz) => {
    const poses = path.map((w, i) => { let p = sel(w, i); return p; });
    // 沒寫的點沿用前一點
    for (let i = 0; i < poses.length; i++) if (!poses[i]) poses[i] = poses[i - 1];
    const rest = mirror ? mirP(REST) : REST;
    const cp = poses.map(clean);
    const first = cp[0], last = cp[cp.length - 1];
    const via = (a, b) => (mirror ? mirP(arcMid(mirP(a), mirP(b), arcDz)) : arcMid(a, b, arcDz));
    const keys = [{ t: 0, pose: 'rest' }, { t: 0.25, pose: 'rest' }, { t: 0.45, pose: clean(via(rest, first)), via: true }];
    cp.forEach((p, i) => keys.push({ t: +times[i].toFixed(3), pose: p }));
    keys.push({ t: coreEnd, pose: last });
    keys.push({ t: +(coreEnd + 0.25).toFixed(3), pose: clean(via(last, rest)), via: true });
    keys.push({ t: +(coreEnd + 0.5).toFixed(3), pose: 'rest' });
    keys.push({ t: duration, pose: 'rest' });
    return keys;
  };
  const dominant = { keys: mk((w) => w.d, false, arc) };
  if (elbow) dominant.elbowPole = elbow;
  let nonDominant = { mode: 'rest' };
  if (mode === 'mirror') nonDominant = { mode: 'mirror' };
  else if (mode === 'track') {
    const track = { keys: mk((w) => w.n, true, ndArc ?? arc) };
    if (ndElbow) track.elbowPole = ndElbow;
    nonDominant = { mode: 'track', track };
  }
  const motion = {
    timing: { duration, coreStart: t0, coreEnd },
    dominant,
    nonDominant,
  };
  const rel = (list, f) => list && [{ ...f(0, 0), t: 0 }, ...list.map(f), { ...f(duration, 1), t: duration }];
  if (head) {
    motion.head = [{ t: 0, yaw: 0, pitch: 0, roll: 0 }, ...head.map(([tr, yaw = 0, pitch = 0, roll = 0]) => ({ t: +(t0 + tr).toFixed(3), yaw, pitch, roll })), { t: duration, yaw: 0, pitch: 0, roll: 0 }];
  }
  if (face) {
    motion.face = face.map(([tr, expression, weight = 1, channels]) => ({ t: +Math.max(0, t0 + tr).toFixed(3), expression, weight, ...(channels ? { channels } : {}) }));
  }
  if (markers) motion.markers = markers;
  motion.segments = [
    { kind: 'prepare', start: 0, end: t0 },
    { kind: 'stroke', start: t0, end: +(coreEnd - hold).toFixed(3) },
    { kind: 'hold', start: +(coreEnd - hold).toFixed(3), end: coreEnd },
    { kind: 'retract', start: coreEnd, end: duration },
  ].filter((s) => s.end > s.start);
  return motion;
}

export const mirror = mirP;
/** 以某姿勢為基準，依一串位移產生路徑（dt 可為數字或陣列）。n=true 時輔助手取鏡像同步 */
export function seq(pose, deltas, dt = 0.15, withMirror = false) {
  return deltas.map((d, i) => { const p = mv(pose, d); return { d: p, ...(withMirror ? { n: mirP(p) } : {}), dt: Array.isArray(dt) ? dt[i] : dt }; });
}
/** 兩手：慣用手 d（右手座標），輔助手 n 預設為鏡像 */
export const pair = (d, n) => ({ d, n: n ?? mirP(d) });
export const OK = { thumb: 0.55, index: [1.0, 1.1, 0.5], middle: 0, ring: 0, pinky: 0, spread: 0.8 };
export const RESTL = mirP(REST);
export const RESTR = REST;
