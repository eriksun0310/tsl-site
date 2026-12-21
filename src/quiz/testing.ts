/**
 * 測試用的內容和 QuizContext（只給 Vitest 用，網站不會 import）。
 * 以 contracts 的 FIXTURE_BUNDLE 為底，多加幾個「測試用假句子」和一份有學科、術科、對話的考試，
 * 才能測到句子題、排順序、找錯。這些不是課程內容，不能搬進 src/content/。
 */
import type { ContentBundle, ErrorVariantKind, LessonId, Sign } from '@/contracts/content';
import { ExamSetSchema, SentenceSchema, createContentRepository } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import type { ProgressSnapshot } from '@/contracts/progress';
import { createEmptySnapshot } from '@/contracts/progress';
import type { QuizContext } from '@/contracts/quiz';
import type { EpochMs } from '@/contracts/runtime';
import { createSeededRng } from '@/contracts/runtime';

/** 2026-12-21 09:00 台灣時間 */
export const T0: EpochMs = Date.UTC(2026, 11, 21, 1, 0, 0);

/** testBundle() 裡借用假姿勢的詞 */
export const PLACEHOLDER_MOTION = new Set<string>();

/** 原始 fixtures（只有我／你／他有動作），測「沒有姿勢就不出題」用 */
export function rawFixtureBundle(): ContentBundle {
  return structuredClone(FIXTURE_BUNDLE);
}

export function testBundle(): ContentBundle {
  const b = structuredClone(FIXTURE_BUNDLE);
  const extra = [
    { id: 's-test-1-3-1', zh: '（測試）你的名字是什麼？', gloss: ['ni', 'mingzi', 'shenme'], lesson: '1-3', source: '測試', reviewed: false },
    { id: 's-test-1-3-2', zh: '（測試）他是誰？', gloss: ['ta', 'shei'], lesson: '1-3', source: '測試', reviewed: false },
    // 用到 1-4 才學的「朋友」：1-3 的小考不能出這句
    { id: 's-test-1-3-x', zh: '（測試）誰是朋友？', gloss: ['shei', 'pengyou'], lesson: '1-3', source: '測試', reviewed: false },
    { id: 's-test-1-4-2', zh: '（測試）他不是我朋友。', gloss: ['ta', 'bushi', 'wo', 'pengyou'], lesson: '1-4', source: '測試', reviewed: false },
  ].map((s) => SentenceSchema.parse(s));
  b.sentences.push(...extra);
  for (const l of b.lessons) {
    if (l.id === '1-3') l.sentences = ['s-test-1-3-1', 's-test-1-3-2', 's-test-1-3-x'];
    if (l.id === '1-4') l.sentences = [...l.sentences, 's-test-1-4-2'];
  }
  // 「他」當成空間類的詞（考左右）
  for (const s of b.signs) if (s.id === 'ta') s.spatial = true;
  // 出題會跳過沒有姿勢的詞（S6 合併 1）。測試時先借「我」的動作當假姿勢，
  // 才測得到 fixtures 裡其他詞的組卷規則；找錯仍只認原本有動作的詞（見 allVariants）。
  const placeholder = b.signs.find((s) => s.id === 'wo')?.motion ?? null;
  for (const s of b.signs) {
    if (s.motion) continue;
    s.motion = placeholder;
    PLACEHOLDER_MOTION.add(s.id);
  }
  b.exams.push(
    ExamSetSchema.parse({
      id: 'mock-test',
      routeId: 'grade-c',
      title: '測試模擬考',
      kind: 'mock',
      passRatio: 0.6,
      timeLimitSec: 600,
      sections: [
        { kind: 'generated', title: '看手語', questionTypes: ['recognize'], units: [1], count: 3 },
        {
          kind: 'written',
          title: '學科',
          items: [{ id: 'w1', prompt: '（測試）手語的五要素不包括？', choices: ['手形', '位置', '顏色', '動作'], answer: 2, explanation: '測試說明', source: '自編' }],
        },
        { kind: 'practical', title: '術科', items: [{ id: 'p1', prompt: '（測試）他是我朋友', sentenceIds: ['s-1-4-1'], rubric: ['詞序正確'] }] },
        { kind: 'dialogue', title: '對話', dialogueIds: ['d-fixture'] },
      ],
      source: '自編',
      reviewed: false,
    }),
  );
  return b;
}

/** 有動作的詞三種錯都能出（跟 S1 stub 的規則一樣） */
export const allVariants = (s: Sign): ErrorVariantKind[] =>
  s.motion && !PLACEHOLDER_MOTION.has(s.id) ? ['swap-hands', 'handshape', 'location'] : [];
/** 測試時讓沒動作的詞也能出找錯 */
export const anyVariants = (): ErrorVariantKind[] => ['swap-hands', 'handshape', 'location'];

export function makeCtx(over: Partial<QuizContext> & { seed?: number; bundle?: ContentBundle } = {}): QuizContext {
  const { seed = 1, bundle, ...rest } = over;
  return {
    content: createContentRepository(bundle ?? testBundle()),
    progress: createEmptySnapshot(T0),
    now: T0,
    rng: createSeededRng(seed),
    routeId: null,
    availableErrorVariants: anyVariants,
    ...rest,
  };
}

/** 把這些課標成已打開、已及格 */
export function passLessons(s: ProgressSnapshot, ids: LessonId[], at: EpochMs = T0): ProgressSnapshot {
  for (const id of ids) s.lessons[id] = { viewedAt: at, bestRatio: 1, passedAt: at, attempts: 1 };
  return s;
}
