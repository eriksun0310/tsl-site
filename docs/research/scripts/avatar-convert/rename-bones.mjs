#!/usr/bin/env node
/**
 * 把 Quaternius「Universal Base Characters」（UE 風格骨頭名）轉成播放器要的 Rocketbox 骨頭名（Bip01_*），
 * 補上眼睛骨頭，縮小貼圖，輸出單一 GLB。
 *
 * 用法（套件裝在暫存資料夾，不動專案 package.json）：
 *   GLTF_TOOLS_DIR=/path/to/tools node rename-bones.mjs <輸入.gltf> <輸出.glb> [貼圖邊長，預設 1024]
 * GLTF_TOOLS_DIR 底下要有 node_modules/@gltf-transform/{core,functions}、sharp。
 */
import { createRequire } from 'node:module';
import path from 'node:path';

const dir = process.env.GLTF_TOOLS_DIR;
if (!dir) throw new Error('請設定 GLTF_TOOLS_DIR（裝了 @gltf-transform/core、functions、sharp 的資料夾）');
const req = createRequire(path.join(path.resolve(dir), 'x.js'));
const { NodeIO } = req('@gltf-transform/core');
const { textureCompress, prune } = req('@gltf-transform/functions');
const sharp = req('sharp');

const [, , input, output, sizeArg] = process.argv;
if (!input || !output) throw new Error('用法：rename-bones.mjs <輸入.gltf> <輸出.glb> [貼圖邊長]');
const SIZE = Number(sizeArg) || 1024;

/** UE 風格 → Rocketbox（Bip01_*） */
const MAP = {
  pelvis: 'Bip01_Pelvis',
  spine_01: 'Bip01_Spine',
  spine_02: 'Bip01_Spine1',
  neck_01: 'Bip01_Neck',
  Head: 'Bip01_Head',
};
for (const [s, S] of [['l', 'L'], ['r', 'R']]) {
  MAP[`upperarm_${s}`] = `Bip01_${S}_UpperArm`;
  MAP[`lowerarm_${s}`] = `Bip01_${S}_Forearm`;
  MAP[`hand_${s}`] = `Bip01_${S}_Hand`;
  // Rocketbox：Finger0 拇指、1 食指、2 中指、3 無名指、4 小指；段落：本節無後綴、中節 1、末節 2
  const fingers = { thumb: 0, index: 1, middle: 2, ring: 3, pinky: 4 };
  for (const [fn, fi] of Object.entries(fingers)) {
    MAP[`${fn}_01_${s}`] = `Bip01_${S}_Finger${fi}`;
    MAP[`${fn}_02_${s}`] = `Bip01_${S}_Finger${fi}1`;
    MAP[`${fn}_03_${s}`] = `Bip01_${S}_Finger${fi}2`;
    MAP[`${fn}_04_leaf_${s}`] = `Bip01_${S}_Finger${fi}3_leaf`;
  }
}

const io = new NodeIO();
const doc = await io.read(input);
const root = doc.getRoot();

let renamed = 0;
for (const n of root.listNodes()) {
  const to = MAP[n.getName()];
  if (to) {
    n.setName(to);
    renamed++;
  }
}
console.log(`改名 ${renamed} 個骨頭（預期 ${Object.keys(MAP).length}）`);

