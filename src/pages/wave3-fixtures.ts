/**
 * 第 3 波畫面測試／截圖用的範例內容（S2 自己寫的，不是正式課程）。
 * 在範例內容（我、你、他…）上加：基礎手勢單元 50（手形）、51（注音，含指拼練習）、
 * 知識單元 60（一篇文章，一段有示範句、一段兩個出處）、詞彙單元 100–104。
 * 比法一律是簡單姿勢、reviewed: false，不要拿來當正式內容。
 */
import type { ContentBundle, Lesson, LessonInput, SignInput, Unit, UnitInput, Route } from '@/contracts/content';
import { KnowledgeArticleSchema, LessonSchema, RouteSchema, SignSchema, UnitSchema } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { HANDSHAPES, buildSimpleSignMotion } from '@/contracts/pose-helpers';

const CCU = 'https://twtsl.ccu.edu.tw/TSL/en.php';
const MOE = 'https://special.moe.gov.tw/signlanguage/basis/detail/example';

function basic(id: string, kind: 'handshape' | 'zhuyin' | 'letter' | 'number', symbol: string, lesson: string, gloss = symbol, other?: string): SignInput {
  return {
    id,
    kind,
    symbol,
    gloss,
    lesson,
    hands: 'one',
    handshapeTag: '測試',
    elements: { handshape: `「${gloss}」的手形（測試資料）`, location: '胸前', movement: '不動', orientation: '掌心朝外', face: '自然' },
    confusables: [{ signId: other ?? 'zy-b', diff: '手形相近，看手指伸出的數量。' }],
    motion: buildSimpleSignMotion(
      { position: [-0.1, 0.05, 0.3], fingerDir: [0, 1, 0.3], palmNormal: [0, 0, 1], shape: HANDSHAPES.open },
      0,
      0.05,
    ),
    source: [CCU, MOE],
    reviewed: false,
  };
}

const ZHUYIN: [string, string][] = [
  ['zy-b', 'ㄅ'],
  ['zy-p', 'ㄆ'],
  ['zy-m', 'ㄇ'],
  ['zy-f', 'ㄈ'],
  ['zy-a', 'ㄚ'],
  ['zy-ao', 'ㄠ'],
];
const HANDSHAPE_NAMES: [string, string][] = [
  ['hs-o', 'O'],
  ['hs-man', '男'],
  ['hs-woman', '女'],
  ['hs-one', '一'],
  ['hs-five', '五'],
  ['hs-fist', '拳'],
  ['hs-flat', '平'],
  ['hs-hook', '勾'],
];

const SIGNS: SignInput[] = [
  ...HANDSHAPE_NAMES.map(([id, sym]) => basic(id, 'handshape', sym, '50-1', `${sym}（基本手勢）`, 'hs-o')),
  ...ZHUYIN.map(([id, sym]) => basic(id, 'zhuyin', sym, '51-1', sym, 'zy-b')),
];

const LESSONS: LessonInput[] = [
  { id: '50-1', unit: 50, order: 1, kind: 'lesson', title: '基本手勢（一）', goal: '認得 8 個基本手勢', newSigns: HANDSHAPE_NAMES.map(([id]) => id) },
  { id: '50-2', unit: 50, order: 2, kind: 'unit-exam', title: '單元 50 考試', goal: '考基本手勢' },
  {
    id: '51-1',
    unit: 51,
    order: 1,
    kind: 'lesson',
    title: '注音（一）',
    goal: '認得 ㄅㄆㄇㄈㄚㄠ',
    newSigns: ZHUYIN.map(([id]) => id),
    fingerspell: [{ text: 'ㄇㄚ', zh: '媽' }, { text: 'ㄅㄚ', zh: '爸' }, { text: 'ㄇㄠ', zh: '貓' }],
  },
  { id: '51-2', unit: 51, order: 2, kind: 'unit-exam', title: '單元 51 考試', goal: '考注音' },
  { id: '60-1', unit: 60, order: 1, kind: 'knowledge', title: '聾人與聽障者', goal: '知道常見的稱呼與禮貌', knowledgeId: 'deaf-terms' },
  ...[100, 101, 102, 103, 104].flatMap((u): LessonInput[] => [
    { id: `${u}-1`, unit: u, order: 1, kind: 'lesson', title: `主題詞（${u}）`, goal: '學一組詞' },
    { id: `${u}-2`, unit: u, order: 2, kind: 'unit-exam', title: `單元 ${u} 考試`, goal: '考這個單元' },
  ]),
];

