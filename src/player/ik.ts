/**
 * 手臂 IK、手腕限制、手指（照 reference/prototype/index.html 的 setupArm／applyArm）。
 * Rocketbox（3ds Max Biped）骨架。
 */
import * as T from 'three';
import { FINGER_CURL_FULL, type Vec3 } from '@/contracts/content';
import { bodyHit, pushHandOut, SKIN } from './body-model';
import { DEFAULT_ELBOW_POLE } from '@/contracts/pose-helpers';
import type { RPose } from './timeline';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const wpos = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
export const wquat = (o: T.Object3D) => o.getWorldQuaternion(new T.Quaternion());

/* ---------- 骨頭名稱 ---------- */

const BM: Record<string, string> = {
  spine: 'Bip01_Spine',
  chest: 'Bip01_Spine1',
  neck: 'Bip01_Neck',
  head: 'Bip01_Head',
  pelvis: 'Bip01_Pelvis',
  leftEye: 'Bip01_LEye',
  rightEye: 'Bip01_REye',
};

export type BoneFinder = (name: string) => T.Object3D;

/** 用「rightUpperArm」「leftIndexProximal」這種名稱找 Rocketbox 的骨頭 */
export function createBoneFinder(model: T.Object3D): BoneFinder {
  const cache = new Map<string, T.Object3D>();
  return (n: string) => {
    const hit = cache.get(n);
    if (hit) return hit;
    let nm = BM[n];
    let m: RegExpMatchArray | null;
    if (!nm && (m = n.match(/^(right|left)(UpperArm|LowerArm|Hand)$/))) {
      nm = `Bip01_${m[1] === 'right' ? 'R' : 'L'}_${({ UpperArm: 'UpperArm', LowerArm: 'Forearm', Hand: 'Hand' } as Record<string, string>)[m[2]!]}`;
    }
    if (!nm && (m = n.match(/^(right|left)(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/))) {
      const fi = ({ Thumb: 0, Index: 1, Middle: 2, Ring: 3, Little: 4 } as Record<string, number>)[m[2]!];
      const seg = ({ Proximal: '', Intermediate: '1', Distal: '2' } as Record<string, string>)[m[3]!];
      nm = `Bip01_${m[1] === 'right' ? 'R' : 'L'}_Finger${fi}${seg}`;
    }
    if (!nm) throw new Error(`不認得的骨頭 ${n}`);
    const b = model.getObjectByName(nm) ?? model.getObjectByName(nm.replace(/_/g, ' '));
    if (!b) throw new Error(`找不到骨頭 ${nm}`);
    cache.set(n, b);
    return b;
  };
}

/* ---------- 基本工具 ---------- */

/** 手指方向 f、手心方向 n → 旋轉（x = f×n、y = f、z = n） */
export function orient(f: T.Vector3, n: T.Vector3): T.Quaternion {
  const ff = f.clone().normalize();
  const nn = n.clone().sub(ff.clone().multiplyScalar(n.dot(ff))).normalize();
  const x = new T.Vector3().crossVectors(ff, nn);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, ff, nn));
}

/** 繞世界座標軸轉一根骨頭（在它的靜止姿勢上） */
export function rotWorld(b: T.Object3D, rest: T.Quaternion, wq: T.Quaternion) {
  const pq = wquat(b.parent!);
  b.quaternion.copy(pq.clone().invert().multiply(wq).multiply(pq).multiply(rest));
}

function aimBone(b: T.Object3D, restQ: T.Quaternion, dirLocal: T.Vector3, target: T.Vector3) {
  b.quaternion.copy(restQ);
  b.updateMatrixWorld(true);
  const wq = wquat(b);
  const cur = dirLocal.clone().applyQuaternion(wq);
  const delta = new T.Quaternion().setFromUnitVectors(cur, target.clone().normalize());
  const pq = wquat(b.parent!);
  b.quaternion.copy(pq.invert().multiply(delta.multiply(wq)));
  b.updateMatrixWorld(true);
}

