// V5 共用：身體部位座標（指尖要碰到的點，右手座標，x 負＝角色右邊；校準自 calib 截圖）與常用姿勢
export * from './kit.mjs';
import { P, mv } from './kit.mjs';
export const BODY = {
  chin: [-0.01, 0.0, 0.14], mouth: [-0.01, 0.05, 0.15], nose: [-0.01, 0.1, 0.16], eye: [-0.04, 0.15, 0.14], temple: [-0.08, 0.19, 0.1],
  forehead: [-0.01, 0.22, 0.13], cheek: [-0.07, 0.06, 0.12], throat: [-0.01, -0.05, 0.1], chest: [-0.06, -0.15, 0.12], belly: [-0.03, -0.3, 0.12],
};
/** 食指（或任何手形）指尖碰到身體某點：from 是手離開的方向（預設從前方） */
export function touchAt(target, { shape = 'point', len = 0.1, dir = [0, 0, -1], palm = [1, 0, 0], tilt = [0, 0, 0] } = {}) {
  const d = [dir[0] + tilt[0], dir[1] + tilt[1], dir[2] + tilt[2]];
  const l = Math.hypot(...d);
  const u = d.map((x) => x / l);
  return P(target.map((v, i) => v - u[i] * len), d, palm, shape);
}
export const away = (p, dz = 0.05) => mv(p, [0, 0, dz]);
import { mirror } from './kit.mjs';
/** 輔助手跟著慣用手：鏡像姿勢，但位置 x 改成（慣用手 x ＋ dx）（左手座標），可做「兩手同一側一起動」 */
export const follow = (p, dx = 0.08) => ({ ...mirror(p), position: [p.position[0] + dx, p.position[1], p.position[2]] });
/** 輔助手：同一姿勢，直接指定左手座標 */
export const nAt = (p, position, shape) => ({ ...mirror(p), position, ...(shape ? { shape } : {}) });
export const SHP = {
  claw: { thumb: 0.5, index: [0.5, 0.7, 0.3], middle: [0.5, 0.7, 0.3], ring: [0.5, 0.7, 0.3], pinky: [0.5, 0.7, 0.3], spread: 0.3 },
  hook2: { thumb: 1, index: [1.1, 0.9, 0.3], middle: [1.1, 0.9, 0.3], ring: 1, pinky: 1, spread: 0 },
  hook3: { thumb: 0.5, index: [1.0, 0.9, 0.3], middle: [1.0, 0.9, 0.3], ring: 1, pinky: 1, spread: 0.2 },
  tm: { thumb: 0.55, index: 0, middle: [1.0, 1.1, 0.5], ring: 0, pinky: 0, spread: 0.6 }, // 拇指中指相捏、其餘伸直
  tif: { thumb: 0, index: 0, middle: 0, ring: 1, pinky: 1, spread: 0 }, // 拇指食指中指伸直
  thumbOut: { thumb: 0, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5, spread: 0.2 },
  cupped: { thumb: 0.4, index: 0.45, middle: 0.45, ring: 0.45, pinky: 0.45, spread: 0.1 },
  mid: { thumb: 0, index: 0, middle: [1.2, 0.9, 0.4], ring: 0, pinky: 0, spread: 0.5 },
};
/* ---- 複合詞：把兩個已存在的詞動作接起來（A 的本體接 B 的本體，中間不回垂手）---- */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const REPO = process.env.REPO ?? process.cwd();
const mirP = (p) => (p === 'rest' ? p : { position: [-p.position[0], p.position[1], p.position[2]], fingerDir: [-p.fingerDir[0], p.fingerDir[1], p.fingerDir[2]], palmNormal: [-p.palmNormal[0], p.palmNormal[1], p.palmNormal[2]], shape: p.shape });
export function loadSign(id) {
  const dir = path.join(REPO, 'src/content/signs');
  for (const f of readdirSync(dir)) {
    const list = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
    const s = list.find((x) => x.id === id);
    if (s) return s;
  }
  throw new Error('找不到詞 ' + id);
}
const trackKeys = (m) => (m.nonDominant.mode === 'track' ? m.nonDominant.track.keys : m.nonDominant.mode === 'mirror' ? m.dominant.keys.map((k) => ({ ...k, pose: mirP(k.pose) })) : [{ t: 0, pose: 'rest' }, { t: m.timing.duration, pose: 'rest' }]);
export function splice(idA, idB, gap = 0.3) {
  const A = typeof idA === 'string' ? loadSign(idA).motion : idA, B = typeof idB === 'string' ? loadSign(idB).motion : idB;
  const delta = A.timing.coreEnd + gap - B.timing.coreStart;
  const cut = (keys, from, to, shift) => keys.filter((k) => k.t >= from && k.t <= to).map((k) => ({ ...k, t: +(k.t + shift).toFixed(3) }));
  const dom = [...cut(A.dominant.keys, 0, A.timing.coreEnd, 0), ...cut(B.dominant.keys, B.timing.coreStart, B.timing.duration, delta)];
  const na = trackKeys(A), nb = trackKeys(B);
  const bothRest = A.nonDominant.mode === 'rest' && B.nonDominant.mode === 'rest';
  const nd = [...cut(na, 0, A.timing.coreEnd, 0), ...cut(nb, B.timing.coreStart, B.timing.duration, delta)];
  const duration = +(B.timing.duration + delta).toFixed(3);
  const out = { timing: { duration, coreStart: A.timing.coreStart, coreEnd: +(B.timing.coreEnd + delta).toFixed(3) }, dominant: { keys: dom }, nonDominant: bothRest ? { mode: 'rest' } : { mode: 'track', track: { keys: nd } } };
  const shiftT = (list, s) => (list ?? []).map((k) => ({ ...k, t: +(k.t + s).toFixed(3) }));
  const head = [...(A.head ?? []).filter((k) => k.t < A.timing.coreEnd), ...shiftT((B.head ?? []).filter((k) => k.t >= B.timing.coreStart), delta)];
  const face = [...(A.face ?? []).filter((k) => k.t <= A.timing.coreEnd), ...shiftT((B.face ?? []).filter((k) => k.t >= B.timing.coreStart), delta)];
  if (head.length) out.head = head;
  if (face.length) out.face = face;
  out.segments = [{ kind: 'prepare', start: 0, end: out.timing.coreStart }, { kind: 'stroke', start: out.timing.coreStart, end: +(out.timing.coreEnd - 0.3).toFixed(3) }, { kind: 'hold', start: +(out.timing.coreEnd - 0.3).toFixed(3), end: out.timing.coreEnd }, { kind: 'retract', start: out.timing.coreEnd, end: duration }];
  return out;
}

