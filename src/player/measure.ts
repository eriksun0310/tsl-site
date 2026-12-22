/**
 * 動作檢查用的量測（只在固定畫面／測試模式掛到 globalThis.__measure，一般播放不會用到）。
 * 全部換算成「姿勢座標」：原點在兩肩中點，除以縮放 K，x 負＝角色右邊，y 向上，z 向前。
 * 規範見 docs/motion-rules.md；檢查腳本見 docs/research/scripts/motion-check/。
 */
import * as T from 'three';
import type { Avatar } from './avatar';
import type { Arm } from './ik';
import { bodyHit } from './body-model';
import { wpos } from './ik';

type N3 = [number, number, number];
const r3 = (v: T.Vector3): N3 => [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000];

/** 世界座標 → 姿勢座標 */
const toPose = (a: Avatar, v: T.Vector3) => v.clone().sub(a.O).divideScalar(a.K);

function armInfo(a: Avatar, A: Arm) {
  const S = toPose(a, wpos(A.up));
  const E = toPose(a, wpos(A.lo));
  const W = toPose(a, wpos(A.hd));
  const side = A.side;
  const bone = (n: string) => a.bone(n as never);
  const mid0 = toPose(a, wpos(bone(`${side}MiddleProximal`)));
  const dist = toPose(a, wpos(bone(`${side}MiddleDistal`)));
  const idx = toPose(a, wpos(bone(`${side}IndexDistal`)));
  const idx2 = toPose(a, wpos(bone(`${side}IndexIntermediate`)));
  const fore = W.clone().sub(E).normalize();
  const hand = mid0.clone().sub(W).normalize();
  const bend = Math.acos(Math.max(-1, Math.min(1, fore.dot(hand))));
  // 指尖：遠節骨再往前延伸一點
  const tipOf = (p: T.Vector3, q: T.Vector3) => q.clone().add(q.clone().sub(p).normalize().multiplyScalar(0.02));
  const tipMid = tipOf(toPose(a, wpos(bone(`${side}MiddleIntermediate`))), dist);
  const tipIdx = tipOf(idx2, idx);
  return { S: r3(S), E: r3(E), W: r3(W), palm: r3(mid0), tipMid: r3(tipMid), tipIdx: r3(tipIdx), bend: Math.round(bend * 1000) / 1000, fore: r3(fore) };
}

/** 靜止姿勢（手放下）時量身體：軀幹正面／背面的深度、頭的球 */
function bodyInfo(a: Avatar) {
  const rc = new T.Raycaster();
  const meshes: T.Object3D[] = [];
  a.model.traverse((o) => {
    if ((o as T.Mesh).isMesh) meshes.push(o);
  });
  const hitZ = (y: number, dir: 1 | -1) => {
    const origin = a.O.clone().add(new T.Vector3(0, y * a.K, dir * 1.5 * a.K));
    rc.set(origin, new T.Vector3(0, 0, -dir));
    const h = rc.intersectObjects(meshes, false)[0];
    return h ? (h.point.z - a.O.z) / a.K : null;
  };
  const front: Record<string, number | null> = {};
  const back: Record<string, number | null> = {};
  for (let y = -0.6; y <= 0.45; y += 0.05) {
    const k = y.toFixed(2);
    front[k] = hitZ(y, 1);
    back[k] = hitZ(y, -1);
  }
  const head = toPose(a, wpos(a.bone('head')));
  return { front, back, head: r3(head) };
}

/** 這隻手最深穿進身體多少（手腕、掌心、指尖、手肘、前臂中點） */
function deepest(i: ReturnType<typeof armInfo>) {
  const mid = i.W.map((v, k) => (v + i.E[k]!) / 2) as N3;
  const names = ['腕', '掌', '指尖', '食指尖', '肘', '前臂中'];
  const ds = [i.W, i.palm, i.tipMid, i.tipIdx, i.E, mid].map((p) => bodyHit(p as N3).depth);
  const m = Math.max(...ds);
  return { max: m, part: names[ds.indexOf(m)] };
}

export function measureAvatar(a: Avatar) {
  a.model.updateMatrixWorld(true);
  const right = armInfo(a, a.arms.right);
  const left = armInfo(a, a.arms.left);
  return { right: { ...right, ...(({ max, part }) => ({ depth: max, part }))(deepest(right)) }, left: { ...left, ...(({ max, part }) => ({ depth: max, part }))(deepest(left)) }, body: bodyInfo(a) };
}
