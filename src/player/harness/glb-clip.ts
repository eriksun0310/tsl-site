/**
 * 烘焙動作的 GLB 播放（開發用）：只用 Three.js 的 AnimationMixer，不經過我們的播放器與反向運動學。
 * ?src=/avatar-trials/baked/xxx.glb&t=1.5 定格；不給 t 就循環播放。window.__ready 為 true 代表可以截圖。
 */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const q = new URLSearchParams(location.search);
const W = 526, H = 394;
const r = new T.WebGLRenderer({ antialias: true });
r.setSize(W, H);
document.body.append(r.domElement);
const scene = new T.Scene();
scene.background = new T.Color('#5a6b66');
scene.add(new T.HemisphereLight(0xffffff, 0x445544, 1.6));
const sun = new T.DirectionalLight(0xffffff, 1.4);
sun.position.set(1, 2, 3);
scene.add(sun);
const cam = new T.PerspectiveCamera(30, W / H, 0.1, 50);
const gltf = await new GLTFLoader().loadAsync(q.get('src')!);
scene.add(gltf.scene);
// 取景：頭到腰（Rocketbox 的 GLB 單位是公分，依頭高換算）
gltf.scene.updateMatrixWorld(true);
let head: T.Object3D | undefined;
gltf.scene.traverse((o) => {
  if (!head && /Bip01_?Head$/.test(o.name)) head = o;
});
const hp = new T.Vector3();
(head ?? gltf.scene).getWorldPosition(hp);
const u = hp.y / 1.7;
cam.near = 0.1 * u;
cam.far = 50 * u;
cam.updateProjectionMatrix();
cam.position.set(hp.x, hp.y - 0.25 * u, hp.z + 2.2 * u);
cam.lookAt(hp.x, hp.y - 0.3 * u, hp.z);
const mixer = new T.AnimationMixer(gltf.scene);
const act = mixer.clipAction(gltf.animations[0]!);
act.play();
const t = q.get('t');
const draw = () => r.render(scene, cam);
if (t !== null) {
  mixer.setTime(Number(t));
  draw();
  (window as unknown as { __ready: boolean }).__ready = true;
} else {
  const c = new T.Clock();
  r.setAnimationLoop(() => {
    mixer.update(c.getDelta());
    draw();
  });
}
