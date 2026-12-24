/**
 * 載入角色（public/avatar/male_adult_20.glb，Microsoft Rocketbox Male_Adult_20，MIT 授權），
 * 照原型擺正、縮放、換材質，並建好兩隻手臂的 IK。
 */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Arm, BoneFinder } from './ik';
import { createBoneFinder, setupArm, wpos } from './ik';

export { DEFAULT_AVATAR_URL } from './avatar-url';

export interface Avatar {
  holder: T.Group;
  model: T.Object3D;
  bone: BoneFinder;
  arms: { right: Arm; left: Arm };
  /** 兩肩中點（世界座標） */
  O: T.Vector3;
  /** 縮放：手臂長 / 0.468（原型的 K） */
  K: number;
  floorY: number;
  neck: T.Vector3;
  eyeOff: T.Vector3;
  /** 呼吸、轉頭用的靜止姿勢 */
  restQ: { spine: T.Quaternion; chest: T.Quaternion; head: T.Quaternion };
  /** 有表情形狀的網格 */
  morphMeshes: T.Mesh[];
  dispose(): void;
}

/** 下載 GLB，回報進度 0–1 */
async function fetchWithProgress(url: string, onProgress: (p: number) => void, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`角色檔下載失敗（${res.status}）`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) {
    const buf = await res.arrayBuffer();
    onProgress(1);
    return buf;
  }
  const reader = res.body.getReader();
  const out = new Uint8Array(total);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > out.length) {
      // content-length 跟實際不符（例如壓縮過），改用動態長度
      const chunks = [out.subarray(0, got), value];
      for (;;) {
        const r = await reader.read();
        if (r.done) break;
        chunks.push(r.value);
      }
      const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      onProgress(1);
      return all.buffer;
    }
    out.set(value, got);
    got += value.length;
    onProgress(Math.min(0.99, got / total));
  }
  onProgress(1);
  return out.buffer.slice(0, got);
}

/**
 * 原型裡角色縮放後的右手臂長（上臂＋前臂，公尺）。原型用 three r137 的 Box3.setFromObject
 * 量 FBX 網格的外框來縮放（頭的骨頭到外框底 = 1.62），新版 three 和 GLB 量出來的外框不一樣，
 * 照搬算法會差 1.32 倍（角色跟位置圈、參考人形、地板的比例就不對）。所以直接用原型量到的數值：
 * 手臂長 0.42490（K = 0.90792），地板在頭的骨頭下方 1.62。
 */
const PROTO_ARM_LENGTH = 0.4249045;
const PROTO_HEAD_TO_FLOOR = 1.62;
const SPECULAR_MATCH_R137 = 0.35;

export async function loadAvatar(url: string, onProgress: (p: number) => void, signal?: AbortSignal): Promise<Avatar> {
  // 下載佔 90%，解析與建骨架佔 10%
  const buf = await fetchWithProgress(url, (p) => onProgress(p * 0.9), signal);
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  const model = gltf.scene;
  const holder = new T.Group();
  holder.add(model);
  holder.updateMatrixWorld(true);
  const bone = createBoneFinder(model);

  // 把角色轉成「頭朝上、臉朝 +z」
  const upV = wpos(bone('head')).sub(wpos(bone('pelvis'))).normalize();
  const eyes = wpos(bone('leftEye')).add(wpos(bone('rightEye'))).multiplyScalar(0.5);
  const fw = eyes.sub(wpos(bone('head')));
  fw.sub(upV.clone().multiplyScalar(fw.dot(upV))).normalize();
  const xV = new T.Vector3().crossVectors(upV, fw);
  holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xV, upV, fw)).invert();
  holder.updateMatrixWorld(true);
  // 縮放成跟原型一樣大
  const armLen = wpos(bone('rightLowerArm')).distanceTo(wpos(bone('rightUpperArm'))) + wpos(bone('rightHand')).distanceTo(wpos(bone('rightLowerArm')));
  holder.scale.setScalar(PROTO_ARM_LENGTH / armLen);
  holder.updateMatrixWorld(true);
  const floorY = wpos(bone('head')).y - PROTO_HEAD_TO_FLOOR;

  // 材質：跟原型一樣的 MeshStandardMaterial（貼圖用 GLB 裡的）
  const made = new Map<T.Material, T.MeshPhysicalMaterial>();
  const morphMeshes: T.Mesh[] = [];
  model.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    const conv = (m: T.Material) => {
      const hit = made.get(m);
      if (hit) return hit;
      const src = m as T.MeshStandardMaterial;
      const head = /head/i.test(m.name);
      // 原型是 MeshStandardMaterial（three r137）。新版 three 的鏡面反射比較亮，整個人偏白；
      // 用 MeshPhysicalMaterial 把 specularIntensity 調到 0.35，跟原型截圖的差異最小（逐張比對調出來的）
      const mm = new T.MeshPhysicalMaterial({
        name: m.name,
        map: src.map,
        normalMap: src.normalMap,
        roughness: head ? 0.6 : 0.75,
        metalness: 0,
        specularIntensity: SPECULAR_MATCH_R137,
        // 其他角色（VRM 動漫等）靠這些做出睫毛、眉毛、眼睛高光：底色係數、透明、雙面。Rocketbox 這些都是預設值，不受影響
        color: src.color,
        transparent: src.transparent,
        opacity: src.opacity,
        alphaTest: src.alphaTest,
        side: src.side,
        emissive: src.emissive,
        emissiveMap: src.emissiveMap,
      });
      made.set(m, mm);
      m.dispose();
      return mm;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(conv) : conv(mesh.material);
    // 有些轉檔工具（例如 VRM 轉 GLB）把表情形狀的名稱放在子項目、網格層級只剩編號：
    // three.js 只讀網格層級，名稱就對不上。這裡改用子項目的名稱（長度要一樣）
    const gnames = mesh.geometry.userData?.targetNames as string[] | undefined;
    if (mesh.morphTargetInfluences && gnames && gnames.length === mesh.morphTargetInfluences.length && !gnames.includes('')) {
      mesh.morphTargetDictionary = Object.fromEntries(gnames.map((n, i) => [n, i]));
    }
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) morphMeshes.push(mesh);
  });

  const O = wpos(bone('rightUpperArm')).add(wpos(bone('leftUpperArm'))).multiplyScalar(0.5);
  const arms = { right: setupArm(bone, 'right'), left: setupArm(bone, 'left') };
  const K = (arms.right.L1 + arms.right.L2) / 0.468;
  const neck = wpos(bone('neck'));
  const eyeOff = wpos(bone('leftEye'))
    .add(wpos(bone('rightEye')))
    .multiplyScalar(0.5)
    .sub(neck)
    .add(new T.Vector3(0, 0.01, 0.05));
  onProgress(1);

  return {
    holder,
    model,
    bone,
    arms,
    O,
    K,
    floorY,
    neck,
    eyeOff,
    restQ: { spine: bone('spine').quaternion.clone(), chest: bone('chest').quaternion.clone(), head: bone('head').quaternion.clone() },
    morphMeshes,
    dispose() {
      model.traverse((o) => {
        const mesh = o as T.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const sm = m as T.MeshStandardMaterial;
          sm.map?.dispose();
          sm.normalMap?.dispose();
          m.dispose();
        }
      });
    },
  };
}
