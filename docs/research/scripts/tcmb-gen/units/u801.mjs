import { P, build, SH, at, mv, sh, pair, mirror, circle, seq, touchAt, BODY, follow, SHP, trace } from '../common.mjs';
export const viewpoint = '看手貼在頭、臉、身體哪裡';
const FIVE = { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0, spread: 1 };
// 臉部：維持一段時間再放掉
const F = (e, w, ch, len = 1.2) => [[-0.2, e, w, ch], [0.2, e, w, ch], [len, e, w, ch], [len + 0.4, e, 0, ch]];
export const words = {
  // 頭：食指指頭
  657771: { mv: () => {
    const t = touchAt(BODY.temple, { shape: 'point', dir: [0.4, 0, -1], len: 0.11 });
    return build({ path: [{ d: mv(t, [0, 0, 0.06]) }, { d: t, dt: 0.3 }, { d: mv(t, [0, 0, 0.02]), dt: 0.2 }, { d: t, dt: 0.2 }], hold: 0.5 });
  }, note: '指頭的哪個點（額頭）猜的' },
  // 頭部：食指繞頭一圈
  657869: { mv: () => {
    const pts = circle([-0.0, 0.17, 0.2], 0.15, [1, 0, 0], [0, 1, 0], 10, Math.PI / 2, false);
    return build({ path: trace(P([0, 0, 0], [0, 0.2, -0.8], [1, 0, 0], 'point'), pts, 0.16), hold: 0.4 });
  }, note: '繞圈的平面（臉前）猜的' },
  // 全身：手掌掌心朝內，沿身體繞一周
  657761: { mv: () => {
    const pts = circle([-0.0, -0.1, 0.25], 0.27, [1, 0, 0], [0, 1, 0], 12, Math.PI / 2, false);
    return build({ path: trace(P([0, 0, 0], [0, 1, 0], [0, 0, -1], 'flat'), pts, 0.15), hold: 0.4 });
  }, note: '繞行路線（身前一圈）猜的' },
  // 胖：雙手同手形（五指彎曲）在頰旁、掌心相對，略向外移，鼓頰
  657692: { mv: () => {
    const a = P([-0.13, 0.06, 0.13], [0, 1, 0.2], [1, 0, 0], SHP.claw);
    return build({ path: [{ ...pair(mv(a, [0.03, 0, 0])) }, { ...pair(mv(a, [-0.03, 0, 0.0])), dt: 0.5 }], hold: 0.6, face: F('happy', 0.2, { mouth: 'puffed' }, 1.2) });
  } },
  // 削瘦：雙手貼頰由上往下撫，吸頰
  657767: { mv: () => {
    // 手掌貼在臉頰外面（x、z 離開臉），由臉頰往下撫到下巴
    const a = P([-0.12, 0.0, 0.15], [0.3, 1, 0], [1, 0, 0.3], 'flat');
    return build({ path: [{ ...pair(a) }, { ...pair(mv(a, [0.02, -0.1, 0.0])), dt: 0.5 }], hold: 0.5, face: F('sad', 0.3, { mouth: 'pursed' }, 1.2) });
  }, note: '說明有吸頰，角色沒有這個臉部形狀，只用嘟嘴近似' },
  // 滿臉皺紋：雙手貼頰，收攏五指；吸頰嘟嘴
  657768: { mv: () => {
    const a = P([-0.1, 0.1, 0.11], [0.3, 1, 0], [1, 0, 0.3], 'flat');
    const c = sh(a, { thumb: 0.5, index: 0.8, middle: 0.8, ring: 0.8, pinky: 0.8, spread: 0 });
    return build({ path: [{ ...pair(a) }, { ...pair(a), dt: 0.2 }, { ...pair(c), dt: 0.5 }], hold: 0.5, face: F('sad', 0.3, { mouth: 'pursed' }, 1.2) });
  }, note: '吸頰角色沒有，只用嘟嘴近似' },
  // 豐腴：雙手同手形在頰旁，掌心相對，向外移
  657770: { mv: () => {
    const a = P([-0.12, 0.05, 0.13], [0, 1, 0.1], [1, 0, 0], SHP.claw);
    return build({ path: [{ ...pair(mv(a, [0.03, 0, 0])) }, { ...pair(mv(a, [-0.05, 0, 0])), dt: 0.5 }], hold: 0.6, face: F('happy', 0.2, { mouth: 'puffed' }, 1.2) });
  } },
  // 皺紋：一手五指微曲置臉上，收攏五指；皺眉嘟嘴
  657773: { mv: () => {
    const a = P([-0.06, 0.1, 0.14], [0.3, 1, 0], [0.2, 0, -1], SHP.claw);
    const c = sh(a, { thumb: 0.6, index: 0.9, middle: 0.9, ring: 0.9, pinky: 0.9, spread: 0 });
    return build({ path: [{ d: a }, { d: a, dt: 0.2 }, { d: c, dt: 0.5 }], hold: 0.5, face: F('sad', 0.3, { mouth: 'pursed', brows: -0.8 }, 1.2) });
  } },
  // 漂亮：手掌併攏、掌心朝內，在臉前反覆斜劃
  657769: { mv: () => {
    // 手在臉前斜劃（指尖不過頭頂）：手腕在嘴到鼻的高度，幅度縮小
    const a = P([-0.05, -0.03, 0.25], [0.3, 1, 0], [0, 0, -1], 'flat');
    const d1 = [[-0.03, 0.03, 0], [0.1, -0.08, 0], [-0.1, 0.08, 0], [0.1, -0.08, 0], [-0.1, 0.08, 0]];
    return build({ path: seq(a, d1, 0.2), hold: 0.4, face: F('happy', 0.4, undefined, 1.4) });
  }, note: '斜劃的方向和範圍猜的' },
  // 矮：手掌曲掌、掌心朝下，向下至低於頭
  657979: { mv: () => {
    const a = P([-0.1, 0.2, 0.3], [0, -0.1, 1], [0, -1, 0], SH.bent);
    return build({ path: [{ d: a }, { d: mv(a, [0, -0.32, 0]), dt: 0.5 }], hold: 0.6 });
  } },
  // 矮；孩童：手張開、掌心朝下，向下輕壓數次
  658096: { mv: () => {
    const a = P([-0.12, -0.05, 0.3], [0, 0, 1], [0, -1, 0], FIVE);
    return build({ path: seq(a, [[0, 0.04, 0], [0, -0.03, 0], [0, 0.04, 0], [0, -0.03, 0], [0, 0.04, 0], [0, -0.03, 0]], 0.2), hold: 0.5 });
  } },
  // 長壽：雙拳上下交疊在下巴下，上下拉開、五指張開
  658100: { mv: () => {
    const d = P([-0.02, 0.03, 0.15], [0, 0, 1], [0, -1, 0], 'fist');
    const n = P([0.02, -0.03, 0.15], [0, 0, 1], [0, 1, 0], 'fist');
    return build({ path: [{ d, n }, { d, n, dt: 0.3 }, { d: sh(mv(d, [0, 0.0, 0.03]), FIVE), n: sh(mv(n, [0, -0.12, 0.03]), FIVE), dt: 0.5 }], hold: 0.6 });
  }, note: '誰往下拉開（上手貼下巴不動、下手下拉）猜的' },
  // 生病：一手張指、掌心朝外，手背貼額頭
  658094: { mv: () => {
    // 手背貼額頭：手只蓋在額頭（不蓋眼睛），手背離額頭表面一點點
    const a = P([-0.12, 0.22, 0.19], [1, 0.15, 0], [0, 0, 1], FIVE);
    return build({ path: [{ d: mv(a, [0, 0, 0.05]) }, { d: a, dt: 0.4 }, { d: mv(a, [0, 0, 0.01]), dt: 0.3 }], hold: 0.7, face: F('sad', 0.4, undefined, 1.2), elbow: [-0.3, -1, 0.4] });
  }, note: '手指朝向（朝對側）猜的' },
  // 死：一手食指朝前抵住另一手腕；另一手掌心朝上，翻腕使掌心朝下
  657907: { mv: () => {
    const n = P([0.05, -0.14, 0.24], [-0.4, 0.1, 1], [0, 0, -1], 'point');
    const d0 = P([-0.04, -0.1, 0.36], [0, 0.1, 1], [0, 1, 0], 'flat');
    const d1 = P([-0.04, -0.12, 0.36], [0, -0.6, 1], [0, -1, 0], 'flat');
    return build({ path: [{ d: d0, n }, { d: d0, n, dt: 0.4 }, { d: d1, n, dt: 0.5 }], hold: 0.7 });
  }, note: '手腕位置與指尖相抵的細節猜的；食指手是輔助手' },
  // 發抖：雙手握拳、拳心相對，手肘貼身側，抖動
  657915: { mv: () => {
    const a = P([-0.1, -0.18, 0.16], [0, 0.3, 1], [1, 0, 0], 'fist');
    const sh2 = [[0, 0, 0], [0.015, 0.01, 0], [-0.015, -0.01, 0], [0.015, 0.01, 0], [-0.015, -0.01, 0], [0.015, 0.01, 0], [-0.015, -0.01, 0], [0, 0, 0]];
    return build({ path: seq(a, sh2, 0.07, true), hold: 0.4, face: F('surprised', 0.3, undefined, 1.0) });
  } },
  // 死翹翹：一手食指朝上，反覆屈指
  657894: { mv: () => {
    const a = P([-0.08, -0.12, 0.3], [0, 1, 0.2], [1, 0, 0], 'point');
    const h = sh(a, SH.hook);
    return build({ path: [{ d: a }, { d: h, dt: 0.2 }, { d: a, dt: 0.2 }, { d: h, dt: 0.2 }, { d: a, dt: 0.2 }, { d: h, dt: 0.2 }], hold: 0.4 });
  } },
};
