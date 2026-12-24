/**
 * 把 Rocketbox 的 *_facial.fbx ＋ 1024 JPEG 貼圖轉成 GLB（做法同 src/player/tools/convert-avatar.ts）。
 * 執行：npx tsx docs/research/avatar-trials/convert-rocketbox.ts <facial.fbx> <貼圖資料夾> <貼圖前綴> <輸出.glb>
 * 例：... Female_Adult_02_facial.fbx ./dl/Female_Adult_02 f002 public/avatar-trials/rocketbox/female_adult_02/model.glb
 * 貼圖需先用 sips 從 TGA 轉成 1024 JPEG：<前綴>_body_color.jpg、_body_normal.jpg、_head_color.jpg、_head_normal.jpg
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const [FBX_PATH, TEX_DIR, PREFIX, OUT_ARG] = process.argv.slice(2) as [string, string, string, string];
if (!OUT_ARG) throw new Error('參數：facial.fbx 貼圖資料夾 貼圖前綴 輸出.glb');
const OUT = resolve(OUT_ARG);
const PROTO = resolve(TEX_DIR);
const HOST = 'http://convert.local';

function fbxBuffer(): Buffer {
  return readFileSync(FBX_PATH);
}

/** 在瀏覽器裡跑的程式（字串，免得被 Node 的型別檢查） */
const PAGE = `<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"${HOST}/three/build/three.module.js","three/addons/":"${HOST}/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const KEEP = /AK_\\d+_(Brow|EyeBlink|EyeSquint|EyeWide|CheekPuff|JawOpen|MouthClose|MouthFrown|MouthPress|MouthPucker|MouthSmile|MouthRoll|MouthStretch|MouthFunnel)/;
window.run = async () => {
  const buf = await (await fetch('${HOST}/avatar.fbx')).arrayBuffer();
  // FBX 裡的貼圖路徑是 .tga（作者電腦上的路徑），不讀，下面直接換材質
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(() => 'data:image/gif;base64,R0lGODlhAQABAAAAACw=');
  const model = new FBXLoader(manager).parse(buf, '');
  model.name = '${PREFIX}';
  const tl = new THREE.TextureLoader();
  const tex = async (n, srgb, mime) => {
    const t = await tl.loadAsync('${HOST}/proto/' + n);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.userData.mimeType = mime || 'image/jpeg';
    t.name = n.replace(/\\.(jpg|png)$/, '');
    return t;
  };
  const MB = new THREE.MeshStandardMaterial({ name: '${PREFIX}_body', map: await tex('${PREFIX}_body_color.jpg', 1), normalMap: await tex('${PREFIX}_body_normal.jpg'), roughness: 0.75, metalness: 0 });
  const MH = new THREE.MeshStandardMaterial({ name: '${PREFIX}_head', map: await tex('${PREFIX}_head_color.jpg', 1), normalMap: await tex('${PREFIX}_head_normal.jpg'), roughness: 0.6, metalness: 0 });
  // 頭髮、睫毛的透明貼圖（有 alpha 的 PNG）：用 alphaTest 裁掉透明處
  const MO = new THREE.MeshStandardMaterial({ name: '${PREFIX}_opacity', map: await tex('${PREFIX}_opacity_color.png', 1, 'image/png'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 });
  const info = { meshes: [], bones: 0, morphs: [] };
  model.traverse((o) => {
    if (o.isBone) info.bones++;
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const nm = ms.map((m) => (/opacity/i.test(m.name) ? MO : /head/i.test(m.name) ? MH : MB));
    o.material = Array.isArray(o.material) ? nm : nm[0];
    // 頂點色原型沒用到（材質沒開 vertexColors），不匯出
    o.geometry.deleteAttribute('color');
    info.meshes.push(o.name + ':' + ms.map((m) => m.name).join(','));
    if (o.morphTargetDictionary) {
      // 只留眨眼和表情（A6）要用的 ARKit 形狀；其他 150 多個會讓檔案變成 45 MB
      const g = o.geometry;
      const keep = Object.entries(o.morphTargetDictionary).filter(([k]) => KEEP.test(k)).sort((a, b) => a[1] - b[1]);
      g.morphAttributes.position = keep.map(([k, i]) => { const a = g.morphAttributes.position[i]; a.name = k.replace(/^.*AK_\\d+_/, ''); return a; });
      delete g.morphAttributes.normal;
      o.morphTargetDictionary = Object.fromEntries(keep.map(([k], j) => [k.replace(/^.*AK_\\d+_/, ''), j]));
      o.morphTargetInfluences = keep.map(() => 0);
      info.morphs.push(...Object.keys(o.morphTargetDictionary));
    }
  });
  model.animations = [];
  const glb = await new GLTFExporter().parseAsync(model, { binary: true, onlyVisible: false, animations: [] });
  const bytes = new Uint8Array(glb);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { b64: btoa(s), info };
};
window.ready = true;
</script>`;

