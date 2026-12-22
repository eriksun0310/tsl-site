import { P, build, SH, at, mv, sh, circle, seq, pair, mirror, SHP, OK, dir, follow } from '../common.mjs';
export const viewpoint = '看雙手的分工：誰在動、誰當底，手形和手心方向';
const M = mirror;
const loop = (c, r, u, v, n, loops) => { const o = []; for (let k = 0; k < loops; k++) o.push(...circle(c, r, u, v, n).slice(k ? 1 : 0)); return o; };
const KNOCK = { thumb: 1, index: [0.6, 0.8, 0.5], middle: [0.6, 0.8, 0.5], ring: 1, pinky: 1 };
export const words = {
  // 擰：雙手張指彎曲掌心相對，反向轉動並收握成拳
  657693: { hands: 'two', mv: () => { const mk = (pn, s) => P([-0.07, -0.06, 0.3], [0, 0.2, 1], pn, s); const a = mk([1, 0, 0], SHP.claw); const b = mk([0.4, -1, 0], SHP.claw); const c = mk([-0.2, -1, 0.0], 'fist'); const l = (pn, s) => M(P([-0.07, -0.06, 0.3], [0, 0.2, 1], pn, s)); return build({ path: [{ d: a, n: l([1, 0, 0], SHP.claw) }, { d: b, n: l([0.4, 1, 0], SHP.claw), dt: 0.35 }, { d: c, n: l([-0.2, 1, 0], 'fist'), dt: 0.3 }], hold: 0.5 }); }, note: '轉動角度是猜的' },
  // 改：二手形拳心朝下指尖朝前，轉腕拳心朝上
  657703: { mv: () => { const a = P([-0.1, -0.08, 0.3], [0, 0, 1], [0, -1, 0], 'H'); return build({ path: [{ d: a }, { d: dir(a, [0, 0, 1], [1, 0, 0]), dt: 0.25 }, { d: dir(a, [0, 0, 1], [0, 1, 0]), dt: 0.25 }], hold: 0.6 }); } },
  // 修改：雙手二手形拳心朝下指尖相對，翻腕拳心朝內
  657829: { hands: 'two', mv: () => { const a = P([-0.12, -0.08, 0.3], [1, 0, 0], [0, -1, 0], 'H'); return build({ path: [{ ...pair(a) }, { ...pair(dir(a, [1, 0, 0], [0.5, 0, -1])), dt: 0.25 }, { ...pair(dir(a, [1, 0, 0], [0, 0, -1])), dt: 0.25 }], hold: 0.6 }); } },
  // 變換：雙手手掌朝內指尖朝上，從兩側向內於身前交錯
  657787: { hands: 'two', mv: () => { const f = (x, z) => P([x, -0.05, z], [0, 1, 0], [0, 0, -1], 'flat'); return build({ path: [{ d: f(-0.2, 0.32), n: M(f(-0.2, 0.25)) }, { d: f(-0.06, 0.32), n: M(f(-0.06, 0.25)), dt: 0.3 }, { d: f(0.08, 0.32), n: M(f(0.08, 0.25)), dt: 0.3 }], hold: 0.5 }); }, note: '兩手誰前誰後是猜的（慣用手在前）' },
  // 換：雙手食指拳心相對，快速往對側交錯
  658030: { hands: 'two', mv: () => { const f = (x, z) => P([x, -0.05, z], [0, 1, 0.1], [1, 0, 0], 'point'); return build({ path: [{ d: f(-0.18, 0.32), n: M(f(-0.18, 0.25)) }, { d: f(0.1, 0.32), n: M(f(0.1, 0.25)), dt: 0.22 }, { d: f(0.1, 0.32), n: M(f(0.1, 0.25)), dt: 0.1 }], hold: 0.5 }); }, note: '兩手誰前誰後是猜的' },
  // 壞掉：雙手握拳拳心向下虎口相觸，同時向外並翻腕拳心相對
  657830: { hands: 'two', mv: () => { const a = P([-0.035, -0.08, 0.3], [0, 0, 1], [0, -1, 0], 'fist'); const b = P([-0.14, -0.08, 0.3], [0, 0, 1], [1, 0, 0], 'fist'); return build({ path: [{ ...pair(a) }, { ...pair(dir(mv(a, [-0.05, 0, 0]), [0, 0, 1], [0.6, -0.8, 0])), dt: 0.25 }, { ...pair(b), dt: 0.25 }], hold: 0.5 }); } },
  // 敲打：一手握拳拳眼朝上；另一手食中彎曲，以中指側敲拳眼
  657774: { hands: 'two', mv: () => { const n = M(P([-0.06, -0.12, 0.3], [0, 0, 1], [1, 0, 0], 'fist')); const d = P([0.06, 0.0, 0.3], [0.3, -1, 0.2], [1, 0, 0], KNOCK); return build({ path: [0, 1, 0, 1, 0, 1].map((k, i) => ({ d: mv(d, [0, -0.03 * k, 0]), n, dt: i ? 0.18 : 0 })), hold: 0.4 }); }, note: '敲的角度是猜的' },
  // 拿取：一手張指微彎掌心朝外，由遠處移到身前並收握成拳
  657882: { mv: () => { const a = P([-0.1, 0.0, 0.48], [0, 1, 0.2], [0, 0, 1], 'bent'); return build({ path: [{ d: a }, { d: sh(at(a, [-0.1, -0.05, 0.25]), 'fist'), dt: 0.5 }], hold: 0.6 }); } },
  // 抓走：一手五指箕張掌心朝下，迅速移動同時握拳
  657795: { mv: () => { const a = P([-0.12, -0.05, 0.36], [0, 0, 1], [0, -1, 0], { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0, spread: 1 }); return build({ path: [{ d: a }, { d: sh(at(a, [0.02, -0.1, 0.24]), 'fist'), dt: 0.25 }], hold: 0.6 }); }, note: '移動方向是猜的（往身前左側）' },
  // 補：一手握拳拳心朝對側；另一手五指併攏掌心拍貼虎口
  657901: { hands: 'two', mv: () => { const n = M(P([-0.06, -0.15, 0.3], [0, 0, 1], [1, 0, 0], 'fist')); const d = P([0.06, -0.04, 0.3], [0, 0, 1], [0, -1, 0], 'flat'); return build({ path: [0, 1, 0, 1].map((k, i) => ({ d: mv(d, [0, -0.06 + 0.05 * (1 - k), 0]), n, dt: i ? 0.25 : 0 })), hold: 0.5 }); }, note: '拍的方向（由上往下）是猜的' },
  // 做：雙手握拳，上下相互敲擊
  658173: { hands: 'two', mv: () => { const d = P([-0.03, -0.04, 0.3], [0, 0, 1], [0, -1, 0], 'fist'); const n = M(P([-0.03, -0.13, 0.3], [0, 0, 1], [0, 1, 0], 'fist')); return build({ path: [0, 1, 0, 1, 0, 1].map((k, i) => ({ d: mv(d, [0, -0.03 * k, 0]), n: mv(n, [0, 0.025 * k, 0]), dt: i ? 0.2 : 0 })), hold: 0.4 }); } },
  // 按計算機：一手五指彎曲四指併攏掌心朝上；另一手食指點壓掌心
  657903: { hands: 'two', mv: () => { const n = M(P([-0.06, -0.15, 0.3], [0, 0.1, 1], [0, 1, 0], { thumb: 0.3, index: 0.4, middle: 0.4, ring: 0.4, pinky: 0.4, spread: 0 })); const d = P([0.06, -0.03, 0.3], [0, -0.8, 0.5], [0, -1, 0], 'point'); return build({ path: [0, 1, 0, 1, 0, 1].map((k, i) => ({ d: mv(d, [0, -0.03 * k, 0]), n, dt: i ? 0.2 : 0 })), hold: 0.4 }); } },
  // 鎖：鑰匙手形抵住另一手掌心轉動
  658176: { hands: 'two', mv: () => { const n = M(P([-0.07, -0.03, 0.3], [0, 1, 0.1], [0, 0, 1], 'flat')); const key = { thumb: 0.6, index: [1.2, 0.9, 0.2], middle: 1, ring: 1, pinky: 1 }; const d = (pn) => P([0.07, -0.03, 0.38], [0, 0, -1], pn, key); return build({ path: [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0], [0, 1, 0]].map((pn, i) => ({ d: d(pn), n, dt: i ? 0.2 : 0 })), hold: 0.4 }); }, note: '左手掌心朝前、手指朝上是猜的（說明只寫另一手掌心）' },
  // 掃地：一手食指抵另一手手腕；另一手五指併攏反覆曲腕
  657850: { hands: 'two', mv: () => { const a = P([-0.1, -0.16, 0.3], [0, 0, 1], [0, -1, 0], 'flat'); const b = dir(a, [0, -0.8, 0.6]); const n = M(P([0.0, -0.17, 0.28], [1, 0, 0], [0, 0, 1], 'point')); return build({ path: [a, b, a, b, a, b].map((p, i) => ({ d: p, n, dt: i ? 0.2 : 0 })), hold: 0.4 }); }, note: '左手食指位置、掃的幅度是猜的' },
  // 整理：雙手掌心相對，由右到左頓放數次
  658044: { hands: 'two', mv: () => { const a = P([-0.2, -0.1, 0.3], [0, 0, 1], [1, 0, 0], 'flat'); const pts = [-0.2, -0.1, 0.0, 0.1]; return build({ path: pts.flatMap((x, i) => [{ d: at(a, [x, -0.07, 0.3]), n: follow(at(a, [x, -0.07, 0.3]), 0.14), dt: i ? 0.12 : 0 }, { d: at(a, [x, -0.12, 0.3]), n: follow(at(a, [x, -0.12, 0.3]), 0.14), dt: 0.12 }]), hold: 0.4 }); } },
  // 拜拜：雙手合掌，向前微微晃動
  657789: { hands: 'two', mv: () => { const a = P([-0.012, -0.08, 0.28], [0, 1, 0.1], [1, 0, 0], 'flat'); const b = P([-0.012, -0.08, 0.3], [0, 1, 0.6], [1, 0, 0], 'flat'); return build({ path: [a, b, a, b, a, b].map((p, i) => ({ ...pair(p), dt: i ? 0.2 : 0 })), hold: 0.5 }); } },
  // 拍手
  658069: { hands: 'two', mv: () => { const o = P([-0.12, -0.03, 0.3], [0, 1, 0.4], [1, 0, 0], 'flat'); const c = at(o, [-0.012, -0.03, 0.3]); return build({ path: [o, c, o, c, o, c].map((p, i) => ({ ...pair(p), dt: i ? 0.18 : 0 })), hold: 0.4 }); } },
  // 打拳：雙手握拳拳心朝下相互繞圈（太極）
  658114: { hands: 'two', mv: () => { const c = [-0.1, -0.1, 0.3]; const a = P(c, [0, 0, 1], [0, -1, 0], 'fist'); return build({ path: loop(c, 0.05, [1, 0, 0], [0, 0, 1], 8, 2).map((p, i) => ({ ...pair(at(a, p)), dt: i ? 0.12 : 0 })), hold: 0.4 }); }, note: '繞圈平面與方向是猜的' },
  // 剝削：一手拇指豎起表他人在遠處；另一手五指彎曲在旁收攏後拉回，反覆
  657793: { hands: 'two', mv: () => { const n = M(P([-0.12, -0.05, 0.46], [0, 1, 0], [1, 0, 0], 'thumb')); const a = P([0.04, -0.05, 0.46], [0.2, 0.2, 1], [1, 0, 0], SHP.claw); const b = sh(mv(a, [0, 0, -0.1]), 'fist'); return build({ path: [a, b, a, b, a, b].map((p, i) => ({ d: p, n, dt: i ? 0.22 : 0 })), hold: 0.4 }); } },
  // 分發給眾人：雙手張指微彎掌心朝上，重複向不同方向前移
  657858: { hands: 'two', mv: () => { const a = P([-0.09, -0.1, 0.25], [0, 0.2, 1], [0, 1, 0], 'bent'); const t = [[-0.2, -0.1, 0.42], [-0.12, -0.08, 0.52], [-0.26, -0.1, 0.36]]; /* 兩手分向左右不同方向，不併成一束 */ return build({ path: t.flatMap((p, i) => [{ ...pair(at(a, p)), dt: i ? 0.12 : 0.0 }, { ...pair(a), dt: 0.25 }]).slice(0, 5), hold: 0.4 }); }, note: '方向（左、前、中）是猜的' },
  // 四處繞圈：食指指尖朝下，指尖重複畫圓並移動
  657987: { mv: () => { const a = P([-0.2, -0.1, 0.3], [0, -1, 0.2], [0, 0, 1], 'point'); const pts = []; for (let k = 0; k <= 16; k++) { const ang = k / 8 * Math.PI * 2; pts.push([-0.2 + k * 0.016 + 0.04 * Math.cos(ang), -0.1, 0.3 + 0.04 * Math.sin(ang)]); } return build({ path: pts.map((p, i) => ({ d: at(a, p), dt: i ? 0.1 : 0 })), hold: 0.4 }); }, note: '移動方向（由右向左）是猜的' },
};
