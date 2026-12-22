import { P, build, SH, SHP, at, mv, sh, circle, pair, mirror, OK, touchAt, BODY } from '../common.mjs';
export const viewpoint = '看手的位置（太陽穴、頭側、身前遠近）和手指怎麼收、怎麼伸';
// 五指箕張（稍彎）與「由拇指起依序收握 k 指」
const SP = { thumb: 0.1, index: 0.1, middle: 0.1, ring: 0.1, pinky: 0.1, spread: 1 };
const cl = (k) => ({ thumb: k >= 1 ? 1 : 0.1, index: k >= 2 ? 1 : 0.1, middle: k >= 3 ? 1 : 0.1, ring: k >= 4 ? 1 : 0.1, pinky: k >= 5 ? 1 : 0.1, spread: k >= 5 ? 0 : 0.8 });
const BENT = [0.9, 0.9, 0.4];
const HOOKED = { thumb: 1, index: 0, middle: 0, ring: 1, pinky: 1, spread: 0 };
const THREE = { thumb: 1, index: 0, middle: 0, ring: 0, pinky: 1, spread: 0.15 };
const SIX = { thumb: 0, index: 0, middle: 1, ring: 1, pinky: 1 };
const RING_OK = { thumb: 0.55, index: [1, 1.1, 0.5], middle: 1, ring: 1, pinky: 1 };
export const words = {
  // 節日：雙手上下相疊，五指箕張，同時自拇指依序逐一收握
  657687: { mv: () => { const u = P([-0.03, -0.03, 0.3], [0, 0.2, 1], [0, -1, 0], cl(0)); const l = P([0.03, -0.11, 0.3], [0, 0.2, 1], [0, 1, 0], cl(0)); const f = (k, dt) => ({ d: sh(u, cl(k)), n: sh(mirror(l), cl(k)), dt }); return build({ path: [f(0, 0), f(1, 0.3), f(2, 0.3), f(3, 0.3), f(4, 0.3), f(5, 0.3)], hold: 0.4 }); }, note: '說明只寫「上下相疊」，上手掌心朝下、下手掌心朝上是猜的；上手用右手' },
  // 之後：一手掌心朝內置於遠處；另一手掌心朝外，輕拍其手掌後向前移動
  657731: { mv: () => { const n = P([0.04, 0.0, 0.42], [0, 1, 0.1], [0, 0, -1], 'flat'); const d = P([0.02, -0.0, 0.34], [0, 1, 0.1], [0, 0, 1], 'flat'); return build({ path: [{ d: mv(d, [0, 0, -0.06]), n }, { d, n, dt: 0.25 }, { d: mv(d, [0, 0, -0.04]), n, dt: 0.2 }, { d, n, dt: 0.2 }, { d: mv(d, [-0.1, 0.0, 0.1]), n, dt: 0.4 }], hold: 0.4 }); }, note: '手指朝上、遠手在前是猜的；「向前移動」做成往前並稍往右繞過遠手' },
  // ...之前：一手五指彎曲、四指併攏，掌心朝上，向內一拉
  657921: { mv: () => { const a = P([-0.04, -0.1, 0.4], [0, 0.1, 1], [0, 1, 0], { thumb: 0.4, index: BENT, middle: BENT, ring: BENT, pinky: BENT, spread: 0 }); return build({ path: [{ d: a }, { d: mv(a, [0, 0, -0.2]), dt: 0.4 }], hold: 0.5 }); } },
  // 將近：一手五指直伸微併指尖朝前置於偏側；另一手九手形（四指彎成直角）以指尖逼近其掌心
  657686: { mv: () => { const n = P([0.1, -0.06, 0.3], [0, 0.1, 1], [-1, 0, 0], 'flat'); const d = P([-0.12, -0.06, 0.3], [0, 0.1, 1], [1, 0, 0], { thumb: 0.3, index: [1.5, 0, 0], middle: [1.5, 0, 0], ring: [1.5, 0, 0], pinky: [1.5, 0, 0], spread: 0 }); return build({ path: [{ d: mv(d, [-0.1, 0, 0]), n }, { d: mv(d, [-0.03, 0, 0]), n, dt: 0.5 }, { d: mv(d, [0, 0, 0]), n, dt: 0.3 }], hold: 0.5 }); }, note: '九手形的彎折方向（朝掌心側）和遠近是猜的' },
  // 還沒：一手五指併攏、曲掌，指尖朝下，重複畫弧數次
  657976: { mv: () => { const a = P([-0.12, -0.0, 0.3], [0, -1, 0.4], [0, 0, -1], { thumb: 0.3, index: 0.35, middle: 0.35, ring: 0.35, pinky: 0.35, spread: 0 }); const pts = []; for (let i = 0; i < 3; i++) { pts.push(mv(a, [0, 0, 0]), mv(a, [0.07, 0.04, 0]), mv(a, [0.14, 0, 0])); pts.push(mv(a, [0.07, 0.04, 0])); } pts.push(a); return build({ path: pts.map((p, i) => ({ d: p, dt: i ? 0.14 : 0 })), hold: 0.3, elbow: [-0.7, 0.2, 0.2] }); }, note: '弧的大小、掌心朝向（朝身體）是猜的' },
  // 現在：雙手十指箕張，於身前同時微微下壓數次
  658052: { mv: () => { const a = P([-0.1, -0.04, 0.3], [0, 0.2, 1], [0, -1, 0], SHP.claw); return build({ path: [0, 1, 2, 3].flatMap((i) => [{ ...pair(a), dt: i ? 0.2 : 0 }, { ...pair(mv(a, [0, -0.05, 0])), dt: 0.2 }]), hold: 0.4 }); } },
  // 等等：一手手背輕觸下巴數次
  658071: { mv: () => { const a = P([-0.02, -0.02, 0.19], [0.3, 0.8, 0.1], [0, 0, 1], 'flat'); return build({ path: [0, 1, 2, 3].flatMap((i) => [{ d: mv(a, [0, 0, 0.04]), dt: i ? 0.15 : 0 }, { d: a, dt: 0.15 }]), hold: 0.4 }); }, note: '手指朝左上是猜的' },
  // 古：食指尖輕點額頭後，向外畫弧並翻腕使拳心朝上，置於頭頂
  657962: { mv: () => { const t = touchAt(BODY.forehead, { palm: [0, -1, 0], len: 0.08 }); const m = P([-0.2, 0.26, 0.16], [-0.2, 0.2, 1], [-0.4, 0, 1], 'point'); const e = P([-0.1, 0.4, 0.08], [0, 0.1, 1], [0, 1, 0], 'point'); return build({ path: [{ d: mv(t, [0, 0, -0.02]) }, { d: t, dt: 0.2 }, { d: mv(t, [0, 0, -0.02]), dt: 0.2 }, { d: m, dt: 0.3 }, { d: e, dt: 0.3 }], hold: 0.5, elbow: [-0.5, -0.5, 0.5] }); }, note: '頭頂的位置和手指朝向是猜的' },
  // 常常：兩手食指分置頭側，拳心朝下、指尖朝頭，同時於頭側畫圓數次
  658115: { mv: () => { const a = P([-0.2, 0.18, 0.08], [1, 0, 0.1], [0, -1, 0], 'point'); const pts = [...circle([-0.2, 0.18, 0.08], 0.04, [0, 1, 0], [0, 0, 1], 8), ...circle([-0.2, 0.18, 0.08], 0.04, [0, 1, 0], [0, 0, 1], 8)]; return build({ path: pts.map((p, i) => ({ ...pair(at(a, p)), dt: i ? 0.1 : 0 })), hold: 0.3 }); }, note: '畫圓方向、手離頭的距離是猜的' },
  // 偶爾：一手五指箕張掌心朝下，向下一壓同時收握成只剩食指；移到對側再一次
  657862: { mv: () => { const a = P([-0.1, 0.0, 0.3], [0, 0.1, 1], [0, -1, 0], SP); const b = (x, s, y = 0) => at(a, [x, y, 0.3], s); return build({ path: [{ d: b(-0.1, SP) }, { d: b(-0.1, 'point', -0.07), dt: 0.3 }, { d: b(0.02, SP), dt: 0.3 }, { d: b(0.06, 'point', -0.07), dt: 0.3 }], hold: 0.5 }); } },
  // 一天：食指尖輕點太陽穴後向前平移
  658184: { mv: () => { const t = touchAt(BODY.temple, { dir: [1, 0, -0.2], palm: [0, 0, 1], len: 0.06 }); return build({ path: [{ d: mv(t, [-0.03, 0, 0]) }, { d: t, dt: 0.2 }, { d: mv(t, [-0.02, 0, 0.14]), dt: 0.4 }], hold: 0.5 }); } },
  // 一個月：握拳拳心輕貼臉頰，拳頭向前移動同時彈伸食指
  658167: { mv: () => { const a = P([-0.1, 0.06, 0.12], [0.2, 0.2, 1], [1, 0, 0.2], 'fist'); return build({ path: [{ d: mv(a, [-0.03, 0, 0]) }, { d: a, dt: 0.25 }, { d: sh(mv(a, [-0.03, 0.0, 0.16]), 'point'), dt: 0.35 }], hold: 0.5 }); } },
  // 一個禮拜：食指輕觸太陽穴後向前移動，同時伸直拇指及中指
  657846: { mv: () => { const t = touchAt(BODY.temple, { dir: [1, 0, -0.2], palm: [0, -1, 0], len: 0.1 }); return build({ path: [{ d: mv(t, [-0.03, 0, 0]) }, { d: t, dt: 0.2 }, { d: sh(mv(t, [-0.02, 0, 0.14]), SHP.tif), dt: 0.4 }], hold: 0.5, elbow: [-0.4, -1, 0.3] }); }, note: '「天」＋「七」，七的手形用拇指食指中指伸直（說明只寫伸直拇指及中指）' },
  // 幾天：食指抵太陽穴，再依序伸直中指、無名指、小指
  657855: { mv: () => { const t = touchAt(BODY.temple, { dir: [1, 0, -0.2], palm: [0, -1, 0], len: 0.11 }); const s = [SH.point, HOOKED, THREE, { thumb: 1, index: 0, middle: 0, ring: 0, pinky: 0, spread: 0.3 }]; return build({ path: [{ d: mv(t, [-0.02, 0, 0]) }, ...s.map((x, i) => ({ d: sh(t, x), dt: i ? 0.3 : 0.2 }))], hold: 0.5, elbow: [-0.4, -1, 0.3] }); } },
  // 兩年：呂手形（拇指食指成圈、餘三指收握，掌心朝對側）；另一手二手形中指點圈處，繞圈後回原處
  657833: { mv: () => { const n = P([0.05, -0.06, 0.3], [0, 0.3, 1], [-1, 0, 0], RING_OK); const tip = [0.0, -0.01, 0.34]; const d = P(tip, [0.8, 0.2, 0.4], [0, 0, -1], SH.H); const r = 0.05; const c = [tip[0] - r, tip[1], tip[2]]; const pts = circle(c, r, [1, 0, 0], [0, 1, 0], 8); return build({ path: [{ d: mv(d, [-0.05, 0, 0.0]), n }, { d, n, dt: 0.3 }, ...pts.map((p) => ({ d: at(d, p), n, dt: 0.12 })), { d, n, dt: 0.15 }], hold: 0.5 }); }, note: '繞圈的平面和方向是猜的' },
  // 三年：呂手形橫置、掌心朝內；另一手三手形繞其手指一圈後，中指尖置於圈處
  658192: { mv: () => { const n = P([0.06, -0.06, 0.3], [-1, 0.2, 0.2], [0, 0, -1], RING_OK); const tip = [-0.01, -0.02, 0.34]; const d = P(tip, [0.8, 0.2, 0.4], [0, 0, -1], THREE); const r = 0.05; const c = [tip[0] - r, tip[1], tip[2]]; const pts = circle(c, r, [1, 0, 0], [0, 1, 0], 8); return build({ path: [{ d: mv(d, [-0.05, 0, 0]), n }, ...pts.map((p, i) => ({ d: at(d, p), n, dt: i ? 0.12 : 0.3 })), { d, n, dt: 0.15 }], hold: 0.5 }); }, note: '繞圈的平面、呂手形橫置的朝向是猜的' },
  // 二年級：一手握拳橫置拳心朝下；另一手二手形指尖朝外置於腕處微晃
  657838: { mv: () => { const n = P([0.04, -0.08, 0.3], [-1, 0, 0.1], [0, -1, 0], 'fist'); const d = P([0.11, -0.06, 0.3], [0, 0, 1], [1, 0, 0], SH.H); return build({ path: [{ d: mv(d, [0, 0.05, 0]), n }, { d, n, dt: 0.3 }, { d: mv(d, [0, 0, 0.02]), n, dt: 0.15 }, { d: mv(d, [0, 0, -0.01]), n, dt: 0.15 }, { d: mv(d, [0, 0, 0.02]), n, dt: 0.15 }, { d, n, dt: 0.15 }], hold: 0.4 }); } },
  // 一年級：一手掌心朝下橫置；另一手食指指尖朝前拳心朝對側，拳頭置於手腕上
  657744: { mv: () => { const n = P([0.04, -0.08, 0.3], [-1, 0, 0.1], [0, -1, 0], 'flat'); const d = P([0.11, -0.06, 0.3], [0, 0, 1], [1, 0, 0], 'point'); return build({ path: [{ d: mv(d, [0, 0.06, 0]), n }, { d, n, dt: 0.35 }], hold: 0.6 }); } },
  // 星期六：六手形拳心朝內，從對側胸口腋下處往同側呈弧形移動
  657866: { mv: () => { const a = P([0.12, -0.12, 0.2], [0, 1, 0.2], [0, 0, -1], SIX); const m = mv(a, [-0.1, 0.05, 0.05]); const e = mv(a, [-0.22, 0, 0.06]); return build({ path: [{ d: a }, { d: m, dt: 0.3 }, { d: e, dt: 0.3 }], hold: 0.5 }); }, note: '指尖朝上、弧的高度是猜的' },
  // 小學畢業：一手五指併攏指尖朝前；另一手六手形，食指尖輕點其掌後轉為朝上
  657946: { mv: () => { const n = P([0.02, -0.12, 0.3], [0, 0.1, 1], [0, 1, 0], 'flat'); const d = P([0.02, -0.04, 0.3], [0, -1, 0.1], [0, 0, -1], SIX); const e = P([0.0, -0.02, 0.32], [0, 0.4, 1], [0, 1, 0], SIX); return build({ path: [{ d: mv(d, [0, 0.03, 0]), n }, { d, n, dt: 0.25 }, { d: mv(d, [0, 0.03, 0]), n, dt: 0.2 }, { d: e, n, dt: 0.35 }], hold: 0.5 }); }, note: '被點的手掌心朝上、點的方向，以及翻轉後的朝向是猜的' },
};