interface Joint {
  b: T.Object3D;
  rest: T.Quaternion;
  curl: T.Vector3;
  spread: T.Vector3;
  /** 角色原始姿勢這一節本來就彎的角度（弧度）。彎曲值 0 要真的伸直，所以要扣掉 */
  off: number;
}

const qa = new T.Quaternion();
const qb = new T.Quaternion();
function setJ(j: Joint, curl: number, spread = 0, full = 0) {
  // 伸直時扣掉原始微彎；握緊（curl 接近 full）時不扣，拳頭不變
  if (full > 0) curl -= j.off * (1 - Math.min(1, Math.max(0, curl / full)));
  qa.setFromAxisAngle(j.curl, curl);
  qb.setFromAxisAngle(j.spread, spread);
  j.b.quaternion.copy(j.rest).multiply(qb).multiply(qa);
}

/* ---------- 手臂 ---------- */

const FINGERS = ['Index', 'Middle', 'Ring', 'Little'] as const;
const FK = { Index: 'i', Middle: 'm', Ring: 'r', Little: 'p' } as const;
/** 拇指「收進拳頭」實際收到幾成（1 = 埋進掌心） */
const THUMB_TUCK = 0.85;

/** 手指張開角度（弧度，原型的 SPREAD） */
const SPREAD = { Index: -0.04, Middle: 0, Ring: 0.03, Little: 0.07 } as const;
/** 手腕上下彎的上限（弧度，約 55 度）和左右偏的上限（約 25 度） */
const MAX_FLEX = 0.96;
const MAX_DEV = 0.44;

export interface Arm {
  side: 'right' | 'left';
  up: T.Object3D;
  lo: T.Object3D;
  hd: T.Object3D;
  L1: number;
  L2: number;
  upDir: T.Vector3;
  loDir: T.Vector3;
  upRest: T.Quaternion;
  loRest: T.Quaternion;
  hdRest: T.Quaternion;
  handRestW: T.Quaternion;
  restFrameInv: T.Quaternion;
  F: Record<(typeof FINGERS)[number] | 'Thumb', Joint[]>;
  /** 拇指收進拳頭的角度 [根部彎, 根部張, 中節, 末節] */
  TP: [number, number, number, number];
  /** 手腕現在的世界座標（標籤、鏡頭用） */
  wrist: T.Vector3;
}