// 補眼睛骨頭：用 Eyes 網格頂點的左右兩團中心當位置，掛在頭骨頭底下
const head = root.listNodes().find((n) => n.getName() === 'Bip01_Head');
const eyesNode = root.listNodes().find((n) => n.getName() === 'Eyes');
if (!head || !eyesNode?.getMesh()) throw new Error('找不到頭骨頭或 Eyes 網格');
const pos = eyesNode.getMesh().listPrimitives()[0].getAttribute('POSITION');
const sum = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
const v = [0, 0, 0];
for (let i = 0; i < pos.getCount(); i++) {
  pos.getElement(i, v);
  const side = v[0] >= 0 ? 'L' : 'R'; // Quaternius：角色的左邊在 +x（對著 +y 前方的 Blender 轉出來是 -z 朝前時為 +x）
  sum[side][0] += v[0]; sum[side][1] += v[1]; sum[side][2] += v[2]; sum[side][3]++;
}
// 網格頂點是模型空間；轉成頭骨頭的局部座標（頭骨頭世界矩陣的逆矩陣）
const inv = (m) => {
  // 4x4 仿射矩陣的逆（只含旋轉＋縮放＋位移，用一般 4x4 反矩陣）
  const a = m, o = new Array(16);
  const s0 = a[0]*a[5]-a[4]*a[1], s1 = a[0]*a[9]-a[8]*a[1], s2 = a[0]*a[13]-a[12]*a[1], s3 = a[4]*a[9]-a[8]*a[5], s4 = a[4]*a[13]-a[12]*a[5], s5 = a[8]*a[13]-a[12]*a[9];
  const c5 = a[10]*a[15]-a[14]*a[11], c4 = a[6]*a[15]-a[14]*a[7], c3 = a[6]*a[11]-a[10]*a[7], c2 = a[2]*a[15]-a[14]*a[3], c1 = a[2]*a[11]-a[10]*a[3], c0 = a[2]*a[7]-a[6]*a[3];
  const det = s0*c5 - s1*c4 + s2*c3 + s3*c2 - s4*c1 + s5*c0;
  const id = 1 / det;
  o[0] = (a[5]*c5 - a[9]*c4 + a[13]*c3) * id; o[1] = (-a[1]*c5 + a[9]*c2 - a[13]*c1) * id; o[2] = (a[1]*c4 - a[5]*c2 + a[13]*c0) * id; o[3] = (-a[1]*c3 + a[5]*c1 - a[9]*c0) * id;
  o[4] = (-a[4]*c5 + a[8]*c4 - a[12]*c3) * id; o[5] = (a[0]*c5 - a[8]*c2 + a[12]*c1) * id; o[6] = (-a[0]*c4 + a[4]*c2 - a[12]*c0) * id; o[7] = (a[0]*c3 - a[4]*c1 + a[8]*c0) * id;
  const d0 = a[7]*s5 - a[11]*s4 + a[15]*s3, d1 = -a[3]*s5 + a[11]*s2 - a[15]*s1, d2 = a[3]*s4 - a[7]*s2 + a[15]*s0, d3 = -a[3]*s3 + a[7]*s1 - a[11]*s0;
  o[8] = d0 * id; o[9] = d1 * id; o[10] = d2 * id; o[11] = d3 * id;
  o[12] = (-a[6]*s5 + a[10]*s4 - a[14]*s3) * id; o[13] = (a[2]*s5 - a[10]*s2 + a[14]*s1) * id; o[14] = (-a[2]*s4 + a[6]*s2 - a[14]*s0) * id; o[15] = (a[2]*s3 - a[6]*s1 + a[10]*s0) * id;
  return o;
};
const hw = inv(head.getWorldMatrix());
for (const side of ['L', 'R']) {
  const [x, y, z, n] = sum[side];
  const p = [x / n, y / n, z / n];
  const local = [
    hw[0]*p[0] + hw[4]*p[1] + hw[8]*p[2] + hw[12],
    hw[1]*p[0] + hw[5]*p[1] + hw[9]*p[2] + hw[13],
    hw[2]*p[0] + hw[6]*p[1] + hw[10]*p[2] + hw[14],
  ];
  const eye = doc.createNode(`Bip01_${side}Eye`).setTranslation(local);
  head.addChild(eye);
  console.log(`眼睛骨頭 ${side}：頭局部座標 ${local.map((c) => c.toFixed(4)).join(', ')}`);
}

await doc.transform(
  prune({ keepLeaves: true }), // 眼睛骨頭是沒有子節點的空節點，不能被清掉
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [SIZE, SIZE], quality: 85 }),
);
await io.write(output, doc);
console.log('完成', output);