const UNITS: UnitInput[] = [
  { id: 50, title: '六十基本手勢', theme: '基本手勢', stage: 'stage-1', track: 'basics', lessons: ['50-1', '50-2'] },
  { id: 51, title: '注音手勢', theme: '注音', stage: 'stage-1', track: 'basics', lessons: ['51-1', '51-2'] },
  { id: 60, title: '聾文化與禮節', theme: '聾文化', stage: 'stage-1', track: 'knowledge', lessons: ['60-1'] },
  ...[100, 101, 102, 103, 104].map((u): UnitInput => ({ id: u, title: `詞彙主題 ${u - 99}`, theme: '詞彙', stage: 'stage-2', track: 'vocab', lessons: [`${u}-1`, `${u}-2`] })),
];

const ARTICLE = KnowledgeArticleSchema.parse({
  id: 'deaf-terms',
  title: '聾人與聽障者：怎麼稱呼比較好',
  topic: 'deaf-culture',
  summary: '先知道兩個常見稱呼的差別，跟聾人朋友相處會比較自在。',
  sections: [
    {
      heading: '兩個稱呼',
      paragraphs: ['「聽障者」是醫學與法規常用的稱呼。', '許多使用手語的人自稱「聾人」，把自己看成使用手語的語言社群。'],
      source: ['https://www.moj.gov.tw/', '測試資料：請替換成正式出處'],
      sourceLabel: '法規資料庫',
    },
    {
      heading: '跟聾人朋友說話',
      paragraphs: ['先看著對方、輕拍肩膀再開口。', '比手語時看對方的臉，不要只看手。'],
      source: 'https://www.cnad.org.tw/',
      exampleSentences: ['s-1-2-1'],
    },
    {
      heading: '想一想',
      paragraphs: ['不知道怎麼稱呼時，可以直接問對方。'],
      source: '測試資料：請替換成正式出處',
    },
  ],
  questions: [
    { id: 'q1', prompt: '跟聾人朋友說話前，比較好的做法是？', choices: ['先看著對方、輕拍肩膀', '從背後大聲叫', '直接走開'], answer: 0, source: 'https://www.cnad.org.tw/' },
    { id: 'q2', prompt: '比手語時，眼睛要看哪裡？', choices: ['對方的手', '對方的臉', '地板'], answer: 1, source: 'https://www.cnad.org.tw/' },
    { id: 'q3', prompt: '不知道怎麼稱呼時可以？', choices: ['直接問對方', '猜一個', '不要說話'], answer: 0, source: '測試資料' },
  ],
  reviewed: false,
  notes: '查證日期：2026-12-21（測試資料）。',
});

/** 範例內容＋第 3 波的基礎手勢、知識課、詞彙單元；路線 hobby 全開 */
export function wave3Bundle(): ContentBundle {
  const base = FIXTURE_BUNDLE;
  const route: Route = RouteSchema.parse({
    ...base.routes[0],
    units: [0, 1, 2, 3, 4, 5, 6, 50, 51, 60, 100, 101, 102, 103, 104],
  });
  const lessons: Lesson[] = [...base.lessons, ...LESSONS.map((l) => LessonSchema.parse(l))];
  const units: Unit[] = [...base.units, ...UNITS.map((u) => UnitSchema.parse(u))];
  return {
    ...base,
    signs: [...base.signs, ...SIGNS.map((s) => SignSchema.parse(s))],
    lessons,
    units,
    routes: [route],
    knowledge: [ARTICLE],
  };
}
