/**
 * VRM（0.x，Mixamo 骨架）→ 播放器用的 GLB（Rocketbox 骨頭名稱＋ARKit 表情名稱）。
 *
 * 用法（套件裝在暫存資料夾，不動專案 package.json）：
 *   mkdir /tmp/vrmconv && cd /tmp/vrmconv && npm init -y && npm i @gltf-transform/core
 *   GLTF_TRANSFORM_DIR=/tmp/vrmconv node vrm-to-glb.mjs 輸入.vrm 輸出/model.glb
 *
 * 做的事：
 *  1. 讀 VRM 的 humanoid 對照，把骨頭改名成 Bip01_*（Pelvis、Spine、Spine1、Neck、Head、
 *     L/R_UpperArm、Forearm、Hand、Finger0..4 + 1、2）。
 *  2. VRM 沒有眼睛骨頭（這批角色的眼睛畫在貼圖上），播放器需要 Bip01_LEye / Bip01_REye 來判斷
 *     臉朝哪裡，所以沒有眼睛骨頭時在頭上憑位置補兩個空節點（VRoid 有 leftEye／rightEye，直接改名）（臉朝向由腳尖方向決定）。
 *  3. 表情：口型（vrc_v_*）、眨眼，以及 VRoid 的 Fcl_*（眉、眼、嘴）能對應的改名成 ARKit 名稱，
 *     左右成對的複製一份。缺的就是沒有（播放器會略過）。
 *  4. VRM／MToon 擴充被 gltf-transform 丟掉，材質變成一般 PBR（播放器本來就會換材質）。
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(`${process.env.GLTF_TRANSFORM_DIR ?? process.cwd()}/`);
const { NodeIO } = require('@gltf-transform/core');

const [inFile, outFile] = process.argv.slice(2);
if (!inFile || !outFile) throw new Error('用法：node vrm-to-glb.mjs 輸入.vrm 輸出.glb');

// 直接從 GLB 的 JSON 區塊讀 VRM 的 humanoid 對照（gltf-transform 不認得 VRM 擴充）
const raw = fs.readFileSync(inFile);
const vrmJson = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString());
const vrm = vrmJson.extensions?.VRM;
if (!vrm) throw new Error('不是 VRM 0.x（找不到 extensions.VRM）');
const humanByNode = new Map(vrm.humanoid.humanBones.map((h) => [h.node, h.bone]));

const io = new NodeIO();
const doc = await io.read(inFile);
const root = doc.getRoot();
const nodes = root.listNodes();

/* ---- 1. 骨頭改名 ---- */
const SIMPLE = { leftEye: 'Bip01_LEye', rightEye: 'Bip01_REye', hips: 'Bip01_Pelvis', spine: 'Bip01_Spine', chest: 'Bip01_Spine1', neck: 'Bip01_Neck', head: 'Bip01_Head' };
const FING = { Thumb: 0, Index: 1, Middle: 2, Ring: 3, Little: 4 };
const SEG = { Proximal: '', Intermediate: '1', Distal: '2' };
const byHuman = {};
nodes.forEach((n, i) => {
  const h = humanByNode.get(i);
  if (!h) return;
  let nm = SIMPLE[h];
  let m;
  if (!nm && (m = h.match(/^(left|right)(UpperArm|LowerArm|Hand)$/))) nm = `Bip01_${m[1] === 'left' ? 'L' : 'R'}_${{ UpperArm: 'UpperArm', LowerArm: 'Forearm', Hand: 'Hand' }[m[2]]}`;
  if (!nm && (m = h.match(/^(left|right)(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/))) nm = `Bip01_${m[1] === 'left' ? 'L' : 'R'}_Finger${FING[m[2]]}${SEG[m[3]]}`;
  byHuman[h] = n;
  if (nm) n.setName(nm);
});
for (const need of ['hips', 'spine', 'chest', 'neck', 'head', 'leftToes', 'leftFoot']) if (!byHuman[need]) throw new Error(`VRM 缺骨頭 ${need}`);

/* ---- 2. 補眼睛節點 ---- */
const worldPos = (n) => n.getWorldTranslation();
const head = byHuman.head;
const hp = worldPos(head);
const topNode = nodes.find((n) => /HeadTop/i.test(n.getName()));
const up = topNode ? worldPos(topNode).map((v, i) => v - hp[i]) : [0, 0.2, 0];
const headH = Math.hypot(...up); // 頭骨到頭頂
// 臉朝向：腳尖相對腳踝的水平方向（VRM 0.x 通常是 -z，但不假設）
const ft = worldPos(byHuman.leftToes), fk = worldPos(byHuman.leftFoot);
let fw = [ft[0] - fk[0], 0, ft[2] - fk[2]];
const fl = Math.hypot(...fw);
fw = fw.map((v) => v / fl);
const side = [fw[2] * 0 - 0 * fw[1], 0, 0]; // 以世界 x 軸當左右
const addEye = (name, sx) => {
  const e = doc.createNode(name);
  const p = [hp[0] + sx * headH * 0.28 + fw[0] * headH * 0.55, hp[1] + headH * 0.45, hp[2] + fw[2] * headH * 0.55];
  // 節點掛在頭下面：把世界座標換成頭的區域座標（只處理平移與縮放，VRM 頭骨通常沒有旋轉）
  const hs = head.getWorldScale();
  e.setTranslation([(p[0] - hp[0]) / hs[0], (p[1] - hp[1]) / hs[1], (p[2] - hp[2]) / hs[2]]);
  head.addChild(e);
};
void side;
if (!byHuman.leftEye) addEye('Bip01_LEye', +1); // 角色的左眼在世界 +x（面向 -z 時）；播放器只用兩眼的中點，左右不影響結果
if (!byHuman.rightEye) addEye('Bip01_REye', -1);

/* ---- 3. 表情形狀 ---- */
// vrc_* 口型／眨眼 → ARKit。「雙」代表左右各一份（複製同一組位移）。
const MAP_PAIR = {
  vrc_v_aa: ['JawOpen'],
  vrc_v_ou: ['MouthPucker'],
  vrc_v_oh: ['MouthFunnel'],
  vrc_v_pp: ['MouthPressLeft', 'MouthPressRight'],
  vrc_v_ee: ['MouthSmileLeft', 'MouthSmileRight'],
  vrc_blink: ['EyeBlinkLeft', 'EyeBlinkRight'],
  // VRoid（Fcl_*）：眉毛、眼睛、嘴都有
  Fcl_BRW_Surprised: ['BrowInnerUp', 'BrowOuterUpLeft', 'BrowOuterUpRight'],
  Fcl_BRW_Angry: ['BrowDownLeft', 'BrowDownRight'],
  Fcl_EYE_Surprised: ['EyeWideLeft', 'EyeWideRight'],
  Fcl_EYE_Joy: ['EyeSquintLeft', 'EyeSquintRight'], // 笑眼，當作瞇眼
  Fcl_EYE_Close_L: ['EyeBlinkLeft'],
  Fcl_EYE_Close_R: ['EyeBlinkRight'],
  Fcl_MTH_A: ['JawOpen'],
  Fcl_MTH_U: ['MouthPucker'],
  Fcl_MTH_O: ['MouthFunnel'],
  Fcl_MTH_Fun: ['MouthSmileLeft', 'MouthSmileRight'],
  Fcl_MTH_Sorrow: ['MouthFrownLeft', 'MouthFrownRight', 'MouthStretchLeft', 'MouthStretchRight'],
  Fcl_MTH_Angry: ['MouthPressLeft', 'MouthPressRight'], // 抿嘴
};
const MAP = MAP_PAIR;
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const names = prim.getExtras().targetNames ?? mesh.getExtras().targetNames ?? [];
    const targets = prim.listTargets();
    const outNames = [];
    const keep = [];
    targets.forEach((t, i) => {
      const key = String(names[i] ?? '').replace(/^blendShape1\./, '').replace(/^.*?(Fcl_)/, '$1');
      const dst = MAP[key];
      if (!dst) {
        prim.removeTarget(t); // 用不到的口型（th、ss、…）丟掉，檔案小一點
        return;
      }
      keep.push([t, dst]);
    });
    // 重排：先全移除再依序加回（含複製）
    for (const [t] of keep) prim.removeTarget(t);
    for (const [t, dst] of keep) {
      dst.forEach((nm, k) => {
        let tt = t;
        if (k > 0) {
          tt = doc.createPrimitiveTarget();
          for (const sem of t.listSemantics()) tt.setAttribute(sem, t.getAttribute(sem));
        }
        prim.addTarget(tt);
        outNames.push(nm);
      });
    }
    prim.setExtras({ ...prim.getExtras(), targetNames: outNames });
    mesh.setExtras({ ...mesh.getExtras(), targetNames: outNames });
    mesh.setWeights(outNames.map(() => 0));
  }
}

fs.mkdirSync(outFile.replace(/[^/]+$/, '') || '.', { recursive: true });
await io.write(outFile, doc);
console.log(`輸出 ${outFile}（${(fs.statSync(outFile).size / 1e6).toFixed(2)} MB）`);
