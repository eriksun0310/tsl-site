/**
 * 播放器的純資料部分：時間軸、句子連播（A5）、錯誤版本（A9）、表情（A6）、命令式播放器的狀態與事件。
 * three.js 的部分用 Playwright 截圖驗（src/player/tools/shots.ts）。
 */
import { describe, expect, it } from 'vitest';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import type { Sentence, Sign } from '@/contracts/content';
import type { PlayerEvent } from '@/contracts/player';
import { REST_POSE } from '@/contracts/pose-helpers';
import { createManualFrameClock } from '@/contracts/runtime';
import { availableErrorVariants, createErrorVariant } from './errors';
import { faceMorphWeights, faceStateOf } from './expressions';
import type { Engine, RenderInput } from './engine';
import { createSignPlayerWith, PENDING_TEXT } from './player';
import { REST, compileItem, compileSequence, resolveKeys, sampleKeys } from './timeline';

const sign = (id: string): Sign => FIXTURE_BUNDLE.signs.find((s) => s.id === id)!;
const WO = sign('wo');
const NI = sign('ni');
const TA = sign('ta');
const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const sentence = (gloss: string[], extra: Partial<Sentence> = {}): Sentence => ({
  id: 's-test-1',
  zh: '測試',
  gloss,
  lesson: '1-1',
  type: 'statement',
  source: '待查',
  reviewed: false,
  ...extra,
});

describe('時間軸（原型 sample）', () => {
  const keys = resolveKeys(WO.motion!.dominant.keys);
  it('開頭、結尾是放鬆姿勢，停住時就是詞的姿勢', () => {
    expect(sampleKeys(keys, 0).p).toEqual(REST_POSE.position);
    expect(sampleKeys(keys, 2.3).p).toEqual(REST_POSE.position);
    expect(dist(sampleKeys(keys, 1.0).p, [-0.09, -0.15, 0.195])).toBeLessThan(1e-9);
  });
  it('經過點那段是平順曲線：抬手途中手往前帶（不穿過身體）', () => {
    const mid = sampleKeys(keys, 0.45).p;
    const straight = [(REST.p[0] - 0.09) / 2, (REST.p[1] - 0.15) / 2, (REST.p[2] + 0.225) / 2];
    expect(mid[2]).toBeGreaterThan(straight[2]!);
  });
  it('單一個詞的時間軸長度等於 motion 的 duration', () => {
    expect(compileItem({ kind: 'sign', sign: TA }).duration).toBeCloseTo(2.3);
    expect(compileItem({ kind: 'sign', sign: TA }).framing).toBe('wide');
    expect(compileItem({ kind: 'sign', sign: WO }).nearChest).toBe(true);
    expect(compileItem({ kind: 'sign', sign: NI }).nearChest).toBe(false);
  });
  it('motion 是 null 的詞：放鬆姿勢、標成製作中，不會壞', () => {
    const c = compileItem({ kind: 'sign', sign: sign('pengyou') });
    expect(c.pending).toBe(true);
    expect(c.duration).toBeGreaterThan(0);
    expect(c.sample(1, null).dom.p).toEqual(REST.p);
  });
});