export function setupArm(bone: BoneFinder, side: 'right' | 'left'): Arm {
  const up = bone(`${side}UpperArm`);
  const lo = bone(`${side}LowerArm`);
  const hd = bone(`${side}Hand`);
  const H = wpos(hd);
  const Mid = wpos(bone(`${side}MiddleProximal`));
  const Idx = wpos(bone(`${side}IndexProximal`));
  const Lit = wpos(bone(`${side}LittleProximal`));
  const f0 = Mid.clone().sub(H).normalize();
  const across = Idx.clone().sub(Lit).normalize();
  const n0 = new T.Vector3().crossVectors(across, f0).normalize();
  if (side === 'left') n0.negate();
  if (n0.y > 0) n0.negate(); // T 字姿勢時手心朝下

  const F = {} as Arm['F'];
  for (const fn of [...FINGERS, 'Thumb'] as const) {
    const segs = (['Proximal', 'Intermediate', 'Distal'] as const).map((s) => bone(`${side}${fn}${s}`));
    F[fn] = segs.map((b, i) => {
      const nxt = segs[i + 1];
      const d = nxt ? wpos(nxt).sub(wpos(b)).normalize() : wpos(b).sub(wpos(segs[i - 1]!)).normalize();
      const curlW = new T.Vector3().crossVectors(d, n0).normalize();
      const bq = wquat(b).invert();
      return { b, rest: b.quaternion.clone(), curl: curlW.applyQuaternion(bq).normalize(), spread: n0.clone().applyQuaternion(bq).normalize(), off: 0 };
    });
  }
  // 這個角色的手指在原始姿勢就微彎（指根約 13–32 度），不扣掉的話「伸直」的食指會從指根折出去
  for (const fn of FINGERS) {
    const sg = F[fn];
    const p0 = Math.asin(Math.max(-1, Math.min(1, wpos(sg[1]!.b).sub(wpos(sg[0]!.b)).normalize().dot(n0))));
    const p1 = Math.asin(Math.max(-1, Math.min(1, wpos(sg[2]!.b).sub(wpos(sg[1]!.b)).normalize().dot(n0))));
    sg[0]!.off = p0;
    sg[1]!.off = p1 - p0;
    sg[2]!.off = (p1 - p0) * 0.5; // 末節沒有下一節可量，取中節的一半
  }
  const L1 = wpos(lo).distanceTo(wpos(up));
  const L2 = wpos(hd).distanceTo(wpos(lo));

  // 拇指收進拳頭的角度：在這個角色的手上搜尋，讓拇指尖落在食指、中指指根前方
  const th = F.Thumb;
  const kk = (L1 + L2) / 0.468;
  const tgtP = Idx.clone().add(Mid).multiplyScalar(0.5).add(n0.clone().multiplyScalar(0.03 * kk)).sub(f0.clone().multiplyScalar(0.005 * kk));
  const p1 = V(0, 0, 0);
  const p2 = V(0, 0, 0);
  const tipAt = (a: number, b: number, c: number, e: number) => {
    setJ(th[0]!, a, b);
    setJ(th[1]!, c);
    setJ(th[2]!, e);
    th[0]!.b.updateMatrixWorld(true);
    th[1]!.b.getWorldPosition(p1);
    th[2]!.b.getWorldPosition(p2);
    return p2.clone().add(p2.clone().sub(p1).multiplyScalar(0.9));
  };
  let best: Arm['TP'] = [0, 0, 0, 0];
  let bc = 1e9;
  for (let a = -1.5; a <= 1.51; a += 0.15)
    for (let b = -1.5; b <= 1.51; b += 0.15)
      for (let c = 0; c <= 1.41; c += 0.28)
        for (let e = 0; e <= 1.41; e += 0.28) {
          const err = tipAt(a, b, c, e).distanceTo(tgtP) + 0.003 * kk * (Math.abs(a) + Math.abs(b));
          if (err < bc) {
            bc = err;
            best = [a, b, c, e];
          }
        }
  setJ(th[0]!, 0, 0);
  setJ(th[1]!, 0);
  setJ(th[2]!, 0);
  th[0]!.b.updateMatrixWorld(true);

  return {
    side,
    up,
    lo,
    hd,
    L1,
    L2,
    upDir: lo.position.clone().normalize(),
    loDir: hd.position.clone().normalize(),
    upRest: up.quaternion.clone(),
    loRest: lo.quaternion.clone(),
    hdRest: hd.quaternion.clone(),
    handRestW: wquat(hd),
    restFrameInv: orient(f0, n0).invert(),
    F,
    TP: best,
    wrist: H,
  };
}

/**
 * 把一隻手臂擺到姿勢。
 * @param pose 這隻手實際的身體座標（左手就是左手座標，不再鏡像）
 * @param origin 兩肩中點（世界座標）
 * @param K 縮放（手臂長 / 0.468）
 * @param pole 手肘方向（身體座標），依 raised 跟預設方向混合
 */
