/**
 * three.js 的部分（用動態 import 載入，首頁不會帶到 three.js，GOAL C7）。
 * 負責：在容器裡建 canvas、左右手標籤、載入提示；把 timeline 算好的一格畫出來。
 */
import * as T from 'three';
import type { MineCamera } from '@/contracts/content';
import type { DominantHand, ViewId } from '@/contracts/player';
import { v3 } from '@/contracts/pose-helpers';
import { tokens } from '@/design/tokens';
import type { Avatar } from './avatar';
import { loadAvatar } from './avatar';
import { faceHeadOffset, faceMorphWeights } from './expressions';
import type { Arm } from './ik';
import { applyArm, rotWorld, wpos } from './ik';
import type { Stage } from './stage';
import { createStage, placeCameras } from './stage';
import type { Frame } from './timeline';
import { mirrorPose } from './timeline';
import { createSeededRng } from '@/contracts/runtime';
import { measureAvatar } from './measure';

// 原型用 three r137：顏色數值直接當線性值用（沒有色彩管理）
T.ColorManagement.enabled = false;

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export interface RenderInput {
  frame: Frame;
  framing: 'normal' | 'wide';
  nearChest: boolean;
  pending: boolean;
  hand: DominantHand;
  mineCamera: MineCamera;
  /** 時間軸時間（秒）：搖頭、點頭跟著它，同一個 time 畫面一定一樣 */
  time: number;
  /** 動畫時鐘（秒）：呼吸、眨眼、位置圈閃動用；固定畫面時一直是 0 */
  animClock: number;
  deterministic: boolean;
}

interface View {
  id: ViewId;
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  renderer: T.WebGLRenderer;
  cam: T.PerspectiveCamera;
  tags: { right: HTMLDivElement; left: HTMLDivElement };
  overlay: HTMLDivElement;
  ro: ResizeObserver | null;
  w: number;
  h: number;
}

export interface Engine {
  setViews(containers: Partial<Record<ViewId, HTMLElement>>): void;
  load(url: string, onProgress: (p: number) => void): Promise<void>;
  render(input: RenderInput): void;
  /** 載入中／錯誤／動作製作中 的提示文字（空字串 = 不顯示） */
  setOverlay(text: string): void;
  dispose(): void;
}

const NO_WEBGL = '這個瀏覽器無法顯示 3D 畫面，請改用較新的 Chrome、Safari 或 Edge。';