async function main() {
  const fbx = fbxBuffer();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (m) => console.log('[瀏覽器]', m.text()));
  await page.route(`${HOST}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/' || path === '/index.html') return route.fulfill({ contentType: 'text/html', body: PAGE });
    if (path === '/avatar.fbx') return route.fulfill({ contentType: 'application/octet-stream', body: fbx });
    if (path.startsWith('/three/')) {
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(ROOT, 'node_modules', path)) });
    }
    if (path.startsWith('/proto/')) return route.fulfill({ contentType: 'image/jpeg', body: readFileSync(join(PROTO, path.slice(7))) });
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${HOST}/`);
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  const res = (await page.evaluate(() => (window as unknown as { run: () => Promise<unknown> }).run())) as {
    b64: string;
    info: { meshes: string[]; bones: number; morphs: string[] };
  };
  await browser.close();
  mkdirSync(dirname(OUT), { recursive: true });
  const out = sparsifyMorphs(Buffer.from(res.b64, 'base64'));
  writeFileSync(OUT, out);
  console.log('網格：', res.info.meshes.join(' / '));
  console.log('骨頭數：', res.info.bones, '表情 morph：', res.info.morphs.length, res.info.morphs.join(' '));
  console.log(`寫出 ${OUT}（${(out.length / 1024 / 1024).toFixed(2)} MB）`);
}

/* ---------- GLB 後處理：表情 morph 只存有動到的頂點（glTF sparse accessor） ---------- */

interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  count: number;
  type: string;
  componentType: number;
  sparse?: { count: number; indices: { bufferView: number; componentType: number }; values: { bufferView: number } };
}
interface BufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
}
interface Gltf {
  accessors: Accessor[];
  bufferViews: BufferView[];
  buffers: { byteLength: number }[];
  meshes: { primitives: { targets?: Record<string, number>[] }[] }[];
  images?: { bufferView?: number }[];
}

function sparsifyMorphs(glb: Buffer): Buffer {
  const jsonLen = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8')) as Gltf;
  const binStart = 20 + jsonLen + 8;
  const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen));
  const chunks: Buffer[] = json.bufferViews.map((bv) => bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength));
  const views: BufferView[] = json.bufferViews.map((bv) => ({ ...bv }));
  const morphIds = new Set<number>();
  for (const m of json.meshes) for (const p of m.primitives) for (const t of p.targets ?? []) for (const id of Object.values(t)) morphIds.add(id);
  for (const id of morphIds) {
    const a = json.accessors[id];
    if (!a || a.bufferView === undefined || a.type !== 'VEC3' || a.componentType !== 5126) continue;
    const src = chunks[a.bufferView];
    if (!src) continue;
    const f = new Float32Array(src.buffer.slice(src.byteOffset + (a.byteOffset ?? 0), src.byteOffset + (a.byteOffset ?? 0) + a.count * 12));
    // FBX 匯出的形狀在沒動的頂點也有很小的雜訊：小於最大位移千分之一的當成 0
    const len = (i: number) => Math.hypot(f[i * 3]!, f[i * 3 + 1]!, f[i * 3 + 2]!);
    let max = 0;
    for (let i = 0; i < a.count; i++) max = Math.max(max, len(i));
    const idx: number[] = [];
    for (let i = 0; i < a.count; i++) if (len(i) > max * 1e-3) idx.push(i);
    const ib = Buffer.from(new Uint32Array(idx).buffer);
    const vals = new Float32Array(idx.length * 3);
    idx.forEach((v, j) => vals.set(f.subarray(v * 3, v * 3 + 3), j * 3));
    chunks.push(ib, Buffer.from(vals.buffer));
    views.push({ buffer: 0, byteLength: ib.length }, { buffer: 0, byteLength: vals.byteLength });
    delete a.bufferView;
    delete a.byteOffset;
    a.sparse = { count: idx.length, indices: { bufferView: views.length - 2, componentType: 5125 }, values: { bufferView: views.length - 1 } };
  }
  // 重新排 bufferView：只留還有人用的
  const used = new Set<number>();
  for (const a of json.accessors) {
    if (a.bufferView !== undefined) used.add(a.bufferView);
    if (a.sparse) used.add(a.sparse.indices.bufferView).add(a.sparse.values.bufferView);
  }
  for (const im of json.images ?? []) if (im.bufferView !== undefined) used.add(im.bufferView);
  const remap = new Map<number, number>();
  const outViews: BufferView[] = [];
  const parts: Buffer[] = [];
  let off = 0;
  [...used].sort((x, y) => x - y).forEach((old) => {
    const data = chunks[old]!;
    const v = { ...views[old]!, byteOffset: off, byteLength: data.length };
    remap.set(old, outViews.length);
    outViews.push(v);
    parts.push(data);
    const pad = (4 - (data.length % 4)) % 4;
    if (pad) parts.push(Buffer.alloc(pad));
    off += data.length + pad;
  });
  for (const a of json.accessors) {
    if (a.bufferView !== undefined) a.bufferView = remap.get(a.bufferView)!;
    if (a.sparse) {
      a.sparse.indices.bufferView = remap.get(a.sparse.indices.bufferView)!;
      a.sparse.values.bufferView = remap.get(a.sparse.values.bufferView)!;
    }
  }
  for (const im of json.images ?? []) if (im.bufferView !== undefined) im.bufferView = remap.get(im.bufferView)!;
  json.bufferViews = outViews;
  const newBin = Buffer.concat(parts);
  json.buffers = [{ byteLength: newBin.length }];
  let js = Buffer.from(JSON.stringify(json), 'utf8');
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - (js.length % 4), 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + js.length + 8 + newBin.length, 8);
  const ch = (len: number, type: number) => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(len, 0);
    b.writeUInt32LE(type, 4);
    return b;
  };
  return Buffer.concat([header, ch(js.length, 0x4e4f534a), js, ch(newBin.length, 0x004e4942), newBin]);
}

void main();