/* 複合詞的零件（辭典有文字說明、但網站還沒有單獨的詞）：只用來接複合詞，不單獨教 */
import { P as _P, build as _build, circle as _circle, mv as _mv, pair as _pair, mirror as _mirror, at as _at, sh as _sh, OK as _OK } from './kit.mjs';
export const PART = {
  // 研究B：一手食指在另一手背重複摩擦
  yanjiuB: () => { const n = _P([0.05, -0.1, 0.3], [-0.2, 0.0, 1], [0, -1, 0], 'flat'); const d = _P([0.04, -0.06, 0.3], [0, -0.7, 0.5], [1, 0, 0], 'point'); return _build({ path: [{ d: _mv(d, [0.02, 0, 0]), n }, { d: _mv(d, [-0.02, 0, 0]), n, dt: 0.18 }, { d: _mv(d, [0.02, 0, 0]), n, dt: 0.18 }, { d: _mv(d, [-0.02, 0, 0]), n, dt: 0.18 }], hold: 0.2 }); },
  // 大學：雙手食指在額頭前畫方帽
  daxue: () => { const a = _P([-0.02, 0.27, 0.22], [0.1, 0.9, 0.3], [0, 0, 1], 'point'); const pts = [[-0.02, 0.27], [-0.13, 0.27], [-0.15, 0.23], [-0.03, 0.23], [-0.02, 0.27]]; return _build({ path: pts.map(([x, y], i) => ({ ..._pair(_at(a, [x, y, 0.22])), dt: i === 0 ? 0 : 0.18 })), hold: 0.2 }); },
  // 珍惜：一手輕拍臉頰
  zhenxi: () => { const a = _P([-0.1, 0.02, 0.16], [0.6, 0.8, 0.0], [0.3, 0, -1], 'flat'); return _build({ path: [{ d: _mv(a, [0, 0, 0.04]) }, { d: a, dt: 0.2 }, { d: _mv(a, [0, 0, 0.04]), dt: 0.2 }, { d: a, dt: 0.2 }], hold: 0.2 }); },
  // 浪費：雙手拇指食指成圈，在身前往下並張開
  langfei: () => { const a = _P([-0.05, -0.06, 0.28], [0, 0.5, 1], [1, 0, 0.1], _OK); return _build({ path: [{ ..._pair(a) }, { ..._pair(_mv(a, [0, -0.07, 0])), dt: 0.25 }, { ..._pair(_sh(_mv(a, [0, -0.14, 0]), 'open')), dt: 0.25 }], hold: 0.2 }); },
  // 正：雙手掌心相對，由頭旁向前移動
  zheng: () => { const a = _P([-0.09, 0.17, 0.08], [0, 1, 0.3], [1, 0, 0], 'flat'); return _build({ path: [{ ..._pair(a) }, { ..._pair(_mv(a, [0, -0.04, 0.26])), dt: 0.4 }], hold: 0.3 }); },
  // 半：一手食指橫放，另一手在中間往下劃一次
  ban: () => { const n = _P([0.0, -0.08, 0.3], [-1, 0.1, 0.1], [0, 0, 1], 'point'); const d = _P([-0.02, 0.0, 0.3], [0, -1, 0.1], [1, 0, 0], 'flat'); return _build({ path: [{ d: _mv(d, [0, 0.03, 0]), n }, { d: _mv(d, [0, -0.1, 0]), n, dt: 0.3 }], hold: 0.3 }); },
  // 住B：握拳碰太陽穴
  zhuB: () => { const a = _P([-0.17, 0.13, 0.1], [0.7, 0.7, 0.1], [0.3, 0, -1], 'fist'); return _build({ path: [{ d: _mv(a, [-0.02, 0, 0.03]) }, { d: a, dt: 0.2 }, { d: _mv(a, [-0.02, 0, 0.03]), dt: 0.2 }, { d: a, dt: 0.2 }], hold: 0.2 }); },
  // 夜市中段：雙手五指彎曲、掌心朝下，從身前平行往前移動
  yeshiMid: () => { const a = _P([-0.05, -0.1, 0.22], [0, 0.1, 1], [0, -1, 0], { thumb: 0.5, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5, spread: 0.3 }); return _build({ path: [{ ..._pair(a) }, { ..._pair(_mv(a, [0, 0, 0.14])), dt: 0.4 }], hold: 0.2 }); },
};