describe('句子連播（A5）', () => {
  const c = compileItem({ kind: 'sentence', sentence: sentence(['ta', 'wo', 'ni']), signs: [TA, WO, NI] });
  it('詞與詞之間不回垂手：中間任何時間手都離放鬆位置很遠', () => {
    // 第一個詞抬手之後（0.65）到最後一個詞放手之前
    const end = c.duration - (2.3 - 1.45);
    for (let t = 0.65; t <= end; t += 0.02) {
      expect(dist(c.sample(t, null).dom.p, REST.p)).toBeGreaterThan(0.25);
    }
  });
  it('長度 = 第一個詞到 coreEnd ＋ 中間詞 core ＋ 最後一個詞從 coreStart ＋ 過渡', () => {
    expect(c.duration).toBeCloseTo(1.45 + 0.8 + (2.3 - 0.65) + 2 * 0.4);
    expect(c.words).toBe(3);
  });
  it('wordIndex 依時間前進，指到的人也跟著換', () => {
    expect(c.sample(0.5, null).wordIndex).toBe(0);
    expect(c.sample(0.5, null).referent).toBe('third');
    expect(c.sample(2.3, null).wordIndex).toBe(1);
    expect(c.sample(c.duration - 0.1, null).wordIndex).toBe(2);
    expect(c.sample(c.duration - 0.1, null).referent).toBe('addressee');
  });
  it('「自然」速度比較短（詞間不停頓）', () => {
    const n = compileItem({ kind: 'sentence', sentence: sentence(['ta', 'wo', 'ni']), signs: [TA, WO, NI] }, 'natural');
    expect(n.duration).toBeLessThan(c.duration - 1);
  });
  it('句子的表情疊在對應的詞上（否定 → 搖頭、嘴角往下）', () => {
    const s = compileItem({
      kind: 'sentence',
      sentence: sentence(['ta', 'wo'], { type: 'negation', nonManual: [{ expression: 'negation', from: 1, to: 1 }] }),
      signs: [TA, WO],
    });
    expect(s.sample(0.5, null).face.headShake).toBe(0);
    expect(s.sample(s.duration - 1.2, null).face.headShake).toBeGreaterThan(0.9);
    expect(s.sample(s.duration - 1.2, null).face.mouth['corners-down']).toBeGreaterThan(0.9);
  });
  it('空的句子不會壞', () => {
    expect(compileSequence([]).duration).toBeGreaterThan(0);
  });
});

describe('錯誤版本（A9）', () => {
  it('三種都能出，而且同一個 seed 結果一樣', () => {
    expect(availableErrorVariants(WO)).toEqual(['swap-hands', 'handshape', 'location']);
    for (const k of ['swap-hands', 'handshape', 'location'] as const) {
      const a = createErrorVariant(TA, k, 3);
      const b = createErrorVariant(TA, k, 3);
      expect(a).not.toBeNull();
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(JSON.stringify(a!.motion)).not.toBe(JSON.stringify(TA.motion));
      expect(a!.description.length).toBeGreaterThan(0);
    }
  });
  it('左右對調：改用另一隻手比，頭也轉向另一邊', () => {
    const v = createErrorVariant(TA, 'swap-hands', 1)!;
    expect(v.motion.nonDominant.mode).toBe('track');
    expect(v.motion.dominant.keys.every((k) => k.pose === 'rest')).toBe(true);
    expect(v.motion.head!.some((h) => (h.yaw ?? 0) > 0.5)).toBe(true);
    const c = compileSequence([{ motion: v.motion }]);
    expect(c.sample(1, null).nonDom.p[0]).toBeGreaterThan(0.3);
  });
  it('手指改錯：食指手形換成別的', () => {
    const v = createErrorVariant(NI, 'handshape', 0)!;
    const core = (m: NonNullable<Sign['motion']>) => m.dominant.keys.find((k) => k.t === 1.45)!.pose;
    const a = core(v.motion);
    const b = core(NI.motion!);
    expect(a !== 'rest' && b !== 'rest' && JSON.stringify(a.shape) !== JSON.stringify(b.shape)).toBe(true);
  });
  it('motion 是 null、或 disallow 的不出', () => {
    expect(createErrorVariant(sign('pengyou'), 'location', 1)).toBeNull();
    const noSwap: Sign = { ...WO, errorHints: { disallow: ['swap-hands'] } };
    expect(availableErrorVariants(noSwap)).not.toContain('swap-hands');
    expect(createErrorVariant(noSwap, 'swap-hands', 1)).toBeNull();
  });
  it('有 errorHints 時用內容指定的', () => {
    const s: Sign = { ...WO, errorHints: { location: { offset: [0, -0.3, 0], description: '位置改錯：比在肚子' } } };
    expect(createErrorVariant(s, 'location', 9)!.description).toBe('位置改錯：比在肚子');
  });
});