function tagEl(side: 'right' | 'left'): HTMLDivElement {
  const d = document.createElement('div');
  d.textContent = side === 'right' ? '右手' : '左手';
  d.dataset.hand = side;
  Object.assign(d.style, {
    position: 'absolute',
    transform: 'translate(-50%,-100%)',
    padding: `1px ${tokens.space.sm}`,
    borderRadius: tokens.radius.sm,
    fontSize: tokens.font.size.small,
    fontWeight: String(tokens.font.weight.medium),
    lineHeight: String(tokens.font.lineHeight),
    color: tokens.color.ink,
    background: side === 'right' ? tokens.color.right : tokens.color.left,
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    display: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  return d;
}

export function createEngine(): Engine {
  const stage: Stage = createStage();
  const views = new Map<ViewId, View>();
  let avatar: Avatar | null = null;
  let overlayText = '';
  let disposed = false;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const blinkRng = createSeededRng(20261221);
  let nextBlink = 2;
  let blinkStart = -1;

  const fit = (v: View) => {
    const w = v.box.clientWidth;
    const h = v.box.clientHeight;
    if (!w || !h) return;
    v.w = w;
    v.h = h;
    v.renderer.setSize(w, h, false);
    v.cam.aspect = w / h;
    v.cam.updateProjectionMatrix();
  };

  const removeView = (v: View) => {
    v.ro?.disconnect();
    v.renderer.dispose();
    v.canvas.remove();
    v.tags.right.remove();
    v.tags.left.remove();
    v.overlay.remove();
  };

  const makeView = (id: ViewId, box: HTMLElement): View | null => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', id === 'front' ? '對方視角的 3D 畫面' : '我的視角的 3D 畫面');
    canvas.setAttribute('role', 'img');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return null;
    }
    renderer.setPixelRatio(pixelRatio);
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'absolute',
      inset: '0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: tokens.space.lg,
      color: tokens.color.accentInk,
      fontSize: tokens.font.size.small,
      pointerEvents: 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    overlay.dataset.role = 'player-overlay';
    const tags = { right: tagEl('right'), left: tagEl('left') };
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    box.append(canvas, tags.right, tags.left, overlay);
    const v: View = {
      id,
      box,
      canvas,
      renderer,
      cam: id === 'front' ? stage.camFront.clone() : stage.camMine.clone(),
      tags,
      overlay,
      ro: null,
      w: 0,
      h: 0,
    };
    v.cam.layers.mask = id === 'front' ? stage.camFront.layers.mask : stage.camMine.layers.mask;
    fit(v);
    if (typeof ResizeObserver !== 'undefined') {
      v.ro = new ResizeObserver(() => fit(v));
      v.ro.observe(box);
    }
    return v;
  };

  const applyOverlay = () => {
    for (const v of views.values()) {
      v.overlay.textContent = overlayText;
      v.overlay.style.display = overlayText ? 'flex' : 'none';
    }
  };

  const placeTag = (v: View, side: 'right' | 'left', A: Arm, dominant: boolean) => {
    const tag = v.tags[side];
    const p = A.wrist.clone();
    p.y += 0.1;
    p.project(v.cam);
    if (p.z > 1 || p.z < -1 || !v.w) {
      tag.style.display = 'none';
      return;
    }
    const cx = (p.x * 0.5 + 0.5) * v.w;
    const y = (-p.y * 0.5 + 0.5) * v.h;
    // 標籤不要蓋住手：往畫面外側（離中線較遠的那一邊）推開，放在手腕旁邊
    const GAP = 64;
    const x = Math.min(Math.max(cx + (cx < v.w / 2 ? -GAP : GAP), 44), v.w - 44);
    tag.style.display = '';
    tag.style.left = `${x}px`;
    tag.style.top = `${Math.min(Math.max(y + 24, 22), v.h - 14)}px`;
    const text = (side === 'right' ? '右手' : '左手') + (dominant ? '・慣用' : '');
    if (tag.textContent !== text) tag.textContent = text;
  };

  return {
    setViews(containers) {
      for (const [id, v] of views) {
        if (containers[id] !== v.box) {
          removeView(v);
          views.delete(id);
        }
      }
      for (const id of ['front', 'mine'] as ViewId[]) {
        const box = containers[id];
        if (!box || views.has(id)) continue;
        const v = makeView(id, box);
        if (!v) {
          overlayText = NO_WEBGL;
          const msg = document.createElement('div');
          msg.textContent = NO_WEBGL;
          Object.assign(msg.style, { padding: tokens.space.xl, textAlign: 'center', color: tokens.color.accentInk });
          box.append(msg);
          throw new Error(NO_WEBGL);
        }
        views.set(id, v);
      }
      applyOverlay();
    },

    async load(url, onProgress) {
      const a = await loadAvatar(url, onProgress);
      if (disposed) {
        a.dispose();
        return;
      }
      avatar = a;
      // 開發時給烘焙工具取用（只在開發伺服器；正式版不留）
      if (import.meta.env.DEV) (globalThis as { __avatar?: Avatar }).__avatar = a;
      stage.scene.add(a.holder);
    },

    setOverlay(text) {
      if (text === overlayText) return;
      overlayText = text;
      applyOverlay();
    },

    render(inp) {
      if (disposed) return;
      const a = avatar;
      if (a) {
        const { frame } = inp;
        const right = inp.hand === 'right';
        const sg = right ? 1 : -1;
        const clock = inp.deterministic ? 0 : inp.animClock;

        // 參考人物：對方在正前方，「他」在慣用手那側；目前指到的人變亮
        const sgx = right ? -1 : 1;
        stage.pYou.position.set(a.O.x + 0.1 * sgx * a.K, a.floorY, a.O.z + 1.6 * a.K);
        stage.pHe.position.set(a.O.x + sgx * 1.2 * a.K, a.floorY, a.O.z + 1.1 * a.K);
        stage.grid.position.y = a.floorY;
        stage.pYou.userData.m.opacity = frame.referent === 'addressee' ? 0.92 : 0.6;
        stage.pHe.userData.m.opacity = frame.referent === 'third' ? 0.92 : 0.6;

        // 呼吸與微晃（固定畫面時不動）
        const sp = a.bone('spine');
        const ch = a.bone('chest');
        const hd = a.bone('head');
        const q = new T.Quaternion();
        rotWorld(sp, a.restQ.spine, q.setFromEuler(new T.Euler(0.012 * Math.sin(clock * 1.6), 0.01 * Math.sin(clock * 0.5), 0)));
        sp.updateMatrixWorld(true);
        rotWorld(ch, a.restQ.chest, q.setFromEuler(new T.Euler(0.01 * Math.sin(clock * 1.6 + 0.6), 0, 0)));
        ch.updateMatrixWorld(true);
        // 頭：資料裡的轉頭＋表情的搖頭、點頭、往前；左手慣用時左右相反
        const fh = faceHeadOffset(frame.face, inp.time);
        const yaw = (frame.head.yaw + fh.yaw) * sg;
        const pitch = frame.head.pitch + fh.pitch;
        const roll = frame.head.roll * sg;
        const hq = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw);
        hq.multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), pitch));
        hq.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
        rotWorld(hd, a.restQ.head, hq);
        hd.updateMatrixWorld(true);
        a.model.updateMatrixWorld(true);

        // 手臂：timeline 給的是右手慣用者的姿勢；左手慣用時整個鏡像、左右手互換
        if (right) {
          applyArm(a.arms.right, frame.dom, a.O, a.K, frame.domPole, frame.domRaised);
          applyArm(a.arms.left, frame.nonDom, a.O, a.K, frame.nonDomPole, frame.nonDomRaised);
        } else {
          applyArm(a.arms.left, mirrorPose(frame.dom), a.O, a.K, v3.mirrorX(frame.domPole), frame.domRaised);
          applyArm(a.arms.right, mirrorPose(frame.nonDom), a.O, a.K, v3.mirrorX(frame.nonDomPole), frame.nonDomRaised);
        }
        const domArm = right ? a.arms.right : a.arms.left;
        const otherArm = right ? a.arms.left : a.arms.right;
        // 動作檢查（固定畫面才掛）：docs/research/scripts/motion-check/
        if (inp.deterministic) (globalThis as { __measure?: () => unknown }).__measure = () => measureAvatar(a);

        // 表情與眨眼
        let blink = 0;
        if (!inp.deterministic) {
          if (clock > nextBlink && blinkStart < 0) blinkStart = clock;
          if (blinkStart >= 0) {
            const bt = clock - blinkStart;
            blink = bt < 0.08 ? bt / 0.08 : Math.max(0, 1 - (bt - 0.08) / 0.1);
            if (bt > 0.2) {
              blinkStart = -1;
              nextBlink = clock + 2.5 + blinkRng.next() * 3;
            }
          }
          if (clock < blinkStart) blinkStart = -1;
        }
        const mw = faceMorphWeights(frame.face);
        for (const m of a.morphMeshes) {
          const dict = m.morphTargetDictionary!;
          const inf = m.morphTargetInfluences!;
          for (const [k, i] of Object.entries(dict)) {
            let w = mw[k] ?? 0;
            if (k === 'EyeBlinkLeft' || k === 'EyeBlinkRight') w = Math.max(w, blink);
            inf[i] = w;
          }
        }

        // 提示記號
        stage.ray.visible = false;
        stage.rayHead.visible = false;
        stage.ring.visible = false;
        for (const mk of frame.markers) {
          if (mk.kind === 'ring') {
            const p = right ? mk.position : v3.mirrorX(mk.position);
            stage.ring.position.copy(a.O).add(V(p[0], p[1], p[2]).multiplyScalar(a.K));
            stage.ring.scale.setScalar(1 + 0.12 * Math.sin(clock * 10));
            stage.ring.visible = true;
          } else {
            // 從比的那隻手（抬比較高的）食指尖沿食指方向畫
            const arm = frame.nonDomRaised > frame.domRaised + 0.2 ? otherArm : domArm;
            const i2 = wpos(a.bone(`${arm.side}IndexIntermediate`));
            const i3 = wpos(a.bone(`${arm.side}IndexDistal`));
            const dir = i3.clone().sub(i2).normalize();
            const tip = i3.clone().add(dir.clone().multiplyScalar(0.022));
            stage.ray.position.copy(tip);
            stage.ray.scale.set(1, mk.length, 1);
            stage.ray.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
            stage.rayHead.position.copy(tip).add(dir.clone().multiplyScalar(mk.length + 0.017));
            stage.rayHead.quaternion.copy(stage.ray.quaternion);
            stage.ray.visible = true;
            stage.rayHead.visible = true;
          }
        }

        placeCameras(stage, {
          O: a.O,
          K: a.K,
          hand: inp.hand,
          mineCamera: inp.mineCamera,
          framing: inp.framing,
          nearChest: inp.nearChest,
          neck: a.neck,
          eyeOff: a.eyeOff,
          wrist: domArm.wrist,
          raised: frame.domRaised,
        });

        for (const v of views.values()) {
          const src = v.id === 'front' ? stage.camFront : stage.camMine;
          const aspect = v.cam.aspect;
          v.cam.copy(src, false);
          v.cam.aspect = aspect;
          v.cam.updateProjectionMatrix();
          v.renderer.render(stage.scene, v.cam);
          placeTag(v, 'right', a.arms.right, right);
          placeTag(v, 'left', a.arms.left, !right);
        }
      }
    },

    dispose() {
      disposed = true;
      for (const v of views.values()) removeView(v);
      views.clear();
      avatar?.dispose();
      avatar = null;
      stage.dispose();
    },
  };
}

