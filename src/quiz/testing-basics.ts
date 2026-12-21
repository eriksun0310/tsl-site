/**
 * 第 3 波測試資料（只給 Vitest 用，網站不會 import）：基礎手勢單元、知識課，加在 testBundle() 上。
 * 全部是假內容（標「（測試）」），不是課程內容。
 *
 * - 單元 50 基本手勢：50-1（4 個手形）
 * - 單元 51 注音：51-1（ㄅㄆㄇㄈㄠ，指拼 ㄇㄠ／ㄅㄠ／ㄈㄠ）
 * - 單元 52 字母：52-1（T S L M N，指拼 TSL／MSN）
 * - 單元 60 聾文化（知識課）：60-1，文章 deaf-culture-test（4 題）
 * - 單元 61 聾人社群（知識課）：61-1，文章 deaf-community-test（3 題）
 */
import type { ContentBundle, Lesson, LessonInput, Sign, SignInput } from '@/contracts/content';
import { KnowledgeArticleSchema, LessonSchema, SignSchema, UnitSchema } from '@/contracts/content';
import { testBundle } from './testing';

/** 建一個基礎手勢詞（動作借「我」的） */
export function basicSign(b: ContentBundle, id: string, kind: Sign['kind'], symbol: string, lesson: string, extra: Partial<SignInput> = {}): Sign {
  const wo = b.signs.find((s) => s.id === 'wo');
  return SignSchema.parse({
    id,
    kind,
    symbol,
    gloss: symbol,
    lesson,
    hands: 'one',
    elements: { handshape: '（測試）', location: '（測試）', movement: '（測試）', orientation: '（測試）', face: '自然' },
    confusables: [{ signId: 'wo', diff: '（測試）' }],
    motion: wo?.motion ?? null,
    source: '測試',
    reviewed: false,
    ...extra,
  });
}

const choices = ['甲', '乙', '丙', '丁'];
function question(id: string, answer: number) {
  return { id, prompt: `（測試）題目 ${id}`, choices, answer, explanation: `（測試）說明 ${id}`, source: '測試出處' };
}

export function basicsBundle(): ContentBundle {
  const b = testBundle();
  // 測試路線只上基礎手勢和知識單元（核心課不當舊課）
  b.routes[0]!.units = [50, 51, 52, 60, 61];
  const sg = (id: string, kind: Sign['kind'], symbol: string, lesson: string, extra: Partial<SignInput> = {}) => b.signs.push(basicSign(b, id, kind, symbol, lesson, extra));

  // 50-1 手形（互為易混淆：A、B；C、D 沒寫，靠同 kind 補）
  sg('hs-a', 'handshape', '男', '50-1', { confusables: [{ signId: 'hs-b', diff: '（測試）' }] });
  sg('hs-b', 'handshape', '女', '50-1', { confusables: [{ signId: 'hs-a', diff: '（測試）' }] });
  sg('hs-c', 'handshape', '大', '50-1');
  sg('hs-d', 'handshape', '小', '50-1');
  // 51-1 注音
  for (const [id, sym] of [['zy-b', 'ㄅ'], ['zy-p', 'ㄆ'], ['zy-m', 'ㄇ'], ['zy-f', 'ㄈ'], ['zy-ao', 'ㄠ']] as const) sg(id, 'zhuyin', sym, '51-1');
  // 52-1 字母
  for (const [id, sym] of [['abc-t', 'T'], ['abc-s', 'S'], ['abc-l', 'L'], ['abc-m', 'M'], ['abc-n', 'N']] as const) sg(id, 'letter', sym, '52-1');

  const lessons: LessonInput[] = [
    { id: '50-1', unit: 50, order: 1, kind: 'lesson', title: '（測試）手形', goal: '（測試）', newSigns: ['hs-a', 'hs-b', 'hs-c', 'hs-d'] },
    {
      id: '51-1',
      unit: 51,
      order: 1,
      kind: 'lesson',
      title: '（測試）注音',
      goal: '（測試）',
      newSigns: ['zy-b', 'zy-p', 'zy-m', 'zy-f', 'zy-ao'],
      fingerspell: [
        { text: 'ㄇㄠ', zh: '貓' },
        { text: 'ㄅㄠ', zh: '包' },
        { text: 'ㄈㄠ', zh: '（測試）' },
      ],
    },
    {
      id: '52-1',
      unit: 52,
      order: 1,
      kind: 'lesson',
      title: '（測試）字母',
      goal: '（測試）',
      newSigns: ['abc-t', 'abc-s', 'abc-l', 'abc-m', 'abc-n'],
      // 沒有中文意思：選項只寫文字
      fingerspell: [{ text: 'TSL' }, { text: 'MSN' }],
    },
    { id: '60-1', unit: 60, order: 1, kind: 'knowledge', title: '（測試）聾文化', goal: '（測試）', knowledgeId: 'deaf-culture-test' },
    { id: '61-1', unit: 61, order: 1, kind: 'knowledge', title: '（測試）聾人社群', goal: '（測試）', knowledgeId: 'deaf-community-test' },
    { id: '61-2', unit: 61, order: 2, kind: 'knowledge', title: '（測試）聾人社群二', goal: '（測試）', knowledgeId: 'deaf-community-test-2' },
  ];
  b.lessons.push(...lessons.map((l): Lesson => LessonSchema.parse(l)));
  b.units.push(
    UnitSchema.parse({ id: 50, title: '（測試）基本手勢', theme: '（測試）', stage: 'stage-1', track: 'basics', lessons: ['50-1'] }),
    UnitSchema.parse({ id: 51, title: '（測試）注音', theme: '（測試）', stage: 'stage-1', track: 'basics', lessons: ['51-1'] }),
    UnitSchema.parse({ id: 52, title: '（測試）字母', theme: '（測試）', stage: 'stage-1', track: 'basics', lessons: ['52-1'] }),
    UnitSchema.parse({ id: 60, title: '（測試）聾文化', theme: '（測試）', stage: 'stage-1', track: 'knowledge', lessons: ['60-1'] }),
    UnitSchema.parse({ id: 61, title: '（測試）聾人社群', theme: '（測試）', stage: 'stage-1', track: 'knowledge', lessons: ['61-1', '61-2'] }),
  );
  b.knowledge.push(
    ...[
      ['deaf-culture-test', 'deaf-culture', 4],
      ['deaf-community-test', 'deaf-community', 3],
      ['deaf-community-test-2', 'deaf-community', 3],
    ].map(([id, topic, n]) =>
      KnowledgeArticleSchema.parse({
        id,
        title: `（測試）${id}`,
        topic,
        summary: '（測試）',
        sections: [{ heading: '（測試）', paragraphs: ['（測試）'], source: '測試出處' }],
        questions: Array.from({ length: n as number }, (_, i) => question(`q${i + 1}`, i % 4)),
        reviewed: false,
      }),
    ),
  );
  return b;
}