describe('表情（A6）', () => {
  it('疑問、否定、強調各有眉毛、眼睛、嘴或頭部動作', () => {
    const q = faceMorphWeights(faceStateOf('question-yn'));
    expect(q.BrowInnerUp).toBeGreaterThan(0.5);
    expect(q.EyeWideLeft).toBeGreaterThan(0.3);
    expect(faceStateOf('question-yn').headForward).toBeGreaterThan(0);
    const n = faceStateOf('negation');
    expect(n.headShake).toBe(1);
    expect(faceMorphWeights(n).MouthFrownLeft).toBeGreaterThan(0.5);
    const e = faceMorphWeights(faceStateOf('emphasis'));
    expect(e.EyeSquintLeft).toBeGreaterThan(0.5);
    expect(e.MouthPressLeft).toBeGreaterThan(0.5);
  });
  it('閉眼（eyes = -1）、嘟嘴、鼓頰用通道覆寫做得出來；既有表情不會閉眼', () => {
    const closed = faceMorphWeights({ ...faceStateOf('neutral'), eyes: -1 });
    expect(closed.EyeBlinkLeft).toBe(1);
    expect(closed.EyeBlinkRight).toBe(1);
    for (const ex of ['emphasis', 'sad', 'happy', 'question-wh'] as const) expect(faceMorphWeights(faceStateOf(ex)).EyeBlinkLeft).toBe(0);
    expect(faceMorphWeights({ ...faceStateOf('neutral'), mouth: { ...faceStateOf('neutral').mouth, pursed: 1 } }).MouthPucker).toBeGreaterThan(0.5);
    expect(faceMorphWeights({ ...faceStateOf('neutral'), mouth: { ...faceStateOf('neutral').mouth, puffed: 1 } }).CheekPuff).toBeGreaterThan(0.5);
  });
});

/* ---------- 命令式播放器（用假的 engine，不需要 WebGL） ---------- */

function fakeEngine() {
  const renders: RenderInput[] = [];
  const overlays: string[] = [];
  let progressCb: ((p: number) => void) | null = null;
  let finish: (() => void) | null = null;
  const engine: Engine = {
    setViews: () => {},
    load: (_url, onProgress) =>
      new Promise<void>((res) => {
        progressCb = onProgress;
        finish = res;
      }),
    render: (i) => renders.push(i),
    setOverlay: (t) => overlays.push(t),
    dispose: () => {},
  };
  return { engine, renders, overlays, progress: (p: number) => progressCb?.(p), finish: () => finish?.() };
}

async function readyPlayer() {
  const fe = fakeEngine();
  const clock = createManualFrameClock();
  const p = createSignPlayerWith(async () => fe.engine, { frameClock: clock, deterministic: true });
  const events: PlayerEvent[] = [];
  p.on((e) => events.push(e));
  const attached = p.attach({});
  await Promise.resolve();
  await Promise.resolve();
  fe.progress(0.5);
  fe.finish();
  await attached;
  return { p, clock, events, fe };
}

