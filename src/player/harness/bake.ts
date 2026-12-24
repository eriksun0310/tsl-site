/**
 * 烘焙：把播放器目前載入的動作，逐格取樣骨架，輸出成帶動畫的 GLB（開發用）。
 * 在測試頁加 ?bake=1 後，於頁面執行 await window.__bake(30) 取得 base64 的 GLB。
 * 取樣的是播放器算好的骨頭旋轉（含反向運動學、頭、臉的 morph），所以 GLB 播放不需要再算。
 */
import * as T from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

interface Win {
  __player: { seek(t: number): void; getState(): { duration?: number } };
  __clock: { tick(ms: number): void };
  __avatar?: { model: T.Object3D; holder: T.Group };
  __bake?: (fps: number, duration: number) => Promise<string>;
}
const w = window as unknown as Win;

w.__bake = async (fps, duration) => {
  const av = w.__avatar;
  if (!av) throw new Error('角色尚未載入');
  const bones: T.Bone[] = [];
  av.model.traverse((o) => {
    if ((o as T.Bone).isBone) bones.push(o as T.Bone);
  });
  const morphMeshes: T.Mesh[] = [];
  av.model.traverse((o) => {
    const m = o as T.Mesh;
    if (m.isMesh && m.morphTargetInfluences?.length && m.name) morphMeshes.push(m);
  });
  const n = Math.floor(duration * fps) + 1;
  const times: number[] = [];
  const q = new Map<T.Bone, number[]>(bones.map((b) => [b, []]));
  const p = new Map<T.Bone, number[]>(bones.map((b) => [b, []]));
  const mo = new Map<T.Mesh, number[]>(morphMeshes.map((m) => [m, []]));
  for (let i = 0; i < n; i++) {
    const t = i / fps;
    w.__player.seek(t);
    w.__clock.tick(0);
    await new Promise((r) => setTimeout(r, 10));
    times.push(t);
    for (const b of bones) {
      q.get(b)!.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      p.get(b)!.push(b.position.x, b.position.y, b.position.z);
    }
    for (const m of morphMeshes) mo.get(m)!.push(...(m.morphTargetInfluences as number[]));
  }
  const tracks: T.KeyframeTrack[] = [];
  for (const b of bones) {
    tracks.push(new T.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, q.get(b)!));
    tracks.push(new T.VectorKeyframeTrack(`${b.name}.position`, times, p.get(b)!));
  }
  for (const m of morphMeshes) tracks.push(new T.NumberKeyframeTrack(`${m.name}.morphTargetInfluences`, times, mo.get(m)!));
  const clip = new T.AnimationClip('sign', duration, tracks);
  const buf = (await new GLTFExporter().parseAsync(av.model, { binary: true, animations: [clip] })) as ArrayBuffer;
  let s = '';
  const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
