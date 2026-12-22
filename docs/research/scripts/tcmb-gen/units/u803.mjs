import { P, build, SH, at, mv, sh, circle, seq, pair, mirror, BODY, SHP, OK, dir, follow } from '../common.mjs';
export const viewpoint = '看嘴、耳、眼旁的手：手在臉的哪一側、手形是什麼';
const M = mirror;
const loop = (c, r, u, v, n, loops) => { const o = []; for (let k = 0; k < loops; k++) o.push(...circle(c, r, u, v, n).slice(k ? 1 : 0)); return o; };
export const words = {
  // 看：食指在眼側，向前反覆
  657700: { mv: () => { const a = P([-0.08, 0.15, 0.14], [0, 1, 0.1], [1, 0, 0], 'point'); return build({ path: seq(a, [[0, 0, 0], [0, 0, 0.12], [0, 0, 0], [0, 0, 0.12], [0, 0, 0], [0, 0, 0.12]], 0.22), hold: 0.4 }); }, note: '手形手心方向（掌心朝內）說明未寫，用預設' },
  // 見：二手形（食中併攏）拳心朝下指尖朝前，眼側向前
  657701: { mv: () => { const a = P([-0.08, 0.14, 0.14], [0, 0, 1], [0, -1, 0], 'H'); return build({ path: [{ d: a }, { d: mv(a, [0, 0, 0.18]), dt: 0.5 }], hold: 0.5 }); }, note: '食中併攏或微開說明未寫，用併攏' },
  // 聽：手微彎四指併攏掌心朝前，虎口貼耳側
  658098: { mv: () => { const a = P([-0.14, 0.15, 0.07], [0, 1, 0.3], [0, 0, 1], { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3, spread: 0 }); return build({ path: [{ d: mv(a, [-0.04, 0, 0.05]) }, { d: a, dt: 0.4 }, { d: mv(a, [0.005, 0, -0.005]), dt: 0.3 }], hold: 0.6 }); } },
  // 聽見：食指指尖朝耳移動
  658033: { mv: () => { const a = P([-0.24, 0.17, 0.25], [0.4, 0, -1], [0, -1, 0], 'point'); return build({ path: [{ d: a }, { d: at(a, [-0.17, 0.16, 0.12]), dt: 0.5 }], hold: 0.6 }); } },
  // 噤聲：二手形指尖朝上，置嘴前
  657714: { mv: () => { const a = P([-0.01, 0.05, 0.21], [0, 1, 0], [0, 0, -1], 'H'); return build({ path: [{ d: mv(a, [-0.04, -0.03, 0.1]) }, { d: a, dt: 0.4 }], hold: 0.7 }); }, note: '手心方向說明未寫，用朝向自己' },
  // 噤口：雙手二手形，拳心相對，手指在嘴前交叉
  657715: { hands: 'two', mv: () => { const a = P([-0.03, 0.04, 0.22], [0.6, 1, 0], [1, 0, 0], 'H'); return build({ path: [{ ...pair(mv(a, [-0.08, 0, 0.08])) }, { ...pair(a), dt: 0.45 }], hold: 0.7 }); } },
  // 找：錢手形掌心朝外在眼前劃圓
  657755: { mv: () => { const c = [-0.05, 0.08, 0.24]; const a = P(c, [0, 1, 0.2], [0, 0, 1], OK); return build({ path: loop(c, 0.04, [1, 0, 0], [0, 1, 0], 8, 2).map((p, i) => ({ d: at(a, p), dt: 0.1 })), hold: 0.4, face: [[0, 'question-yn', 0.5]] }); }, note: '手指朝上是猜的' },
  // 話：食指橫置嘴前，邊轉邊向前
  657819: { mv: () => { const a = P([-0.01, 0.05, 0.18], [1, 0, 0.2], [0, -1, 0], 'point'); const pts = circle([-0.01, 0.05, 0.18], 0.025, [1, 0, 0], [0, 1, 0], 10).map((p, i) => [p[0], p[1], 0.18 + i * 0.015]); const more = circle([-0.01, 0.05, 0.33], 0.025, [1, 0, 0], [0, 1, 0], 6).slice(1); return build({ path: [...pts, ...more].map((p) => ({ d: at(a, p), dt: 0.1 })), hold: 0.4 }); }, note: '轉動只做手的位置畫圓，食指本身沒翻轉；橫置方向用指尖朝左' },
  // 字：右手指尖輕觸左手指節、再掌心
  657836: { hands: 'two', mv: () => { const n = M(P([-0.05, -0.1, 0.28], [0, 0.1, 1], [0, 1, 0], 'flat')); const d = P([0.04, -0.01, 0.36], [0, -1, 0.3], [0, -1, 0], { thumb: 0.4, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5, spread: 0.6 }); const k = mv(d, [0, 0, 0.07]), p = mv(d, [0, 0, -0.04]); return build({ path: [{ d: k, n }, { d: mv(k, [0, 0.03, 0]), n, dt: 0.2 }, { d: k, n, dt: 0.15 }, { d: mv(p, [0, 0.03, 0]), n, dt: 0.35 }, { d: p, n, dt: 0.15 }, { d: mv(p, [0, 0.03, 0]), n, dt: 0.15 }], hold: 0.4 }); }, note: '左手手心朝上平伸是猜的（說明沒寫）' },
  // 手語：雙手五指直伸掌心朝內，相互繞圈
  657813: { mv: () => { const c = [-0.1, -0.05, 0.3]; const a = P(c, [0, 1, 0.2], [1, 0, 0], 'open'); return build({ path: loop(c, 0.05, [0, 0, 1], [0, 1, 0], 8, 2).map((p) => ({ ...pair(at(a, p)), dt: 0.12 })), hold: 0.4 }); }, hands: 'two', note: '繞圈方向（兩手鏡像同向滾動）是猜的' },
  // 敘述：一手掌心朝上平置；另一手九手形用四指尖點掌心
  657821: { hands: 'two', mv: () => { const n = M(P([-0.08, -0.1, 0.3], [0, 0, 1], [0, 1, 0], 'flat')); const f = { thumb: 0, index: 0.2, middle: 0.2, ring: 0.2, pinky: 0.2, spread: 0 }; const d = P([0.04, 0.0, 0.3], [0, -1, 0.3], [1, 0, 0], f); return build({ path: [0, 1, 0, 1, 0, 1].map((k, i) => ({ d: mv(d, [0, -0.025 * k, 0]), n, dt: 0.2 })), hold: 0.4 }); } },
  // 宣布：雙手虛握嘴前拳心向外，同時向前並張開
  657834: { mv: () => { const a = P([-0.04, 0.05, 0.2], [0, 1, 0.3], [0, 0, 1], 'O'); const b = sh(mv(a, [-0.08, 0, 0.2]), 'open'); return build({ path: [{ ...pair(a) }, { ...pair(b), dt: 0.4 }], hold: 0.6 }); }, hands: 'two' },
  // 通知：雙手虛握向外並張開
  658038: { mv: () => { const a = P([-0.07, -0.08, 0.25], [0, 1, 0.3], [0, 0, 1], 'O'); const b = sh(mv(a, [-0.1, 0.0, 0.18]), 'open'); return build({ path: [{ ...pair(a) }, { ...pair(b), dt: 0.4 }], hold: 0.6 }); }, hands: 'two', note: '起點在胸前是猜的，掌心朝前是猜的' },
  // 爆料：雙手虛握拳心朝上嘴前，向外並張開
  658195: { mv: () => { const a = P([-0.04, 0.05, 0.2], [0, 0.2, 1], [0, 1, 0], 'O'); const b = sh(mv(a, [-0.08, -0.02, 0.2]), 'open'); return build({ path: [{ ...pair(a) }, { ...pair(b), dt: 0.4 }], hold: 0.6 }); }, hands: 'two' },
  // 打電話：民手形（拇指小指）在耳旁，另一手握拳在身前轉動
  657897: { hands: 'two', mv: () => { const y = P([-0.13, 0.12, 0.08], [0.1, 0.5, 0.3], [1, 0, 0], 'Y'); const c = [-0.12, -0.14, 0.3]; const pts = loop(c, 0.04, [0, 0, 1], [0, 1, 0], 6, 3); const f = P(c, [0, 0.3, 1], [1, 0, 0], 'fist'); return build({ path: pts.map((p, i) => ({ d: y, n: M(at(f, p)), dt: i ? 0.09 : 0 })), hold: 0.4 }); }, note: '轉動平面（手搖把繞側向軸）是猜的' },
  // 講電話：民手形在耳旁（話筒），另一手食指在口前前後晃
  658035: { hands: 'two', mv: () => { const y = P([-0.13, 0.12, 0.08], [0.1, 0.5, 0.3], [1, 0, 0], 'Y'); const f = P([-0.03, 0.04, 0.22], [0.3, 0.1, 1], [1, 0, 0], 'point'); return build({ path: [0, 1, 0, 1, 0, 1].map((k, i) => ({ d: y, n: M(mv(f, [0, 0, 0.07 * k])), dt: i ? 0.2 : 0 })), hold: 0.4 }); } },
  // 對談：雙手相對虛握，彈開成五指箕張，兩次
  657690: { hands: 'two', mv: () => { const a = P([-0.1, -0.05, 0.3], [0, 1, 0.3], [1, 0, 0], 'O'); const o = sh(a, 'open'); return build({ path: [{ ...pair(a) }, { ...pair(o), dt: 0.2 }, { ...pair(a), dt: 0.3 }, { ...pair(o), dt: 0.2 }], hold: 0.5 }); } },
  // 因為：雙手錢手形，掌心相對，一手三指朝前一手朝上，兩手反向轉動
  657705: { hands: 'two', mv: () => { const p = (a, y) => [0, Math.sin(a), Math.cos(a)]; const steps = [0, 1, 2, 3].map((k) => ({ r: k * 0.9, l: Math.PI / 2 - k * 0.9 })); const base = P([-0.04, -0.05, 0.3], [0, 0, 1], [1, 0, 0], OK); return build({ path: steps.map((s, i) => ({ d: dir(base, p(s.r)), n: M(dir(base, p(s.l))), dt: i ? 0.25 : 0 })), hold: 0.5 }); }, note: '轉動角度與圈數是猜的（轉一圈弱）' },
  // 有名：一手張指掌心朝外；另一手拇指按在其掌心，一起向外
  658099: { hands: 'two', mv: () => { const n = M(P([-0.08, -0.04, 0.3], [0, 1, 0.1], [0, 0, 1], 'open')); const d = P([-0.02, -0.04, 0.36], [0.5, 0.2, -1], [0, -1, 0], 'thumb'); return build({ path: [{ d, n }, { d: mv(d, [-0.03, 0.02, 0.18]), n: M(mv(P([-0.08, -0.04, 0.3], [0, 1, 0.1], [0, 0, 1], 'open'), [0.03, 0.02, 0.18])), dt: 0.5 }], hold: 0.5 }); }, note: '拇指朝向掌心的角度是猜的' },
};