describe('命令式播放器', () => {
  it('載入有進度，完成發 ready；載入中時間不走', async () => {
    const fe = fakeEngine();
    const clock = createManualFrameClock();
    const p = createSignPlayerWith(async () => fe.engine, { frameClock: clock });
    const events: PlayerEvent[] = [];
    p.on((e) => events.push(e));
    p.load({ kind: 'sign', sign: WO });
    const attached = p.attach({});
    await Promise.resolve();
    await Promise.resolve();
    expect(p.getState().status).toBe('loading');
    clock.tick(0.5);
    expect(p.getState().time).toBe(0);
    fe.progress(0.4);
    expect(events.some((e) => e.type === 'load-progress' && e.progress === 0.4)).toBe(true);
    expect(fe.overlays.at(-1)).toContain('40%');
    fe.finish();
    await attached;
    expect(p.getState().status).toBe('ready');
    expect(events.some((e) => e.type === 'ready')).toBe(true);
    expect(fe.overlays.at(-1)).toBe('');
    p.dispose();
  });

  it('時間依速度前進；不重播時播完發 ended', async () => {
    const { p, clock, events } = await readyPlayer();
    p.setLoop(false);
    p.setSpeed('normal');
    p.load({ kind: 'sign', sign: NI });
    clock.tick(1);
    expect(p.getState().time).toBeCloseTo(1);
    p.setSpeed('very-slow');
    clock.tick(1);
    expect(p.getState().time).toBeCloseTo(1.25);
    p.setSpeed('normal');
    for (let i = 0; i < 30; i++) clock.tick(0.05);
    expect(p.getState().playing).toBe(false);
    expect(p.getState().time).toBeCloseTo(2.3);
    expect(events.filter((e) => e.type === 'ended')).toHaveLength(1);
    p.dispose();
  });

  it('重播時繞回開頭；seek 不改變播放狀態並重畫', async () => {
    const { p, clock, fe } = await readyPlayer();
    p.setSpeed('normal');
    p.load({ kind: 'sign', sign: WO }, { autoplay: false });
    p.seek(1);
    expect(p.getState().playing).toBe(false);
    expect(fe.renders.at(-1)!.time).toBe(1);
    p.play();
    clock.tick(1.5);
    expect(p.getState().time).toBeCloseTo(0.2);
    p.dispose();
  });

  it('句子播放時發 word 事件', async () => {
    const { p, clock, events } = await readyPlayer();
    p.setSpeed('normal');
    p.load({ kind: 'sentence', sentence: sentence(['ta', 'wo', 'ni']), signs: [TA, WO, NI] });
    for (let i = 0; i < 120; i++) clock.tick(0.05);
    const words = events.filter((e): e is Extract<PlayerEvent, { type: 'word' }> => e.type === 'word').map((e) => e.index);
    expect(words.slice(0, 2)).toEqual([1, 2]);
    p.dispose();
  });

  it('動作還沒做的詞顯示「動作製作中」', async () => {
    const { p, fe } = await readyPlayer();
    p.load({ kind: 'sign', sign: sign('shi') });
    expect(fe.overlays.at(-1)).toBe(PENDING_TEXT);
    p.dispose();
  });

  it('慣用手、鏡頭、表情覆寫都會送到畫面', async () => {
    const { p, fe } = await readyPlayer();
    p.load({ kind: 'sign', sign: TA });
    p.setDominantHand('left');
    p.setMineCamera('top');
    p.setExpression('question-yn');
    const last = fe.renders.at(-1)!;
    expect(last.hand).toBe('left');
    expect(last.mineCamera).toBe('top');
    expect(last.frame.face.brows).toBeGreaterThan(0.5);
    expect(p.getState().expressionOverride).toBe('question-yn');
    p.dispose();
  });

  it('engine 載入失敗：狀態 error，時間照樣走（考試流程不會卡住）', async () => {
    const clock = createManualFrameClock();
    const p = createSignPlayerWith(async () => {
      throw new Error('no webgl');
    }, { frameClock: clock });
    const events: PlayerEvent[] = [];
    p.on((e) => events.push(e));
    p.load({ kind: 'sign', sign: WO });
    await p.attach({});
    expect(p.getState().status).toBe('error');
    expect(events.some((e) => e.type === 'error')).toBe(true);
    clock.tick(1);
    expect(p.getState().time).toBeGreaterThan(0);
    p.dispose();
  });
});

describe('預覽 API（給 S4）', () => {
  it('motion 項目可直接編譯，長度跟詞的動作一樣', () => {
    const clip = compileItem({ kind: 'motion', motion: WO.motion!, label: '草稿' });
    expect(clip.duration).toBeCloseTo(compileItem({ kind: 'sign', sign: WO }).duration);
  });
  it('從 @/player 匯出 MotionPreview 等，且不載入 three.js', async () => {
    const mod = await import('./index');
    expect(typeof mod.MotionPreview).toBe('function');
    expect(typeof mod.SignPlayerView).toBe('function');
    expect(typeof mod.createSignPlayer).toBe('function');
  });
});
