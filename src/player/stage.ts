/**
 * 場景、燈光、參考人形、提示記號、兩台相機（照 reference/prototype/index.html 與 docs/dev-plan.md「原型基準」）。
 *
 * 原型用 three r137（舊燈光模式、沒有色彩管理）。這裡用新版 three，為了畫面一樣：
 * - ColorManagement 關掉：顏色數值照原型直接當成線性值用（engine 載入時設定）
 * - 燈光強度 × π：舊燈光模式會把強度乘 π
 */
import * as T from 'three';
import type { MineCamera } from '@/contracts/content';
import type { DominantHand } from '@/contracts/player';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const LEGACY = Math.PI;

/** 3D 場景用的顏色（three.js 數值；網頁的顏色在 design tokens） */
export const SCENE_COLORS = {
  hemiSky: 0xffffff,
  hemiGround: 0xb3a894,
  ambient: 0xffffff,
  key: 0xfff6ec,
  fill: 0xeaf2ff,
  rim: 0xffffff,
  /** 位置圈、指向箭頭（琥珀） */
  marker: 0xe0a100,
  /** 地板格線（舞台背景「中」） */
  gridCenter: 0x7f8d87,
  grid: 0x717e78,
  /** 參考人形：對方（你）藍、他 橘黃 */
  personYou: 0x2a64c4,
  personHe: 0xc77a12,
} as const;

/** 參考物只在「我的視角」出現（相機圖層） */
export const REF_LAYER = 2;

export interface Person extends T.Group {
  userData: { m: T.MeshLambertMaterial };
}

function person(label: string, color: number): Person {
  const g = new T.Group() as Person;
  const m = new T.MeshLambertMaterial({ color, transparent: true, opacity: 0.6, depthWrite: true });
  const body = new T.Mesh(new T.CylinderGeometry(0.17, 0.14, 0.75, 20), m);
  body.position.y = 1.0;
  g.add(body);
  const legs = new T.Mesh(new T.CylinderGeometry(0.13, 0.1, 0.8, 16), m);
  legs.position.y = 0.4;
  g.add(legs);
  const hd = new T.Mesh(new T.SphereGeometry(0.11, 20, 14), m);
  hd.position.y = 1.52;
  g.add(hd);
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const c = cv.getContext('2d');
  if (c) {
    c.fillStyle = 'rgba(31,42,39,0.78)';
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#fff';
    c.font = 'bold 34px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 128, 33);
  }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthTest: false }));
  sp.scale.set(0.42, 0.105, 1);
  sp.position.y = 1.8;
  g.add(sp);
  g.traverse((o) => o.layers.set(REF_LAYER));
  g.userData.m = m;
  return g;
}

export interface Stage {
  scene: T.Scene;
  camFront: T.PerspectiveCamera;
  camMine: T.PerspectiveCamera;
  grid: T.GridHelper;
  pYou: Person;
  pHe: Person;
  ray: T.Mesh;
  rayHead: T.Mesh;
  ring: T.Mesh;
  dispose(): void;
}

export function createStage(): Stage {
  const scene = new T.Scene();
  // 燈光：正面主光＋側補光＋背後輪廓光，讓對方視角和肩後視角都夠亮
  scene.add(new T.HemisphereLight(SCENE_COLORS.hemiSky, SCENE_COLORS.hemiGround, 1.05 * LEGACY));
  scene.add(new T.AmbientLight(SCENE_COLORS.ambient, 0.3 * LEGACY));
  const sun = new T.DirectionalLight(SCENE_COLORS.key, 1.0 * LEGACY);
  sun.position.set(0.6, 2.4, 2.2);
  scene.add(sun);
  const fill = new T.DirectionalLight(SCENE_COLORS.fill, 0.45 * LEGACY);
  fill.position.set(-2.2, 1.2, 1.4);
  scene.add(fill);
  const rim = new T.DirectionalLight(SCENE_COLORS.rim, 0.55 * LEGACY);
  rim.position.set(0.4, 2.0, -2.6);
  scene.add(rim);

  // 指向箭頭、位置圈
  const rayMat = new T.MeshBasicMaterial({ color: SCENE_COLORS.marker, transparent: true, opacity: 0.9, depthTest: false });
  const rayGeo = new T.CylinderGeometry(0.004, 0.004, 1, 8);
  rayGeo.translate(0, 0.5, 0);
  const ray = new T.Mesh(rayGeo, rayMat);
  ray.renderOrder = 5;
  ray.visible = false;
  scene.add(ray);
  const rayHead = new T.Mesh(new T.ConeGeometry(0.014, 0.035, 12), rayMat);
  rayHead.renderOrder = 5;
  rayHead.visible = false;
  scene.add(rayHead);
  const ring = new T.Mesh(
    new T.RingGeometry(0.022, 0.032, 32),
    new T.MeshBasicMaterial({ color: SCENE_COLORS.marker, transparent: true, opacity: 0.95, side: T.DoubleSide, depthTest: false }),
  );
  ring.renderOrder = 5;
  ring.visible = false;
  scene.add(ring);

  // 參考物（只在「我的視角」出現）：地板格線、前方的對方、旁邊的第三人
  const grid = new T.GridHelper(8, 32, SCENE_COLORS.gridCenter, SCENE_COLORS.grid);
  grid.layers.set(REF_LAYER);
  scene.add(grid);
  const pYou = person('對方（你）', SCENE_COLORS.personYou);
  const pHe = person('他', SCENE_COLORS.personHe);
  scene.add(pYou, pHe);

  const camFront = new T.PerspectiveCamera(36, 4 / 3, 0.05, 20);
  const camMine = new T.PerspectiveCamera(80, 4 / 3, 0.02, 20);
  camMine.layers.enable(REF_LAYER);

  return {
    scene,
    camFront,
    camMine,
    grid,
    pYou,
    pHe,
    ray,
    rayHead,
    ring,
    dispose() {
      scene.traverse((o) => {
        const m = o as T.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mt of mats) {
          (mt as T.MeshBasicMaterial).map?.dispose();
          mt.dispose();
        }
      });
    },
  };
}

