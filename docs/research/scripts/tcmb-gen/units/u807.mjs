import { P, build, SH, SHP, at, mv, sh, pair, mirror, OK } from '../common.mjs';
export const viewpoint = '看手指哪幾根彎、哪幾根收握；序數是橫放的手往前一頓';
const B = [0.55, 0.7, 0.35]; // 彎曲（鉤狀，和收握成拳看得出差別）
const F = { fingerDir: [0, 1, 0.1] };
// 整十的數字：掌心朝外（說明只有 30、40 寫朝外，其餘用同樣的）
const num = (shape) => () => { const a = P([-0.05, 0.0, 0.3], [0, 1, 0.1], [0, 0, 1], shape); return build({ path: [{ d: mv(a, [0, -0.04, -0.05]) }, { d: a, dt: 0.35 }], hold: 0.8 }); };
// 序數：手橫放（指尖朝左）、拳心朝內，微向前向上移動一頓
const ord = (shape) => () => { const a = P([-0.04, -0.06, 0.28], [1, 0.1, 0], [0, 0, -1], shape); return build({ path: [{ d: a }, { d: mv(a, [0, 0.03, 0.07]), dt: 0.3 }, { d: mv(a, [0, 0.01, 0.06]), dt: 0.12 }], hold: 0.5 }); };
const TWO = { thumb: 1, index: 0, middle: 0, ring: 1, pinky: 1, spread: 0 };
const THREE = { thumb: 1, index: 0, middle: 0, ring: 0, pinky: 1, spread: 0.15 };
const SIX = { thumb: 0, index: 0, middle: 1, ring: 1, pinky: 1 };
export const words = {
  // 二十：食指中指彎曲，餘收握（說明寫「無名指及中指」，但同頁結構說明 20＝雙指彎曲，照二的手形取食指中指）
  658080: { mv: num({ thumb: 1, index: B, middle: B, ring: 1, pinky: 1, spread: 0 }), note: '說明字面是「無名指及中指彎曲」，但詞條結構說明 20 是「二」的雙指彎曲，所以做成食指中指彎曲；掌心朝外是猜的' },
  // 三十：食指、中指、無名指彎曲，餘二指收握，掌心朝外
  657977: { mv: num({ thumb: 1, index: B, middle: B, ring: B, pinky: 1, spread: 0.1 }) },
  // 四十：拇指收握，餘四指彎曲不併攏，掌心朝外
  658006: { mv: num({ thumb: 1, index: B, middle: B, ring: B, pinky: B, spread: 0.7 }) },
  // 五十：拇指彎曲，餘四指收握
  657924: { mv: num({ thumb: 0.5, index: 1, middle: 1, ring: 1, pinky: 1 }), note: '掌心朝外是猜的' },
  // 七十：無名指及小指收握，餘三指（拇指、食指、中指）彎曲
  658085: { mv: num({ thumb: 0.6, index: B, middle: B, ring: 1, pinky: 1, spread: 0.1 }), note: '「餘三指」解讀為拇指食指中指；掌心朝外是猜的' },
  // 八十：小指收握，餘四指彎曲
  658087: { mv: num({ thumb: 0.6, index: B, middle: B, ring: B, pinky: 1, spread: 0.1 }), note: '掌心朝外是猜的' },
  // 十五：拇指食指相接，餘三指箕張；食指指腹反覆摩擦拇指指腹
  657885: { mv: () => { const o = (t, i) => ({ thumb: t, index: i, middle: 0.1, ring: 0.1, pinky: 0.1, spread: 0.9 }); const a = P([-0.05, -0.02, 0.28], [0, 0.4, 1], [1, 0, 0.2], o(0.55, [1, 1.1, 0.5])); const x = o(0.5, [0.95, 1.1, 0.45]), y = o(0.6, [1.05, 1.1, 0.55]); return build({ path: [0, 1, 2, 3].flatMap((i) => [{ d: sh(a, x), dt: i ? 0.15 : 0 }, { d: sh(a, y), dt: 0.15 }]), hold: 0.4 }); }, note: '摩擦只用拇指與食指的彎度微變表現' },
  // 第一：食指橫放，拳心朝內，微向前向上移動一頓
  658199: { mv: ord('point') },
  // 第二；乙：一手六手形（拇指為首、食指次之）；另一手食指輕觸其食指指尖數次
  657791: { mv: () => { const n = P([0.06, -0.06, 0.3], [0, 1, 0.2], [-1, 0, 0], SIX); const d = P([-0.02, 0.03, 0.31], [1, 0, 0.1], [0, 0, 1], 'point'); return build({ path: [0, 1, 2].flatMap((i) => [{ d: mv(d, [-0.03, 0, 0]), n, dt: i ? 0.18 : 0 }, { d, n, dt: 0.18 }]), hold: 0.5 }); }, note: '指尖相觸的位置是猜的（觸六手形食指指尖）' },
  // 第二：二手形橫放
  658181: { mv: ord(TWO) },
  // 第三：三手形橫放
  658180: { mv: ord(THREE) },
  // 一次：食指輕點另一手掌心後向上移動
  658185: { mv: () => { const n = P([0.03, -0.12, 0.3], [0, 0.1, 1], [0, 1, 0], 'flat'); const d = P([0.03, -0.03, 0.3], [0, -1, 0.1], [1, 0, 0], 'point'); return build({ path: [{ d: mv(d, [0, 0.03, 0]), n }, { d: mv(d, [0, -0.06, 0]), n, dt: 0.3 }, { d: mv(d, [0, 0.07, 0]), n, dt: 0.35 }], hold: 0.5, elbow: [-0.5, 0.8, -0.2] }); } },
  // 再：二手形拳心朝內，雙指由上往下揮動
  657958: { mv: () => { const a = P([-0.05, 0.12, 0.28], [0, 1, 0.3], [0, 0, -1], TWO); const b = P([-0.05, -0.04, 0.34], [0, 0.1, 1], [0, 0, -1], TWO); return build({ path: [{ d: a }, { d: b, dt: 0.35 }], hold: 0.6 }); } },
};