export function applyArm(A: Arm, pose: RPose, origin: T.Vector3, K: number, pole: Vec3, raised: number) {
  const S = wpos(A.up);
  // 手不能穿進身體和頭：穿進去的話沿表面往外推（規範 R1，見 docs/motion-rules.md）
  const pp = pushHandOut([pose.p[0], pose.p[1], pose.p[2]], [pose.f[0], pose.f[1], pose.f[2]], pose.c.i[0] > 0.8 ? 0.07 : 0.11);
  let W = origin.clone().add(V(pp[0], pp[1], pp[2]).multiplyScalar(K));
  const d = W.clone().sub(S);
  let dist = d.length();
  const maxd = A.L1 + A.L2 - 0.002;
  if (dist > maxd) {
    d.setLength(maxd);
    dist = maxd;
    W = S.clone().add(d);
  }
  const u = d.clone().divideScalar(dist);
  const h = (A.L1 * A.L1 - A.L2 * A.L2 + dist * dist) / (2 * dist);
  const r = Math.sqrt(Math.max(A.L1 * A.L1 - h * h, 0));
  // 手肘方向：預設往下、稍往後；個別詞可以指定（例如「他」手肘往外打開），依手抬起的程度混合
  const def = A.side === 'left' ? V(-DEFAULT_ELBOW_POLE[0], DEFAULT_ELBOW_POLE[1], DEFAULT_ELBOW_POLE[2]) : V(...DEFAULT_ELBOW_POLE);
  const pv = def.lerp(V(pole[0], pole[1], pole[2]), raised);
  pv.sub(u.clone().multiplyScalar(pv.dot(u))).normalize();
  const base = S.clone().add(u.clone().multiplyScalar(h));
  // 手肘、前臂也不能穿進身體：手肘繞著「肩→手腕」這條軸轉，找最接近原本方向、而且不在身體裡的位置（規範 R1）
  const inBody = (p: T.Vector3) => {
    const q = p.clone().sub(origin).divideScalar(K);
    return bodyHit([q.x, q.y, q.z]).depth;
  };
  const armDepth = (e: T.Vector3) => Math.max(inBody(e), inBody(S.clone().add(e).multiplyScalar(0.5)), inBody(e.clone().add(W).multiplyScalar(0.5)));
  let E = base.clone().add(pv.clone().multiplyScalar(r));
  if (armDepth(E) > SKIN + 0.01) {
    for (let k = 1; k <= 18; k++) {
      let found = false;
      for (const sg of [1, -1]) {
        const cand = base.clone().add(pv.clone().applyAxisAngle(u, sg * k * 0.2).multiplyScalar(r));
        if (armDepth(cand) <= SKIN + 0.01) {
          E = cand;
          found = true;
          break;
        }
      }
      if (found) break;
    }
  }
  // 真人要讓手朝某個方向時，會先調手肘、讓前臂順著手走，不會把手腕硬折：
  // 手腕需要折超過約 75 度（原型的「我」「他」故意折到 55～70 度，不動它們）時，繞著「肩→手腕」軸轉手肘，找手腕折得最少、又不穿身體、離原本手肘位置不太遠的位置（docs/motion-naturalness.md）
  const ff0 = V(pose.f[0], pose.f[1], pose.f[2]).normalize();
  const bendOf = (e: T.Vector3) => Math.acos(Math.max(-1, Math.min(1, W.clone().sub(e).normalize().dot(ff0))));
  if (bendOf(E) > 1.3) {
    const off = E.clone().sub(base);
    let best = E;
    let bestCost = bendOf(E);
    for (let k = -10; k <= 10; k++) {
      if (k === 0) continue;
      const cand = base.clone().add(off.clone().applyAxisAngle(u, k * 0.1));
      if (armDepth(cand) > SKIN + 0.01) continue;
      const cost = bendOf(cand) + 0.2 * Math.abs(k * 0.1);
      if (cost < bestCost) {
        bestCost = cost;
        best = cand;
      }
    }
    // 改善不夠大就維持原本的手肘（原型的「我」「他」故意讓手腕彎，不要被改掉）
    if (bendOf(best) < bendOf(E) - 0.4) E = best;
  }
  aimBone(A.up, A.upRest, A.upDir, E.clone().sub(S));
  aimBone(A.lo, A.loRest, A.loDir, W.clone().sub(E));

  // 手腕朝向：手腕只能「上下彎」（掌心側／手背側，各約 55 度）和「左右偏」（約 25 度，比上下小很多）；
  // 超過就截斷（以前是不分方向的 45 度圓錐，會讓手往側邊折得比真人大）
  const fa = W.clone().sub(E).normalize();
  let ff = ff0.clone();
  {
    const nn0 = V(pose.n[0], pose.n[1], pose.n[2]);
    const nnp = nn0.clone().sub(fa.clone().multiplyScalar(nn0.dot(fa)));
    if (nnp.lengthSq() < 1e-8) nnp.set(0, 0, 1);
    nnp.normalize();
    const lat = new T.Vector3().crossVectors(fa, nnp).normalize();
    const along = ff.dot(fa);
    let flex = Math.atan2(ff.dot(nnp), along);
    let dev = Math.atan2(ff.dot(lat), along);
    if (along <= 0.05) {
      // 手指幾乎和前臂垂直或反向：照圓錐截斷
      flex = Math.sign(flex || 1) * MAX_FLEX;
      dev = 0;
    }
    const cf = Math.max(-MAX_FLEX, Math.min(MAX_FLEX, flex));
    const cd = Math.max(-MAX_DEV, Math.min(MAX_DEV, dev));
    if (cf !== flex || cd !== dev) ff = fa.clone().add(nnp.multiplyScalar(Math.tan(cf))).add(lat.multiplyScalar(Math.tan(cd))).normalize();
  }
  const want = orient(ff, V(pose.n[0], pose.n[1], pose.n[2])).multiply(A.restFrameInv).multiply(A.handRestW);
  // 手掌翻轉（沿前臂的扭轉）交給前臂來做，手腕只負責小幅彎曲，避免手腕被扭折
  A.hd.quaternion.copy(A.hdRest);
  A.hd.updateMatrixWorld(true);
  const delta = want.clone().multiply(wquat(A.hd).invert());
  if (delta.w < 0) {
    delta.x = -delta.x;
    delta.y = -delta.y;
    delta.z = -delta.z;
    delta.w = -delta.w;
  }
  const ax = W.clone().sub(E).normalize();
  const vv = V(delta.x, delta.y, delta.z);
  const pr = ax.clone().multiplyScalar(vv.dot(ax));
  const tw = new T.Quaternion(pr.x, pr.y, pr.z, delta.w).normalize();
  const part = new T.Quaternion().slerp(tw, 0.9);
  const loW = part.multiply(wquat(A.lo));
  A.lo.quaternion.copy(wquat(A.lo.parent!).invert().multiply(loW));
  A.lo.updateMatrixWorld(true);
  A.hd.quaternion.copy(wquat(A.lo).invert().multiply(want));
  A.hd.updateMatrixWorld(true);

  // 手指
  const c = pose.c;
  const sgn = A.side === 'left' ? -1 : 1;
  for (const fn of FINGERS) {
    const j = A.F[fn];
    const v = c[FK[fn]];
    setJ(j[0]!, v[0], sgn * SPREAD[fn] * c.spread, FINGER_CURL_FULL[0]);
    setJ(j[1]!, v[1], 0, FINGER_CURL_FULL[1]);
    setJ(j[2]!, v[2], 0, FINGER_CURL_FULL[2]);
  }
  const th = A.F.Thumb;
  const TP = A.TP;
  // 拇指收到最緊時會整個埋進掌心，從上面看少一根；真人的拇指是貼在食指、中指側邊，看得到。收到約 85%
  const tk = c.t * THUMB_TUCK;
  setJ(th[0]!, TP[0] * tk, TP[1] * tk);
  setJ(th[1]!, TP[2] * tk);
  setJ(th[2]!, TP[3] * tk);
  A.wrist = wpos(A.hd);
}