export interface CameraInput {
  /** 兩肩中點（世界座標） */
  O: T.Vector3;
  K: number;
  hand: DominantHand;
  mineCamera: MineCamera;
  framing: 'normal' | 'wide';
  nearChest: boolean;
  /** 脖子位置、眼睛相對脖子的位移（「眼睛」鏡頭） */
  neck: T.Vector3;
  eyeOff: T.Vector3;
  /** 慣用手手腕（世界座標）與抬起程度 */
  wrist: T.Vector3 | null;
  raised: number;
}

/** 擺兩台相機（原型 placeCams）。我的視角固定朝前，方向才看得清楚；頭轉向只在對方視角呈現 */
export function placeCameras(s: Stage, c: CameraInput) {
  const { O, K, camFront, camMine } = { ...c, camFront: s.camFront, camMine: s.camMine };
  const sgd = c.hand === 'right' ? 1 : -1;
  const wide = c.framing === 'wide';
  // 手往側邊伸很遠（「他」）：鏡頭拉遠、往伸手那側移，整隻手才在畫面內
  const fx = wide ? -0.2 * sgd : 0;
  const fz = wide ? 1.62 : 1.35;
  camFront.position.copy(O).add(V(fx, 0.02, fz).multiplyScalar(K));
  camFront.lookAt(O.clone().add(V(fx * K, -0.02 * K, 0)));

  if (c.mineCamera === 'shoulder') {
    // 肩後：鏡頭在慣用手那側的肩膀後上方，左右和自己一致，又看得到整條手臂
    camMine.filmOffset = 0;
    camMine.up.set(0, 1, 0);
    camMine.fov = 60;
    camMine.near = 0.05;
    // 手在胸前（「我」）用斜後方稍高看到胸前；指向前方、側邊的用正後方平視
    if (c.nearChest) {
      camMine.position.copy(O).add(V(-0.55 * sgd, 0.46, -0.25).multiplyScalar(K));
      camMine.lookAt(O.clone().add(V(-0.02 * sgd, -0.2, 0.42).multiplyScalar(K)));
    } else {
      camMine.position.copy(O).add(V(-0.36 * sgd, 0.3, -0.7).multiplyScalar(K));
      camMine.lookAt(O.clone().add(V(-0.12 * sgd, -0.08, 0.6).multiplyScalar(K)));
    }
  } else if (c.mineCamera === 'top') {
    camMine.filmOffset = 0;
    camMine.up.set(0, 0, 1);
    camMine.fov = 50;
    camMine.near = 0.02;
    camMine.position.copy(O).add(V(0, 0.7, 0.32).multiplyScalar(K));
    camMine.lookAt(O.clone().add(V(0, -0.15, 0.2).multiplyScalar(K)));
  } else {
    // 眼睛：鏡頭放在眼睛前方，並裁掉鏡頭前 13 公分內的東西，就看不到自己的臉
    camMine.up.set(0, 1, 0);
    camMine.fov = 84;
    camMine.near = 0.13;
    camMine.position.copy(c.neck).add(c.eyeOff);
    const lk = c.neck.clone().add(V(0, -0.32, 0.55).multiplyScalar(K));
    // 視線會稍微跟著慣用手（像學手語時會看自己的手）；往側邊指的不跟
    if (c.wrist) lk.lerp(c.wrist, (wide ? 0 : 0.45) * c.raised);
    camMine.lookAt(lk);
    // 往側邊指：鏡頭不轉向，改成把畫面平移過去，手指才會在畫面上保持水平
    camMine.filmOffset = (wide ? 9 : 0) * c.raised * sgd;
  }
  camMine.updateProjectionMatrix();
}
