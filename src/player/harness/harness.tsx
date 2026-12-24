/**
 * 播放器測試台（只在 vite 開發伺服器用，不會進 build）：
 *   /src/player/harness/index.html?word=wo&t=1&hand=right&cam=shoulder   定格（手動時鐘＋固定畫面），給截圖比對
 *   ...&expr=negation|question-yn|question-wh|emphasis  強制表情
 *   ...&avatar=/avatar-trials/<名字>/model.glb            換角色模型（試角色用，檔案放 public/avatar-trials/）
 *   /src/player/harness/index.html?mode=view&word=ta                      真的 SignPlayerView，自動播放（手機測試）
 *   /src/player/harness/index.html?mode=view&sentence=wo,ni,ta            句子連播
 * window.__player 是 SignPlayer，window.__clock 是手動時鐘。
 */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { FaceExpression, MineCamera, Sentence, Sign } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import type { DominantHand, PlaybackItem, SignPlayer, Speed } from '@/contracts/player';
import { createManualFrameClock } from '@/contracts/runtime';
import { tokens } from '@/design/tokens';
import { SignPlayerView } from '../SignPlayer';
import { createSignPlayer } from '../player';

const q = new URLSearchParams(location.search);
const sign = (id: string): Sign => {
  const s = FIXTURE_BUNDLE.signs.find((x) => x.id === id);
  if (!s) throw new Error(`沒有這個詞 ${id}`);
  return s;
};
const hand = (q.get('hand') ?? 'right') as DominantHand;
const cam = (q.get('cam') ?? 'shoulder') as MineCamera;
const sentenceIds = q.get('sentence')?.split(',');
const item: PlaybackItem = sentenceIds
  ? {
      kind: 'sentence',
      sentence: { id: 's-harness', zh: '測試句', gloss: sentenceIds, lesson: '1-1', type: 'statement', source: '待查', reviewed: false } satisfies Sentence,
      signs: sentenceIds.map(sign),
    }
  : { kind: 'sign', sign: sign(q.get('word') ?? 'wo'), ...(q.get('variant') ? { variant: q.get('variant') as 'location', seed: 1 } : {}) };

Object.assign(document.body.style, { margin: '0', background: tokens.color.bg, fontFamily: tokens.font.family, fontSize: tokens.font.size.body });
const w = window as unknown as Record<string, unknown>;

function View() {
  const [c, setC] = useState<MineCamera>(cam);
  const speed = (q.get('speed') ?? 'slow') as Speed;
  return (
    <div style={{ maxWidth: tokens.layout.maxWidth, margin: '0 auto', padding: `${tokens.space.xl}` }}>
      <SignPlayerView
        item={item}
        playing
        speed={speed}
        dominantHand={hand}
        mineCamera={c}
        onMineCameraChange={setC}
        playerRef={(p) => {
          w.__player = p;
        }}
      />
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
if (q.get('mode') === 'view') {
  root.render(
    <StrictMode>
      <View />
    </StrictMode>,
  );
} else {
  // 定格：兩個框的大小跟原型在 1280 寬視窗時一樣（526 × 394.5）
  const clock = createManualFrameClock();
  const player: SignPlayer = createSignPlayer({ frameClock: clock, deterministic: true, ...(q.get('avatar') ? { avatarUrl: q.get('avatar')! } : {}) });
  w.__player = player;
  w.__clock = clock;
  const box = (id: string) => {
    const d = document.createElement('div');
    d.dataset.testid = `shot-${id}`;
    Object.assign(d.style, { position: 'relative', width: '526px', aspectRatio: '4 / 3', background: tokens.color.stage, display: 'inline-block', margin: tokens.space.sm });
    document.body.append(d);
    return d;
  };
  const front = box('front');
  const mine = box('mine');
  player.setDominantHand(hand);
  player.setMineCamera(cam);
  player.load(item, { autoplay: false });
  // ?expr=negation：強制表情（A6 表情截圖用）
  const expr = q.get('expr');
  if (expr) player.setExpression(expr as FaceExpression);
  if (q.get('bake')) void import('./bake');
  void player.attach({ front, mine }).then(() => {
    player.seek(Number(q.get('t') ?? '1'));
    clock.tick(0);
    document.body.dataset.ready = player.getState().status;
  });
}
