/**
 * 身體的簡化模型（姿勢座標：原點在兩肩中點，x 負＝角色右邊，y 向上，z 向前；單位＝手臂長／0.468）。
 * 用來做兩件事：播放時把穿進身體的手推出來（ik.ts），以及檢查工具量「穿進去多深」。
 * 數值是用角色模型在靜止站姿射線量出來的（見 docs/motion-rules.md 第 1 節）。
 */
export type P3 = [number, number, number];

/** 軀幹：y 由低到高；正面 z、背面 z */
const TORSO_Y = [-0.5, -0.45, -0.4, -0.35, -0.3, -0.25, -0.2, -0.15, -0.1, -0.05, 0, 0.04];
const TORSO_F = [0.1363, 0.1528, 0.1701, 0.1698, 0.1651, 0.1548, 0.1481, 0.1429, 0.1388, 0.1315, 0.1121, 0.09];
const TORSO_B = [-0.0518, -0.0637, -0.0851, -0.083, -0.0846, -0.0844, -0.0861, -0.089, -0.0898, -0.0872, -0.0793, -0.09];
const TORSO_HALF_W = 0.16;
/** 頭：橢球 */
const HEAD = { c: [0, 0.2, 0.038] as P3, r: [0.09, 0.14, 0.1] as P3 };

const lerpTable = (ys: number[], vs: number[], y: number) => {
  if (y <= ys[0]!) return vs[0]!;
  for (let i = 0; i < ys.length - 1; i++) {
    if (y <= ys[i + 1]!) return vs[i]! + ((vs[i + 1]! - vs[i]!) * (y - ys[i]!)) / (ys[i + 1]! - ys[i]!);
  }
  return vs[vs.length - 1]!;
};

export interface BodyHit {
  /** 在身體裡面多深（0 = 沒進去） */
  depth: number;
  /** 往外推出去的方向（單位向量） */
  out: P3;
}
const NONE: BodyHit = { depth: 0, out: [0, 0, 1] };

/** 一點離身體表面的狀況：軀幹（橢圓截面）和頭（橢球） */
export function bodyHit(p: P3): BodyHit {
  const [x, y, z] = p;
  let best = NONE;
  // 軀幹
  if (y >= TORSO_Y[0]! && y <= TORSO_Y[TORSO_Y.length - 1]!) {
    const f = lerpTable(TORSO_Y, TORSO_F, y);
    const b = lerpTable(TORSO_Y, TORSO_B, y);
    const zc = (f + b) / 2;
    const bz = (f - b) / 2;
    const a = TORSO_HALF_W;
    const r = Math.hypot(x / a, (z - zc) / bz);
    if (r < 1) {
      const gx = x / (a * a);
      const gz = (z - zc) / (bz * bz);
      const g = Math.hypot(gx, gz) || 1;
      // 一階近似：沿梯度走到 r = 1 的距離
      const depth = (1 - r) / (g / Math.max(r, 1e-3));
      best = { depth, out: gx === 0 && gz === 0 ? [0, 0, 1] : [gx / g, 0, gz / g] };
    }
  }
  // 頭
  const [hx, hy, hz] = [(x - HEAD.c[0]) / HEAD.r[0], (y - HEAD.c[1]) / HEAD.r[1], (z - HEAD.c[2]) / HEAD.r[2]];
  const hr = Math.hypot(hx, hy, hz);
  if (hr < 1) {
    const gx = hx / HEAD.r[0];
    const gy = hy / HEAD.r[1];
    const gz = hz / HEAD.r[2];
    const g = Math.hypot(gx, gy, gz) || 1;
    const depth = (1 - hr) / (g / Math.max(hr, 1e-3));
    if (depth > best.depth) best = { depth, out: [gx / g, gy / g, gz / g] };
  }
  return best;
}

/** 皮膚厚度：指尖停在表面這麼深以內算「碰到」，不推開 */
export const SKIN = 0.012;

/**
 * 把手（手腕、掌心、指尖三點）推出身體：回傳修正後的手腕位置。
 * f 是手指方向；fingerLen 是手腕到指尖的距離（拳頭比較短）。
 */
export function pushHandOut(p: P3, f: P3, fingerLen = 0.1): P3 {
  const cur: P3 = [...p];
  for (let it = 0; it < 4; it++) {
    let worst = 0;
    let move: P3 = [0, 0, 0];
    for (const k of [0, 0.5, 1]) {
      const q: P3 = [cur[0] + f[0] * fingerLen * k, cur[1] + f[1] * fingerLen * k, cur[2] + f[2] * fingerLen * k];
      const h = bodyHit(q);
      const need = h.depth - SKIN;
      if (need > worst) {
        worst = need;
        move = [h.out[0] * need, h.out[1] * need, h.out[2] * need];
      }
    }
    if (worst <= 0.002) break;
    cur[0] += move[0];
    cur[1] += move[1];
    cur[2] += move[2];
  }
  return cur;
}
